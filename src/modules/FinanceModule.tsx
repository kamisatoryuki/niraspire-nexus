import React, { useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import {
  allocateProfitLargestRemainder,
  computeFinancialSummary,
  convertMinorWithFx,
  filterTransactionsByPeriod,
  formatMoney,
  isValidPeriod,
  toMinorUnits,
} from '../lib/finance';
import type { CurrencyCode, TransactionType } from '../types/nexus';
import { Button, Input, MetricTile, Modal, PageHeader, Select, StatusText, Surface, TabBar } from '../components/ui';

export function FinanceModule() {
  const {
    mode,
    transactionsComplete,
    t,
    language,
    state,
    can,
    recordTransaction,
    reverseTransaction,
    createInvoice,
    markInvoicePaid,
    runSettlement,
  } = useNexus();

  const [tab, setTab] = useState<'ledger' | 'invoices' | 'profit'>('ledger');
  const [txOpen, setTxOpen] = useState(false);
  const [invOpen, setInvOpen] = useState(false);
  const [settlementPeriod, setSettlementPeriod] = useState('2026-12');
  const [settlementError, setSettlementError] = useState('');

  // Transaction form
  const [txType, setTxType] = useState<TransactionType>('income');
  const [txAmount, setTxAmount] = useState('25000000');
  const [txCurrency, setTxCurrency] = useState<CurrencyCode>('IDR');
  const [txFx, setTxFx] = useState('1');
  const [txDesc, setTxDesc] = useState('');
  const [txCat, setTxCat] = useState('Client Revenue');
  const [txProject, setTxProject] = useState('');

  // Invoice form
  const [invNum, setInvNum] = useState(`INV-2026-0${state.invoices.length + 26}`);
  const [invClient, setInvClient] = useState(state.clients[0]?.id || '');
  const [invProject, setInvProject] = useState(state.projects[0]?.id || '');
  const [invAmount, setInvAmount] = useState('50000000');
  const [invCurrency, setInvCurrency] = useState<CurrencyCode>('IDR');
  const [invFx, setInvFx] = useState('1');
  const [invDue, setInvDue] = useState('2027-01-31');

  const summary = computeFinancialSummary(state.transactions);
  const baseCur = state.organization.defaultCurrency;
  const activePolicy = state.profitPolicies[0];
  const periodTxs = isValidPeriod(settlementPeriod)
    ? filterTransactionsByPeriod(state.transactions, settlementPeriod)
    : [];
  const periodSummary = computeFinancialSummary(periodTxs, state.transactions);
  const previewAllocations = activePolicy
    ? allocateProfitLargestRemainder(periodSummary.netProfitMinor, activePolicy.allocations)
    : [];

  return (
    <div>
      <PageHeader
        title={t.nav.modules.finance.title}
        description={t.finance.immutabilityNotice}
        actions={
          can('finance:write') && (
            <>
              <Button variant="secondary" size="sm" onClick={() => setInvOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                {t.finance.createInvoice}
              </Button>
              <Button variant="primary" size="sm" onClick={() => setTxOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                {t.finance.recordTransaction}
              </Button>
            </>
          )
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <MetricTile label={t.finance.income} value={formatMoney(summary.totalIncomeMinor, baseCur, language, true)} />
        <MetricTile label={t.finance.projectExpense} value={formatMoney(summary.projectExpenseMinor, baseCur, language, true)} />
        <MetricTile label={t.finance.overheadExpense} value={formatMoney(summary.overheadExpenseMinor, baseCur, language, true)} />
        <MetricTile label={t.finance.grossProfit} value={formatMoney(summary.grossProfitMinor, baseCur, language, true)} />
        <MetricTile
          label={t.finance.netProfit}
          value={formatMoney(summary.netProfitMinor, baseCur, language, true)}
          tone={summary.netProfitMinor >= 0 ? 'positive' : 'danger'}
        />
      </div>

      <TabBar
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'ledger', label: t.finance.ledger, count: state.transactions.length },
          { id: 'invoices', label: t.finance.invoices, count: state.invoices.length },
          { id: 'profit', label: t.finance.profitSharing, count: state.settlements.length },
        ]}
      />

      {tab === 'ledger' && (
        <Surface title={t.finance.ledger}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                  <th className="py-2.5 pr-4">{t.common.date}</th>
                  <th className="py-2.5 pr-4">Description</th>
                  <th className="py-2.5 pr-4">Type</th>
                  <th className="py-2.5 pr-4 text-right">Original</th>
                  <th className="py-2.5 pr-4 text-right">Base ({baseCur})</th>
                  <th className="py-2.5 pr-4">{t.common.status}</th>
                  <th className="py-2.5 text-right">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {state.transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 pr-4 font-mono text-xs text-[#64748B] tabular-nums whitespace-nowrap">{tx.date}</td>
                    <td className="py-3 pr-4">
                      <p className="text-[#0F172A] font-medium">{tx.description}</p>
                      <p className="text-xs text-[#64748B]">{tx.category} · FX {tx.fxRateToBase}</p>
                    </td>
                    <td className="py-3 pr-4 text-xs text-[#475569] capitalize whitespace-nowrap">{tx.type.replace('_', ' ')}</td>
                    <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      {formatMoney(tx.amountMinor, tx.currency, language)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs font-medium text-[#0F172A] tabular-nums whitespace-nowrap">
                      {formatMoney(tx.baseAmountMinor, baseCur, language)}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusText tone={tx.status === 'posted' ? 'positive' : 'warning'}>{tx.status}</StatusText>
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      {tx.status === 'posted' && tx.type !== 'reversal' && can('finance:write') && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => reverseTransaction(tx.id, 'Manual accounting correction')}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          {t.finance.reverseEntry}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Surface>
      )}

      {tab === 'invoices' && (
        <Surface title={t.finance.invoices}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                  <th className="py-2.5 pr-4">Invoice #</th>
                  <th className="py-2.5 pr-4">Client</th>
                  <th className="py-2.5 pr-4">Due Date</th>
                  <th className="py-2.5 pr-4 text-right">{t.common.amount}</th>
                  <th className="py-2.5 pr-4">{t.common.status}</th>
                  <th className="py-2.5 text-right">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {state.invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 pr-4 font-mono text-xs font-medium text-[#0F172A]">{inv.invoiceNumber}</td>
                    <td className="py-3 pr-4 text-[#334155]">
                      {state.clients.find((c) => c.id === inv.clientId)?.companyName || '—'}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-[#64748B] tabular-nums">{inv.dueDate}</td>
                    <td className="py-3 pr-4 text-right font-mono text-xs font-medium text-[#0F172A] tabular-nums">
                      {formatMoney(inv.amountMinor, inv.currency, language)}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusText
                        tone={inv.status === 'paid' ? 'positive' : inv.status === 'overdue' ? 'danger' : 'warning'}
                      >
                        {inv.status}
                      </StatusText>
                    </td>
                    <td className="py-3 text-right">
                      {inv.status !== 'paid' && can('finance:write') && (
                        <Button variant="secondary" size="sm" onClick={() => markInvoicePaid(inv.id)}>
                          {t.finance.markPaid}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Surface>
      )}

      {tab === 'profit' && activePolicy && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Surface
            title={activePolicy.name}
            subtitle={t.finance.allocationFormula}
            className="lg:col-span-7"
          >
            {mode === 'cloud' && (
              <div className="mb-4 p-3 rounded-md border border-[#FDE68A] bg-[#FFFBEB] text-xs text-[#92400E] leading-relaxed">
                <strong>Live final settlement execution disabled:</strong> Authoritative profit settlements require a trusted server-side Firebase Admin SDK environment, which is unavailable on Starter Tier. Client-submitted settlement writes are blocked by Firestore security rules. Read-only projections below use the complete paginated ledger.
              </div>
            )}

            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                  <th className="py-2 pr-4">Recipient</th>
                  <th className="py-2 pr-4">Share</th>
                  <th className="py-2 text-right">Projected ({baseCur})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {previewAllocations.map((row) => (
                  <tr key={row.memberName}>
                    <td className="py-2.5 pr-4">
                      <p className="font-medium text-[#0F172A]">{row.memberName}</p>
                      <p className="text-xs text-[#64748B]">{row.roleTitle}</p>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-[#475569] tabular-nums">
                      {(row.basisPoints / 100).toFixed(2)}%
                    </td>
                    <td className="py-2.5 text-right font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                      {formatMoney(row.allocatedMinor, baseCur, language)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-5 pt-4 border-t border-[#E2E8F0] flex flex-wrap items-end gap-3">
              <div className="w-40">
                <Input
                  label="Period (YYYY-MM)"
                  value={settlementPeriod}
                  onChange={(e) => {
                    setSettlementPeriod(e.target.value);
                    setSettlementError('');
                  }}
                />
              </div>
              {can('finance:write') && (
                <Button
                  variant="primary"
                  disabled={mode === 'cloud' || !activePolicy.active}
                  onClick={async () => {
                    const res = await runSettlement(activePolicy.id, settlementPeriod);
                    if (!res.ok) setSettlementError(res.error || t.finance.alreadySettled);
                  }}
                >
                  {mode === 'demo_preview' ? 'Run DEMO Settlement' : 'Settlement Locked (Server Required)'}
                </Button>
              )}
              <p className="text-xs text-[#64748B] w-full tabular-nums">
                Period {settlementPeriod}: {periodTxs.length} period tx ·{' '}
                {transactionsComplete ? `Complete ledger (${state.transactions.length} total)` : 'Ledger incomplete'} · Net pool:{' '}
                {formatMoney(periodSummary.netProfitMinor, baseCur, language)}
              </p>
              {!activePolicy.active && (
                <p className="text-xs text-[#DC2626] w-full">This policy is inactive and cannot be settled.</p>
              )}
              {settlementError && <p className="text-xs text-[#DC2626] w-full">{settlementError}</p>}
            </div>
          </Surface>

          <Surface title="Settlement History" className="lg:col-span-5">
            <div className="divide-y divide-[#E2E8F0]">
              {state.settlements.length === 0 ? (
                <p className="text-xs text-[#64748B] py-4">{t.common.emptyState}</p>
              ) : (
                state.settlements.map((s) => (
                  <div key={s.id} className="py-3">
                    <div className="flex items-center justify-between text-sm gap-2">
                      <span className="font-mono font-medium text-[#0F172A]">
                        {s.period}
                        {s.isDemo ? ' · DEMO' : ''}
                      </span>
                      <StatusText tone={s.isDemo ? 'info' : 'positive'}>
                        {s.isDemo ? 'DEMO' : s.status}
                      </StatusText>
                    </div>
                    <p className="font-mono text-xs text-[#475569] mt-1 tabular-nums">
                      Pool: {formatMoney(s.netProfitMinor, s.currency, language)}
                      {s.calculationSnapshot ? ` · ${s.calculationSnapshot.transactionCount} tx` : ''}
                    </p>
                  </div>
                ))
              )}
            </div>
          </Surface>
        </div>
      )}

      {/* Record Transaction Modal */}
      <Modal open={txOpen} onOpenChange={setTxOpen} title={t.finance.recordTransaction}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const minor = toMinorUnits(Number(txAmount) || 0, txCurrency);
              const fx = Number(txFx) || 1;
              const baseMinor = convertMinorWithFx(minor, txFx.trim() || '1', txCurrency, baseCur);
              const res = await recordTransaction({
                type: txType,
                amountMinor: minor,
                currency: txCurrency,
                fxRateToBase: fx,
                baseAmountMinor: baseMinor,
                description: txDesc.trim(),
                category: txCat.trim(),
                projectId: txProject || undefined,
                date: new Date().toISOString().slice(0, 10),
              });
              if (res.ok) {
                setTxDesc('');
                setTxOpen(false);
              }
            } catch (err) {
              setSettlementError(err instanceof Error ? err.message : 'Invalid transaction values.');
            }
          }}
        >
          <Select label="Transaction Type" value={txType} onChange={(e) => setTxType(e.target.value as TransactionType)}>
            <option value="income">{t.finance.income}</option>
            <option value="project_expense">{t.finance.projectExpense}</option>
            <option value="overhead_expense">{t.finance.overheadExpense}</option>
          </Select>
          <div className="grid grid-cols-3 gap-3">
            <Input label={t.common.amount} type="number" value={txAmount} onChange={(e) => setTxAmount(e.target.value)} required />
            <Select label={t.common.currency} value={txCurrency} onChange={(e) => setTxCurrency(e.target.value as CurrencyCode)}>
              <option value="IDR">IDR</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="SGD">SGD</option>
            </Select>
            <Input label="FX Rate to Base" type="number" step="any" value={txFx} onChange={(e) => setTxFx(e.target.value)} required />
          </div>
          <Input label="Description" value={txDesc} onChange={(e) => setTxDesc(e.target.value)} required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Category" value={txCat} onChange={(e) => setTxCat(e.target.value)} required />
            <Select label="Linked Project" value={txProject} onChange={(e) => setTxProject(e.target.value)}>
              <option value="">None (Overhead)</option>
              {state.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setTxOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" variant="primary">{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      {/* Create Invoice Modal */}
      <Modal open={invOpen} onOpenChange={setInvOpen} title={t.finance.createInvoice}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            createInvoice({
              invoiceNumber: invNum.trim(),
              clientId: invClient,
              projectId: invProject || undefined,
              amountMinor: toMinorUnits(Number(invAmount) || 0, invCurrency),
              currency: invCurrency,
              fxRateToBase: Number(invFx) || 1,
              status: 'sent',
              dueDate: invDue,
              notes: '',
            });
            setInvOpen(false);
          }}
        >
          <Input label="Invoice Number" value={invNum} onChange={(e) => setInvNum(e.target.value)} required />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Client" value={invClient} onChange={(e) => setInvClient(e.target.value)}>
              {state.clients.map((c) => <option key={c.id} value={c.id}>{c.companyName}</option>)}
            </Select>
            <Select label="Project" value={invProject} onChange={(e) => setInvProject(e.target.value)}>
              <option value="">None</option>
              {state.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label={t.common.amount} type="number" value={invAmount} onChange={(e) => setInvAmount(e.target.value)} required />
            <Select label={t.common.currency} value={invCurrency} onChange={(e) => setInvCurrency(e.target.value as CurrencyCode)}>
              <option value="IDR">IDR</option>
              <option value="USD">USD</option>
              <option value="SGD">SGD</option>
            </Select>
            <Input label="FX Rate" type="number" step="any" value={invFx} onChange={(e) => setInvFx(e.target.value)} required />
          </div>
          <Input label="Due Date" type="date" value={invDue} onChange={(e) => setInvDue(e.target.value)} required />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setInvOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" variant="primary">{t.common.create}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
