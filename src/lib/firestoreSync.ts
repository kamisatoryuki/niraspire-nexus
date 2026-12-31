import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  allocateProfitLargestRemainder,
  buildDeterministicSettlementId,
  computeFinancialSummary,
  convertMinorWithFx,
  filterTransactionsByPeriod,
  isValidPeriod,
} from './finance';
import type {
  AIProposal,
  ChatMessage,
  Client,
  Conversation,
  CurrencyCode,
  FinancialTransaction,
  Invoice,
  Lead,
  NexusAppState,
  Organization,
  OrgInvitation,
  OrgMember,
  ProfitPolicy,
  Role,
  Settlement,
} from '../types/nexus';

function normalizeTimestamp(val: unknown): string {
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) return val;
  return new Date().toISOString();
}

function mapSnapshotDoc<T>(d: { id: string; data: () => DocumentData }): T {
  const data = d.data() as Record<string, unknown>;
  const mapped: Record<string, unknown> = {
    ...data,
    id: typeof data.id === 'string' ? data.id : d.id,
  };
  if ('createdAt' in data) mapped.createdAt = normalizeTimestamp(data.createdAt);
  if ('updatedAt' in data) mapped.updatedAt = normalizeTimestamp(data.updatedAt);
  if ('reviewedAt' in data && data.reviewedAt) mapped.reviewedAt = normalizeTimestamp(data.reviewedAt);
  return mapped as T;
}

/**
 * Strips undefined properties before writing to Firestore (Firestore rejects undefined field values).
 */
