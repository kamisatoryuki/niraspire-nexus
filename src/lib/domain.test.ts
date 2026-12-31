import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateProfitLargestRemainder,
  buildDeterministicSettlementId,
  buildPeriodSettlementPreview,
  computeFinancialSummary,
  computeProjectProfitability,
  convertMinorWithFx,
  filterTransactionsByPeriod,
  isValidPeriod,
} from './finance.js';
import { mergeUniqueByKey } from './pagination.js';
import { executeSandboxQuery } from './nl2sql.js';
import { runWorldSimulation } from './worldLogic.js';
import { hasPermission } from './permissions.js';
import {
  buildInvitationUrl,
  isInvitableRole,
  isInvitationExpired,
  parseInvitationParams,
  validateInvitationForUser,
} from './invitations.js';
import type { FinancialTransaction, OrgInvitation, ProfitPolicy } from '../types/nexus.js';

function makeTx(overrides: Partial<FinancialTransaction>): FinancialTransaction {
  return {
    id: 'tx_1',
    organizationId: 'org_test',
    type: 'income',
    amountMinor: 1000,
    currency: 'IDR',
    fxRateToBase: 1,
    baseAmountMinor: 1000,
    description: 'Test entry',
    category: 'General',
    date: '2026-12-10',
    status: 'posted',
    isDemo: false,
    createdBy: 'uid_owner',
    createdAt: '2026-12-10T00:00:00Z',
    ...overrides,
  };
}

describe('Financial Engine — Reversal & FX Correctness', () => {
  it('reverses income against income without affecting overhead or double-offsetting', () => {
    const txs = [
      makeTx({ id: 'tx_inc', type: 'income', baseAmountMinor: 500000, status: 'reversed' }),
      makeTx({
        id: 'rev_tx_inc',
        type: 'reversal',
        reversesTransactionId: 'tx_inc',
        reversesTransactionType: 'income',
        baseAmountMinor: -500000,
        status: 'posted',
      }),
      makeTx({ id: 'tx_ovh', type: 'overhead_expense', baseAmountMinor: 100000 }),
    ];
    const summary = computeFinancialSummary(txs);
    assert.equal(summary.totalIncomeMinor, 0);
    assert.equal(summary.projectExpenseMinor, 0);
    assert.equal(summary.overheadExpenseMinor, 100000);
    assert.equal(summary.netProfitMinor, -100000);
  });

  it('reverses project_expense against project expense (never overhead)', () => {
    const txs = [
      makeTx({ id: 'tx_pe', type: 'project_expense', projectId: 'prj_1', baseAmountMinor: 200000, status: 'reversed' }),
      makeTx({
        id: 'rev_tx_pe',
        type: 'reversal',
        projectId: 'prj_1',
        reversesTransactionId: 'tx_pe',
        reversesTransactionType: 'project_expense',
        baseAmountMinor: -200000,
      }),
      makeTx({ id: 'tx_inc', type: 'income', projectId: 'prj_1', baseAmountMinor: 500000 }),
    ];
    const summary = computeFinancialSummary(txs);
    assert.equal(summary.projectExpenseMinor, 0);
    assert.equal(summary.overheadExpenseMinor, 0);
    assert.equal(summary.grossProfitMinor, 500000);
    const proj = computeProjectProfitability('prj_1', txs);
    assert.equal(proj.expenseMinor, 0);
    assert.equal(proj.profitMinor, 500000);
  });

  it('reverses overhead_expense against overhead expense', () => {
    const txs = [
      makeTx({ id: 'tx_ov', type: 'overhead_expense', baseAmountMinor: 75000, status: 'reversed' }),
      makeTx({
        id: 'rev_tx_ov',
        type: 'reversal',
        reversesTransactionId: 'tx_ov',
        reversesTransactionType: 'overhead_expense',
        baseAmountMinor: -75000,
      }),
    ];
    const summary = computeFinancialSummary(txs);
    assert.equal(summary.overheadExpenseMinor, 0);
    assert.equal(summary.netProfitMinor, 0);
  });

  it('handles cross-period reversals accurately when lookup list is supplied', () => {
    const novTx = makeTx({ id: 'tx_nov', type: 'income', baseAmountMinor: 300000, date: '2026-11-15', status: 'reversed' });
    const decRev = makeTx({
      id: 'rev_tx_nov',
      type: 'reversal',
      reversesTransactionId: 'tx_nov',
      baseAmountMinor: -300000,
      date: '2026-12-03',
    });
    const all = [novTx, decRev];
    assert.equal(computeFinancialSummary(filterTransactionsByPeriod(all, '2026-11'), all).totalIncomeMinor, 300000);
    assert.equal(computeFinancialSummary(filterTransactionsByPeriod(all, '2026-12'), all).totalIncomeMinor, -300000);
    assert.equal(computeFinancialSummary(all).totalIncomeMinor, 0);
  });

  it('throws on orphan reversal with unknown original transaction type', () => {
    assert.throws(
      () => computeFinancialSummary([makeTx({ id: 'rev_orphan', type: 'reversal', baseAmountMinor: -100 })]),
      /cannot resolve its original transaction type/
    );
  });

  it('performs deterministic BigInt fixed-point FX conversion with currency mismatch guard', () => {
    // 100.00 USD (10000 minor cents) at 16000.50 IDR/USD -> 1,600,050 IDR (0 decimals)
    assert.equal(convertMinorWithFx(10000, '16000.5', 'USD', 'IDR'), 1600050);
    // 1,600,000 IDR at 0.0000625 USD/IDR -> 100.00 USD (10000 cents)
    assert.equal(convertMinorWithFx(1600000, '0.0000625', 'IDR', 'USD'), 10000);
    // Half-up rounding check
    assert.equal(convertMinorWithFx(1, '1.5', 'IDR', 'JPY'), 2);
    // Same-currency non-1 rate must be rejected
    assert.throws(() => convertMinorWithFx(1000, '1.05', 'USD', 'USD'), /Currency mismatch guard/);
  });

  it('filters periods strictly and builds deterministic settlement IDs', () => {
    assert.equal(isValidPeriod('2026-12'), true);
    assert.equal(isValidPeriod('2026-13'), false);
    assert.equal(isValidPeriod('2026-1'), false);
    assert.equal(buildDeterministicSettlementId('pol_default', '2026-12'), 'set_pol_default_2026-12');
    const txs = [
      makeTx({ id: 'a', date: '2026-11-30', baseAmountMinor: 100 }),
      makeTx({ id: 'b', date: '2026-12-01', baseAmountMinor: 250 }),
    ];
    assert.equal(computeFinancialSummary(filterTransactionsByPeriod(txs, '2026-12')).totalIncomeMinor, 250);
  });

  it('allocates profit strictly via BigInt largest remainder and rejects bad basis points', () => {
    const result = allocateProfitLargestRemainder(100, [
      { memberName: 'A', roleTitle: 'Lead', basisPoints: 3334 },
      { memberName: 'B', roleTitle: 'Eng', basisPoints: 3333 },
      { memberName: 'C', roleTitle: 'Ops', basisPoints: 3333 },
    ]);
    assert.equal(result.reduce((s, r) => s + r.allocatedMinor, 0), 100);
    assert.throws(
      () => allocateProfitLargestRemainder(100, [{ memberName: 'A', roleTitle: 'Lead', basisPoints: 9000 }]),
      /must sum to 10000/
    );
  });
});

