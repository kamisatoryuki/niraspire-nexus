import React, { useState } from 'react';
import { CheckCircle2, Circle, Plus } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import { computeProjectProfitability, formatMoney, toMinorUnits } from '../lib/finance';
import type { CurrencyCode, ProjectStatus, TaskPriority, TaskStatus } from '../types/nexus';
import { Button, EmptyState, Input, Modal, PageHeader, Select, StatusText, Surface, TabBar, Textarea } from '../components/ui';

const KANBAN_COLS: TaskStatus[] = ['backlog', 'todo', 'in_progress', 'review', 'done'];
const PROJECT_STATUSES: ProjectStatus[] = ['planning', 'active', 'on_hold', 'review', 'completed', 'archived'];

export function ProjectsModule() {
  const {
    t,
    language,
    state,
    can,
    addProject,
    updateProjectStatus,
    toggleMilestone,
    addTask,
    updateTaskStatus,
    mode,
    pagination,
    loadMore,
  } = useNexus();

  const [tab, setTab] = useState<'board' | 'list' | 'projects'>('board');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [projectOpen, setProjectOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);

  // Project form
  const [pName, setPName] = useState('');
  const [pClientId, setPClientId] = useState('');
  const [pBudget, setPBudget] = useState('100000000');
  const [pCurrency, setPCurrency] = useState<CurrencyCode>('IDR');
  const [pDeadline, setPDeadline] = useState('2027-03-15');
  const [pSummary, setPSummary] = useState('');

  // Task form
  const [tTitle, setTTitle] = useState('');
  const [tProjectId, setTProjectId] = useState(state.projects[0]?.id || '');
  const [tPriority, setTPriority] = useState<TaskPriority>('medium');
  const [tDue, setTDue] = useState('2027-01-18');
  const [tDesc, setTDesc] = useState('');

  const filteredTasks =
    selectedProjectId === 'all'
      ? state.tasks
      : state.tasks.filter((tk) => tk.projectId === selectedProjectId);

  const clientNameById = (id?: string) => state.clients.find((c) => c.id === id)?.companyName || 'Internal Studio';
  const memberNameById = (id?: string) => state.members.find((m) => m.userId === id)?.displayName || 'Unassigned';

  return (
    <div>
      <PageHeader
        title={t.nav.modules.projects.title}
        description={t.nav.modules.projects.desc}
        actions={
          can('projects:write') && (
            <>
              <Button variant="secondary" size="sm" onClick={() => setTaskOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                {t.projects.newTask}
              </Button>
              <Button variant="primary" size="sm" onClick={() => setProjectOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                {t.projects.newProject}
              </Button>
            </>
          )
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <TabBar
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'board', label: t.projects.boardView, count: filteredTasks.length },
            { id: 'list', label: t.projects.listView },
            { id: 'projects', label: 'Portfolio', count: state.projects.length },
          ]}
        />
        <select
          aria-label="Filter by project"
          value={selectedProjectId}
          onChange={(e) => setSelectedProjectId(e.target.value)}
          className="text-xs border border-[#CBD5E1] rounded-md px-2.5 py-1.5 bg-white text-[#0F172A] mb-4"
        >
          <option value="all">All Projects</option>
          {state.projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>

      {tab === 'board' && (
        <>
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4">
          {KANBAN_COLS.map((col) => {
            const colTasks = filteredTasks.filter((tk) => tk.status === col);
            return (
              <div key={col} className="bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg p-3 min-h-[260px]">
                <div className="flex items-center justify-between mb-3 px-1">
                  <span className="text-xs font-display font-semibold text-[#0F172A] capitalize">
                    {col.replace('_', ' ')}
                  </span>
                  <span className="text-xs font-mono text-[#64748B] tabular-nums">{colTasks.length}</span>
                </div>
                <div className="space-y-2.5">
                  {colTasks.map((task) => (
                    <div key={task.id} className="bg-white border border-[#E2E8F0] rounded-md p-3 space-y-2">
                      <p className="text-xs font-medium text-[#0F172A] leading-snug">{task.title}</p>
                      <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                        <span className="capitalize">{task.priority}</span>
                        <span className="tabular-nums">{task.dueDate}</span>
                      </div>
                      <select
                        aria-label={`Move task ${task.title}`}
                        value={task.status}
                        onChange={(e) => updateTaskStatus(task.id, e.target.value as TaskStatus)}
                        className="w-full text-[11px] border border-[#E2E8F0] rounded px-1.5 py-1 bg-[#F8FAFC] text-[#334155]"
                      >
                        {KANBAN_COLS.map((s) => (
                          <option key={s} value={s}>{s.replace('_', ' ')}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                  {colTasks.length === 0 && (
                    <p className="text-[11px] text-[#94A3B8] text-center py-6">No tasks</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {mode === 'cloud' && pagination.tasks.hasMore && (
          <div className="pt-4">
            <Button
              variant="ghost"
              size="sm"
              disabled={pagination.tasks.loading}
              onClick={() => loadMore('tasks')}
            >
              {pagination.tasks.loading ? 'Loading...' : 'Load more tasks'}
            </Button>
          </div>
        )}
        </>
      )}

      {tab === 'list' && (
        <Surface title={t.projects.listView}>
          {filteredTasks.length === 0 ? (
            <EmptyState title={t.common.emptyState} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                    <th className="py-2.5 pr-4">Task</th>
                    <th className="py-2.5 pr-4">Project</th>
                    <th className="py-2.5 pr-4">Assignee</th>
                    <th className="py-2.5 pr-4">{t.common.priority}</th>
                    <th className="py-2.5 pr-4">{t.common.deadline}</th>
                    <th className="py-2.5">{t.common.status}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredTasks.map((task) => (
                    <tr key={task.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 pr-4 font-medium text-[#0F172A]">{task.title}</td>
                      <td className="py-3 pr-4 text-xs text-[#64748B] whitespace-nowrap">
                        {state.projects.find((p) => p.id === task.projectId)?.name || '—'}
                      </td>
                      <td className="py-3 pr-4 text-xs text-[#475569] whitespace-nowrap">
                        {memberNameById(task.assigneeId)}
                      </td>
                      <td className="py-3 pr-4 capitalize">
                        <StatusText tone={task.priority === 'urgent' || task.priority === 'high' ? 'danger' : 'neutral'}>
                          {task.priority}
                        </StatusText>
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-[#64748B] tabular-nums whitespace-nowrap">{task.dueDate}</td>
                      <td className="py-3">
                        <select
                          aria-label={`Status for ${task.title}`}
                          value={task.status}
                          onChange={(e) => updateTaskStatus(task.id, e.target.value as TaskStatus)}
                          className="text-xs border border-[#CBD5E1] rounded px-2 py-1 bg-white"
                        >
                          {KANBAN_COLS.map((s) => (
                            <option key={s} value={s}>{s.replace('_', ' ')}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {mode === 'cloud' && pagination.tasks.hasMore && (
                <div className="pt-3 border-t border-[#F1F5F9]">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pagination.tasks.loading}
                    onClick={() => loadMore('tasks')}
                  >
                    {pagination.tasks.loading ? 'Loading...' : 'Load more tasks'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </Surface>
      )}

      {tab === 'projects' && (
        <>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {state.projects.map((p) => {
            const prof = computeProjectProfitability(p.id, state.transactions);
            return (
              <Surface
                key={p.id}
                title={p.name}
                subtitle={`${clientNameById(p.clientId)} · ${t.common.deadline}: ${p.deadline}`}
                action={
                  <select
                    aria-label={`Project status for ${p.name}`}
                    value={p.status}
                    onChange={(e) => updateProjectStatus(p.id, e.target.value as ProjectStatus)}
                    className="text-xs border border-[#CBD5E1] rounded px-2 py-1 bg-white"
                  >
                    {PROJECT_STATUSES.map((st) => (
                      <option key={st} value={st}>{t.projects.statuses[st]}</option>
                    ))}
                  </select>
                }
              >
                <p className="text-xs text-[#475569] leading-relaxed">{p.summary}</p>
                <div className="grid grid-cols-3 gap-3 mt-4 pt-3 border-t border-[#F1F5F9] text-xs">
                  <div>
                    <span className="text-[#64748B] block">{t.projects.budget}</span>
                    <span className="font-mono font-medium text-[#0F172A] tabular-nums">
                      {formatMoney(p.budgetMinor, p.currency, language, true)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block">{t.projects.profitability}</span>
                    <span className="font-mono font-medium text-[#15803D] tabular-nums">
                      {formatMoney(prof.profitMinor, state.organization.defaultCurrency, language, true)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block">{t.common.progress}</span>
                    <span className="font-mono font-medium text-[#0F172A] tabular-nums">{p.progress}%</span>
                  </div>
                </div>

                {(p.milestones?.length || 0) > 0 && (
                  <div className="mt-4 pt-3 border-t border-[#F1F5F9]">
                    <p className="text-xs font-medium text-[#0F172A] mb-2">{t.projects.milestones}</p>
                    <div className="space-y-1.5">
                      {p.milestones?.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => toggleMilestone(p.id, m.id)}
                          className="w-full flex items-center justify-between gap-2 text-left text-xs py-1 hover:bg-[#F8FAFC] rounded px-1"
                        >
                          <span className="flex items-center gap-2">
                            {m.completed ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                            ) : (
                              <Circle className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                            )}
                            <span className={m.completed ? 'line-through text-[#94A3B8]' : 'text-[#334155]'}>
                              {m.title}
                            </span>
                          </span>
                          <span className="font-mono text-[#94A3B8] tabular-nums">{m.dueDate}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {(p.revisions?.length || 0) > 0 && (
                  <div className="mt-4 pt-3 border-t border-[#F1F5F9]">
                    <p className="text-xs font-medium text-[#0F172A] mb-1.5">{t.projects.revisions}</p>
                    {p.revisions?.map((rev) => (
                      <div key={rev.id} className="text-xs flex items-center justify-between gap-2 py-1">
                        <span className="text-[#334155] truncate">{rev.title}</span>
                        <StatusText tone="warning">{rev.status}</StatusText>
                      </div>
                    ))}
                  </div>
                )}
              </Surface>
            );
          })}
        </div>
        {mode === 'cloud' && pagination.projects.hasMore && (
          <div className="pt-4">
            <Button
              variant="ghost"
              size="sm"
              disabled={pagination.projects.loading}
              onClick={() => loadMore('projects')}
            >
              {pagination.projects.loading ? 'Loading...' : 'Load more projects'}
            </Button>
          </div>
        )}
        </>
      )}

      {/* New Project Modal */}
      <Modal open={projectOpen} onOpenChange={setProjectOpen} title={t.projects.newProject}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            addProject({
              name: pName.trim(),
              clientId: pClientId || undefined,
              ownerId: state.members[0]?.userId || 'demo_owner',
              status: 'planning',
              budgetMinor: toMinorUnits(Number(pBudget) || 0, pCurrency),
              currency: pCurrency,
              progress: 0,
              deadline: pDeadline,
              summary: pSummary.trim(),
            });
            setPName(''); setPSummary('');
            setProjectOpen(false);
          }}
        >
          <Input label="Project Name" value={pName} onChange={(e) => setPName(e.target.value)} required />
          <Select label="Client (optional)" value={pClientId} onChange={(e) => setPClientId(e.target.value)}>
            <option value="">Internal Studio Project</option>
            {state.clients.map((c) => <option key={c.id} value={c.id}>{c.companyName}</option>)}
          </Select>
          <div className="grid grid-cols-3 gap-3">
            <Input label={t.projects.budget} type="number" value={pBudget} onChange={(e) => setPBudget(e.target.value)} required />
            <Select label={t.common.currency} value={pCurrency} onChange={(e) => setPCurrency(e.target.value as CurrencyCode)}>
              <option value="IDR">IDR</option>
              <option value="USD">USD</option>
              <option value="SGD">SGD</option>
            </Select>
            <Input label={t.common.deadline} type="date" value={pDeadline} onChange={(e) => setPDeadline(e.target.value)} />
          </div>
          <Textarea label="Summary" rows={3} value={pSummary} onChange={(e) => setPSummary(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setProjectOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" variant="primary">{t.common.create}</Button>
          </div>
        </form>
      </Modal>

      {/* New Task Modal */}
      <Modal open={taskOpen} onOpenChange={setTaskOpen} title={t.projects.newTask}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            addTask({
              projectId: tProjectId || state.projects[0]?.id || '',
              title: tTitle.trim(),
              description: tDesc.trim(),
              status: 'todo',
              priority: tPriority,
              assigneeId: state.members[0]?.userId || 'demo_owner',
              dueDate: tDue,
            });
            setTTitle(''); setTDesc('');
            setTaskOpen(false);
          }}
        >
          <Input label="Task Title" value={tTitle} onChange={(e) => setTTitle(e.target.value)} required />
          <Select label="Project" value={tProjectId} onChange={(e) => setTProjectId(e.target.value)}>
            {state.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Select label={t.common.priority} value={tPriority} onChange={(e) => setTPriority(e.target.value as TaskPriority)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </Select>
            <Input label={t.common.deadline} type="date" value={tDue} onChange={(e) => setTDue(e.target.value)} />
          </div>
          <Textarea label="Description" rows={3} value={tDesc} onChange={(e) => setTDesc(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setTaskOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" variant="primary">{t.common.create}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
