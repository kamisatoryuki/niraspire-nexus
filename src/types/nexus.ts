export type Language = 'en' | 'id';

export type CurrencyCode = 'IDR' | 'USD' | 'EUR' | 'SGD' | 'GBP' | 'JPY';

export type Role =
  | 'owner'
  | 'admin'
  | 'finance_manager'
  | 'project_lead'
  | 'engineer'
  | 'qa_engineer'
  | 'researcher'
  | 'member';

export type ModuleId =
  | 'core'
  | 'crm'
  | 'projects'
  | 'finance'
  | 'ai_council'
  | 'knowledge'
  | 'engineering'
  | 'qa'
  | 'research'
  | 'learning'
  | 'world_logic'
  | 'workspace';

export interface Organization {
  id: string;
  name: string;
  tagline: string;
  ownerId: string;
  defaultCurrency: CurrencyCode;
  locale: Language;
  website?: string;
  country?: string;
  isDemo: boolean;
  demoSeeded?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrgMember {
  userId: string;
  organizationId: string;
  displayName: string;
  email: string;
  jobTitle: string;
  role: Role;
  status: 'active' | 'invited' | 'suspended';
  invitationId?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrgInvitation {
  id: string;
  organizationId: string;
  email: string;
  displayName: string;
  jobTitle: string;
  role: Role;
  status: 'pending' | 'accepted' | 'revoked';
  invitedBy: string;
  expiresAt: string;
  acceptedByUid?: string;
  acceptedAt?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  moduleId: ModuleId;
  read: boolean;
  createdAt: string;
  isDemo: boolean;
}

export interface AuditLog {
  id: string;
  organizationId: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  source?: 'client_member' | 'server_admin';
  isDemo: boolean;
  createdAt: string;
}

// Module 02 — Business & CRM
export type LeadStage =
  | 'new'
  | 'qualified'
  | 'discovery'
  | 'proposal_sent'
  | 'negotiation'
  | 'won'
  | 'lost';

export interface Lead {
  id: string;
  organizationId: string;
  title: string;
  companyName: string;
  contactName: string;
  email: string;
  country: string;
  stage: LeadStage;
  estimatedValueMinor: number;
  currency: CurrencyCode;
  followUpDate: string;
  convertedClientId?: string;
  ownerId: string;
  notes: string;
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Client {
  id: string;
  organizationId: string;
  companyName: string;
  contactName: string;
  email: string;
  country: string;
  industry: string;
  currency: CurrencyCode;
  status: 'active' | 'prospect' | 'inactive';
  sourceLeadId?: string;
  notes: string;
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceCatalogItem {
  id: string;
  organizationId: string;
  name: string;
  category: string;
  basePriceMinor: number;
  currency: CurrencyCode;
  billingModel: 'fixed' | 'retainer' | 'milestone' | 'hourly';
  description: string;
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Proposal {
  id: string;
  organizationId: string;
  title: string;
  leadId?: string;
  clientId?: string;
  amountMinor: number;
  currency: CurrencyCode;
  status: 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired';
  validUntil: string;
  scopeSummary: string;
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

// Module 03 — Project Management
export type ProjectStatus =
  | 'planning'
  | 'active'
  | 'on_hold'
  | 'review'
  | 'completed'
  | 'archived';

export interface ProjectMilestone {
  id: string;
  title: string;
  dueDate: string;
  completed: boolean;
}

export interface ProjectRevision {
  id: string;
  projectId: string;
  title: string;
  requestedBy: string;
  status: 'pending' | 'in_review' | 'approved' | 'resolved';
  notes: string;
  createdAt: string;
}

export interface Project {
  id: string;
  organizationId: string;
  name: string;
  clientId?: string;
  proposalId?: string;
  leadId?: string;
  ownerId: string;
  status: ProjectStatus;
  budgetMinor: number;
  currency: CurrencyCode;
  progress: number;
  deadline: string;
  summary: string;
  milestones?: ProjectMilestone[];
  revisions?: ProjectRevision[];
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface Task {
  id: string;
  organizationId: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string;
  dueDate: string;
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

// Module 04 — Finance Center
export type TransactionType = 'income' | 'project_expense' | 'overhead_expense' | 'reversal';

export interface FinancialTransaction {
  id: string;
  organizationId: string;
  type: TransactionType;
  amountMinor: number;
  currency: CurrencyCode;
  fxRateToBase: number;
  baseAmountMinor: number;
  description: string;
  category: string;
  projectId?: string;
  invoiceId?: string;
  reversesTransactionId?: string;
  reversesTransactionType?: 'income' | 'project_expense' | 'overhead_expense';
  date: string;
  status: 'posted' | 'reversed';
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
}

export interface Invoice {
  id: string;
  organizationId: string;
  invoiceNumber: string;
  clientId: string;
  projectId?: string;
  amountMinor: number;
  currency: CurrencyCode;
  fxRateToBase: number;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'void';
  dueDate: string;
  paidAt?: string;
  notes: string;
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProfitShareEntry {
  memberName: string;
  roleTitle: string;
  basisPoints: number; // 10000 = 100.00%
}

export interface ProfitPolicy {
  id: string;
  organizationId: string;
  name: string;
  currency: CurrencyCode;
  active: boolean;
  allocations: ProfitShareEntry[];
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
}

export interface SettlementAllocationResult {
  memberName: string;
  roleTitle: string;
  basisPoints: number;
  allocatedMinor: number;
}

export interface Settlement {
  id: string;
  organizationId: string;
  policyId: string;
  period: string; // e.g., '2026-12'
  netProfitMinor: number;
  currency: CurrencyCode;
  allocations: SettlementAllocationResult[];
  status: 'settled' | 'reversed';
  calculationSnapshot?: {
    totalIncomeMinor: number;
    projectExpenseMinor: number;
    overheadExpenseMinor: number;
    grossProfitMinor: number;
    netProfitMinor: number;
    transactionCount: number;
    policyName: string;
  };
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
}

// Module 05 — AI Council
export type AIAgentId =
  | 'ceo'
  | 'pm'
  | 'finance'
  | 'engineer'
  | 'designer'
  | 'marketing'
  | 'qa'
  | 'support';

export interface AIAgentDefinition {
  id: AIAgentId;
  name: string;
  roleTitle: string;
  description: string;
  systemInstruction: string;
}

export interface AIStructuredResponse {
  summary: string;
  assumptions: string[];
  evidence: string[];
  risks: string[];
  swot?: {
    strengths: string[];
    weaknesses: string[];
    opportunities: string[];
    threats: string[];
  };
  recommendations: string[];
  proposedAction?: {
    title: string;
    targetModule: ModuleId;
    summary: string;
  };
}

export interface AIMessageRecord {
  id: string;
  organizationId?: string;
  agentId: AIAgentId;
  prompt: string;
  contextDocTitles: string[];
  response: AIStructuredResponse;
  model: string;
  usageMetadata?: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
  };
  createdBy?: string;
  isDemo?: boolean;
  createdAt: string;
}

export interface AIProposal {
  id: string;
  organizationId: string;
  agentId: AIAgentId;
  title: string;
  summary: string;
  targetModule: ModuleId;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewedByUid?: string;
  reviewedAt?: string;
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

// Module 06 — Knowledge Base
export type DocCategory =
  | 'sop'
  | 'adr'
  | 'spec'
  | 'coding_standard'
  | 'api_doc'
  | 'debugging'
  | 'project_doc';

export interface DocVersion {
  version: number;
  summary: string;
  content: string;
  updatedBy: string;
  updatedAt: string;
}

export interface KnowledgeDocument {
  id: string;
  organizationId: string;
  title: string;
  category: DocCategory;
  tags: string[];
  summary: string;
  content: string;
  version: number;
  versions: DocVersion[];
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

// Module 07 — Software Engineering Lab
export type EngineeringRecordType =
  | 'design'
  | 'snippet'
  | 'debugging'
  | 'api'
  | 'database'
  | 'refactor'
  | 'evaluation';

export interface EngineeringRecord {
  id: string;
  organizationId: string;
  title: string;
  recordType: EngineeringRecordType;
  language: string;
  summary: string;
  content: string;
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

// Module 08 — QA & Testing Studio
export interface QATestCase {
  id: string;
  title: string;
  preconditions: string;
  steps: string;
  expectedResult: string;
  status: 'untested' | 'pass' | 'fail' | 'blocked';
  origin: 'manual' | 'ai_draft';
  executedBy?: string;
  executedAt?: string;
}

export interface QAPlan {
  id: string;
  organizationId: string;
  projectId: string;
  title: string;
  description: string;
  status: 'draft' | 'active' | 'completed';
  testCases: QATestCase[];
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface QABug {
  id: string;
  organizationId: string;
  projectId: string;
  title: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'triaged' | 'in_progress' | 'resolved' | 'closed';
  stepsToReproduce: string;
  assigneeId: string;
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

// Module 09 — AI Research Lab
export interface ResearchExperiment {
  id: string;
  organizationId: string;
  name: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  expectedOutput?: string;
  output: string;
  exactMatch?: boolean;
  latencyMs: number;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  version: number;
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
}

export interface ResearchDataset {
  id: string;
  name: string;
  description: string;
  rows: Record<string, string | number>[];
  isDemo: boolean;
}

// Module 10 — Learning Center
export type LearningCategory =
  | 'Machine Learning'
  | 'Deep Learning'
  | 'Natural Language Processing'
  | 'Computer Vision'
  | 'AI Engineering'
  | 'Software Engineering';

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LessonItem {
  id: string;
  title: string;
  durationMin: number;
  content: string;
  completed: boolean;
}

export interface LearningPath {
  id: string;
  organizationId: string;
  title: string;
  category: LearningCategory;
  description: string;
  lessons: LessonItem[];
  quiz: QuizQuestion[];
  quizAttempts: { score: number; total: number; attemptedAt: string }[];
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
}

// Module 11 — World Logic Lab (STRICTLY ISOLATED from business/finance data)
export interface WorldAxiom {
  id: string;
  statement: string;
  category: 'conservation' | 'causality' | 'limit' | 'interaction';
}

export interface WorldResource {
  id: string;
  name: string;
  unit: string;
  maxCapacity: number;
  renewableRatePerTick: number;
  constrainedByAxiomId?: string;
}

export interface WorldAbility {
  id: string;
  name: string;
  resourceId: string;
  cost: number;
  cooldownTicks: number;
  effect: string;
  requiresFreeResource: boolean;
}

export interface WorldSimulationRun {
  id: string;
  abilityName: string;
  ticks: number;
  startingResource: number;
  endingResource: number;
  contradictions: string[];
  consistent: boolean;
  log: string[];
  ranAt: string;
}

export interface WorldSystem {
  id: string;
  organizationId: string;
  name: string;
  genre: string;
  description: string;
  axioms: WorldAxiom[];
  resources: WorldResource[];
  abilities: WorldAbility[];
  simulations: WorldSimulationRun[];
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

// Module 12 — Team Workspace
export interface Conversation {
  id: string;
  organizationId: string;
  name: string;
  type: 'global' | 'project' | 'direct';
  projectId?: string;
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  organizationId: string;
  senderId: string;
  senderName: string;
  body: string;
  attachmentName?: string;
  deliveryStatus?: 'sending' | 'persisted' | 'failed';
  isDemo: boolean;
  createdAt: string;
}

export interface NexusAppState {
  organization: Organization;
  members: OrgMember[];
  invitations: OrgInvitation[];
  clients: Client[];
  leads: Lead[];
  services: ServiceCatalogItem[];
  proposals: Proposal[];
  projects: Project[];
  tasks: Task[];
  transactions: FinancialTransaction[];
  invoices: Invoice[];
  profitPolicies: ProfitPolicy[];
  settlements: Settlement[];
  documents: KnowledgeDocument[];
  aiMessages: AIMessageRecord[];
  aiProposals: AIProposal[];
  engineeringRecords: EngineeringRecord[];
  qaPlans: QAPlan[];
  qaBugs: QABug[];
  experiments: ResearchExperiment[];
  datasets: ResearchDataset[];
  learningPaths: LearningPath[];
  worlds: WorldSystem[];
  conversations: Conversation[];
  messages: ChatMessage[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
}
