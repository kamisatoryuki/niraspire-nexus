import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider, testFirestoreConnection } from '../lib/firebase';
import { ensureUserWorkspace, loadOrgCollection, seedDemoSubsetToFirestore, saveOrgDoc } from '../lib/firestoreSync';
import { createDemoState } from '../data/demoData';
import { TRANSLATIONS, type Translations } from '../lib/i18n';
import { hasPermission, type Permission } from '../lib/permissions';
import { allocateProfitLargestRemainder, computeFinancialSummary } from '../lib/finance';
import type {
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
  OrgMember,
  Project,
  Proposal,
  QABug,
  QAPlan,
  ResearchExperiment,
  Role,
  ServiceCatalogItem,
  Task,
  WorldSystem,
} from '../types/nexus';

type AppMode = 'loading' | 'signed_out' | 'demo_preview' | 'cloud';

interface ToastMessage {
  id: string;
  tone: 'info' | 'success' | 'error';
  text: string;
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
  state: NexusAppState;
  toasts: ToastMessage[];
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  can: (permission: Permission) => boolean;
  signInGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  enterDemoPreview: () => void;
  seedDemoToCloud: () => Promise<void>;
  // Shared mutators
  updateOrganization: (patch: Partial<NexusAppState['organization']>) => void;
  addMember: (member: Omit<OrgMember, 'organizationId' | 'createdAt' | 'updatedAt' | 'isDemo'>) => void;
  updateMemberRole: (userId: string, role: Role) => void;
  markAllNotificationsRead: () => void;
  // CRM
  addLead: (lead: Omit<Lead, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => void;
  updateLeadStage: (leadId: string, stage: LeadStage) => void;
  convertLeadToClient: (leadId: string) => Client | null;
  addClient: (client: Omit<Client, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => Client;
  addService: (service: Omit<ServiceCatalogItem, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => void;
  addProposal: (proposal: Omit<Proposal, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => void;
  updateProposalStatus: (proposalId: string, status: Proposal['status']) => void;
  // Projects
  addProject: (project: Omit<Project, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => Project;
  updateProjectStatus: (projectId: string, status: Project['status']) => void;
  toggleMilestone: (projectId: string, milestoneId: string) => void;
  addTask: (task: Omit<Task, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => void;
  updateTaskStatus: (taskId: string, status: Task['status']) => void;
  // Finance
  recordTransaction: (tx: Omit<FinancialTransaction, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'status' | 'isDemo'>) => void;
  reverseTransaction: (txId: string, reason: string) => void;
  createInvoice: (inv: Omit<Invoice, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => void;
  markInvoicePaid: (invoiceId: string) => void;
  runSettlement: (policyId: string, period: string) => { ok: boolean; error?: string };
  // AI Council
  queueAIProposal: (proposal: Omit<AIProposal, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'status' | 'isDemo'>) => void;
  reviewAIProposal: (proposalId: string, decision: 'approved' | 'rejected') => void;
  addAIMessage: (msg: NexusAppState['aiMessages'][number]) => void;
  // Knowledge
  saveDocument: (doc: { id?: string; title: string; category: KnowledgeDocument['category']; tags: string[]; summary: string; content: string; revisionSummary: string }) => void;
  // Engineering
  addEngineeringRecord: (rec: Omit<EngineeringRecord, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => void;
  // QA
  addQAPlan: (plan: Omit<QAPlan, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => void;
  addTestCasesToPlan: (planId: string, cases: QAPlan['testCases']) => void;
  updateTestCaseStatus: (planId: string, caseId: string, status: QAPlan['testCases'][number]['status']) => void;
  addBug: (bug: Omit<QABug, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => void;
  updateBugStatus: (bugId: string, status: QABug['status']) => void;
  // Research
  addExperiment: (exp: Omit<ResearchExperiment, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'isDemo'>) => void;
  // Learning
  toggleLessonComplete: (pathId: string, lessonId: string) => void;
  recordQuizAttempt: (pathId: string, score: number, total: number) => void;
  addLearningPath: (path: Omit<LearningPath, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'isDemo'>) => void;
  // World Logic
  addWorld: (world: Omit<WorldSystem, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => void;
  updateWorld: (worldId: string, updater: (w: WorldSystem) => WorldSystem) => void;
  // Team Workspace
  addConversation: (name: string, type: Conversation['type'], projectId?: string) => void;
  sendMessage: (conversationId: string, body: string, attachmentName?: string) => void;
}

const NexusContext = createContext<NexusContextValue | null>(null);

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function NexusProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<AppMode>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' || params.get('demo') === '1') {
        return 'demo_preview';
      }
    }
    return 'loading';
  });
  const [firebaseStatus, setFirebaseStatus] = useState<'checking' | 'connected' | 'offline'>('checking');
  const [user, setUser] = useState<User | null>(null);
  const [language, setLanguage] = useState<Language>('en');
  const [activeModule, setActiveModule] = useState<ModuleId>('core');
  const [state, setState] = useState<NexusAppState>(() => createDemoState());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    testFirestoreConnection().then((status) => {
      setFirebaseStatus(status === 'connected' ? 'connected' : 'offline');
    });
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (!fbUser) {
        setMode((prev) => (prev === 'demo_preview' ? 'demo_preview' : 'signed_out'));
        return;
      }
      try {
        const { orgId, org } = await ensureUserWorkspace(fbUser);
        const [clients, leads, projects, docs, tasks, invoices, transactions] = await Promise.all([
          loadOrgCollection<Client>(orgId, 'clients').catch(() => []),
          loadOrgCollection<Lead>(orgId, 'leads').catch(() => []),
          loadOrgCollection<Project>(orgId, 'projects').catch(() => []),
          loadOrgCollection<KnowledgeDocument>(orgId, 'knowledgeDocuments').catch(() => []),
          loadOrgCollection<Task>(orgId, 'tasks').catch(() => []),
          loadOrgCollection<Invoice>(orgId, 'invoices').catch(() => []),
          loadOrgCollection<FinancialTransaction>(orgId, 'transactions').catch(() => []),
        ]);
        const base = createDemoState();
        setState({
          ...base,
          organization: org,
          members: [
            {
              userId: fbUser.uid,
              organizationId: orgId,
              displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Studio Owner',
              email: fbUser.email || '',
              jobTitle: 'Founder & Owner',
              role: 'owner',
              status: 'active',
              isDemo: false,
              createdAt: org.createdAt,
              updatedAt: org.updatedAt,
            },
          ],
          clients,
          leads,
          projects,
          tasks,
          documents: docs,
          invoices,
          transactions,
          services: [],
          proposals: [],
          profitPolicies: [
            {
              ...base.profitPolicies[0],
              organizationId: orgId,
              isDemo: false,
            },
          ],
          settlements: [],
          aiProposals: [],
          engineeringRecords: [],
          qaPlans: [],
          qaBugs: [],
          experiments: [],
          learningPaths: base.learningPaths.map((p) => ({ ...p, organizationId: orgId })),
          worlds: [],
          conversations: [
            {
              id: 'conv_general',
              organizationId: orgId,
              name: 'general',
              type: 'global',
              isDemo: false,
              createdBy: fbUser.uid,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          ],
          messages: [],
          notifications: [],
          auditLogs: [],
        });
        setMode('cloud');
      } catch (err) {
        console.error('Failed to load workspace:', err);
        pushToast('Signed in, but workspace initialization failed. Please try again.', 'error');
        setMode('signed_out');
      }
    });
    return unsub;
  }, [pushToast]);

  const currentUid = user?.uid || 'demo_owner';
  const currentMember = state.members.find((m) => m.userId === currentUid) || state.members[0];
  const currentRole: Role = mode === 'demo_preview' ? 'owner' : currentMember?.role || 'member';
  const currentUserName = user?.displayName || currentMember?.displayName || 'Raka Pratama';
  const isDemoSession = mode === 'demo_preview';

  const appendAudit = useCallback(
    (action: string, targetType: string, targetId: string, summary: string) => {
      const entry: AuditLog = {
        id: makeId('log'),
        organizationId: state.organization.id,
        actorId: currentUid,
        actorName: currentUserName,
        action,
        targetType,
        targetId,
        summary,
        isDemo: isDemoSession,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        auditLogs: [entry, ...prev.auditLogs].slice(0, 60),
      }));
      if (mode === 'cloud') {
        void saveOrgDoc(state.organization.id, 'auditLogs', entry.id, { ...entry }, false).catch(() => {});
      }
    },
    [state.organization.id, currentUid, currentUserName, isDemoSession, mode]
  );

  const can = useCallback((permission: Permission) => hasPermission(currentRole, permission), [currentRole]);

  const signInGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      pushToast('Signed in with Google.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      pushToast(msg, 'error');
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
      pushToast(err instanceof Error ? err.message : 'Sign out failed.', 'error');
    }
  };

