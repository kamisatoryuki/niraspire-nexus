import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider, testFirestoreConnection } from '../lib/firebase';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  acceptInvitationTx,
  buildPeriodSettlementPreview,
  convertLeadToClientTx,
  createInvitationTx,
  createOrgDoc,
  ensureParentConversation,
  ensureUserWorkspace,
  fetchAllOrgTransactions,
  fetchInvitationById,
  loadOrgCollection,
  loadOrgCollectionPage,
  markInvoicePaidTx,
  mergeUniqueByKey,
  reverseTransactionTx,
  reviewAIProposalTx,
  revokeInvitationTx,
  seedDemoSubsetToFirestore,
  subscribeConversations,
  subscribeMessages,
  updateMemberRoleTx,
  updateOrgDoc,
  updateOrganizationProfileDoc,
  updateUserLanguagePref,
} from '../lib/firestoreSync';
import { createDemoState } from '../data/demoData';
import { TRANSLATIONS, type Translations } from '../lib/i18n';
import { hasPermission, type Permission } from '../lib/permissions';
import { convertMinorWithFx } from '../lib/finance';
import {
  buildInvitationUrl,
  isInvitableRole,
  parseInvitationParams,
  validateInvitationForUser,
  type PendingInviteParams,
} from '../lib/invitations';
import type {
  AIMessageRecord,
  AIProposal,
  AuditLog,
  ChatMessage,
  Client,
  Conversation,
  CurrencyCode,
  EngineeringRecord,
  FinancialTransaction,
  Invoice,
  KnowledgeDocument,
  Language,
  Lead,
  LeadStage,
  LearningPath,
  ModuleId,
  NexusAppState,
  NotificationItem,
  OrgInvitation,
  OrgMember,
  ProfitPolicy,
  Project,
  Proposal,
  QABug,
  QAPlan,
  ResearchExperiment,
  Role,
  ServiceCatalogItem,
  Settlement,
  Task,
  WorldSystem,
} from '../types/nexus';

type AppMode = 'loading' | 'signed_out' | 'invite_review' | 'demo_preview' | 'cloud';

export interface PendingInviteState {
  orgId: string;
  inviteId: string;
  invitation: OrgInvitation | null;
  loading: boolean;
  accepting: boolean;
  valid: boolean;
  error?: string;
}

export type PaginatableCollection =
  | 'clients'
  | 'leads'
  | 'projects'
  | 'tasks'
  | 'documents'
  | 'auditLogs';

export interface CollectionPaginationState {
  hasMore: boolean;
  loading: boolean;
}

const PENDING_INVITE_STORAGE_KEY = 'nexus_pending_invite';

const SUBCOLLECTION_MAP: Record<PaginatableCollection, string> = {
  clients: 'clients',
  leads: 'leads',
  projects: 'projects',
  tasks: 'tasks',
  documents: 'knowledgeDocuments',
  auditLogs: 'auditLogs',
};

const EMPTY_PAGINATION: Record<PaginatableCollection, CollectionPaginationState> = {
  clients: { hasMore: false, loading: false },
  leads: { hasMore: false, loading: false },
  projects: { hasMore: false, loading: false },
  tasks: { hasMore: false, loading: false },
  documents: { hasMore: false, loading: false },
  auditLogs: { hasMore: false, loading: false },
};

function readPendingInviteParams(): PendingInviteParams | null {
  if (typeof window === 'undefined') return null;
  const fromUrl = parseInvitationParams(window.location.search);
  if (fromUrl) {
    try {
      window.sessionStorage.setItem(PENDING_INVITE_STORAGE_KEY, JSON.stringify(fromUrl));
    } catch {
      // sessionStorage may be unavailable
    }
    return fromUrl;
  }
  try {
    const raw = window.sessionStorage.getItem(PENDING_INVITE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingInviteParams>;
    if (typeof parsed.orgId === 'string' && typeof parsed.inviteId === 'string') {
      return parseInvitationParams(`?inviteOrg=${encodeURIComponent(parsed.orgId)}&inviteId=${encodeURIComponent(parsed.inviteId)}`);
    }
  } catch {
    return null;
  }
  return null;
}

function clearPendingInviteStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('inviteOrg') || url.searchParams.has('inviteId')) {
      url.searchParams.delete('inviteOrg');
      url.searchParams.delete('inviteId');
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // Ignore URL errors
  }
}

interface ToastMessage {
  id: string;
  tone: 'info' | 'success' | 'error';
  text: string;
}

interface ActionResult {
  ok: boolean;
  error?: string;
  inviteUrl?: string;
}

