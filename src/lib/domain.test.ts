import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateProfitLargestRemainder,
  computeFinancialSummary,
  toMinorUnits,
} from './finance';
import { validateSafeSelectSQL, executeSandboxQuery } from './nl2sql';
import { analyzeWorldConsistency, runWorldSimulation } from './worldLogic';
import { hasPermission } from './permissions';
import type { FinancialTransaction, ResearchDataset, WorldSystem } from '../types/nexus';

test('allocateProfitLargestRemainder distributes exact sum with zero floating-point drift', () => {
  const result = allocateProfitLargestRemainder(100, [
    { memberName: 'Founder A', roleTitle: 'CEO', basisPoints: 3333 },
    { memberName: 'Founder B', roleTitle: 'CTO', basisPoints: 3333 },
    { memberName: 'Reserve', roleTitle: 'Studio', basisPoints: 3334 },
  ]);
  const sum = result.reduce((s, r) => s + r.allocatedMinor, 0);
  assert.equal(sum, 100);
  assert.deepEqual(result.map((r) => r.allocatedMinor), [33, 33, 34]);
});

test('allocateProfitLargestRemainder rejects basis points not equal to 10000', () => {
  assert.throws(() => {
    allocateProfitLargestRemainder(1000, [
      { memberName: 'A', roleTitle: 'CEO', basisPoints: 5000 },
      { memberName: 'B', roleTitle: 'CTO', basisPoints: 4000 },
    ]);
  });
});

test('computeFinancialSummary separates project expenses, overhead, and reversed entries', () => {
  const txs: FinancialTransaction[] = [
    {
      id: 't1', organizationId: 'o1', type: 'income', amountMinor: 10000000, currency: 'IDR',
      fxRateToBase: 1, baseAmountMinor: 10000000, description: 'Client payment', category: 'Revenue',
      date: '2026-12-01', status: 'posted', isDemo: true, createdBy: 'u1', createdAt: '2026-12-01T00:00:00Z',
    },
    {
      id: 't2', organizationId: 'o1', type: 'project_expense', amountMinor: 3000000, currency: 'IDR',
      fxRateToBase: 1, baseAmountMinor: 3000000, description: 'Contractor', category: 'Delivery',
      date: '2026-12-02', status: 'posted', isDemo: true, createdBy: 'u1', createdAt: '2026-12-02T00:00:00Z',
    },
    {
      id: 't3', organizationId: 'o1', type: 'overhead_expense', amountMinor: 1500000, currency: 'IDR',
      fxRateToBase: 1, baseAmountMinor: 1500000, description: 'Cloud infra', category: 'Overhead',
      date: '2026-12-03', status: 'posted', isDemo: true, createdBy: 'u1', createdAt: '2026-12-03T00:00:00Z',
    },
    {
      id: 't4', organizationId: 'o1', type: 'income', amountMinor: 5000000, currency: 'IDR',
      fxRateToBase: 1, baseAmountMinor: 5000000, description: 'Reversed entry', category: 'Revenue',
      date: '2026-12-04', status: 'reversed', isDemo: true, createdBy: 'u1', createdAt: '2026-12-04T00:00:00Z',
    },
  ];
  const summary = computeFinancialSummary(txs);
  assert.equal(summary.totalIncomeMinor, 10000000);
  assert.equal(summary.projectExpenseMinor, 3000000);
  assert.equal(summary.overheadExpenseMinor, 1500000);
  assert.equal(summary.grossProfitMinor, 7000000);
  assert.equal(summary.netProfitMinor, 5500000);
  assert.equal(toMinorUnits(125.5, 'USD'), 12550);
});

test('NL2SQL strictly blocks destructive queries and SQL injection patterns', () => {
  const tables = { studio_metrics: ['quarter', 'region', 'revenue_usd', 'projects_shipped'] };
  assert.equal(validateSafeSelectSQL('DROP TABLE studio_metrics', tables).allowed, false);
  assert.equal(validateSafeSelectSQL('SELECT * FROM studio_metrics; DELETE FROM studio_metrics', tables).allowed, false);
  assert.equal(validateSafeSelectSQL('SELECT * FROM production_users', tables).allowed, false);
  assert.equal(validateSafeSelectSQL('SELECT quarter, revenue_usd FROM studio_metrics WHERE revenue_usd > 10000', tables).allowed, true);

  const datasets: ResearchDataset[] = [
    {
      id: 'studio_metrics',
      name: 'Studio Metrics (Demo)',
      description: 'Isolated demo dataset',
      isDemo: true,
      rows: [
        { quarter: 'Q1', region: 'APAC', revenue_usd: 18000, projects_shipped: 4 },
        { quarter: 'Q2', region: 'EU', revenue_usd: 29500, projects_shipped: 6 },
      ],
    },
  ];
  const res = executeSandboxQuery("SELECT quarter, region FROM studio_metrics WHERE revenue_usd > 20000", datasets);
  assert.equal(res.ok, true);
  assert.equal(res.rows.length, 1);
  assert.equal(res.rows[0].region, 'EU');
});

test('World Logic consistency engine flags conservation contradictions', () => {
  const world: WorldSystem = {
    id: 'w1',
    organizationId: 'org1',
    name: 'Aether Drift',
    genre: 'Hard Sci-Fi',
    description: 'Conservation-bound orbital station physics.',
    axioms: [{ id: 'a1', statement: 'Energy cannot be created without mass conversion.', category: 'conservation' }],
    resources: [{ id: 'r1', name: 'Flux', unit: 'MW', maxCapacity: 100, renewableRatePerTick: 10 }],
    abilities: [
      { id: 'ab1', name: 'Zero-Point Pulse', resourceId: 'r1', cost: 20, cooldownTicks: 1, effect: 'Burst', requiresFreeResource: true },
      { id: 'ab2', name: 'Shield Relay', resourceId: 'r1', cost: 40, cooldownTicks: 1, effect: 'Deflect', requiresFreeResource: false },
    ],
    simulations: [],
    isDemo: true,
    createdBy: 'u1',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  };
  const report = analyzeWorldConsistency(world);
  assert.equal(report.consistent, false);
  assert.equal(report.contradictions.length, 1);
  const sim = runWorldSimulation(world, world.abilities[1], 4);
  assert.equal(sim.log.length, 4);
  assert.equal(sim.startingResource, 100);
});

test('RBAC permission matrix isolates financial and governance mutations', () => {
  assert.equal(hasPermission('owner', 'finance:write'), true);
  assert.equal(hasPermission('finance_manager', 'finance:write'), true);
  assert.equal(hasPermission('engineer', 'finance:write'), false);
  assert.equal(hasPermission('member', 'ai:approve'), false);
  assert.equal(hasPermission('project_lead', 'ai:approve'), true);
});