export function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export async function ensureUserWorkspace(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}): Promise<{ orgId: string; org: Organization; member: OrgMember }> {
  const userRef = doc(db, 'users', user.uid);
  const defaultOrgId = `org_${user.uid.slice(0, 12)}`;
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Studio Owner').slice(0, 120);
  const email = (user.email || '').slice(0, 200);
  let activeOrgId = defaultOrgId;

  try {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists() && typeof userSnap.data().activeOrganizationId === 'string' && userSnap.data().activeOrganizationId) {
      activeOrgId = userSnap.data().activeOrganizationId;
    } else if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        email,
        photoURL: (user.photoURL || '').slice(0, 500),
        language: 'en',
        activeOrganizationId: activeOrgId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }

  const orgRef = doc(db, 'organizations', activeOrgId);
  const memberRef = doc(db, 'organizations', activeOrgId, 'members', user.uid);

  try {
    const orgSnap = await getDoc(orgRef);
    if (orgSnap.exists()) {
      const orgData = orgSnap.data();
      // Strictly verify actual membership — never silently grant owner access to an existing org
      const memberSnap = await getDoc(memberRef);
      if (!memberSnap.exists()) {
        throw new Error(
          `Access denied: your account is not a member of organization ${activeOrgId}. Ask an org administrator for an invitation.`
        );
      }
      const memberData = memberSnap.data();
      if (memberData.status !== 'active') {
        throw new Error(`Access denied: your membership status in ${activeOrgId} is "${memberData.status}".`);
      }

      const org: Organization = {
        id: String(orgData.id || activeOrgId),
        name: String(orgData.name || 'Niraspire Labs'),
        tagline: String(orgData.tagline || 'Explore. Create. Aspire.'),
        ownerId: String(orgData.ownerId || ''),
        defaultCurrency: (orgData.defaultCurrency as CurrencyCode) || 'IDR',
        locale: orgData.locale === 'id' ? 'id' : 'en',
        country: String(orgData.country || 'Indonesia'),
        website: String(orgData.website || ''),
        isDemo: Boolean(orgData.isDemo),
        demoSeeded: Boolean(orgData.demoSeeded),
        createdAt: normalizeTimestamp(orgData.createdAt),
        updatedAt: normalizeTimestamp(orgData.updatedAt),
      };

      const member: OrgMember = {
        userId: String(memberData.userId || user.uid),
        organizationId: String(memberData.organizationId || activeOrgId),
        displayName: String(memberData.displayName || displayName),
        email: String(memberData.email || email),
        jobTitle: String(memberData.jobTitle || 'Team Member'),
        role: memberData.role as Role,
        status: memberData.status as OrgMember['status'],
        isDemo: Boolean(memberData.isDemo),
        createdAt: normalizeTimestamp(memberData.createdAt),
        updatedAt: normalizeTimestamp(memberData.updatedAt),
      };

      return { orgId: activeOrgId, org, member };
    }

    // Create brand-new organization + first owner membership atomically
    const batch = writeBatch(db);
    batch.set(orgRef, {
      id: activeOrgId,
      name: 'Niraspire Labs',
      tagline: 'Explore. Create. Aspire.',
      ownerId: user.uid,
      defaultCurrency: 'IDR',
      locale: 'en',
      country: 'Indonesia',
      website: '',
      isDemo: false,
      demoSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(memberRef, {
      userId: user.uid,
      organizationId: activeOrgId,
      displayName,
      email,
      jobTitle: 'Founder & Owner',
      role: 'owner',
      status: 'active',
      isDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const nowIso = new Date().toISOString();
    return {
      orgId: activeOrgId,
      org: {
        id: activeOrgId,
        name: 'Niraspire Labs',
        tagline: 'Explore. Create. Aspire.',
        ownerId: user.uid,
        defaultCurrency: 'IDR',
        locale: 'en',
        country: 'Indonesia',
        website: '',
        isDemo: false,
        demoSeeded: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      member: {
        userId: user.uid,
        organizationId: activeOrgId,
        displayName,
        email,
        jobTitle: 'Founder & Owner',
        role: 'owner',
        status: 'active',
        isDemo: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    };
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Access denied:')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `organizations/${activeOrgId}`);
  }
}

export async function seedDemoSubsetToFirestore(
  orgId: string,
  ownerUid: string,
  demo: NexusAppState
): Promise<void> {
  const orgRef = doc(db, 'organizations', orgId);
  try {
    const batch = writeBatch(db);
    for (const cli of demo.clients.slice(0, 2)) {
      batch.set(doc(db, 'organizations', orgId, 'clients', cli.id), {
        id: cli.id,
        organizationId: orgId,
        companyName: cli.companyName,
        contactName: cli.contactName,
        email: cli.email,
        country: cli.country,
        industry: cli.industry,
        currency: cli.currency,
        status: cli.status,
        notes: cli.notes,
        isDemo: true,
        createdBy: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const lead of demo.leads.slice(0, 2)) {
      batch.set(doc(db, 'organizations', orgId, 'leads', lead.id), {
        id: lead.id,
        organizationId: orgId,
        title: lead.title,
        companyName: lead.companyName,
        contactName: lead.contactName,
        email: lead.email,
        country: lead.country,
        stage: lead.stage,
        estimatedValueMinor: lead.estimatedValueMinor,
        currency: lead.currency,
        followUpDate: lead.followUpDate,
        ownerId: ownerUid,
        notes: lead.notes,
        isDemo: true,
        createdBy: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const prj of demo.projects.slice(0, 2)) {
      batch.set(doc(db, 'organizations', orgId, 'projects', prj.id), {
        id: prj.id,
        organizationId: orgId,
        name: prj.name,
        clientId: prj.clientId || '',
        ownerId: ownerUid,
        status: prj.status,
        budgetMinor: prj.budgetMinor,
        currency: prj.currency,
        progress: prj.progress,
        deadline: prj.deadline,
        summary: prj.summary,
        isDemo: true,
        createdBy: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const docItem of demo.documents.slice(0, 2)) {
      batch.set(doc(db, 'organizations', orgId, 'knowledgeDocuments', docItem.id), {
        id: docItem.id,
        organizationId: orgId,
        title: docItem.title,
        category: docItem.category,
        content: docItem.content,
        summary: docItem.summary,
        version: docItem.version,
        isDemo: true,
        createdBy: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(orgRef, { demoSeeded: true, updatedAt: serverTimestamp() });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `organizations/${orgId}`);
  }
}

export interface PaginatedResult<T> {
  items: T[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function loadOrgCollectionPage<T>(
  orgId: string,
  subcollection: string,
  pageSize = 50,
  cursorDoc?: QueryDocumentSnapshot<DocumentData>
): Promise<PaginatedResult<T>> {
  const path = `organizations/${orgId}/${subcollection}`;
  const clampedSize = Math.min(Math.max(pageSize, 1), 100);
  try {
    const colRef = collection(db, path);
    const q = cursorDoc
      ? query(colRef, startAfter(cursorDoc), limit(clampedSize))
      : query(colRef, limit(clampedSize));
    const snap = await getDocs(q);
    return {
      items: snap.docs.map((d) => mapSnapshotDoc<T>(d)),
      lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
      hasMore: snap.docs.length === clampedSize,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function loadOrgCollection<T>(
  orgId: string,
  subcollection: string,
  maxItems = 50
): Promise<T[]> {
  const page = await loadOrgCollectionPage<T>(orgId, subcollection, maxItems);
  return page.items;
}

/**
 * Creates a brand-new document in an organization subcollection.
 * Sets serverTimestamp() for createdAt (and updatedAt if requested).
 */
export async function createOrgDoc(
  orgId: string,
  subcollection: string,
  docId: string,
  payload: Record<string, unknown>,
  includeUpdatedAt = true
): Promise<void> {
  const path = `organizations/${orgId}/${subcollection}/${docId}`;
  const clean = stripUndefined(payload);
  try {
    await setDoc(doc(db, 'organizations', orgId, subcollection, docId), {
      ...clean,
      createdAt: serverTimestamp(),
      ...(includeUpdatedAt ? { updatedAt: serverTimestamp() } : {}),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

/**
 * Updates an existing document WITHOUT overwriting createdAt, createdBy, or organizationId.
 */
export async function updateOrgDoc(
  orgId: string,
  subcollection: string,
  docId: string,
  patch: Record<string, unknown>,
  includeUpdatedAt = true
): Promise<void> {
  const path = `organizations/${orgId}/${subcollection}/${docId}`;
  const clean = stripUndefined(patch);
  delete clean.createdAt;
  delete clean.createdBy;
  delete clean.organizationId;
  try {
    await updateDoc(doc(db, 'organizations', orgId, subcollection, docId), {
      ...clean,
      ...(includeUpdatedAt ? { updatedAt: serverTimestamp() } : {}),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateOrganizationProfileDoc(
  orgId: string,
  patch: Partial<Pick<Organization, 'name' | 'tagline' | 'country' | 'website' | 'defaultCurrency' | 'locale'>>
): Promise<void> {
  const path = `organizations/${orgId}`;
  const clean = stripUndefined(patch as Record<string, unknown>);
  try {
    await updateDoc(doc(db, 'organizations', orgId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateUserLanguagePref(uid: string, language: 'en' | 'id'): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      language,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/**
 * Atomic lead-to-client conversion transaction (prevents duplicate client creation).
 */
export async function convertLeadToClientTx(params: {
  orgId: string;
  leadId: string;
  newClientId: string;
  actorUid: string;
  actorName: string;
  existingClientId?: string;
  auditId: string;
}): Promise<Client> {
  const { orgId, leadId, newClientId, actorUid, actorName, existingClientId, auditId } = params;
  const leadRef = doc(db, 'organizations', orgId, 'leads', leadId);
  const auditRef = doc(db, 'organizations', orgId, 'auditLogs', auditId);

  try {
    return await runTransaction(db, async (tx) => {
      const leadSnap = await tx.get(leadRef);
      if (!leadSnap.exists()) {
        throw new Error('Lead not found in Firestore.');
      }
      const lead = mapSnapshotDoc<Lead>(leadSnap);

      const resolvedClientId = lead.convertedClientId || existingClientId || newClientId;
      const clientRef = doc(db, 'organizations', orgId, 'clients', resolvedClientId);
      const clientSnap = await tx.get(clientRef);

      let resultClient: Client;
      const nowIso = new Date().toISOString();

      if (clientSnap.exists()) {
        resultClient = mapSnapshotDoc<Client>(clientSnap);
      } else {
        const clientPayload = {
          id: resolvedClientId,
          organizationId: orgId,
          companyName: lead.companyName,
          contactName: lead.contactName || '',
          email: lead.email || '',
          country: lead.country || '',
          industry: 'Technology',
          currency: lead.currency,
          status: 'active' as const,
          sourceLeadId: lead.id,
          notes: lead.notes || '',
          isDemo: false,
          createdBy: actorUid,
        };
        tx.set(clientRef, {
          ...clientPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        resultClient = { ...clientPayload, createdAt: nowIso, updatedAt: nowIso };
      }

      tx.update(leadRef, {
        stage: 'won',
        convertedClientId: resultClient.id,
        updatedAt: serverTimestamp(),
      });

      tx.set(auditRef, {
        id: auditId,
        organizationId: orgId,
        actorId: actorUid,
        actorName,
        action: 'lead.converted',
        targetType: 'client',
        targetId: resultClient.id,
        summary: `Converted lead "${lead.title}" to client "${resultClient.companyName}".`,
        isDemo: false,
        createdAt: serverTimestamp(),
      });

      return resultClient;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `organizations/${orgId}/leads/${leadId}`);
  }
}

/**
 * Atomic invoice payment: guards status !== 'paid', creates deterministic income transaction
 * `tx_inv_${invoiceId}` to prevent duplicate payment records across concurrent calls, and logs audit.
 */
export async function markInvoicePaidTx(params: {
  orgId: string;
  invoiceId: string;
  baseCurrency: CurrencyCode;
  actorUid: string;
  actorName: string;
  auditId: string;
}): Promise<{ invoice: Invoice; transaction: FinancialTransaction }> {
  const { orgId, invoiceId, baseCurrency, actorUid, actorName, auditId } = params;
  const invRef = doc(db, 'organizations', orgId, 'invoices', invoiceId);
  const txId = `tx_inv_${invoiceId}`.slice(0, 128);
  const txRef = doc(db, 'organizations', orgId, 'transactions', txId);
  const auditRef = doc(db, 'organizations', orgId, 'auditLogs', auditId);

  try {
    return await runTransaction(db, async (tx) => {
      const invSnap = await tx.get(invRef);
      if (!invSnap.exists()) {
        throw new Error('Invoice not found.');
      }
      const inv = mapSnapshotDoc<Invoice>(invSnap);
      if (inv.status === 'paid') {
        throw new Error(`Invoice ${inv.invoiceNumber} is already marked paid.`);
      }
      if (inv.status === 'void') {
        throw new Error(`Void invoice ${inv.invoiceNumber} cannot be marked paid.`);
      }
      const existingTxSnap = await tx.get(txRef);
      if (existingTxSnap.exists()) {
        throw new Error(`Payment transaction already exists for invoice ${inv.invoiceNumber}.`);
      }

      const paidDate = new Date().toISOString().slice(0, 10);
      const baseAmountMinor = convertMinorWithFx(
        inv.amountMinor,
        inv.fxRateToBase,
        inv.currency,
        baseCurrency
      );

      const txPayload = {
        id: txId,
        organizationId: orgId,
        type: 'income' as const,
        amountMinor: inv.amountMinor,
        currency: inv.currency,
        fxRateToBase: inv.fxRateToBase,
        baseAmountMinor,
        description: `Payment received for ${inv.invoiceNumber}`,
        category: 'Client Revenue',
        ...(inv.projectId ? { projectId: inv.projectId } : {}),
        invoiceId: inv.id,
        date: paidDate,
        status: 'posted' as const,
        isDemo: false,
        createdBy: actorUid,
      };

      tx.update(invRef, {
        status: 'paid',
        paidAt: paidDate,
        updatedAt: serverTimestamp(),
      });
      tx.set(txRef, {
        ...txPayload,
        createdAt: serverTimestamp(),
      });
      tx.set(auditRef, {
        id: auditId,
        organizationId: orgId,
        actorId: actorUid,
        actorName,
        action: 'invoice.paid',
        targetType: 'invoice',
        targetId: inv.id,
        summary: `Marked ${inv.invoiceNumber} paid and posted income transaction ${txId}.`,
        isDemo: false,
        createdAt: serverTimestamp(),
      });

      const nowIso = new Date().toISOString();
      return {
        invoice: { ...inv, status: 'paid', paidAt: paidDate, updatedAt: nowIso },
        transaction: { ...txPayload, createdAt: nowIso },
      };
    });
  } catch (err) {
    if (err instanceof Error && (err.message.includes('already') || err.message.includes('Void') || err.message.includes('not found'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `organizations/${orgId}/invoices/${invoiceId}`);
  }
}

/**
 * Atomic transaction reversal: creates deterministic `rev_${txId}` entry storing `reversesTransactionType`,
 * marks original transaction `status: 'reversed'`, and records an audit entry.
 */
export async function reverseTransactionTx(params: {
  orgId: string;
  txId: string;
  reason: string;
  actorUid: string;
  actorName: string;
  auditId: string;
}): Promise<FinancialTransaction> {
  const { orgId, txId, reason, actorUid, actorName, auditId } = params;
  const origRef = doc(db, 'organizations', orgId, 'transactions', txId);
  const revId = `rev_${txId}`.slice(0, 128);
  const revRef = doc(db, 'organizations', orgId, 'transactions', revId);
  const auditRef = doc(db, 'organizations', orgId, 'auditLogs', auditId);

  try {
    return await runTransaction(db, async (tx) => {
      const origSnap = await tx.get(origRef);
      if (!origSnap.exists()) {
        throw new Error('Original transaction not found.');
      }
      const orig = mapSnapshotDoc<FinancialTransaction>(origSnap);
      if (orig.type === 'reversal') {
        throw new Error('A reversal entry cannot itself be reversed.');
      }
      if (orig.status === 'reversed') {
        throw new Error('This transaction has already been reversed.');
      }
      const revSnap = await tx.get(revRef);
      if (revSnap.exists()) {
        throw new Error('Reversal entry already exists for this transaction.');
      }

      const today = new Date().toISOString().slice(0, 10);
      const revPayload = {
        id: revId,
        organizationId: orgId,
        type: 'reversal' as const,
        amountMinor: -orig.amountMinor,
        currency: orig.currency,
        fxRateToBase: orig.fxRateToBase,
        baseAmountMinor: -orig.baseAmountMinor,
        description: `REVERSAL of ${orig.id}: ${(reason || orig.description).slice(0, 220)}`,
        category: 'Reversal Entry',
        ...(orig.projectId ? { projectId: orig.projectId } : {}),
        reversesTransactionId: orig.id,
        reversesTransactionType: orig.type,
        date: today,
        status: 'posted' as const,
        isDemo: false,
        createdBy: actorUid,
      };

      tx.update(origRef, { status: 'reversed' });
      tx.set(revRef, { ...revPayload, createdAt: serverTimestamp() });
      tx.set(auditRef, {
        id: auditId,
        organizationId: orgId,
        actorId: actorUid,
        actorName,
        action: 'transaction.reversed',
        targetType: 'transaction',
        targetId: orig.id,
        summary: `Reversed ${orig.type} entry ${orig.id} via ${revId}.`,
        isDemo: false,
        createdAt: serverTimestamp(),
      });

      return { ...revPayload, createdAt: new Date().toISOString() };
    });
  } catch (err) {
    if (err instanceof Error && (err.message.includes('already') || err.message.includes('cannot') || err.message.includes('not found'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `organizations/${orgId}/transactions/${txId}`);
  }
}

/**
 * Atomic, period-scoped, duplicate-proof profit settlement.
 * Deterministic doc ID `set_${policyId}_${period}` prevents concurrent/cross-session duplicates.
 */
export async function runSettlementTx(params: {
  orgId: string;
  policy: ProfitPolicy;
  period: string;
  transactions: FinancialTransaction[];
  actorUid: string;
  actorName: string;
  auditId: string;
}): Promise<Settlement> {
  const { orgId, policy, period, transactions, actorUid, actorName, auditId } = params;
  if (!isValidPeriod(period)) {
    throw new Error(`Invalid period "${period}". Expected YYYY-MM.`);
  }

  const settlementId = buildDeterministicSettlementId(policy.id, period);
  const settlementRef = doc(db, 'organizations', orgId, 'settlements', settlementId);
  const auditRef = doc(db, 'organizations', orgId, 'auditLogs', auditId);

  const periodTxs = filterTransactionsByPeriod(transactions, period);
  const summary = computeFinancialSummary(periodTxs, transactions);
  const allocations = allocateProfitLargestRemainder(summary.netProfitMinor, policy.allocations);

  try {
    return await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(settlementRef);
      if (existingSnap.exists()) {
        throw new Error(`Period ${period} has already been settled for policy "${policy.name}".`);
      }

      const payload = {
        id: settlementId,
        organizationId: orgId,
        policyId: policy.id,
        period,
        netProfitMinor: summary.netProfitMinor,
        currency: policy.currency,
        allocations,
        status: 'settled' as const,
        calculationSnapshot: {
          totalIncomeMinor: summary.totalIncomeMinor,
          projectExpenseMinor: summary.projectExpenseMinor,
          overheadExpenseMinor: summary.overheadExpenseMinor,
          grossProfitMinor: summary.grossProfitMinor,
          netProfitMinor: summary.netProfitMinor,
          transactionCount: periodTxs.length,
          policyName: policy.name,
        },
        isDemo: false,
        createdBy: actorUid,
      };

      tx.set(settlementRef, { ...payload, createdAt: serverTimestamp() });
      tx.set(auditRef, {
        id: auditId,
        organizationId: orgId,
        actorId: actorUid,
        actorName,
        action: 'settlement.created',
        targetType: 'settlement',
        targetId: settlementId,
        summary: `Executed BigInt settlement for period ${period} (${periodTxs.length} tx).`,
        isDemo: false,
        createdAt: serverTimestamp(),
      });

      return { ...payload, createdAt: new Date().toISOString() };
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes('already been settled')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `organizations/${orgId}/settlements/${settlementId}`);
  }
}

/**
 * Atomic AI proposal review. Updates ONLY review status & reviewer identity fields;
 * proposal title, summary, agentId, and targetModule remain strictly immutable.
 */
export async function reviewAIProposalTx(params: {
  orgId: string;
  proposalId: string;
  decision: 'approved' | 'rejected';
  reviewerName: string;
  reviewerUid: string;
  auditId: string;
}): Promise<string> {
  const { orgId, proposalId, decision, reviewerName, reviewerUid, auditId } = params;
  const propRef = doc(db, 'organizations', orgId, 'aiProposals', proposalId);
  const auditRef = doc(db, 'organizations', orgId, 'auditLogs', auditId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(propRef);
      if (!snap.exists()) {
        throw new Error('AI proposal not found.');
      }
      const existing = snap.data() as AIProposal;
      if (existing.status !== 'pending') {
        throw new Error(`Proposal has already been ${existing.status}.`);
      }

      tx.update(propRef, {
        status: decision,
        reviewedBy: reviewerName.slice(0, 120),
        reviewedByUid: reviewerUid,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(auditRef, {
        id: auditId,
        organizationId: orgId,
        actorId: reviewerUid,
        actorName: reviewerName,
        action: `ai_proposal.${decision}`,
        targetType: 'aiProposal',
        targetId: proposalId,
        summary: `${decision === 'approved' ? 'Approved' : 'Rejected'} AI proposal "${existing.title}" (no automatic execution performed).`,
        isDemo: false,
        createdAt: serverTimestamp(),
      });
    });
    return new Date().toISOString();
  } catch (err) {
    if (err instanceof Error && (err.message.includes('already been') || err.message.includes('not found'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `organizations/${orgId}/aiProposals/${proposalId}`);
  }
}

/**
 * Invitations workflow (replaces fake mem_* UIDs).
 */
export async function createInvitationDoc(invite: Omit<OrgInvitation, 'createdAt' | 'updatedAt'>): Promise<void> {
  await createOrgDoc(invite.organizationId, 'invitations', invite.id, {
    ...invite,
    email: invite.email.trim().toLowerCase(),
  });
}

export async function revokeInvitationDoc(orgId: string, inviteId: string): Promise<void> {
  await updateOrgDoc(orgId, 'invitations', inviteId, { status: 'revoked' });
}

export async function acceptInvitationTx(params: {
  orgId: string;
  inviteId: string;
  user: { uid: string; email: string; displayName: string };
}): Promise<OrgMember> {
  const { orgId, inviteId, user } = params;
  const inviteRef = doc(db, 'organizations', orgId, 'invitations', inviteId);
  const memberRef = doc(db, 'organizations', orgId, 'members', user.uid);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(inviteRef);
      if (!snap.exists()) {
        throw new Error('Invitation not found.');
      }
      const inv = mapSnapshotDoc<OrgInvitation>(snap);
      if (inv.status !== 'pending') {
        throw new Error(`Invitation is ${inv.status}.`);
      }
      if (inv.email.toLowerCase() !== user.email.trim().toLowerCase()) {
        throw new Error('This invitation was issued for a different email address.');
      }

      const memberPayload = {
        userId: user.uid,
        organizationId: orgId,
        displayName: (user.displayName || inv.displayName).slice(0, 120),
        email: user.email.trim().toLowerCase(),
        jobTitle: inv.jobTitle || 'Team Member',
        role: inv.role,
        status: 'active' as const,
        isDemo: false,
      };

      tx.set(memberRef, {
        ...memberPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.update(inviteRef, {
        status: 'accepted',
        acceptedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });

      const nowIso = new Date().toISOString();
      return { ...memberPayload, createdAt: nowIso, updatedAt: nowIso };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `organizations/${orgId}/invitations/${inviteId}`);
  }
}

/**
 * Real-time Firestore subscriptions for Team Workspace.
 */
export function subscribeConversations(
  orgId: string,
  onData: (conversations: Conversation[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `organizations/${orgId}/conversations`;
  const q = query(collection(db, path), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapSnapshotDoc<Conversation>(d)));
    },
    (err) => {
      console.error('Firestore conversation listener error:', err);
      onError(err);
    }
  );
}

export function subscribeMessages(
  orgId: string,
  conversationId: string,
  onData: (messages: ChatMessage[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `organizations/${orgId}/conversations/${conversationId}/messages`;
  const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          ...mapSnapshotDoc<ChatMessage>(d),
          deliveryStatus: 'persisted' as const,
        }))
      );
    },
    (err) => {
      console.error('Firestore message listener error:', err);
      onError(err);
    }
  );
}

/**
 * Ensures the parent conversation document exists before sending messages into it.
 */
export async function ensureParentConversation(orgId: string, conv: Conversation): Promise<void> {
  const convRef = doc(db, 'organizations', orgId, 'conversations', conv.id);
  const snap = await getDoc(convRef);
  if (!snap.exists()) {
    await createOrgDoc(orgId, 'conversations', conv.id, {
      id: conv.id,
      organizationId: orgId,
      name: conv.name,
      type: conv.type,
      ...(conv.projectId ? { projectId: conv.projectId } : {}),
      isDemo: false,
      createdBy: conv.createdBy,
    });
  }
}