  const enterDemoPreview = () => {
    setState(createDemoState());
    setMode('demo_preview');
    setActiveModule('core');
  };

  const seedDemoToCloud = async () => {
    if (mode !== 'cloud' || !user) return;
    const demo = createDemoState();
    await seedDemoSubsetToFirestore(state.organization.id, user.uid, demo);
    pushToast('Demo sample records seeded to your Firestore workspace.', 'success');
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
  };

  const updateOrganization = (patch: Partial<NexusAppState['organization']>) => {
    setState((prev) => ({
      ...prev,
      organization: { ...prev.organization, ...patch, updatedAt: new Date().toISOString() },
    }));
    appendAudit('org.updated', 'organization', state.organization.id, `Updated organization profile.`);
    pushToast('Organization profile updated.', 'success');
  };

  const addMember = (member: Omit<OrgMember, 'organizationId' | 'createdAt' | 'updatedAt' | 'isDemo'>) => {
    const now = new Date().toISOString();
    const record: OrgMember = {
      ...member,
      organizationId: state.organization.id,
      isDemo: isDemoSession,
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => ({ ...prev, members: [...prev.members, record] }));
    appendAudit('member.invited', 'member', record.userId, `Added ${record.displayName} as ${record.role}.`);
    pushToast(`Added ${record.displayName} to directory.`, 'success');
  };

