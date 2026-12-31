import React, { useState } from 'react';
import { Loader2, Plus, Sparkles } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import type { QABug, QATestCase } from '../types/nexus';
import { Button, Input, Modal, PageHeader, Select, StatusText, Surface, TabBar, Textarea } from '../components/ui';

const QUALITY_CHECKLISTS = [
  { group: 'Accessibility (WCAG AA)', items: ['4.5:1 text contrast verified', 'Visible focus rings on interactive elements', 'Semantic landmarks and ARIA labels', 'Keyboard Escape closes all modals'] },
  { group: 'Security Review', items: ['No API keys exposed in client bundle', 'Firestore rules enforce org tenancy', 'Inputs validated with Zod schemas', 'Safe text bindings (no raw HTML injection)'] },
  { group: 'Regression & SEO', items: ['Meta title & description match brand', 'Core workflows verified on desktop & mobile', 'Financial figures use integer minor units', 'Loading, empty, and error states present'] },
];

export function QAStudioModule() {
  const { mode, t, state, getAuthHeaders, addQAPlan, addTestCasesToPlan, updateTestCaseStatus, addBug, updateBugStatus, pushToast } = useNexus();
  const [tab, setTab] = useState<'plans' | 'bugs' | 'checklists'>('plans');
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [bugOpen, setBugOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [draftingForPlan, setDraftingForPlan] = useState<string | null>(null);

  const [bTitle, setBTitle] = useState('');
  const [bProject, setBProject] = useState(state.projects[0]?.id || '');
  const [bSeverity, setBSeverity] = useState<QABug['severity']>('medium');
  const [bSteps, setBSteps] = useState('');

  const [pTitle, setPTitle] = useState('');
  const [pProject, setPProject] = useState(state.projects[0]?.id || '');
  const [pDesc, setPDesc] = useState('');

  const handleAIDraftCases = async (planId: string, title: string, desc: string) => {
    setDraftingForPlan(planId);
    try {
      if (mode !== 'cloud') {
        pushToast('Protected AI endpoints require signing in with a verified Firebase account.', 'error');
        return;
      }
      const headers = await getAuthHeaders();
      const res = await fetch('/api/ai/utility', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          organizationId: state.organization.id,
          task: 'qa_cases',
          input: `Test Plan: ${title}\nDescription: ${desc}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || 'Failed to draft AI test cases.', 'error');
        return;
      }
      const drafted: QATestCase[] = (data.result || []).map((c: Omit<QATestCase, 'id' | 'status' | 'origin'>, idx: number) => ({
        id: `tc_ai_${Date.now()}_${idx}`,
        title: c.title,
        preconditions: c.preconditions,
        steps: c.steps,
        expectedResult: c.expectedResult,
        status: 'untested',
        origin: 'ai_draft',
      }));
      const saved = await addTestCasesToPlan(planId, drafted);
      if (saved.ok) {
        pushToast(`Added ${drafted.length} AI-drafted test cases (unexecuted).`, 'success');
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Error drafting cases.', 'error');
    } finally {
      setDraftingForPlan(null);
    }
  };

  return (
    <div>
      <PageHeader
        title={t.nav.modules.qa.title}
        description={t.nav.modules.qa.desc}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setPlanOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              {t.qa.newPlan}
            </Button>
            <Button variant="primary" size="sm" onClick={() => setBugOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              {t.qa.newBug}
            </Button>
          </>
        }
      />

      <TabBar
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'plans', label: t.qa.testPlans, count: state.qaPlans.length },
          { id: 'bugs', label: t.qa.bugReports, count: state.qaBugs.length },
          { id: 'checklists', label: t.qa.checklists },
        ]}
      />

      {tab === 'plans' && (
        <div className="space-y-5">
          {state.qaPlans.map((plan) => (
            <Surface
              key={plan.id}
              title={plan.title}
              subtitle={`${state.projects.find((p) => p.id === plan.projectId)?.name || 'Project'} · ${plan.description}`}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={draftingForPlan === plan.id}
                  onClick={() => handleAIDraftCases(plan.id, plan.title, plan.description)}
                >
                  {draftingForPlan === plan.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {t.qa.generateCasesAI}
                </Button>
              }
            >
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                      <th className="py-2 pr-4">Test Case</th>
                      <th className="py-2 pr-4">Origin</th>
                      <th className="py-2 pr-4">Expected Result</th>
                      <th className="py-2">{t.common.status}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {plan.testCases.map((tc) => (
                      <tr key={tc.id}>
                        <td className="py-2.5 pr-4">
                          <p className="font-medium text-[#0F172A] text-xs">{tc.title}</p>
                          <p className="text-[11px] text-[#64748B] mt-0.5">{tc.steps}</p>
                        </td>
                        <td className="py-2.5 pr-4 whitespace-nowrap">
                          <StatusText tone={tc.origin === 'ai_draft' && tc.status === 'untested' ? 'warning' : 'neutral'}>
                            {tc.origin === 'ai_draft' && tc.status === 'untested' ? t.qa.aiDraftLabel : t.qa.executedLabel}
                          </StatusText>
                        </td>
                        <td className="py-2.5 pr-4 text-xs text-[#475569]">{tc.expectedResult}</td>
                        <td className="py-2.5">
                          <select
                            aria-label={`Result for ${tc.title}`}
                            value={tc.status}
                            onChange={(e) => updateTestCaseStatus(plan.id, tc.id, e.target.value as QATestCase['status'])}
                            className="text-xs border border-[#CBD5E1] rounded px-2 py-1 bg-white"
                          >
                            <option value="untested">Untested</option>
                            <option value="pass">Pass</option>
                            <option value="fail">Fail</option>
                            <option value="blocked">Blocked</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Surface>
          ))}
        </div>
      )}

      {tab === 'bugs' && (
        <Surface title={t.qa.bugReports}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                  <th className="py-2.5 pr-4">Bug</th>
                  <th className="py-2.5 pr-4">Project</th>
                  <th className="py-2.5 pr-4">Severity</th>
                  <th className="py-2.5">{t.common.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {state.qaBugs.map((bug) => (
                  <tr key={bug.id}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-[#0F172A]">{bug.title}</p>
                      <p className="text-xs text-[#64748B] mt-0.5">{bug.stepsToReproduce}</p>
                    </td>
                    <td className="py-3 pr-4 text-xs text-[#475569] whitespace-nowrap">
                      {state.projects.find((p) => p.id === bug.projectId)?.name || '—'}
                    </td>
                    <td className="py-3 pr-4 capitalize">
                      <StatusText tone={bug.severity === 'critical' || bug.severity === 'high' ? 'danger' : 'warning'}>
                        {bug.severity}
                      </StatusText>
                    </td>
                    <td className="py-3">
                      <select
                        aria-label={`Status for ${bug.title}`}
                        value={bug.status}
                        onChange={(e) => updateBugStatus(bug.id, e.target.value as QABug['status'])}
                        className="text-xs border border-[#CBD5E1] rounded px-2 py-1 bg-white"
                      >
                        <option value="open">Open</option>
                        <option value="triaged">Triaged</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Surface>
      )}

      {tab === 'checklists' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {QUALITY_CHECKLISTS.map((group) => (
            <Surface key={group.group} title={group.group}>
              <div className="space-y-2.5">
                {group.items.map((item) => {
                  const key = `${group.group}:${item}`;
                  return (
                    <label key={key} className="flex items-start gap-2.5 text-xs text-[#334155] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedItems[key])}
                        onChange={(e) => setCheckedItems((prev) => ({ ...prev, [key]: e.target.checked }))}
                        className="mt-0.5 rounded border-[#CBD5E1]"
                      />
                      <span>{item}</span>
                    </label>
                  );
                })}
              </div>
            </Surface>
          ))}
        </div>
      )}

      <Modal open={bugOpen} onOpenChange={setBugOpen} title={t.qa.newBug}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            addBug({
              projectId: bProject || state.projects[0]?.id || '',
              title: bTitle.trim(),
              severity: bSeverity,
              status: 'open',
              stepsToReproduce: bSteps.trim(),
              assigneeId: state.members[0]?.userId || 'demo_owner',
            });
            setBTitle(''); setBSteps('');
            setBugOpen(false);
          }}
        >
          <Input label="Bug Title" value={bTitle} onChange={(e) => setBTitle(e.target.value)} required />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Project" value={bProject} onChange={(e) => setBProject(e.target.value)}>
              {state.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
            <Select label="Severity" value={bSeverity} onChange={(e) => setBSeverity(e.target.value as QABug['severity'])}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </Select>
          </div>
          <Textarea label="Steps to Reproduce" rows={3} value={bSteps} onChange={(e) => setBSteps(e.target.value)} required />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setBugOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" variant="primary">{t.common.create}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={planOpen} onOpenChange={setPlanOpen} title={t.qa.newPlan}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            addQAPlan({
              projectId: pProject || state.projects[0]?.id || '',
              title: pTitle.trim(),
              description: pDesc.trim(),
              status: 'active',
              testCases: [],
            });
            setPTitle(''); setPDesc('');
            setPlanOpen(false);
          }}
        >
          <Input label="Plan Title" value={pTitle} onChange={(e) => setPTitle(e.target.value)} required />
          <Select label="Project" value={pProject} onChange={(e) => setPProject(e.target.value)}>
            {state.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
          <Textarea label="Description" rows={3} value={pDesc} onChange={(e) => setPDesc(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setPlanOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" variant="primary">{t.common.create}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