describe('RBAC Permission Matrix', () => {
  it('enforces finance write and AI approval restrictions', () => {
    assert.equal(hasPermission('owner', 'finance:write'), true);
    assert.equal(hasPermission('finance_manager', 'finance:write'), true);
    assert.equal(hasPermission('engineer', 'finance:write'), false);
    assert.equal(hasPermission('member', 'finance:read'), false);
    assert.equal(hasPermission('owner', 'ai:approve'), true);
    assert.equal(hasPermission('project_lead', 'ai:approve'), true);
    assert.equal(hasPermission('finance_manager', 'ai:approve'), false);
    assert.equal(hasPermission('member', 'members:manage'), false);
  });
});

describe('NL2SQL Sandbox & World Logic', () => {
  const datasets = [
    {
      id: 'studio_metrics',
      name: 'Studio Metrics',
      description: 'Test',
      isDemo: true,
      rows: [
        { quarter: 'Q1', revenue_usd: 15000 },
        { quarter: 'Q2', revenue_usd: 22000 },
      ],
    },
  ];

  it('blocks destructive SQL commands', () => {
    const res = executeSandboxQuery('DROP TABLE studio_metrics', datasets);
    assert.equal(res.ok, false);
  });

  it('executes safe SELECT with WHERE filter', () => {
    const res = executeSandboxQuery('SELECT quarter, revenue_usd FROM studio_metrics WHERE revenue_usd > 18000', datasets);
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.rows.length, 1);
      assert.equal(res.rows[0].quarter, 'Q2');
    }
  });

  it('flags world logic contradictions accurately', () => {
    const ability = { id: 'ab1', name: 'Zero Burst', resourceId: 'r1', cost: 0, cooldownTicks: 0, effect: 'test', requiresFreeResource: true };
    const sim = runWorldSimulation(
      {
        id: 'w1',
        organizationId: 'org_test',
        name: 'Aether',
        genre: 'Fantasy',
        description: '',
        axioms: [{ id: 'ax1', statement: 'Energy cannot be free', category: 'conservation' }],
        resources: [{ id: 'r1', name: 'Aether', unit: 'u', maxCapacity: 10, renewableRatePerTick: 1, constrainedByAxiomId: 'ax1' }],
        abilities: [ability],
        simulations: [],
        isDemo: true,
        createdBy: 'u1',
        createdAt: '',
        updatedAt: '',
      },
      ability,
      3
    );
    assert.equal(sim.consistent, false);
    assert.ok(sim.contradictions.length >= 1);
  });
});
describe('Invitations — Validation, Expiry & Privilege Guards', () => {
  const nowMs = Date.parse('2026-12-30T12:00:00Z');
  const baseInvite: OrgInvitation = {
    id: 'inv_abc123',
    organizationId: 'org_niraspire',
    email: 'dev@niraspire.test',
    displayName: 'New Engineer',
    jobTitle: 'Backend Engineer',
    role: 'engineer',
    status: 'pending',
    invitedBy: 'uid_owner',
    expiresAt: '2027-01-06T12:00:00Z',
    isDemo: false,
    createdAt: '2026-12-30T12:00:00Z',
    updatedAt: '2026-12-30T12:00:00Z',
  };

  it('never permits owner role via invitation', () => {
    assert.equal(isInvitableRole('owner'), false);
    assert.equal(isInvitableRole('admin'), true);
    assert.equal(isInvitableRole('engineer'), true);
  });

  it('builds and parses valid invitation URLs and rejects invalid identifiers', () => {
    const url = buildInvitationUrl('https://nexus.example.com', 'org_niraspire', 'inv_abc123');
    const parsed = parseInvitationParams(new URL(url).search);
    assert.deepEqual(parsed, { orgId: 'org_niraspire', inviteId: 'inv_abc123' });
    assert.equal(parseInvitationParams('?inviteOrg=bad/path&inviteId=inv_1'), null);
    assert.equal(parseInvitationParams('?inviteOrg=org_1'), null);
  });

  it('accepts a valid pending unexpired invitation with case-insensitive verified email match', () => {
    const res = validateInvitationForUser(baseInvite, 'DEV@niraspire.test', true, nowMs);
    assert.equal(res.valid, true);
  });

  it('rejects unverified email, mismatched email, revoked, accepted reuse, expired, and owner-role invites', () => {
    assert.equal(validateInvitationForUser(baseInvite, 'dev@niraspire.test', false, nowMs).valid, false);
    assert.equal(validateInvitationForUser(baseInvite, 'other@niraspire.test', true, nowMs).valid, false);
    assert.equal(
      validateInvitationForUser({ ...baseInvite, status: 'revoked' }, 'dev@niraspire.test', true, nowMs).valid,
      false
    );
    assert.equal(
      validateInvitationForUser({ ...baseInvite, status: 'accepted' }, 'dev@niraspire.test', true, nowMs).valid,
      false
    );
    assert.equal(
      validateInvitationForUser(
        { ...baseInvite, expiresAt: '2026-12-29T12:00:00Z' },
        'dev@niraspire.test',
        true,
        nowMs
      ).valid,
      false
    );
    assert.equal(
      validateInvitationForUser({ ...baseInvite, role: 'owner' }, 'dev@niraspire.test', true, nowMs).valid,
      false
    );
    assert.equal(isInvitationExpired('not-a-date', nowMs), true);
    assert.equal(isInvitationExpired('2026-12-30T12:00:00Z', nowMs), true);
    assert.equal(isInvitationExpired('2026-12-30T12:00:01Z', nowMs), false);
  });

  it('computes cross-period reversals inside complete ledger period settlement math', () => {
    const all = [
      makeTx({ id: 'tx_nov', type: 'income', baseAmountMinor: 100000, date: '2026-11-10', status: 'reversed' }),
      makeTx({
        id: 'rev_tx_nov',
        type: 'reversal',
        reversesTransactionId: 'tx_nov',
        baseAmountMinor: -100000,
        date: '2026-12-02',
      }),
      makeTx({ id: 'tx_dec_inc', type: 'income', baseAmountMinor: 400000, date: '2026-12-15' }),
      makeTx({ id: 'tx_dec_exp', type: 'project_expense', baseAmountMinor: 100000, date: '2026-12-20' }),
    ];
    const decTxs = filterTransactionsByPeriod(all, '2026-12');
    const summary = computeFinancialSummary(decTxs, all);
    assert.equal(summary.totalIncomeMinor, 300000);
    assert.equal(summary.projectExpenseMinor, 100000);
    assert.equal(summary.netProfitMinor, 200000);
    const shares = allocateProfitLargestRemainder(summary.netProfitMinor, [
      { memberName: 'A', roleTitle: 'Lead', basisPoints: 6000 },
      { memberName: 'B', roleTitle: 'Eng', basisPoints: 4000 },
    ]);
    assert.equal(shares[0].allocatedMinor, 120000);
    assert.equal(shares[1].allocatedMinor, 80000);
  });
});