  const updateMemberRole = (userId: string, role: Role) => {
    if (userId === currentUid && mode === 'cloud') {
      pushToast('Members cannot modify their own role.', 'error');
      return;
    }
    setState((prev) => ({
      ...prev,
      members: prev.members.map((m) =>
        m.userId === userId ? { ...m, role, updatedAt: new Date().toISOString() } : m
      ),
    }));
    appendAudit('member.role_updated', 'member', userId, `Updated role to ${role}.`);
    pushToast('Member role updated.', 'success');
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  // CRM Actions
  const addLead = (input: Omit<Lead, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => {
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
    setState((prev) => ({ ...prev, leads: [lead, ...prev.leads] }));
    if (mode === 'cloud') {
      void saveOrgDoc(state.organization.id, 'leads', lead.id, { ...lead }).catch((e) =>
        pushToast(`Cloud save error: ${e.message}`, 'error')
      );
    }
    appendAudit('lead.created', 'lead', lead.id, `Created lead "${lead.title}".`);
    pushToast(`Lead "${lead.title}" added.`, 'success');
  };

  const updateLeadStage = (leadId: string, stage: LeadStage) => {
    setState((prev) => ({
      ...prev,
      leads: prev.leads.map((l) => (l.id === leadId ? { ...l, stage, updatedAt: new Date().toISOString() } : l)),
    }));
    appendAudit('lead.stage_changed', 'lead', leadId, `Moved lead to ${stage}.`);
  };

  const addClient = (
    input: Omit<Client, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>
  ): Client => {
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
    setState((prev) => ({ ...prev, clients: [client, ...prev.clients] }));
    if (mode === 'cloud') {
      void saveOrgDoc(state.organization.id, 'clients', client.id, { ...client }).catch((e) =>
        pushToast(`Cloud save error: ${e.message}`, 'error')
      );
    }
    appendAudit('client.created', 'client', client.id, `Created client "${client.companyName}".`);
    pushToast(`Client "${client.companyName}" saved.`, 'success');
    return client;
  };

  const convertLeadToClient = (leadId: string): Client | null => {
    const lead = state.leads.find((l) => l.id === leadId);
    if (!lead) return null;
    // Prevent duplicate client records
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
    const targetClient =
      matchByName ||
      addClient({
        companyName: lead.companyName,
        contactName: lead.contactName,
        email: lead.email,
        country: lead.country,
        industry: 'Technology',
        currency: lead.currency,
        status: 'active',
        sourceLeadId: lead.id,
        notes: lead.notes,
      });

    setState((prev) => ({
      ...prev,
      leads: prev.leads.map((l) =>
        l.id === leadId
          ? { ...l, stage: 'won', convertedClientId: targetClient.id, updatedAt: new Date().toISOString() }
          : l
      ),
    }));
    appendAudit('lead.converted', 'client', targetClient.id, `Converted lead "${lead.title}" to client "${targetClient.companyName}".`);
    return targetClient;
  };

  const addService = (input: Omit<ServiceCatalogItem, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => {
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
    setState((prev) => ({ ...prev, services: [item, ...prev.services] }));
    pushToast(`Service "${item.name}" added.`, 'success');
  };

  const addProposal = (input: Omit<Proposal, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => {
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
    setState((prev) => ({ ...prev, proposals: [item, ...prev.proposals] }));
    appendAudit('proposal.created', 'proposal', item.id, `Drafted proposal "${item.title}".`);
    pushToast(`Proposal "${item.title}" created.`, 'success');
  };

  const updateProposalStatus = (proposalId: string, status: Proposal['status']) => {
    setState((prev) => ({
      ...prev,
      proposals: prev.proposals.map((p) =>
        p.id === proposalId ? { ...p, status, updatedAt: new Date().toISOString() } : p
      ),
    }));
    appendAudit('proposal.updated', 'proposal', proposalId, `Proposal marked ${status}.`);
  };

  // Projects
  const addProject = (input: Omit<Project, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>): Project => {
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
    setState((prev) => ({ ...prev, projects: [prj, ...prev.projects] }));
    if (mode === 'cloud') {
      const { milestones: _m, revisions: _r, ...core } = prj;
      void saveOrgDoc(state.organization.id, 'projects', prj.id, { ...core }).catch((e) =>
        pushToast(`Cloud save error: ${e.message}`, 'error')
      );
    }
    appendAudit('project.created', 'project', prj.id, `Created project "${prj.name}".`);
    pushToast(`Project "${prj.name}" launched.`, 'success');
    return prj;
  };

  const updateProjectStatus = (projectId: string, status: Project['status']) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId ? { ...p, status, updatedAt: new Date().toISOString() } : p
      ),
    }));
    appendAudit('project.status_changed', 'project', projectId, `Project moved to ${status}.`);
  };

  const toggleMilestone = (projectId: string, milestoneId: string) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => {
        if (p.id !== projectId) return p;
        const milestones = (p.milestones || []).map((m) =>
          m.id === milestoneId ? { ...m, completed: !m.completed } : m
        );
        const done = milestones.filter((m) => m.completed).length;
        const progress = milestones.length ? Math.round((done / milestones.length) * 100) : p.progress;
        return { ...p, milestones, progress, updatedAt: new Date().toISOString() };
      }),
    }));
  };

  const addTask = (input: Omit<Task, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => {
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
    setState((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
    if (mode === 'cloud') {
      void saveOrgDoc(state.organization.id, 'tasks', task.id, { ...task }).catch(() => {});
    }
    appendAudit('task.created', 'task', task.id, `Created task "${task.title}".`);
    pushToast(`Task "${task.title}" added.`, 'success');
  };

  const updateTaskStatus = (taskId: string, status: Task['status']) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, status, updatedAt: new Date().toISOString() } : t
      ),
    }));
  };

  // Finance
  const recordTransaction = (
    input: Omit<FinancialTransaction, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'status' | 'isDemo'>
  ) => {
    const tx: FinancialTransaction = {
      ...input,
      id: makeId('tx'),
      organizationId: state.organization.id,
      status: 'posted',
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, transactions: [tx, ...prev.transactions] }));
    if (mode === 'cloud') {
      void saveOrgDoc(state.organization.id, 'transactions', tx.id, { ...tx }, false).catch(() => {});
    }
    appendAudit('transaction.posted', 'transaction', tx.id, `Posted ${tx.type}: ${tx.description}.`);
    pushToast('Transaction posted to ledger.', 'success');
  };

  const reverseTransaction = (txId: string, reason: string) => {
    const orig = state.transactions.find((t) => t.id === txId);
    if (!orig || orig.status === 'reversed') return;
    const rev: FinancialTransaction = {
      id: makeId('rev'),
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
    appendAudit('transaction.reversed', 'transaction', txId, `Created reversal ${rev.id} for ${txId}.`);
    pushToast('Original entry marked reversed and offsetting entry posted.', 'success');
  };

  const createInvoice = (input: Omit<Invoice, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => {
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
    setState((prev) => ({ ...prev, invoices: [inv, ...prev.invoices] }));
    if (mode === 'cloud') {
      void saveOrgDoc(state.organization.id, 'invoices', inv.id, { ...inv }).catch(() => {});
    }
    appendAudit('invoice.created', 'invoice', inv.id, `Issued invoice ${inv.invoiceNumber}.`);
    pushToast(`Invoice ${inv.invoiceNumber} created.`, 'success');
  };

  const markInvoicePaid = (invoiceId: string) => {
    const inv = state.invoices.find((i) => i.id === invoiceId);
    if (!inv || inv.status === 'paid') return;
    const paidDate = new Date().toISOString().slice(0, 10);
    const baseAmountMinor = Math.round(inv.amountMinor * inv.fxRateToBase);
    const incomeTx: FinancialTransaction = {
      id: makeId('tx'),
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
    appendAudit('invoice.paid', 'invoice', invoiceId, `Marked ${inv.invoiceNumber} paid and posted income transaction.`);
    pushToast(`Invoice ${inv.invoiceNumber} marked paid & posted to ledger.`, 'success');
  };

  const runSettlement = (policyId: string, period: string): { ok: boolean; error?: string } => {
    const duplicate = state.settlements.find((s) => s.policyId === policyId && s.period === period);
    if (duplicate) {
      return { ok: false, error: `Period ${period} has already been settled for this policy.` };
    }
    const policy = state.profitPolicies.find((p) => p.id === policyId);
    if (!policy) return { ok: false, error: 'Policy not found.' };

    const summary = computeFinancialSummary(state.transactions);
    const allocations = allocateProfitLargestRemainder(summary.netProfitMinor, policy.allocations);
    const settlement = {
      id: makeId('set'),
      organizationId: state.organization.id,
      policyId,
      period,
      netProfitMinor: summary.netProfitMinor,
      currency: policy.currency,
      allocations,
      status: 'settled' as const,
      isDemo: isDemoSession,
      createdBy: currentUid,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, settlements: [settlement, ...prev.settlements] }));
    appendAudit('settlement.created', 'settlement', settlement.id, `Executed BigInt settlement for period ${period}.`);
    pushToast(`Settlement for ${period} executed cleanly.`, 'success');
    return { ok: true };
  };

  // AI Council
  const queueAIProposal = (
    input: Omit<AIProposal, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'status' | 'isDemo'>
  ) => {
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
    setState((prev) => ({ ...prev, aiProposals: [prop, ...prev.aiProposals] }));
    appendAudit('ai_proposal.created', 'aiProposal', prop.id, `Queued AI proposal "${prop.title}".`);
    pushToast('Proposal queued for human review.', 'success');
  };

  const reviewAIProposal = (proposalId: string, decision: 'approved' | 'rejected') => {
    if (!can('ai:approve')) {
      pushToast('Your role is not authorized to approve AI proposals.', 'error');
      return;
    }
    setState((prev) => ({
      ...prev,
      aiProposals: prev.aiProposals.map((p) =>
        p.id === proposalId
          ? { ...p, status: decision, reviewedBy: currentUserName, updatedAt: new Date().toISOString() }
          : p
      ),
    }));
    appendAudit(`ai_proposal.${decision}`, 'aiProposal', proposalId, `${decision === 'approved' ? 'Approved' : 'Rejected'} AI proposal ${proposalId}.`);
    pushToast(`Proposal ${decision}.`, 'success');
  };

  const addAIMessage = (msg: NexusAppState['aiMessages'][number]) => {
    setState((prev) => ({ ...prev, aiMessages: [msg, ...prev.aiMessages] }));
  };

  // Knowledge Base
  const saveDocument = (input: {
    id?: string;
    title: string;
    category: KnowledgeDocument['category'];
    tags: string[];
    summary: string;
    content: string;
    revisionSummary: string;
  }) => {
    const now = new Date().toISOString();
    if (input.id) {
      setState((prev) => ({
        ...prev,
        documents: prev.documents.map((d) => {
          if (d.id !== input.id) return d;
          const nextVer = d.version + 1;
          return {
            ...d,
            title: input.title,
            category: input.category,
            tags: input.tags,
            summary: input.summary,
            content: input.content,
            version: nextVer,
            versions: [
              { version: nextVer, summary: input.revisionSummary || 'Updated document', content: input.content, updatedBy: currentUserName, updatedAt: now },
              ...d.versions,
            ],
            updatedAt: now,
          };
        }),
      }));
      appendAudit('document.updated', 'knowledgeDocument', input.id, `Updated "${input.title}".`);
      pushToast('Saved new document version.', 'success');
    } else {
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
      setState((prev) => ({ ...prev, documents: [docItem, ...prev.documents] }));
      appendAudit('document.created', 'knowledgeDocument', docItem.id, `Created document "${docItem.title}".`);
      pushToast('Document created.', 'success');
    }
  };

  // Engineering
  const addEngineeringRecord = (
    input: Omit<EngineeringRecord, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>
  ) => {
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
    setState((prev) => ({ ...prev, engineeringRecords: [rec, ...prev.engineeringRecords] }));
    pushToast('Engineering record saved.', 'success');
  };

  // QA
  const addQAPlan = (input: Omit<QAPlan, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => {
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
    setState((prev) => ({ ...prev, qaPlans: [plan, ...prev.qaPlans] }));
    pushToast('Test plan created.', 'success');
  };

  const addTestCasesToPlan = (planId: string, cases: QAPlan['testCases']) => {
    setState((prev) => ({
      ...prev,
      qaPlans: prev.qaPlans.map((p) =>
        p.id === planId ? { ...p, testCases: [...p.testCases, ...cases], updatedAt: new Date().toISOString() } : p
      ),
    }));
  };

  const updateTestCaseStatus = (
    planId: string,
    caseId: string,
    status: QAPlan['testCases'][number]['status']
  ) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      qaPlans: prev.qaPlans.map((p) =>
        p.id === planId
          ? {
              ...p,
              testCases: p.testCases.map((tc) =>
                tc.id === caseId ? { ...tc, status, executedBy: currentUserName, executedAt: now } : tc
              ),
              updatedAt: now,
            }
          : p
      ),
    }));
  };

  const addBug = (input: Omit<QABug, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => {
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
    setState((prev) => ({ ...prev, qaBugs: [bug, ...prev.qaBugs] }));
    appendAudit('qa_bug.reported', 'qaBug', bug.id, `Reported ${bug.severity} bug "${bug.title}".`);
    pushToast('Bug report logged.', 'success');
  };

  const updateBugStatus = (bugId: string, status: QABug['status']) => {
    setState((prev) => ({
      ...prev,
      qaBugs: prev.qaBugs.map((b) =>
        b.id === bugId ? { ...b, status, updatedAt: new Date().toISOString() } : b
      ),
    }));
  };

  // Research
  const addExperiment = (input: Omit<ResearchExperiment, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'isDemo'>) => {
    const exp: ResearchExperiment = {
      ...input,
      id: makeId('exp'),
      organizationId: state.organization.id,
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, experiments: [exp, ...prev.experiments] }));
    pushToast('Experiment saved to registry.', 'success');
  };

  // Learning
  const toggleLessonComplete = (pathId: string, lessonId: string) => {
    setState((prev) => ({
      ...prev,
      learningPaths: prev.learningPaths.map((lp) =>
        lp.id === pathId
          ? { ...lp, lessons: lp.lessons.map((l) => (l.id === lessonId ? { ...l, completed: !l.completed } : l)) }
          : lp
      ),
    }));
  };

  const recordQuizAttempt = (pathId: string, score: number, total: number) => {
    setState((prev) => ({
      ...prev,
      learningPaths: prev.learningPaths.map((lp) =>
        lp.id === pathId
          ? {
              ...lp,
              quizAttempts: [{ score, total, attemptedAt: new Date().toISOString() }, ...lp.quizAttempts],
            }
          : lp
      ),
    }));
    pushToast(`Quiz submitted: ${score}/${total}.`, 'success');
  };

  const addLearningPath = (input: Omit<LearningPath, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'isDemo'>) => {
    const lp: LearningPath = {
      ...input,
      id: makeId('lp'),
      organizationId: state.organization.id,
      createdBy: currentUid,
      isDemo: isDemoSession,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, learningPaths: [lp, ...prev.learningPaths] }));
    pushToast('Learning path created.', 'success');
  };

  // World Logic
  const addWorld = (input: Omit<WorldSystem, 'id' | 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>) => {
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
    setState((prev) => ({ ...prev, worlds: [w, ...prev.worlds] }));
    pushToast(`World "${w.name}" created.`, 'success');
  };

  const updateWorld = (worldId: string, updater: (w: WorldSystem) => WorldSystem) => {
    setState((prev) => ({
      ...prev,
      worlds: prev.worlds.map((w) =>
        w.id === worldId ? { ...updater(w), updatedAt: new Date().toISOString() } : w
      ),
    }));
  };

  // Workspace
  const addConversation = (name: string, type: Conversation['type'], projectId?: string) => {
    const now = new Date().toISOString();
    const conv: Conversation = {
      id: makeId('conv'),
      organizationId: state.organization.id,
      name: name.toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
      type,
      projectId,
      isDemo: isDemoSession,
      createdBy: currentUid,
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => ({ ...prev, conversations: [...prev.conversations, conv] }));
    pushToast(`Channel #${conv.name} created.`, 'success');
  };

  const sendMessage = (conversationId: string, body: string, attachmentName?: string) => {
    const trimmed = body.trim();
    if (!trimmed) return;
    const msg: ChatMessage = {
      id: makeId('msg'),
      conversationId,
      organizationId: state.organization.id,
      senderId: currentUid,
      senderName: currentUserName,
      body: trimmed,
      attachmentName,
      isDemo: isDemoSession,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, messages: [...prev.messages, msg] }));
    if (mode === 'cloud') {
      void saveOrgDoc(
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
      ).catch((e) => pushToast(`Message send error: ${e.message}`, 'error'));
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
    state,
    toasts,
    pushToast,
    dismissToast,
    can,
    signInGoogle,
    logout,
    enterDemoPreview,
    seedDemoToCloud,
    updateOrganization,
    addMember,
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
