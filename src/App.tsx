import { ErrorBoundary } from './components/ErrorBoundary';
import { NexusProvider, useNexus } from './context/NexusContext';
import { AuthGate } from './components/AuthGate';
import { AppShell } from './components/AppShell';
import { NexusCoreModule } from './modules/NexusCoreModule';
import { CRMModule } from './modules/CRMModule';
import { ProjectsModule } from './modules/ProjectsModule';
import { FinanceModule } from './modules/FinanceModule';
import { AICouncilModule } from './modules/AICouncilModule';
import { KnowledgeModule } from './modules/KnowledgeModule';
import { EngineeringLabModule } from './modules/EngineeringLabModule';
import { QAStudioModule } from './modules/QAStudioModule';
import { ResearchLabModule } from './modules/ResearchLabModule';
import { LearningCenterModule } from './modules/LearningCenterModule';
import { WorldLogicModule } from './modules/WorldLogicModule';
import { WorkspaceModule } from './modules/WorkspaceModule';

function ActiveModuleView() {
  const { activeModule } = useNexus();
  switch (activeModule) {
    case 'core': return <NexusCoreModule />;
    case 'crm': return <CRMModule />;
    case 'projects': return <ProjectsModule />;
    case 'finance': return <FinanceModule />;
    case 'ai_council': return <AICouncilModule />;
    case 'knowledge': return <KnowledgeModule />;
    case 'engineering': return <EngineeringLabModule />;
    case 'qa': return <QAStudioModule />;
    case 'research': return <ResearchLabModule />;
    case 'learning': return <LearningCenterModule />;
    case 'world_logic': return <WorldLogicModule />;
    case 'workspace': return <WorkspaceModule />;
    default: return <NexusCoreModule />;
  }
}

function NexusRouter() {
  const { mode, t } = useNexus();
  if (mode === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <p className="text-sm text-[#64748B]">{t.common.loading}</p>
      </div>
    );
  }
  if (mode === 'signed_out' || mode === 'invite_review') {
    return <AuthGate />;
  }
  return (
    <AppShell>
      <ActiveModuleView />
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <NexusProvider>
        <NexusRouter />
      </NexusProvider>
    </ErrorBoundary>
  );
}