describe('Pagination & Period Settlement Preview', () => {
  const activePolicy: ProfitPolicy = {
    id: 'pol_studio',
    organizationId: 'org_test',
    name: 'Studio Split',
    currency: 'IDR',
    active: true,
    allocations: [
      { memberName: 'Lead', roleTitle: 'Founder', basisPoints: 6000 },
      { memberName: 'Dev', roleTitle: 'Engineer', basisPoints: 4000 },
    ],
    isDemo: true,
    createdBy: 'uid_owner',
    createdAt: '2026-12-01T00:00:00Z',
  };

  it('deduplicates paginated items by id and updates stale entries with incoming pages', () => {
    const existing = [
      { id: 'a', name: 'Old A' },
      { id: 'b', name: 'B' },
    ];
    const incoming = [
      { id: 'b', name: 'New B' },
      { id: 'c', name: 'C' },
    ];
    const merged = mergeUniqueByKey(existing, incoming, 'id');
    assert.deepEqual(merged, [
      { id: 'a', name: 'Old A' },
      { id: 'b', name: 'New B' },
      { id: 'c', name: 'C' },
    ]);

    const members = mergeUniqueByKey(
      [{ userId: 'u1', role: 'member' }],
      [{ userId: 'u1', role: 'admin' }, { userId: 'u2', role: 'engineer' }],
      'userId'
    );
    assert.equal(members.length, 2);
    assert.equal(members[0].role, 'admin');
  });

  it('builds deterministic settlement previews with complete snapshot and rejects inactive policies or bad periods', () => {
    const all = [
      makeTx({ id: 'tx_nov', type: 'income', baseAmountMinor: 100000, date: '2026-11-12', status: 'reversed' }),
      makeTx({
        id: 'rev_tx_nov',
        type: 'reversal',
        reversesTransactionId: 'tx_nov',
        baseAmountMinor: -100000,
        date: '2026-12-05',
      }),
      makeTx({ id: 'tx_dec_inc', type: 'income', baseAmountMinor: 500000, date: '2026-12-12' }),
      makeTx({ id: 'tx_dec_pe', type: 'project_expense', baseAmountMinor: 150000, date: '2026-12-14' }),
      makeTx({ id: 'tx_dec_ovh', type: 'overhead_expense', baseAmountMinor: 50000, date: '2026-12-18' }),
    ];

    const preview = buildPeriodSettlementPreview({
      orgId: 'org_test',
      policy: activePolicy,
      period: '2026-12',
      allTransactions: all,
      actorUid: 'uid_owner',
      isDemo: true,
    });

    assert.equal(preview.id, 'set_pol_studio_2026-12');
    assert.equal(preview.netProfitMinor, 200000);
    assert.equal(preview.isDemo, true);
    assert.deepEqual(preview.calculationSnapshot, {
      totalIncomeMinor: 400000,
      projectExpenseMinor: 150000,
      overheadExpenseMinor: 50000,
      grossProfitMinor: 250000,
      netProfitMinor: 200000,
      transactionCount: 4,
      policyName: 'Studio Split',
    });
    assert.equal(preview.allocations[0].allocatedMinor, 120000);
    assert.equal(preview.allocations[1].allocatedMinor, 80000);

    assert.throws(
      () =>
        buildPeriodSettlementPreview({
          orgId: 'org_test',
          policy: { ...activePolicy, active: false },
          period: '2026-12',
          allTransactions: all,
          actorUid: 'uid_owner',
          isDemo: true,
        }),
      /inactive/
    );

    assert.throws(
      () =>
        buildPeriodSettlementPreview({
          orgId: 'org_test',
          policy: activePolicy,
          period: '2026-13',
          allTransactions: all,
          actorUid: 'uid_owner',
          isDemo: true,
        }),
      /Invalid period/
    );
  });
});

