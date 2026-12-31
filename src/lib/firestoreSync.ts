import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { NexusAppState, Organization } from '../types/nexus';

export async function ensureUserWorkspace(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}): Promise<{ orgId: string; org: Organization }> {
  const userRef = doc(db, 'users', user.uid);
  let activeOrgId = `org_${user.uid.slice(0, 12)}`;
  try {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists() && typeof userSnap.data().activeOrganizationId === 'string') {
      activeOrgId = userSnap.data().activeOrganizationId;
    } else {
      await setDoc(userRef, {
        uid: user.uid,
        displayName: (user.displayName || user.email?.split('@')[0] || 'Studio Owner').slice(0, 120),
        email: (user.email || '').slice(0, 200),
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
  try {
    const orgSnap = await getDoc(orgRef);
    if (orgSnap.exists()) {
      const data = orgSnap.data();
      return {
        orgId: activeOrgId,
        org: {
          id: data.id,
          name: data.name,
          tagline: data.tagline || 'Explore. Create. Aspire.',
          ownerId: data.ownerId,
          defaultCurrency: data.defaultCurrency || 'IDR',
          locale: data.locale || 'en',
          country: data.country || 'Indonesia',
          website: data.website || '',
          isDemo: Boolean(data.isDemo),
          demoSeeded: Boolean(data.demoSeeded),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      };
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'Studio Owner').slice(0, 120);
    await setDoc(orgRef, {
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

    await setDoc(doc(db, 'organizations', activeOrgId, 'members', user.uid), {
      userId: user.uid,
      organizationId: activeOrgId,
      displayName,
      email: (user.email || '').slice(0, 200),
      jobTitle: 'Founder & Owner',
      role: 'owner',
      status: 'active',
      isDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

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
        isDemo: false,
        demoSeeded: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    };
  } catch (err) {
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
    // Keep batch compact (<= 10 docs) per Firestore free-tier quota efficiency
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

export async function loadOrgCollection<T>(orgId: string, subcollection: string): Promise<T[]> {
  const path = `organizations/${orgId}/${subcollection}`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        ...data,
        id: (data.id as string) || d.id,
        createdAt:
          data.createdAt && typeof (data.createdAt as { toDate?: () => Date }).toDate === 'function'
            ? (data.createdAt as { toDate: () => Date }).toDate().toISOString()
            : typeof data.createdAt === 'string'
            ? data.createdAt
            : new Date().toISOString(),
        updatedAt:
          data.updatedAt && typeof (data.updatedAt as { toDate?: () => Date }).toDate === 'function'
            ? (data.updatedAt as { toDate: () => Date }).toDate().toISOString()
            : typeof data.updatedAt === 'string'
            ? data.updatedAt
            : new Date().toISOString(),
      } as T;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveOrgDoc(
  orgId: string,
  subcollection: string,
  docId: string,
  payload: Record<string, unknown>,
  includeUpdatedAt = true
): Promise<void> {
  const path = `organizations/${orgId}/${subcollection}/${docId}`;
  try {
    await setDoc(doc(db, 'organizations', orgId, subcollection, docId), {
      ...payload,
      createdAt: serverTimestamp(),
      ...(includeUpdatedAt ? { updatedAt: serverTimestamp() } : {}),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
