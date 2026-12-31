import React, { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Check, Copy, Plus } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import { computeFinancialSummary, filterTransactionsByPeriod, formatMoney, listAvailablePeriods } from '../lib/finance';
import { formatLocaleDate } from '../lib/i18n';
import { buildInvitationUrl, INVITABLE_ROLES, isInvitationExpired } from '../lib/invitations';
import { ROLE_LABELS } from '../lib/permissions';
import type { Role } from '../types/nexus';
import { Button, Input, MetricTile, Modal, PageHeader, Select, StatusText, Surface, TabBar } from '../components/ui';

export function NexusCoreModule() {
  const {
    mode,
    firebaseStatus,
    t,
    language,
    state,
    transactionsComplete,
    pagination,
    loadMore,
    can,
    pushToast,
    setActiveModule,
    updateOrganization,
    addMember,
    revokeInvitation,
    updateMemberRole,
    seedDemoToCloud,
  } = useNexus();

  const [tab, setTab] = useState<'overview' | 'members' | 'settings'>('overview');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newRole, setNewRole] = useState<Role>('engineer');
  const [newExpiryDays, setNewExpiryDays] = useState('7');
  const [latestInviteUrl, setLatestInviteUrl] = useState('');
  const [copiedInviteId, setCopiedInviteId] = useState('');

  const [orgName, setOrgName] = useState(state.organization.name);
  const [orgTagline, setOrgTagline] = useState(state.organization.tagline);
  const [orgCountry, setOrgCountry] = useState(state.organization.country || 'Indonesia');

  const availablePeriods = listAvailablePeriods(state.transactions);
  const [selectedPeriod, setSelectedPeriod] = useState<string>(availablePeriods[0] || 'all');
  const activePeriod = selectedPeriod !== 'all' && availablePeriods.includes(selectedPeriod)
    ? selectedPeriod
    : availablePeriods[0] || 'all';
  const filteredTransactions =
    selectedPeriod === 'all' || availablePeriods.length === 0
      ? state.transactions
      : filterTransactionsByPeriod(state.transactions, activePeriod);
  const financeSummary = computeFinancialSummary(filteredTransactions, state.transactions);
  const baseCur = state.organization.defaultCurrency;
  const periodLabel = selectedPeriod === 'all' || availablePeriods.length === 0 ? 'All time' : activePeriod;

  const activeProjectsCount = state.projects.filter((p) => p.status === 'active' || p.status === 'review').length;
  const activeLeadsCount = state.leads.filter((l) => l.stage !== 'won' && l.stage !== 'lost').length;
  const openTasksCount = state.tasks.filter((tk) => tk.status !== 'done').length;
  const outstandingInvoicesCount = state.invoices.filter((i) => i.status === 'sent' || i.status === 'overdue').length;
  const pendingRevisionsCount = state.projects.reduce(
    (sum, p) => sum + (p.revisions?.filter((r) => r.status === 'pending' || r.status === 'in_review').length || 0),
    0
  );
  const unreadNotifCount = state.notifications.filter((n) => !n.read).length;

  const totalExpenses = financeSummary.projectExpenseMinor + financeSummary.overheadExpenseMinor;
  const chartData = [
    { name: t.finance.income, value: financeSummary.totalIncomeMinor },
    { name: t.finance.projectExpense, value: financeSummary.projectExpenseMinor },
    { name: t.finance.overheadExpense, value: financeSummary.overheadExpenseMinor },
    { name: t.finance.grossProfit, value: financeSummary.grossProfitMinor },
    { name: t.finance.netProfit, value: financeSummary.netProfitMinor },
  ];

  const pipelineCounts = ['new', 'qualified', 'discovery', 'proposal_sent', 'negotiation', 'won', 'lost'].map(
    (stage) => ({
      stage: t.crm.stages[stage] || stage,
      count: state.leads.filter((l) => l.stage === stage).length,
    })
  );

  const copyInviteUrl = async (url: string, key: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInviteId(key);
      pushToast('Invitation link copied to clipboard.', 'success');
      setTimeout(() => setCopiedInviteId((curr) => (curr === key ? '' : curr)), 2500);
    } catch {
      pushToast(`Copy manually: ${url}`, 'info');
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim()) return;
    const res = await addMember(
      {
        userId: `mem_${Date.now().toString(36)}`,
        displayName: newName.trim(),
        email: newEmail.trim(),
        jobTitle: newTitle.trim() || 'Team Member',
        role: newRole,
        status: 'invited',
      },
      Number(newExpiryDays) || 7
    );
    if (res.ok) {
      if (res.inviteUrl) setLatestInviteUrl(res.inviteUrl);
      setNewName('');
      setNewEmail('');
      setNewTitle('');
      setNewExpiryDays('7');
      setInviteOpen(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={t.dashboard.welcome}
        description={t.dashboard.subtitle}
        actions={
          <>
            {mode === 'cloud' && !state.organization.demoSeeded && can('org:manage') && (
              <Button variant="secondary" size="sm" onClick={seedDemoToCloud}>
                {t.common.seedDemoToCloud}
              </Button>
            )}
            <Button variant="primary" size="sm" onClick={() => setActiveModule('projects')}>
              {t.nav.modules.projects.title}
            </Button>
          </>
        }
      />

      <TabBar
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: t.nav.groups.overview },
          { id: 'members', label: t.dashboard.memberDirectory, count: state.members.length },
          { id: 'settings', label: t.dashboard.orgProfile },
        ]}
      />

      {tab === 'overview' && (
        <div className="space-y-6">
          {/* Reporting Period Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#64748B]">
              Financial metrics scoped to:{' '}
              <span className="font-mono font-medium text-[#0F172A]">{periodLabel}</span>
              {' · '}
              {transactionsComplete
                ? `Complete ledger (${state.transactions.length} tx)`
                : 'Ledger incomplete (reload required)'}
            </p>
            <select
              aria-label="Reporting period"
              value={selectedPeriod === 'all' ? 'all' : activePeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="text-xs border border-[#CBD5E1] rounded-md px-2.5 py-1.5 bg-white text-[#0F172A]"
            >
              {availablePeriods.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
              <option value="all">All recorded periods</option>
            </select>
          </div>

          {/* Row 1: Financial Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricTile
              label={selectedPeriod === 'all' ? 'Total Income (All Time)' : `${t.finance.income} (${activePeriod})`}
              value={formatMoney(financeSummary.totalIncomeMinor, baseCur, language, true)}
              sublabel={`${baseCur} · ${state.organization.isDemo ? t.common.demoRecord : t.common.liveRecord}`}
            />
            <MetricTile
              label={selectedPeriod === 'all' ? 'Total Expenses (All Time)' : `Expenses (${activePeriod})`}
              value={formatMoney(totalExpenses, baseCur, language, true)}
              sublabel={`${t.finance.projectExpense} + ${t.finance.overheadExpense}`}
            />
            <MetricTile
              label={selectedPeriod === 'all' ? 'Net Profit (All Time)' : `${t.dashboard.netProfit} (${activePeriod})`}
              value={formatMoney(financeSummary.netProfitMinor, baseCur, language, true)}
              tone={financeSummary.netProfitMinor >= 0 ? 'positive' : 'danger'}
              sublabel={t.finance.grossProfit + ': ' + formatMoney(financeSummary.grossProfitMinor, baseCur, language, true)}
            />
            <MetricTile
              label={t.dashboard.outstandingInvoices}
              value={outstandingInvoicesCount}
              sublabel={`${state.invoices.filter((i) => i.status === 'overdue').length} overdue`}
            />
          </div>

          {/* Row 2: Operational Counters */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <MetricTile label={t.dashboard.activeProjects} value={activeProjectsCount} />
            <MetricTile label={t.dashboard.totalClients} value={state.clients.length} />
            <MetricTile label={t.dashboard.activeLeads} value={activeLeadsCount} />
            <MetricTile label={t.dashboard.openTasks} value={openTasksCount} />
            <MetricTile label={t.dashboard.pendingRevisions} value={pendingRevisionsCount} />
            <MetricTile label={t.dashboard.unreadNotifications} value={unreadNotifCount} />
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Surface title={t.dashboard.revenueVsExpenses} className="lg:col-span-7">
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                    <YAxis
                      tickFormatter={(v) => formatMoney(Number(v), baseCur, language, true)}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                      width={76}
                    />
                    <Tooltip
                      formatter={(v) => formatMoney(Number(v), baseCur, language)}
                      contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: '#CBD5E1' }}
                    />
                    <Bar dataKey="value" fill="#0F172A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Surface>

            <Surface title={t.dashboard.pipelineHealth} className="lg:col-span-5">
              <div className="space-y-3">
                {pipelineCounts.map((row) => (
                  <div key={row.stage} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-[#475569] truncate">{row.stage}</span>
                    <div className="flex items-center gap-3">
                      <div className="w-28 h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#2563EB] rounded-full"
                          style={{
                            width: `${state.leads.length ? Math.round((row.count / state.leads.length) * 100) : 0}%`,
                          }}
                        />
                      </div>
                      <span className="font-mono text-xs font-medium text-[#0F172A] tabular-nums w-5 text-right">
                        {row.count}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Surface>
          </div>

          {/* Audit Feed + Connections */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Surface title={t.dashboard.recentActivity} className="lg:col-span-8">
              <div className="divide-y divide-[#E2E8F0]">
                {state.auditLogs.length === 0 ? (
                  <p className="text-xs text-[#64748B] py-4">{t.common.emptyState}</p>
                ) : (
                  state.auditLogs.slice(0, 8).map((log) => (
                    <div key={log.id} className="py-3 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm text-[#0F172A]">{log.summary}</p>
                        <p className="text-xs text-[#64748B] mt-0.5">
                          {log.actorName} · {log.action} ·{' '}
                          {log.source === 'server_admin' ? 'Server-verified' : 'Member-authored activity'} ·{' '}
                          {log.isDemo ? t.common.demoRecord : t.common.liveRecord}
                        </p>
                      </div>
                      <span className="text-xs text-[#94A3B8] whitespace-nowrap tabular-nums">
                        {formatLocaleDate(log.createdAt, language)}
                      </span>
                    </div>
                  ))
                )}
                {mode === 'cloud' && pagination.auditLogs.hasMore && (
                  <div className="pt-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={pagination.auditLogs.loading}
                      onClick={() => loadMore('auditLogs')}
                    >
                      {pagination.auditLogs.loading ? 'Loading...' : 'Load more activity'}
                    </Button>
                  </div>
                )}
              </div>
            </Surface>

            <Surface title={t.dashboard.systemStatus} className="lg:col-span-4">
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#F1F5F9]">
                  <dt className="text-[#64748B]">Firestore Backend</dt>
                  <dd>
                    <StatusText tone={firebaseStatus === 'connected' ? 'positive' : 'warning'}>
                      {firebaseStatus === 'connected' ? 'Reachable' : firebaseStatus === 'offline' ? 'Offline' : 'Checking'}
                    </StatusText>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#F1F5F9]">
                  <dt className="text-[#64748B]">Workspace Mode</dt>
                  <dd>
                    <StatusText tone={mode === 'cloud' ? 'positive' : 'info'}>
                      {mode === 'cloud' ? t.brand.liveMode : t.brand.previewMode}
                    </StatusText>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#F1F5F9]">
                  <dt className="text-[#64748B]">Base Currency</dt>
                  <dd className="font-mono text-xs text-[#0F172A]">{baseCur}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#64748B]">AI Proposals Pending</dt>
                  <dd className="font-mono text-xs text-[#0F172A] tabular-nums">
                    {state.aiProposals.filter((p) => p.status === 'pending').length}
                  </dd>
                </div>
              </dl>
            </Surface>
          </div>
        </div>
      )}

      {tab === 'members' && (
        <Surface
          title={t.dashboard.memberDirectory}
          action={
            can('members:manage') && (
              <Button variant="primary" size="sm" onClick={() => setInviteOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                {t.dashboard.inviteMember}
              </Button>
            )
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                  <th className="py-2.5 pr-4">Name</th>
                  <th className="py-2.5 pr-4">Title</th>
                  <th className="py-2.5 pr-4">{t.common.email}</th>
                  <th className="py-2.5 pr-4">{t.common.role}</th>
                  <th className="py-2.5">{t.common.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {state.members.map((m) => (
                  <tr key={m.userId} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 pr-4 font-medium text-[#0F172A] whitespace-nowrap">{m.displayName}</td>
                    <td className="py-3 pr-4 text-[#475569] whitespace-nowrap">{m.jobTitle}</td>
                    <td className="py-3 pr-4 text-[#64748B] font-mono text-xs whitespace-nowrap">{m.email}</td>
                    <td className="py-3 pr-4">
                      {can('members:manage') ? (
                        <select
                          aria-label={`Role for ${m.displayName}`}
                          value={m.role}
                          onChange={(e) => updateMemberRole(m.userId, e.target.value as Role)}
                          className="text-xs border border-[#CBD5E1] rounded px-2 py-1 bg-white text-[#0F172A]"
                        >
                          {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r][language]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs text-[#475569]">{ROLE_LABELS[m.role][language]}</span>
                      )}
                    </td>
                    <td className="py-3">
                      <StatusText tone={m.status === 'active' ? 'positive' : 'warning'}>{m.status}</StatusText>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {latestInviteUrl && (
            <div className="mt-5 p-3.5 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#1E3A8A]">
                  Latest Invitation Link (email delivery is not configured — share directly)
                </p>
                <p className="font-mono text-xs text-[#1E40AF] break-all mt-1">{latestInviteUrl}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => copyInviteUrl(latestInviteUrl, 'latest')}>
                {copiedInviteId === 'latest' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedInviteId === 'latest' ? 'Copied' : 'Copy Link'}
              </Button>
            </div>
          )}

          {state.invitations.length > 0 && (
            <div className="mt-6 pt-5 border-t border-[#E2E8F0]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="text-xs font-semibold text-[#334155]">Pending & Historical Invitations</h3>
                <p className="text-[11px] text-[#64748B]">
                  Email delivery is not configured; copy and share each link with the invitee.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                      <th className="py-2 pr-4">Email</th>
                      <th className="py-2 pr-4">Name</th>
                      <th className="py-2 pr-4">{t.common.role}</th>
                      <th className="py-2 pr-4">Expires</th>
                      <th className="py-2 pr-4">{t.common.status}</th>
                      <th className="py-2 text-right">{t.common.actions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {state.invitations.map((inv) => {
                      const expired = inv.status === 'pending' && isInvitationExpired(inv.expiresAt);
                      const effectiveStatus = expired ? 'expired' : inv.status;
                      const url =
                        typeof window !== 'undefined'
                          ? buildInvitationUrl(window.location.origin, inv.organizationId, inv.id)
                          : '';
                      return (
                        <tr key={inv.id}>
                          <td className="py-2.5 pr-4 font-mono text-[#0F172A]">{inv.email}</td>
                          <td className="py-2.5 pr-4 text-[#475569]">{inv.displayName}</td>
                          <td className="py-2.5 pr-4 text-[#475569]">{ROLE_LABELS[inv.role][language]}</td>
                          <td className="py-2.5 pr-4 font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                            {formatLocaleDate(inv.expiresAt, language)}
                          </td>
                          <td className="py-2.5 pr-4">
                            <StatusText
                              tone={
                                effectiveStatus === 'accepted'
                                  ? 'positive'
                                  : effectiveStatus === 'pending'
                                    ? 'warning'
                                    : 'danger'
                              }
                            >
                              {effectiveStatus}
                            </StatusText>
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {effectiveStatus === 'pending' && url && (
                                <Button variant="secondary" size="sm" onClick={() => copyInviteUrl(url, inv.id)}>
                                  {copiedInviteId === inv.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                  {copiedInviteId === inv.id ? 'Copied' : 'Copy Link'}
                                </Button>
                              )}
                              {inv.status === 'pending' && can('members:manage') && (
                                <Button variant="ghost" size="sm" onClick={() => revokeInvitation(inv.id)}>
                                  Revoke
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Surface>
      )}

      {tab === 'settings' && (
        <Surface title={t.dashboard.orgProfile} className="max-w-2xl">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              updateOrganization({ name: orgName.trim(), tagline: orgTagline.trim(), country: orgCountry.trim() });
            }}
          >
            <Input label="Organization Name" value={orgName} onChange={(e) => setOrgName(e.target.value)} required />
            <Input label="Tagline" value={orgTagline} onChange={(e) => setOrgTagline(e.target.value)} />
            <Input label={t.common.country} value={orgCountry} onChange={(e) => setOrgCountry(e.target.value)} />
            <div className="pt-2">
              <Button type="submit" variant="primary" disabled={!can('org:manage')}>
                {t.common.save}
              </Button>
            </div>
          </form>
        </Surface>
      )}

      <Modal open={inviteOpen} onOpenChange={setInviteOpen} title={t.dashboard.inviteMember}>
        <form onSubmit={handleInvite} className="space-y-4">
          <Input label="Full Name" value={newName} onChange={(e) => setNewName(e.target.value)} required />
          <Input label={t.common.email} type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required />
          <Input label="Job Title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select label={t.common.role} value={newRole} onChange={(e) => setNewRole(e.target.value as Role)}>
              {INVITABLE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r][language]}
                </option>
              ))}
            </Select>
            <Input
              label="Expires In (days)"
              type="number"
              min={1}
              max={90}
              value={newExpiryDays}
              onChange={(e) => setNewExpiryDays(e.target.value)}
              required
            />
          </div>
          <p className="text-xs text-[#64748B] leading-relaxed">
            Owner role cannot be assigned via invitation. Email delivery is not configured — copy the generated link after creation and share it directly with the invitee.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setInviteOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" variant="primary">{t.common.create}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