interface NexusContextValue {
  mode: AppMode;
  firebaseStatus: 'checking' | 'connected' | 'offline';
  user: User | null;
  currentRole: Role;
  currentUserName: string;
  language: Language;
  setLanguage: (lang: Language) => void;
  t: Translations;
  activeModule: ModuleId;
  setActiveModule: (mod: ModuleId) => void;
  activeConversationId: string;
  setActiveConversationId: (convId: string) => void;
  state: NexusAppState;
  transactionsComplete: boolean;
  pagination: Record<PaginatableCollection, CollectionPaginationState>;
  loadMore: (col: PaginatableCollection) => Promise<void>;
  pendingInvite: PendingInviteState | null;
  acceptPendingInvitation: () => Promise<ActionResult>;
  dismissPendingInvitation: () => Promise<void>;
  toasts: ToastMessage[];
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  can: (permission: Permission) => boolean;
  getAuthHeaders: () => Promise<Record<string, string>>;
  signInGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  enterDemoPreview: () => void;
  seedDemoToCloud: () => Promise<void>;
  // Shared mutators
  updateOrganization: (patch: Partial<NexusAppState['organization']>) => Promise<ActionResult>;
  addMember: (
    member: Omit<OrgMember, 'organizationId' | 'createdAt' | 'updatedAt' | 'isDemo'>,
    expiresInDays?: number
  ) => Promise<ActionResult>;
  revokeInvitation: (inviteId: string) => Promise<ActionResult>;
  updateMemberRole: (userId: string, role: Role) => Promise<ActionResult>;
  markAllNotificationsRead: () => Promise<void>;
  // CRM
  addLead: (lead: Omit<Lead, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => Promise<ActionResult>;
  updateLeadStage: (leadId: string, stage: LeadStage) => Promise<ActionResult>;
  convertLeadToClient: (leadId: string) => Promise<Client | null>;
  addClient: (client: Omit<Client, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => Promise<Client | null>;
  addService: (service: Omit<ServiceCatalogItem, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => Promise<ActionResult>;
  addProposal: (proposal: Omit<Proposal, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => Promise<ActionResult>;
  updateProposalStatus: (proposalId: string, status: Proposal['status']) => Promise<ActionResult>;
  // Projects
  addProject: (project: Omit<Project, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => Promise<Project | null>;
  updateProjectStatus: (projectId: string, status: Project['status']) => Promise<ActionResult>;
  toggleMilestone: (projectId: string, milestoneId: string) => Promise<ActionResult>;
  addTask: (task: Omit<Task, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => Promise<ActionResult>;
  updateTaskStatus: (taskId: string, status: Task['status']) => Promise<ActionResult>;
  // Finance
  recordTransaction: (tx: Omit<FinancialTransaction, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'status' | 'isDemo'>) => Promise<ActionResult>;
  reverseTransaction: (txId: string, reason: string) => Promise<ActionResult>;
  createInvoice: (inv: Omit<Invoice, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => Promise<ActionResult>;
  markInvoicePaid: (invoiceId: string) => Promise<ActionResult>;
  runSettlement: (policyId: string, period: string) => Promise<ActionResult>;
  // AI Council
  queueAIProposal: (proposal: Omit<AIProposal, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'status' | 'isDemo'>) => Promise<ActionResult>;
  reviewAIProposal: (proposalId: string, decision: 'approved' | 'rejected') => Promise<ActionResult>;
  addAIMessage: (msg: AIMessageRecord) => Promise<ActionResult>;
  // Knowledge
  saveDocument: (doc: { id?: string; title: string; category: KnowledgeDocument['category']; tags: string[]; summary: string; content: string; revisionSummary: string }) => Promise<ActionResult>;
  // Engineering
  addEngineeringRecord: (rec: Omit<EngineeringRecord, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => Promise<ActionResult>;
  // QA
  addQAPlan: (plan: Omit<QAPlan, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => Promise<ActionResult>;
  addTestCasesToPlan: (planId: string, cases: QAPlan['testCases']) => Promise<ActionResult>;
  updateTestCaseStatus: (planId: string, caseId: string, status: QAPlan['testCases'][number]['status']) => Promise<ActionResult>;
  addBug: (bug: Omit<QABug, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => Promise<ActionResult>;
  updateBugStatus: (bugId: string, status: QABug['status']) => Promise<ActionResult>;
  // Research
  addExperiment: (exp: Omit<ResearchExperiment, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'isDemo'>) => Promise<ActionResult>;
  // Learning
  toggleLessonComplete: (pathId: string, lessonId: string) => Promise<ActionResult>;
  recordQuizAttempt: (pathId: string, score: number, total: number) => Promise<ActionResult>;
  addLearningPath: (path: Omit<LearningPath, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'isDemo'>) => Promise<ActionResult>;
  // World Logic
  addWorld: (world: Omit<WorldSystem, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => Promise<ActionResult>;
  updateWorld: (worldId: string, updater: (w: WorldSystem) => WorldSystem) => Promise<ActionResult>;
  // Team Workspace
  addConversation: (name: string, type: Conversation['type'], projectId?: string) => Promise<ActionResult>;
  sendMessage: (conversationId: string, body: string, attachmentName?: string) => Promise<ActionResult>;
}

const NexusContext = createContext<NexusContextValue | null>(null);

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function readableError(err: unknown, fallback = 'Cloud operation failed.'): string {
  if (!(err instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(err.message) as { error?: string };
    if (parsed?.error) return parsed.error;
  } catch {
    // Plain error message
  }
  return err.message || fallback;
}

export function NexusProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<AppMode>(() => {
    if (typeof window !== 'undefined') {
      const inviteParams = parseInvitationParams(window.location.search);
      if (inviteParams) return 'loading';
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' || params.get('demo') === '1') {
        return 'demo_preview';
      }
    }
    return 'loading';
  });
  const [firebaseStatus, setFirebaseStatus] = useState<'checking' | 'connected' | 'offline'>('checking');
  const [user, setUser] = useState<User | null>(null);
  const [language, setLanguageState] = useState<Language>('en');
  const [activeModule, setActiveModule] = useState<ModuleId>('core');
  const [state, setState] = useState<NexusAppState>(() => createDemoState());
  const [activeConversationId, setActiveConversationId] = useState<string>(() => createDemoState().conversations[0]?.id || 'conv_general');
  const [transactionsComplete, setTransactionsComplete] = useState(true);
  const [pagination, setPagination] = useState<Record<PaginatableCollection, CollectionPaginationState>>(EMPTY_PAGINATION);
  const cursorsRef = useRef<Partial<Record<PaginatableCollection, QueryDocumentSnapshot<DocumentData> | null>>>({});
  const [pendingInvite, setPendingInvite] = useState<PendingInviteState | null>(() => {
    const params = readPendingInviteParams();
    if (!params) return null;
    return {
      orgId: params.orgId,
      inviteId: params.inviteId,
      invitation: null,
      loading: false,
      accepting: false,
      valid: false,
    };
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const sendingRef = useRef<Set<string>>(new Set());

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setLanguage = useCallback(
    (lang: Language) => {
      setLanguageState(lang);
      if (mode === 'cloud' && user) {
        void updateUserLanguagePref(user.uid, lang).catch((err) => {
          pushToast(`Failed to persist language preference: ${readableError(err)}`, 'error');
        });
      }
    },
    [mode, user, pushToast]
  );

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (auth.currentUser) {
      const token = await auth.currentUser.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }, []);

  useEffect(() => {
    testFirestoreConnection().then((status) => {
      setFirebaseStatus(status === 'connected' ? 'connected' : 'offline');
    });
  }, []);

  const loadWorkspaceForUser = useCallback(async (fbUser: User) => {
    const { orgId, org, member } = await ensureUserWorkspace(fbUser);
    const safeLoad = async <T,>(sub: string, label: string, maxItems = 50): Promise<T[]> => {
      try {
        return await loadOrgCollection<T>(orgId, sub, maxItems);
      } catch (err) {
        console.warn(`Could not load ${label} (${sub}):`, err);
        return [];
      }
    };
    const safeLoadPage = async <T,>(col: PaginatableCollection, label: string, pageSize = 50) => {
      try {
        return await loadOrgCollectionPage<T>(orgId, SUBCOLLECTION_MAP[col], pageSize);
      } catch (err) {
        console.warn(`Could not load ${label} (${SUBCOLLECTION_MAP[col]}):`, err);
        return { items: [] as T[], lastDoc: null, hasMore: false };
      }
    };

    let txComplete = true;
    const txPromise = fetchAllOrgTransactions(orgId, 100).catch((err) => {
      txComplete = false;
      console.warn('Could not load complete transaction history:', err);
      pushToast(`Transaction ledger load incomplete: ${readableError(err)}`, 'error');
      return [] as FinancialTransaction[];
    });

    const [
      members,
      invitations,
      clientsPage,
      leadsPage,
      services,
      proposals,
      projectsPage,
      tasksPage,
      transactions,
      invoices,
      profitPolicies,
      settlements,
      documentsPage,
      aiMessages,
      aiProposals,
      engineeringRecords,
      qaPlans,
      qaBugs,
      experiments,
      learningPaths,
      worlds,
      conversations,
      notifications,
      auditLogsPage,
    ] = await Promise.all([
      safeLoad<OrgMember>('members', 'members', 100),
      safeLoad<OrgInvitation>('invitations', 'invitations', 100),
      safeLoadPage<Client>('clients', 'clients', 50),
      safeLoadPage<Lead>('leads', 'leads', 50),
      safeLoad<ServiceCatalogItem>('services', 'services'),
      safeLoad<Proposal>('proposals', 'proposals'),
      safeLoadPage<Project>('projects', 'projects', 50),
      safeLoadPage<Task>('tasks', 'tasks', 50),
      txPromise,
      safeLoad<Invoice>('invoices', 'invoices', 100),
      safeLoad<ProfitPolicy>('profitPolicies', 'profit policies'),
      safeLoad<Settlement>('settlements', 'settlements', 100),
      safeLoadPage<KnowledgeDocument>('documents', 'documents', 50),
      safeLoad<AIMessageRecord>('aiConversations', 'AI history'),
      safeLoad<AIProposal>('aiProposals', 'AI proposals'),
      safeLoad<EngineeringRecord>('engineeringRecords', 'engineering records'),
      safeLoad<QAPlan>('qaPlans', 'QA plans'),
      safeLoad<QABug>('qaBugs', 'QA bugs'),
      safeLoad<ResearchExperiment>('experiments', 'experiments'),
      safeLoad<LearningPath>('learningPaths', 'learning paths'),
      safeLoad<WorldSystem>('worlds', 'worlds'),
      safeLoad<Conversation>('conversations', 'conversations'),
      safeLoad<NotificationItem>('notifications', 'notifications'),
      safeLoadPage<AuditLog>('auditLogs', 'audit logs', 50),
    ]);

    cursorsRef.current = {
      clients: clientsPage.lastDoc,
      leads: leadsPage.lastDoc,
      projects: projectsPage.lastDoc,
      tasks: tasksPage.lastDoc,
      documents: documentsPage.lastDoc,
      auditLogs: auditLogsPage.lastDoc,
    };
    setPagination({
      clients: { hasMore: clientsPage.hasMore, loading: false },
      leads: { hasMore: leadsPage.hasMore, loading: false },
      projects: { hasMore: projectsPage.hasMore, loading: false },
      tasks: { hasMore: tasksPage.hasMore, loading: false },
      documents: { hasMore: documentsPage.hasMore, loading: false },
      auditLogs: { hasMore: auditLogsPage.hasMore, loading: false },
    });
    setTransactionsComplete(txComplete);

    const effectiveMembers = members.length > 0 ? members : [member];
    const effectiveConvs = conversations;
    if (effectiveConvs.length > 0) {
      setActiveConversationId(effectiveConvs[0].id);
    } else {
      setActiveConversationId('');
    }

    const sortedAudits = [...auditLogsPage.items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    // Strict isolation: never mix fake demo learningPaths or fake policies into cloud org state
    setState({
      organization: org,
      members: effectiveMembers,
      invitations,
      clients: clientsPage.items,
      leads: leadsPage.items,
      services,
      proposals,
      projects: projectsPage.items,
      tasks: tasksPage.items,
      transactions,
      invoices,
      profitPolicies,
      settlements,
      documents: documentsPage.items,
      aiMessages,
      aiProposals,
      engineeringRecords,
      qaPlans,
      qaBugs,
      experiments,
      datasets: createDemoState().datasets, // Static read-only NL2SQL sandbox sample datasets
      learningPaths,
      worlds,
      conversations: effectiveConvs,
      messages: [],
      notifications,
      auditLogs: sortedAudits,
    });
    setLanguageState(org.locale || 'en');
    setMode('cloud');
  }, [pushToast]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      const inviteParams = readPendingInviteParams();
      if (!fbUser) {
        if (inviteParams) {
          setPendingInvite({
            orgId: inviteParams.orgId,
            inviteId: inviteParams.inviteId,
            invitation: null,
            loading: false,
            accepting: false,
            valid: false,
          });
          setMode('signed_out');
          return;
        }
        setMode((prev) => (prev === 'demo_preview' ? 'demo_preview' : 'signed_out'));
        return;
      }

      if (inviteParams) {
        setMode('invite_review');
        setPendingInvite({
          orgId: inviteParams.orgId,
          inviteId: inviteParams.inviteId,
          invitation: null,
          loading: true,
          accepting: false,
          valid: false,
        });
        try {
          const inv = await fetchInvitationById(inviteParams.orgId, inviteParams.inviteId);
          const check = validateInvitationForUser(inv, fbUser.email, fbUser.emailVerified);
          setPendingInvite({
            orgId: inviteParams.orgId,
            inviteId: inviteParams.inviteId,
            invitation: inv,
            loading: false,
            accepting: false,
            valid: check.valid,
            error: check.error,
          });
        } catch (err) {
          setPendingInvite({
            orgId: inviteParams.orgId,
            inviteId: inviteParams.inviteId,
            invitation: null,
            loading: false,
            accepting: false,
            valid: false,
            error: readableError(err, 'Unable to retrieve this invitation. Verify you signed in with the invited Google account.'),
          });
        }
        return;
      }

      try {
        await loadWorkspaceForUser(fbUser);
      } catch (err) {
        const msg = readableError(err, 'Workspace initialization failed.');
        console.error('Failed to load workspace:', err);
        pushToast(msg, 'error');
        setMode('signed_out');
      }
    });
    return unsub;
  }, [loadWorkspaceForUser, pushToast]);

  // Real-time Team Workspace conversations listener in cloud mode
  useEffect(() => {
    if (mode !== 'cloud' || !user) return;
    const orgId = state.organization.id;
    const unsub = subscribeConversations(
      orgId,
      (conversations) => {
        setState((prev) => ({ ...prev, conversations }));
        setActiveConversationId((curr) =>
          curr && conversations.some((c) => c.id === curr) ? curr : conversations[0]?.id || ''
        );
      },
      (err) => {
        pushToast(`Channel sync error: ${err.message}`, 'error');
      }
    );
    return unsub;
  }, [mode, user, state.organization.id, pushToast]);

  // Real-time messages listener for the active conversation in cloud mode
  useEffect(() => {
    if (mode !== 'cloud' || !user || !activeConversationId) return;
    const orgId = state.organization.id;
    const unsub = subscribeMessages(
      orgId,
      activeConversationId,
      (cloudMsgs) => {
        setState((prev) => {
          const otherConvMsgs = prev.messages.filter((m) => m.conversationId !== activeConversationId);
          return { ...prev, messages: [...otherConvMsgs, ...cloudMsgs] };
        });
      },
      (err) => {
        pushToast(`Message sync error: ${err.message}`, 'error');
      }
    );
    return unsub;
  }, [mode, user, state.organization.id, activeConversationId, pushToast]);

  const currentUid = user?.uid || 'demo_owner';
  const currentMember = state.members.find((m) => m.userId === currentUid);
  const currentRole: Role = mode === 'demo_preview' ? 'owner' : currentMember?.role || 'member';
  const currentUserName = user?.displayName || currentMember?.displayName || 'Raka Pratama';
  const isDemoSession = mode === 'demo_preview';

  const pushLocalAudit = useCallback(
    (id: string, action: string, targetType: string, targetId: string, summary: string) => {
      const entry: AuditLog = {
        id,
        organizationId: state.organization.id,
        actorId: currentUid,
        actorName: currentUserName,
        action,
        targetType,
        targetId,
        summary,
        source: 'client_member',
        isDemo: isDemoSession,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        auditLogs: [entry, ...prev.auditLogs.filter((a) => a.id !== id)].slice(0, 100),
      }));
    },
    [state.organization.id, currentUid, currentUserName, isDemoSession]
  );

  const appendAudit = useCallback(
    async (action: string, targetType: string, targetId: string, summary: string) => {
      const entry: AuditLog = {
        id: makeId('log'),
        organizationId: state.organization.id,
        actorId: currentUid,
        actorName: currentUserName,
        action,
        targetType,
        targetId,
        summary,
        source: 'client_member',
        isDemo: isDemoSession,
        createdAt: new Date().toISOString(),
      };
      if (mode === 'cloud') {
        try {
          await createOrgDoc(state.organization.id, 'auditLogs', entry.id, { ...entry }, false);
        } catch (err) {
          console.error('Audit log write failed:', err);
          pushToast(`Activity log write failed for ${action}: ${readableError(err)}`, 'error');
          return;
        }
      }
      setState((prev) => ({
        ...prev,
        auditLogs: [entry, ...prev.auditLogs].slice(0, 100),
      }));
    },
    [state.organization.id, currentUid, currentUserName, isDemoSession, mode, pushToast]
  );

  const loadMore = useCallback(
    async (col: PaginatableCollection) => {
      if (mode !== 'cloud') return;
      const meta = pagination[col];
      if (!meta.hasMore || meta.loading) return;
      setPagination((prev) => ({ ...prev, [col]: { ...prev[col], loading: true } }));
      try {
        const sub = SUBCOLLECTION_MAP[col];
        const page = await loadOrgCollectionPage<Record<string, unknown>>(
          state.organization.id,
          sub,
          50,
          cursorsRef.current[col] || null
        );
        cursorsRef.current[col] = page.lastDoc;
        setState((prev) => {
          const existingList = prev[col] as unknown as Record<string, unknown>[];
          const merged = mergeUniqueByKey(existingList, page.items, 'id');
          if (col === 'auditLogs') {
            (merged as unknown as AuditLog[]).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          }
          return { ...prev, [col]: merged };
        });
        setPagination((prev) => ({ ...prev, [col]: { hasMore: page.hasMore, loading: false } }));
      } catch (err) {
        setPagination((prev) => ({ ...prev, [col]: { ...prev[col], loading: false } }));
        pushToast(`Failed to load more ${col}: ${readableError(err)}`, 'error');
      }
    },
    [mode, pagination, state.organization.id, pushToast]
  );

  const acceptPendingInvitation = useCallback(async (): Promise<ActionResult> => {
    if (!user || !pendingInvite) {
      return { ok: false, error: 'No active invitation to accept.' };
    }
    if (!pendingInvite.valid) {
      const error = pendingInvite.error || 'This invitation is not valid for acceptance.';
      pushToast(error, 'error');
      return { ok: false, error };
    }
    setPendingInvite((prev) => (prev ? { ...prev, accepting: true, error: undefined } : prev));
    try {
      const member = await acceptInvitationTx({
        orgId: pendingInvite.orgId,
        inviteId: pendingInvite.inviteId,
        user: {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || '',
          emailVerified: user.emailVerified,
          photoURL: user.photoURL,
        },
        auditId: makeId('log'),
      });
      clearPendingInviteStorage();
      setPendingInvite(null);
      await loadWorkspaceForUser(user);
      pushToast(`Joined organization as ${member.role}.`, 'success');
      return { ok: true };
    } catch (err) {
      const error = readableError(err, 'Failed to accept invitation.');
      setPendingInvite((prev) => (prev ? { ...prev, accepting: false, error } : prev));
      pushToast(error, 'error');
      return { ok: false, error };
    }
  }, [user, pendingInvite, loadWorkspaceForUser, pushToast]);

  const dismissPendingInvitation = useCallback(async (): Promise<void> => {
    clearPendingInviteStorage();
    setPendingInvite(null);
    if (user) {
      try {
        await loadWorkspaceForUser(user);
      } catch (err) {
        pushToast(readableError(err, 'Could not open your default workspace.'), 'error');
        setMode('signed_out');
      }
    } else {
      setMode('signed_out');
    }
  }, [user, loadWorkspaceForUser, pushToast]);

  const can = useCallback((permission: Permission) => hasPermission(currentRole, permission), [currentRole]);

  const signInGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      pushToast('Signed in with Google.', 'success');
    } catch (err) {
      pushToast(readableError(err, 'Google Sign-In failed.'), 'error');
    }
  };

  const logout = async () => {
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
      setState(createDemoState());
      setMode('signed_out');
    } catch (err) {
      pushToast(readableError(err, 'Sign out failed.'), 'error');
    }
  };

  const enterDemoPreview = () => {
    const demo = createDemoState();
    setState(demo);
    setActiveConversationId(demo.conversations[0]?.id || 'conv_general');
    setMode('demo_preview');
    setActiveModule('core');
  };

  const seedDemoToCloud = async () => {
    if (mode !== 'cloud' || !user) return;
    try {
      const demo = createDemoState();
      await seedDemoSubsetToFirestore(state.organization.id, user.uid, demo);
      const [clients, leads, projects, docs] = await Promise.all([
        loadOrgCollection<Client>(state.organization.id, 'clients'),
        loadOrgCollection<Lead>(state.organization.id, 'leads'),
        loadOrgCollection<Project>(state.organization.id, 'projects'),
        loadOrgCollection<KnowledgeDocument>(state.organization.id, 'knowledgeDocuments'),
      ]);
      setState((prev) => ({
        ...prev,
        organization: { ...prev.organization, demoSeeded: true },
        clients,
        leads,
        projects,
        documents: docs,
      }));
      pushToast('Demo sample records seeded to your Firestore workspace (marked DEMO).', 'success');
    } catch (err) {
      pushToast(`Failed to seed demo records: ${readableError(err)}`, 'error');
    }
  };

  // --- Shared Org & Member Mutators ---
  const updateOrganization = async (patch: Partial<NexusAppState['organization']>): Promise<ActionResult> => {
    if (!can('org:manage')) {
      const error = 'Your role cannot modify organization settings.';
      pushToast(error, 'error');
      return { ok: false, error };
    }
    const safePatch = {
      name: patch.name,
      tagline: patch.tagline,
      country: patch.country,
      website: patch.website,
      defaultCurrency: patch.defaultCurrency,
      locale: patch.locale,
    };
    if (mode === 'cloud') {
      try {
        await updateOrganizationProfileDoc(state.organization.id, safePatch);
      } catch (err) {
        const error = readableError(err, 'Failed to update organization.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({
      ...prev,
      organization: { ...prev.organization, ...patch, updatedAt: new Date().toISOString() },
    }));
    void appendAudit('org.updated', 'organization', state.organization.id, 'Updated organization profile.');
    pushToast('Organization profile updated.', 'success');
    return { ok: true };
  };

  const addMember = async (
    member: Omit<OrgMember, 'organizationId' | 'createdAt' | 'updatedAt' | 'isDemo'>,
    expiresInDays = 7
  ): Promise<ActionResult> => {
    if (!can('members:manage')) {
      const error = 'Your role cannot invite members.';
      pushToast(error, 'error');
      return { ok: false, error };
    }
    if (!isInvitableRole(member.role)) {
      const error = `Role "${member.role}" cannot be assigned through an invitation.`;
      pushToast(error, 'error');
      return { ok: false, error };
    }
    const clampedDays = Math.min(Math.max(Math.round(expiresInDays) || 7, 1), 90);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + clampedDays * 86400_000).toISOString();
    const inviteId = makeId('inv');
    const auditId = makeId('log');
    const invite: OrgInvitation = {
      id: inviteId,
      organizationId: state.organization.id,
      email: member.email.trim().toLowerCase(),
      displayName: member.displayName.trim(),
      jobTitle: member.jobTitle.trim() || 'Team Member',
      role: member.role,
      status: 'pending',
      invitedBy: currentUid,
      expiresAt,
      isDemo: isDemoSession,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    const inviteUrl =
      typeof window !== 'undefined'
        ? buildInvitationUrl(window.location.origin, state.organization.id, inviteId)
        : '';

    if (mode === 'cloud') {
      try {
        await createInvitationTx({
          invite,
          actorName: currentUserName,
          auditId,
        });
      } catch (err) {
        const error = readableError(err, 'Failed to create invitation.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
      pushLocalAudit(auditId, 'invitation.created', 'invitation', invite.id, `Issued invitation for ${invite.email} as ${invite.role}.`);
    } else {
      void appendAudit('invitation.created', 'invitation', invite.id, `Issued invitation for ${invite.email} as ${invite.role}.`);
    }
    setState((prev) => ({ ...prev, invitations: [invite, ...prev.invitations] }));
    pushToast(`Invitation created for ${invite.email}. Copy the invite link to share (email delivery not configured).`, 'success');
    return { ok: true, inviteUrl };
  };

  const revokeInvitation = async (inviteId: string): Promise<ActionResult> => {
    if (!can('members:manage')) {
      const error = 'Your role cannot revoke invitations.';
      pushToast(error, 'error');
      return { ok: false, error };
    }
    const target = state.invitations.find((inv) => inv.id === inviteId);
    const auditId = makeId('log');
    if (mode === 'cloud') {
      try {
        await revokeInvitationTx({
          orgId: state.organization.id,
          inviteId,
          actorUid: currentUid,
          actorName: currentUserName,
          auditId,
        });
      } catch (err) {
        const error = readableError(err, 'Failed to revoke invitation.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
      pushLocalAudit(auditId, 'invitation.revoked', 'invitation', inviteId, `Revoked pending invitation for ${target?.email || inviteId}.`);
    } else {
      void appendAudit('invitation.revoked', 'invitation', inviteId, `Revoked pending invitation for ${target?.email || inviteId}.`);
    }
    setState((prev) => ({
      ...prev,
      invitations: prev.invitations.map((inv) =>
        inv.id === inviteId ? { ...inv, status: 'revoked', updatedAt: new Date().toISOString() } : inv
      ),
    }));
    pushToast('Invitation revoked.', 'success');
    return { ok: true };
  };

  const updateMemberRole = async (userId: string, role: Role): Promise<ActionResult> => {
    if (!can('members:manage')) {
      const error = 'Your role cannot manage member roles.';
      pushToast(error, 'error');
      return { ok: false, error };
    }
    const target = state.members.find((m) => m.userId === userId);
    if (!target) return { ok: false, error: 'Member not found.' };
    if (userId === currentUid && mode === 'cloud') {
      const error = 'Members cannot modify their own role.';
      pushToast(error, 'error');
      return { ok: false, error };
    }
    if (target.role === 'owner' && role !== 'owner') {
      const error = 'The organization owner cannot be demoted.';
      pushToast(error, 'error');
      return { ok: false, error };
    }
    if (role === 'owner' && currentRole !== 'owner') {
      const error = 'Only the organization owner can assign ownership.';
      pushToast(error, 'error');
      return { ok: false, error };
    }
    const auditId = makeId('log');
    if (mode === 'cloud') {
      try {
        await updateMemberRoleTx({
          orgId: state.organization.id,
          targetUserId: userId,
          nextRole: role,
          actorUid: currentUid,
          actorName: currentUserName,
          auditId,
        });
      } catch (err) {
        const error = readableError(err, 'Failed to update member role.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
      pushLocalAudit(auditId, 'member.role_updated', 'member', userId, `Changed role for ${target.displayName} from ${target.role} to ${role}.`);
    } else {
      void appendAudit('member.role_updated', 'member', userId, `Changed role for ${target.displayName} from ${target.role} to ${role}.`);
    }
    setState((prev) => ({
      ...prev,
      members: prev.members.map((m) =>
        m.userId === userId ? { ...m, role, updatedAt: new Date().toISOString() } : m
      ),
    }));
    pushToast('Member role updated.', 'success');
    return { ok: true };
  };

  const markAllNotificationsRead = async () => {
    const unread = state.notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    if (mode === 'cloud') {
      try {
        await Promise.all(
          unread.map((n) => updateOrgDoc(state.organization.id, 'notifications', n.id, { read: true }))
        );
      } catch (err) {
        pushToast(`Failed to mark notifications read: ${readableError(err)}`, 'error');
        return;
      }
    }
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  // --- CRM Actions ---
  const addLead = async (
    input: Omit<Lead, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>
  ): Promise<ActionResult> => {
    const now = new Date().toISOString();
    const lead: Lead = {
      ...input,
      id: makeId('lead'),
      organizationId: state.organization.id,
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: now,
      updatedAt: now,
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'leads', lead.id, { ...lead });
      } catch (err) {
        const error = readableError(err, 'Failed to save lead.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({ ...prev, leads: [lead, ...prev.leads] }));
    void appendAudit('lead.created', 'lead', lead.id, `Created lead "${lead.title}".`);
    pushToast(`Lead "${lead.title}" saved.`, 'success');
    return { ok: true };
  };

  const updateLeadStage = async (leadId: string, stage: LeadStage): Promise<ActionResult> => {
    if (mode === 'cloud') {
      try {
        await updateOrgDoc(state.organization.id, 'leads', leadId, { stage });
      } catch (err) {
        const error = readableError(err, 'Failed to update lead stage.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({
      ...prev,
      leads: prev.leads.map((l) => (l.id === leadId ? { ...l, stage, updatedAt: new Date().toISOString() } : l)),
    }));
    void appendAudit('lead.stage_changed', 'lead', leadId, `Moved lead to ${stage}.`);
    return { ok: true };
  };

  const addClient = async (
    input: Omit<Client, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>
  ): Promise<Client | null> => {
    const now = new Date().toISOString();
    const client: Client = {
      ...input,
      id: makeId('cli'),
      organizationId: state.organization.id,
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: now,
      updatedAt: now,
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'clients', client.id, { ...client });
      } catch (err) {
        pushToast(`Failed to save client: ${readableError(err)}`, 'error');
        return null;
      }
    }
    setState((prev) => ({ ...prev, clients: [client, ...prev.clients] }));
    void appendAudit('client.created', 'client', client.id, `Created client "${client.companyName}".`);
    pushToast(`Client "${client.companyName}" saved.`, 'success');
    return client;
  };

  const convertLeadToClient = async (leadId: string): Promise<Client | null> => {
    const lead = state.leads.find((l) => l.id === leadId);
    if (!lead) return null;

    if (lead.convertedClientId) {
      const existing = state.clients.find((c) => c.id === lead.convertedClientId);
      if (existing) {
        pushToast('This lead is already linked to a client record.', 'info');
        return existing;
      }
    }

    const matchByName = state.clients.find(
      (c) => c.companyName.trim().toLowerCase() === lead.companyName.trim().toLowerCase()
    );

    if (mode === 'cloud') {
      const auditId = makeId('log');
      try {
        const client = await convertLeadToClientTx({
          orgId: state.organization.id,
          leadId,
          newClientId: makeId('cli'),
          actorUid: currentUid,
          actorName: currentUserName,
          existingClientId: matchByName?.id,
          auditId,
        });
        const now = new Date().toISOString();
        setState((prev) => ({
          ...prev,
          clients: prev.clients.some((c) => c.id === client.id) ? prev.clients : [client, ...prev.clients],
          leads: prev.leads.map((l) =>
            l.id === leadId ? { ...l, stage: 'won', convertedClientId: client.id, updatedAt: now } : l
          ),
        }));
        pushLocalAudit(auditId, 'lead.converted', 'client', client.id, `Converted lead "${lead.title}" to client "${client.companyName}".`);
        pushToast(`Lead converted to client "${client.companyName}".`, 'success');
        return client;
      } catch (err) {
        pushToast(`Lead conversion failed: ${readableError(err)}`, 'error');
        return null;
      }
    }

    const targetClient =
      matchByName ||
      (await addClient({
        companyName: lead.companyName,
        contactName: lead.contactName,
        email: lead.email,
        country: lead.country,
        industry: 'Technology',
        currency: lead.currency,
        status: 'active',
        sourceLeadId: lead.id,
        notes: lead.notes,
      }));
    if (!targetClient) return null;

    setState((prev) => ({
      ...prev,
      leads: prev.leads.map((l) =>
        l.id === leadId
          ? { ...l, stage: 'won', convertedClientId: targetClient.id, updatedAt: new Date().toISOString() }
          : l
      ),
    }));
    void appendAudit('lead.converted', 'client', targetClient.id, `Converted lead "${lead.title}" to client "${targetClient.companyName}".`);
    return targetClient;
  };

  const addService = async (
    input: Omit<ServiceCatalogItem, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>
  ): Promise<ActionResult> => {
    const now = new Date().toISOString();
    const item: ServiceCatalogItem = {
      ...input,
      id: makeId('srv'),
      organizationId: state.organization.id,
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: now,
      updatedAt: now,
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'services', item.id, { ...item });
      } catch (err) {
        const error = readableError(err, 'Failed to save service.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({ ...prev, services: [item, ...prev.services] }));
    void appendAudit('service.created', 'service', item.id, `Added service "${item.name}".`);
    pushToast(`Service "${item.name}" saved.`, 'success');
    return { ok: true };
  };

  const addProposal = async (
    input: Omit<Proposal, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>
  ): Promise<ActionResult> => {
    const now = new Date().toISOString();
    const item: Proposal = {
      ...input,
      id: makeId('prop'),
      organizationId: state.organization.id,
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: now,
      updatedAt: now,
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'proposals', item.id, { ...item });
      } catch (err) {
        const error = readableError(err, 'Failed to save proposal.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({ ...prev, proposals: [item, ...prev.proposals] }));
    void appendAudit('proposal.created', 'proposal', item.id, `Drafted proposal "${item.title}".`);
    pushToast(`Proposal "${item.title}" created.`, 'success');
    return { ok: true };
  };

  const updateProposalStatus = async (proposalId: string, status: Proposal['status']): Promise<ActionResult> => {
    if (mode === 'cloud') {
      try {
        await updateOrgDoc(state.organization.id, 'proposals', proposalId, { status });
      } catch (err) {
        const error = readableError(err, 'Failed to update proposal status.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({
      ...prev,
      proposals: prev.proposals.map((p) =>
        p.id === proposalId ? { ...p, status, updatedAt: new Date().toISOString() } : p
      ),
    }));
    void appendAudit('proposal.updated', 'proposal', proposalId, `Proposal marked ${status}.`);
    return { ok: true };
  };

  // --- Projects ---
  const addProject = async (
    input: Omit<Project, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>
  ): Promise<Project | null> => {
    const now = new Date().toISOString();
    const prj: Project = {
      ...input,
      id: makeId('prj'),
      organizationId: state.organization.id,
      milestones: input.milestones || [],
      revisions: input.revisions || [],
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: now,
      updatedAt: now,
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'projects', prj.id, { ...prj });
      } catch (err) {
        pushToast(`Failed to create project: ${readableError(err)}`, 'error');
        return null;
      }
    }
    setState((prev) => ({ ...prev, projects: [prj, ...prev.projects] }));
    void appendAudit('project.created', 'project', prj.id, `Created project "${prj.name}".`);
    pushToast(`Project "${prj.name}" launched.`, 'success');
    return prj;
  };

  const updateProjectStatus = async (projectId: string, status: Project['status']): Promise<ActionResult> => {
    if (mode === 'cloud') {
      try {
        await updateOrgDoc(state.organization.id, 'projects', projectId, { status });
      } catch (err) {
        const error = readableError(err, 'Failed to update project status.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId ? { ...p, status, updatedAt: new Date().toISOString() } : p
      ),
    }));
    void appendAudit('project.status_changed', 'project', projectId, `Project moved to ${status}.`);
    return { ok: true };
  };

  const toggleMilestone = async (projectId: string, milestoneId: string): Promise<ActionResult> => {
    const project = state.projects.find((p) => p.id === projectId);
    if (!project) return { ok: false, error: 'Project not found.' };
    const milestones = (project.milestones || []).map((m) =>
      m.id === milestoneId ? { ...m, completed: !m.completed } : m
    );
    const done = milestones.filter((m) => m.completed).length;
    const progress = milestones.length ? Math.round((done / milestones.length) * 100) : project.progress;
    if (mode === 'cloud') {
      try {
        await updateOrgDoc(state.organization.id, 'projects', projectId, { milestones, progress });
      } catch (err) {
        const error = readableError(err, 'Failed to update milestone.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId ? { ...p, milestones, progress, updatedAt: new Date().toISOString() } : p
      ),
    }));
    return { ok: true };
  };

  const addTask = async (
    input: Omit<Task, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>
  ): Promise<ActionResult> => {
    const now = new Date().toISOString();
    const task: Task = {
      ...input,
      id: makeId('tsk'),
      organizationId: state.organization.id,
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: now,
      updatedAt: now,
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'tasks', task.id, { ...task });
      } catch (err) {
        const error = readableError(err, 'Failed to save task.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
    void appendAudit('task.created', 'task', task.id, `Created task "${task.title}".`);
    pushToast(`Task "${task.title}" saved.`, 'success');
    return { ok: true };
  };

  const updateTaskStatus = async (taskId: string, status: Task['status']): Promise<ActionResult> => {
    if (mode === 'cloud') {
      try {
        await updateOrgDoc(state.organization.id, 'tasks', taskId, { status });
      } catch (err) {
        const error = readableError(err, 'Failed to update task status.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, status, updatedAt: new Date().toISOString() } : t
      ),
    }));
    return { ok: true };
  };

  // --- Finance ---
  const recordTransaction = async (
    input: Omit<FinancialTransaction, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'status' | 'isDemo'>
  ): Promise<ActionResult> => {
    let baseAmountMinor: number;
    try {
      baseAmountMinor = convertMinorWithFx(
        input.amountMinor,
        input.fxRateToBase,
        input.currency,
        state.organization.defaultCurrency
      );
    } catch (err) {
      const error = readableError(err, 'Invalid FX conversion.');
      pushToast(error, 'error');
      return { ok: false, error };
    }

    const tx: FinancialTransaction = {
      ...input,
      baseAmountMinor,
      id: makeId('tx'),
      organizationId: state.organization.id,
      status: 'posted',
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: new Date().toISOString(),
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'transactions', tx.id, { ...tx }, false);
      } catch (err) {
        const error = readableError(err, 'Failed to post transaction.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({ ...prev, transactions: [tx, ...prev.transactions] }));
    void appendAudit('transaction.posted', 'transaction', tx.id, `Posted ${tx.type}: ${tx.description}.`);
    pushToast('Transaction posted to ledger.', 'success');
    return { ok: true };
  };

  const reverseTransaction = async (txId: string, reason: string): Promise<ActionResult> => {
    const orig = state.transactions.find((t) => t.id === txId);
    if (!orig) return { ok: false, error: 'Transaction not found.' };
    if (orig.type === 'reversal') {
      const error = 'A reversal entry cannot itself be reversed.';
      pushToast(error, 'error');
      return { ok: false, error };
    }
    if (orig.status === 'reversed') {
      const error = 'This transaction has already been reversed.';
      pushToast(error, 'error');
      return { ok: false, error };
    }

    if (mode === 'cloud') {
      const auditId = makeId('log');
      try {
        const rev = await reverseTransactionTx({
          orgId: state.organization.id,
          txId,
          reason,
          actorUid: currentUid,
          actorName: currentUserName,
          auditId,
        });
        setState((prev) => ({
          ...prev,
          transactions: [
            rev,
            ...prev.transactions.map((t) => (t.id === txId ? { ...t, status: 'reversed' as const } : t)),
          ],
        }));
        pushLocalAudit(auditId, 'transaction.reversed', 'transaction', txId, `Reversed ${orig.type} entry ${txId} via ${rev.id}.`);
        pushToast(`Original ${orig.type} marked reversed and offsetting entry posted.`, 'success');
        return { ok: true };
      } catch (err) {
        const error = readableError(err, 'Failed to reverse transaction.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }

    const rev: FinancialTransaction = {
      id: `rev_${orig.id}`,
      organizationId: state.organization.id,
      type: 'reversal',
      amountMinor: -orig.amountMinor,
      currency: orig.currency,
      fxRateToBase: orig.fxRateToBase,
      baseAmountMinor: -orig.baseAmountMinor,
      description: `REVERSAL of ${orig.id}: ${reason || orig.description}`,
      category: 'Reversal Entry',
      projectId: orig.projectId,
      reversesTransactionId: orig.id,
      reversesTransactionType: orig.type,
      date: new Date().toISOString().slice(0, 10),
      status: 'posted',
      isDemo: isDemoSession,
      createdBy: currentUid,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      transactions: [
        rev,
        ...prev.transactions.map((t) => (t.id === txId ? { ...t, status: 'reversed' as const } : t)),
      ],
    }));
    void appendAudit('transaction.reversed', 'transaction', txId, `Created reversal ${rev.id} for ${txId}.`);
    pushToast(`Original ${orig.type} marked reversed and offsetting entry posted.`, 'success');
    return { ok: true };
  };

  const createInvoice = async (
    input: Omit<Invoice, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>
  ): Promise<ActionResult> => {
    const now = new Date().toISOString();
    const inv: Invoice = {
      ...input,
      id: makeId('inv'),
      organizationId: state.organization.id,
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: now,
      updatedAt: now,
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'invoices', inv.id, { ...inv });
      } catch (err) {
        const error = readableError(err, 'Failed to create invoice.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({ ...prev, invoices: [inv, ...prev.invoices] }));
    void appendAudit('invoice.created', 'invoice', inv.id, `Issued invoice ${inv.invoiceNumber}.`);
    pushToast(`Invoice ${inv.invoiceNumber} saved.`, 'success');
    return { ok: true };
  };

  const markInvoicePaid = async (invoiceId: string): Promise<ActionResult> => {
    const inv = state.invoices.find((i) => i.id === invoiceId);
    if (!inv) return { ok: false, error: 'Invoice not found.' };
    if (inv.status === 'paid') {
      const error = 'Invoice is already paid.';
      pushToast(error, 'info');
      return { ok: false, error };
    }

    if (mode === 'cloud') {
      const auditId = makeId('log');
      try {
        const { invoice, transaction } = await markInvoicePaidTx({
          orgId: state.organization.id,
          invoiceId,
          baseCurrency: state.organization.defaultCurrency,
          actorUid: currentUid,
          actorName: currentUserName,
          auditId,
        });
        setState((prev) => ({
          ...prev,
          invoices: prev.invoices.map((i) => (i.id === invoiceId ? invoice : i)),
          transactions: [transaction, ...prev.transactions],
        }));
        pushLocalAudit(auditId, 'invoice.paid', 'invoice', invoiceId, `Marked ${inv.invoiceNumber} paid and posted income transaction ${transaction.id}.`);
        pushToast(`Invoice ${inv.invoiceNumber} marked paid & posted to ledger.`, 'success');
        return { ok: true };
      } catch (err) {
        const error = readableError(err, 'Failed to mark invoice paid.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }

    const paidDate = new Date().toISOString().slice(0, 10);
    let baseAmountMinor: number;
    try {
      baseAmountMinor = convertMinorWithFx(
        inv.amountMinor,
        inv.fxRateToBase,
        inv.currency,
        state.organization.defaultCurrency
      );
    } catch (err) {
      const error = readableError(err, 'Invalid FX conversion for invoice.');
      pushToast(error, 'error');
      return { ok: false, error };
    }

    const txId = `tx_inv_${inv.id}`;
    if (state.transactions.some((t) => t.id === txId)) {
      return { ok: false, error: 'Payment transaction already exists.' };
    }

    const incomeTx: FinancialTransaction = {
      id: txId,
      organizationId: state.organization.id,
      type: 'income',
      amountMinor: inv.amountMinor,
      currency: inv.currency,
      fxRateToBase: inv.fxRateToBase,
      baseAmountMinor,
      description: `Payment received for ${inv.invoiceNumber}`,
      category: 'Client Revenue',
      projectId: inv.projectId,
      invoiceId: inv.id,
      date: paidDate,
      status: 'posted',
      isDemo: isDemoSession,
      createdBy: currentUid,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) =>
        i.id === invoiceId ? { ...i, status: 'paid', paidAt: paidDate, updatedAt: new Date().toISOString() } : i
      ),
      transactions: [incomeTx, ...prev.transactions],
    }));
    void appendAudit('invoice.paid', 'invoice', invoiceId, `Marked ${inv.invoiceNumber} paid and posted income transaction.`);
    pushToast(`Invoice ${inv.invoiceNumber} marked paid & posted to ledger.`, 'success');
    return { ok: true };
  };

  const runSettlement = async (policyId: string, period: string): Promise<ActionResult> => {
    if (mode === 'cloud') {
      const error =
        'Live final settlement execution is disabled until a trusted server-side Firebase Admin SDK environment is configured (Starter Tier lacks Admin IAM). Use the read-only period projection preview below.';
      pushToast(error, 'error');
      return { ok: false, error };
    }

    const policy = state.profitPolicies.find((p) => p.id === policyId);
    if (!policy) return { ok: false, error: 'Policy not found.' };

    try {
      const settlement = buildPeriodSettlementPreview({
        orgId: state.organization.id,
        policy,
        period,
        allTransactions: state.transactions,
        actorUid: currentUid,
        isDemo: true,
      });
      const duplicate = state.settlements.find(
        (s) => s.id === settlement.id || (s.policyId === policyId && s.period === period)
      );
      if (duplicate) {
        return { ok: false, error: `Period ${period} has already been settled for this DEMO policy.` };
      }
      setState((prev) => ({ ...prev, settlements: [settlement, ...prev.settlements] }));
      void appendAudit(
        'settlement.demo_calculated',
        'settlement',
        settlement.id,
        `Calculated DEMO settlement preview for period ${period} (${settlement.calculationSnapshot?.transactionCount ?? 0} tx).`
      );
      pushToast(`DEMO settlement calculated for ${period}.`, 'success');
      return { ok: true };
    } catch (err) {
      const error = readableError(err, 'Settlement calculation error.');
      pushToast(error, 'error');
      return { ok: false, error };
    }
  };

  // --- AI Council ---
  const queueAIProposal = async (
    input: Omit<AIProposal, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'status' | 'isDemo'>
  ): Promise<ActionResult> => {
    const now = new Date().toISOString();
    const prop: AIProposal = {
      ...input,
      id: makeId('aip'),
      organizationId: state.organization.id,
      status: 'pending',
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: now,
      updatedAt: now,
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'aiProposals', prop.id, { ...prop });
      } catch (err) {
        const error = readableError(err, 'Failed to queue AI proposal.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({ ...prev, aiProposals: [prop, ...prev.aiProposals] }));
    void appendAudit('ai_proposal.created', 'aiProposal', prop.id, `Queued AI proposal "${prop.title}".`);
    pushToast('Proposal queued for human review.', 'success');
    return { ok: true };
  };

  const reviewAIProposal = async (proposalId: string, decision: 'approved' | 'rejected'): Promise<ActionResult> => {
    if (!can('ai:approve')) {
      const error = 'Your role is not authorized to approve AI proposals.';
      pushToast(error, 'error');
      return { ok: false, error };
    }
    const existing = state.aiProposals.find((p) => p.id === proposalId);
    if (!existing || existing.status !== 'pending') {
      const error = 'Only pending proposals can be reviewed.';
      pushToast(error, 'error');
      return { ok: false, error };
    }

    if (mode === 'cloud') {
      const auditId = makeId('log');
      try {
        const reviewedAt = await reviewAIProposalTx({
          orgId: state.organization.id,
          proposalId,
          decision,
          reviewerName: currentUserName,
          reviewerUid: currentUid,
          auditId,
        });
        setState((prev) => ({
          ...prev,
          aiProposals: prev.aiProposals.map((p) =>
            p.id === proposalId
              ? { ...p, status: decision, reviewedBy: currentUserName, reviewedByUid: currentUid, reviewedAt, updatedAt: reviewedAt }
              : p
          ),
        }));
        pushLocalAudit(auditId, `ai_proposal.${decision}`, 'aiProposal', proposalId, `${decision === 'approved' ? 'Approved' : 'Rejected'} AI proposal "${existing.title}" (no automatic execution performed).`);
        pushToast(`Proposal ${decision}. Review recorded (manual execution required).`, 'success');
        return { ok: true };
      } catch (err) {
        const error = readableError(err, 'Failed to record proposal review.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }

    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      aiProposals: prev.aiProposals.map((p) =>
        p.id === proposalId
          ? { ...p, status: decision, reviewedBy: currentUserName, reviewedByUid: currentUid, reviewedAt: now, updatedAt: now }
          : p
      ),
    }));
    void appendAudit(
      `ai_proposal.${decision}`,
      'aiProposal',
      proposalId,
      `${decision === 'approved' ? 'Approved' : 'Rejected'} AI proposal "${existing.title}" (no automatic execution performed).`
    );
    pushToast(`Proposal ${decision}. Review recorded (manual execution required).`, 'success');
    return { ok: true };
  };

  const addAIMessage = async (msg: AIMessageRecord): Promise<ActionResult> => {
    const record: AIMessageRecord = {
      ...msg,
      organizationId: state.organization.id,
      createdBy: currentUid,
      isDemo: isDemoSession,
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'aiConversations', record.id, { ...record }, false);
      } catch (err) {
        const error = readableError(err, 'Failed to persist AI consultation history.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({ ...prev, aiMessages: [record, ...prev.aiMessages] }));
    return { ok: true };
  };

  // --- Knowledge Base ---
  const saveDocument = async (input: {
    id?: string;
    title: string;
    category: KnowledgeDocument['category'];
    tags: string[];
    summary: string;
    content: string;
    revisionSummary: string;
  }): Promise<ActionResult> => {
    const now = new Date().toISOString();
    if (input.id) {
      const existing = state.documents.find((d) => d.id === input.id);
      if (!existing) return { ok: false, error: 'Document not found.' };
      const nextVer = existing.version + 1;
      const versions = [
        { version: nextVer, summary: input.revisionSummary || 'Updated document', content: input.content, updatedBy: currentUserName, updatedAt: now },
        ...(existing.versions || []),
      ];
      if (mode === 'cloud') {
        try {
          await updateOrgDoc(state.organization.id, 'knowledgeDocuments', input.id, {
            title: input.title,
            category: input.category,
            tags: input.tags,
            summary: input.summary,
            content: input.content,
            version: nextVer,
            versions,
          });
        } catch (err) {
          const error = readableError(err, 'Failed to update document.');
          pushToast(error, 'error');
          return { ok: false, error };
        }
      }
      setState((prev) => ({
        ...prev,
        documents: prev.documents.map((d) =>
          d.id === input.id
            ? { ...d, title: input.title, category: input.category, tags: input.tags, summary: input.summary, content: input.content, version: nextVer, versions, updatedAt: now }
            : d
        ),
      }));
      void appendAudit('document.updated', 'knowledgeDocument', input.id, `Updated "${input.title}" to v${nextVer}.`);
      pushToast(`Saved document v${nextVer}.`, 'success');
      return { ok: true };
    }

    const docItem: KnowledgeDocument = {
      id: makeId('doc'),
      organizationId: state.organization.id,
      title: input.title,
      category: input.category,
      tags: input.tags,
      summary: input.summary,
      content: input.content,
      version: 1,
      versions: [
        { version: 1, summary: input.revisionSummary || 'Initial draft', content: input.content, updatedBy: currentUserName, updatedAt: now },
      ],
      isDemo: isDemoSession,
      createdBy: currentUid,
      createdAt: now,
      updatedAt: now,
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'knowledgeDocuments', docItem.id, { ...docItem });
      } catch (err) {
        const error = readableError(err, 'Failed to create document.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({ ...prev, documents: [docItem, ...prev.documents] }));
    void appendAudit('document.created', 'knowledgeDocument', docItem.id, `Created document "${docItem.title}".`);
    pushToast('Document created.', 'success');
    return { ok: true };
  };

  // --- Engineering ---
  const addEngineeringRecord = async (
    input: Omit<EngineeringRecord, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>
  ): Promise<ActionResult> => {
    const now = new Date().toISOString();
    const rec: EngineeringRecord = {
      ...input,
      id: makeId('eng'),
      organizationId: state.organization.id,
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: now,
      updatedAt: now,
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'engineeringRecords', rec.id, { ...rec });
      } catch (err) {
        const error = readableError(err, 'Failed to save engineering record.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({ ...prev, engineeringRecords: [rec, ...prev.engineeringRecords] }));
    pushToast('Engineering record saved.', 'success');
    return { ok: true };
  };

  // --- QA ---
  const addQAPlan = async (
    input: Omit<QAPlan, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>
  ): Promise<ActionResult> => {
    const now = new Date().toISOString();
    const plan: QAPlan = {
      ...input,
      id: makeId('qap'),
      organizationId: state.organization.id,
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: now,
      updatedAt: now,
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'qaPlans', plan.id, { ...plan });
      } catch (err) {
        const error = readableError(err, 'Failed to create QA plan.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({ ...prev, qaPlans: [plan, ...prev.qaPlans] }));
    pushToast('Test plan created.', 'success');
    return { ok: true };
  };

  const addTestCasesToPlan = async (planId: string, cases: QAPlan['testCases']): Promise<ActionResult> => {
    const plan = state.qaPlans.find((p) => p.id === planId);
    if (!plan) return { ok: false, error: 'Test plan not found.' };
    const nextCases = [...plan.testCases, ...cases];
    if (mode === 'cloud') {
      try {
        await updateOrgDoc(state.organization.id, 'qaPlans', planId, { testCases: nextCases });
      } catch (err) {
        const error = readableError(err, 'Failed to save test cases.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({
      ...prev,
      qaPlans: prev.qaPlans.map((p) =>
        p.id === planId ? { ...p, testCases: nextCases, updatedAt: new Date().toISOString() } : p
      ),
    }));
    return { ok: true };
  };

  const updateTestCaseStatus = async (
    planId: string,
    caseId: string,
    status: QAPlan['testCases'][number]['status']
  ): Promise<ActionResult> => {
    const plan = state.qaPlans.find((p) => p.id === planId);
    if (!plan) return { ok: false, error: 'Test plan not found.' };
    const now = new Date().toISOString();
    const nextCases = plan.testCases.map((tc) =>
      tc.id === caseId ? { ...tc, status, executedBy: currentUserName, executedAt: now } : tc
    );
    if (mode === 'cloud') {
      try {
        await updateOrgDoc(state.organization.id, 'qaPlans', planId, { testCases: nextCases });
      } catch (err) {
        const error = readableError(err, 'Failed to update test execution.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({
      ...prev,
      qaPlans: prev.qaPlans.map((p) => (p.id === planId ? { ...p, testCases: nextCases, updatedAt: now } : p)),
    }));
    return { ok: true };
  };

  const addBug = async (
    input: Omit<QABug, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>
  ): Promise<ActionResult> => {
    const now = new Date().toISOString();
    const bug: QABug = {
      ...input,
      id: makeId('bug'),
      organizationId: state.organization.id,
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: now,
      updatedAt: now,
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'qaBugs', bug.id, { ...bug });
      } catch (err) {
        const error = readableError(err, 'Failed to save bug report.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({ ...prev, qaBugs: [bug, ...prev.qaBugs] }));
    void appendAudit('qa_bug.reported', 'qaBug', bug.id, `Reported ${bug.severity} bug "${bug.title}".`);
    pushToast('Bug report saved.', 'success');
    return { ok: true };
  };

  const updateBugStatus = async (bugId: string, status: QABug['status']): Promise<ActionResult> => {
    if (mode === 'cloud') {
      try {
        await updateOrgDoc(state.organization.id, 'qaBugs', bugId, { status });
      } catch (err) {
        const error = readableError(err, 'Failed to update bug status.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({
      ...prev,
      qaBugs: prev.qaBugs.map((b) =>
        b.id === bugId ? { ...b, status, updatedAt: new Date().toISOString() } : b
      ),
    }));
    return { ok: true };
  };

  // --- Research ---
  const addExperiment = async (
    input: Omit<ResearchExperiment, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'isDemo'>
  ): Promise<ActionResult> => {
    const exp: ResearchExperiment = {
      ...input,
      id: makeId('exp'),
      organizationId: state.organization.id,
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: new Date().toISOString(),
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'experiments', exp.id, { ...exp }, false);
      } catch (err) {
        const error = readableError(err, 'Failed to save experiment.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({ ...prev, experiments: [exp, ...prev.experiments] }));
    pushToast('Experiment saved to registry.', 'success');
    return { ok: true };
  };

  // --- Learning ---
  const toggleLessonComplete = async (pathId: string, lessonId: string): Promise<ActionResult> => {
    const lp = state.learningPaths.find((p) => p.id === pathId);
    if (!lp) return { ok: false, error: 'Learning path not found.' };
    const lessons = lp.lessons.map((l) => (l.id === lessonId ? { ...l, completed: !l.completed } : l));
    if (mode === 'cloud') {
      try {
        await updateOrgDoc(state.organization.id, 'learningPaths', pathId, { lessons });
      } catch (err) {
        const error = readableError(err, 'Failed to save lesson progress.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({
      ...prev,
      learningPaths: prev.learningPaths.map((p) => (p.id === pathId ? { ...p, lessons } : p)),
    }));
    return { ok: true };
  };

  const recordQuizAttempt = async (pathId: string, score: number, total: number): Promise<ActionResult> => {
    const lp = state.learningPaths.find((p) => p.id === pathId);
    if (!lp) return { ok: false, error: 'Learning path not found.' };
    const quizAttempts = [{ score, total, attemptedAt: new Date().toISOString() }, ...lp.quizAttempts];
    if (mode === 'cloud') {
      try {
        await updateOrgDoc(state.organization.id, 'learningPaths', pathId, { quizAttempts });
      } catch (err) {
        const error = readableError(err, 'Failed to save quiz attempt.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({
      ...prev,
      learningPaths: prev.learningPaths.map((p) => (p.id === pathId ? { ...p, quizAttempts } : p)),
    }));
    pushToast(`Quiz saved: ${score}/${total}.`, 'success');
    return { ok: true };
  };

  const addLearningPath = async (
    input: Omit<LearningPath, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'isDemo'>
  ): Promise<ActionResult> => {
    const lp: LearningPath = {
      ...input,
      id: makeId('lp'),
      organizationId: state.organization.id,
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: new Date().toISOString(),
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'learningPaths', lp.id, { ...lp });
      } catch (err) {
        const error = readableError(err, 'Failed to save learning path.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({ ...prev, learningPaths: [lp, ...prev.learningPaths] }));
    pushToast('Learning path created.', 'success');
    return { ok: true };
  };

  // --- World Logic ---
  const addWorld = async (
    input: Omit<WorldSystem, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>
  ): Promise<ActionResult> => {
    const now = new Date().toISOString();
    const w: WorldSystem = {
      ...input,
      id: makeId('world'),
      organizationId: state.organization.id,
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: now,
      updatedAt: now,
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'worlds', w.id, { ...w });
      } catch (err) {
        const error = readableError(err, 'Failed to create world.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({ ...prev, worlds: [w, ...prev.worlds] }));
    pushToast(`World "${w.name}" created.`, 'success');
    return { ok: true };
  };

  const updateWorld = async (
    worldId: string,
    updater: (w: WorldSystem) => WorldSystem
  ): Promise<ActionResult> => {
    const current = state.worlds.find((w) => w.id === worldId);
    if (!current) return { ok: false, error: 'World not found.' };
    const updated = { ...updater(current), updatedAt: new Date().toISOString() };
    if (mode === 'cloud') {
      try {
        await updateOrgDoc(state.organization.id, 'worlds', worldId, {
          name: updated.name,
          genre: updated.genre,
          description: updated.description,
          axioms: updated.axioms,
          resources: updated.resources,
          abilities: updated.abilities,
          simulations: updated.simulations,
        });
      } catch (err) {
        const error = readableError(err, 'Failed to save world update.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({
      ...prev,
      worlds: prev.worlds.map((w) => (w.id === worldId ? updated : w)),
    }));
    return { ok: true };
  };

  // --- Team Workspace ---
  const addConversation = async (
    name: string,
    type: Conversation['type'],
    projectId?: string
  ): Promise<ActionResult> => {
    const now = new Date().toISOString();
    const conv: Conversation = {
      id: makeId('conv'),
      organizationId: state.organization.id,
      name: name.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'channel',
      type,
      ...(projectId ? { projectId } : {}),
      isDemo: isDemoSession,
      createdBy: currentUid,
      createdAt: now,
      updatedAt: now,
    };
    if (mode === 'cloud') {
      try {
        await createOrgDoc(state.organization.id, 'conversations', conv.id, { ...conv });
      } catch (err) {
        const error = readableError(err, 'Failed to create channel.');
        pushToast(error, 'error');
        return { ok: false, error };
      }
    }
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.some((c) => c.id === conv.id) ? prev.conversations : [...prev.conversations, conv],
    }));
    setActiveConversationId(conv.id);
    pushToast(`Channel #${conv.name} created.`, 'success');
    return { ok: true };
  };

  const sendMessage = async (
    conversationId: string,
    body: string,
    attachmentName?: string
  ): Promise<ActionResult> => {
    const trimmed = body.trim();
    if (!trimmed) return { ok: false, error: 'Message cannot be empty.' };

    const conv = state.conversations.find((c) => c.id === conversationId);
    if (!conv) {
      const error = 'Channel does not exist yet.';
      pushToast(error, 'error');
      return { ok: false, error };
    }

    const dedupeKey = `${conversationId}:${trimmed}`;
    if (sendingRef.current.has(dedupeKey)) {
      return { ok: false, error: 'Message submission already in flight.' };
    }
    sendingRef.current.add(dedupeKey);

    const msgId = makeId('msg');
    const msg: ChatMessage = {
      id: msgId,
      conversationId,
      organizationId: state.organization.id,
      senderId: currentUid,
      senderName: currentUserName,
      body: trimmed,
      attachmentName,
      deliveryStatus: mode === 'cloud' ? 'sending' : 'persisted',
      isDemo: isDemoSession,
      createdAt: new Date().toISOString(),
    };

    // Optimistic append with honest 'sending' status in cloud mode
    setState((prev) => ({ ...prev, messages: [...prev.messages, msg] }));

    try {
      if (mode === 'cloud') {
        await ensureParentConversation(state.organization.id, conv);
        await createOrgDoc(
          state.organization.id,
          `conversations/${conversationId}/messages`,
          msg.id,
          {
            id: msg.id,
            conversationId,
            organizationId: state.organization.id,
            senderId: currentUid,
            senderName: currentUserName,
            body: trimmed,
            isDemo: false,
          },
          false
        );
        setState((prev) => ({
          ...prev,
          messages: prev.messages.map((m) =>
            m.id === msgId ? { ...m, deliveryStatus: 'persisted' } : m
          ),
        }));
      }
      return { ok: true };
    } catch (err) {
      const error = readableError(err, 'Failed to send message.');
      setState((prev) => ({
        ...prev,
        messages: prev.messages.map((m) =>
          m.id === msgId ? { ...m, deliveryStatus: 'failed' } : m
        ),
      }));
      pushToast(`Message failed: ${error}`, 'error');
      return { ok: false, error };
    } finally {
      sendingRef.current.delete(dedupeKey);
    }
  };

  const value: NexusContextValue = {
    mode,
    firebaseStatus,
    user,
    currentRole,
    currentUserName,
    language,
    setLanguage,
    t: TRANSLATIONS[language],
    activeModule,
    setActiveModule,
    activeConversationId,
    setActiveConversationId,
    state,
    transactionsComplete,
    pagination,
    loadMore,
    pendingInvite,
    acceptPendingInvitation,
    dismissPendingInvitation,
    toasts,
    pushToast,
    dismissToast,
    can,
    getAuthHeaders,
    signInGoogle,
    logout,
    enterDemoPreview,
    seedDemoToCloud,
    updateOrganization,
    addMember,
    revokeInvitation,
    updateMemberRole,
    markAllNotificationsRead,
    addLead,
    updateLeadStage,
    convertLeadToClient,
    addClient,
    addService,
    addProposal,
    updateProposalStatus,
    addProject,
    updateProjectStatus,
    toggleMilestone,
    addTask,
    updateTaskStatus,
    recordTransaction,
    reverseTransaction,
    createInvoice,
    markInvoicePaid,
    runSettlement,
    queueAIProposal,
    reviewAIProposal,
    addAIMessage,
    saveDocument,
    addEngineeringRecord,
    addQAPlan,
    addTestCasesToPlan,
    updateTestCaseStatus,
    addBug,
    updateBugStatus,
    addExperiment,
    toggleLessonComplete,
    recordQuizAttempt,
    addLearningPath,
    addWorld,
    updateWorld,
    addConversation,
    sendMessage,
  };

  return <NexusContext.Provider value={value}>{children}</NexusContext.Provider>;
}

export function useNexus(): NexusContextValue {
  const ctx = useContext(NexusContext);
  if (!ctx) throw new Error('useNexus must be used within NexusProvider');
  return ctx;
}

export type { CurrencyCode };
