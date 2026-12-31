import type {
  CurrencyCode,
  FinancialTransaction,
  Language,
  ProfitPolicy,
  ProfitShareEntry,
  Settlement,
  SettlementAllocationResult,
} from '../types/nexus';

/**
 * ISO 4217 minor unit decimal exponents.
 * IDR and JPY operate in whole units (0 fractional decimals);
 * USD, EUR, SGD, GBP operate in cents/pence (2 fractional decimals).
 */
export const CURRENCY_EXPONENTS: Record<CurrencyCode, number> = {
  IDR: 0,
  JPY: 0,
  USD: 2,
  EUR: 2,
  SGD: 2,
  GBP: 2,
};

const FX_SCALE_DIGITS = 9;
const FX_SCALE = 10n ** BigInt(FX_SCALE_DIGITS); // 1_000_000_000n (nano-precision)
const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);
const MIN_SAFE_BIGINT = BigInt(Number.MIN_SAFE_INTEGER);

export function toMinorUnits(majorAmount: number, currency: CurrencyCode): number {
  if (!Number.isFinite(majorAmount)) {
    throw new RangeError(`Invalid amount for ${currency}`);
  }
  const factor = Math.pow(10, CURRENCY_EXPONENTS[currency] ?? 2);
  const rounded = Math.round(majorAmount * factor);
  if (!Number.isSafeInteger(rounded)) {
    throw new RangeError(`Amount exceeds safe integer range for ${currency}`);
  }
  return rounded;
}

export function fromMinorUnits(minorAmount: number, currency: CurrencyCode): number {
  const factor = Math.pow(10, CURRENCY_EXPONENTS[currency] ?? 2);
  return minorAmount / factor;
}

/**
 * Parses a positive decimal FX rate into fixed-point scaled BigInt (10^9 scale).
 * Rejects NaN, Infinity, non-positive values, and scientific/malformed strings.
 */
export function parseFxRateScaled(rate: string | number): bigint {
  const str = typeof rate === 'number' ? rate.toString() : rate.trim();
  if (!/^\d+(\.\d+)?$/.test(str)) {
    throw new RangeError(`Invalid FX rate format: "${str}". Use a positive decimal value.`);
  }
  const [intPart, fracPart = ''] = str.split('.');
  const paddedFrac = fracPart.slice(0, FX_SCALE_DIGITS).padEnd(FX_SCALE_DIGITS, '0');
  const scaled = BigInt(intPart) * FX_SCALE + BigInt(paddedFrac);
  if (scaled <= 0n) {
    throw new RangeError('FX rate must be strictly greater than zero.');
  }
  return scaled;
}

/**
 * Deterministic fixed-point FX conversion using BigInt arithmetic exclusively.
 * Adjusts for differences between source and base ISO 4217 minor-unit exponents.
 * Rounding rule: half-up away from zero on the final minor unit.
 * Rejects same-currency conversions with an FX rate other than 1.
 */
export function convertMinorWithFx(
  amountMinor: number,
  fxRateToBase: string | number,
  fromCurrency: CurrencyCode,
  baseCurrency: CurrencyCode
): number {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError('amountMinor must be a safe integer.');
  }
  const rateScaled = parseFxRateScaled(fxRateToBase);
  if (fromCurrency === baseCurrency && rateScaled !== FX_SCALE) {
    throw new RangeError(
      `Currency mismatch guard: FX rate for same currency (${fromCurrency} -> ${baseCurrency}) must be 1.`
    );
  }

  const fromExp = CURRENCY_EXPONENTS[fromCurrency] ?? 2;
  const baseExp = CURRENCY_EXPONENTS[baseCurrency] ?? 2;
  const expDiff = baseExp - fromExp;

  const sign = amountMinor < 0 ? -1n : 1n;
  const absAmount = BigInt(Math.abs(amountMinor));

  let numerator = absAmount * rateScaled;
  let denominator = FX_SCALE;
  if (expDiff > 0) {
    numerator *= 10n ** BigInt(expDiff);
  } else if (expDiff < 0) {
    denominator *= 10n ** BigInt(-expDiff);
  }

  // Deterministic half-up rounding away from zero
  const roundedAbs = (numerator + denominator / 2n) / denominator;
  const signedResult = roundedAbs * sign;

  if (signedResult > MAX_SAFE_BIGINT || signedResult < MIN_SAFE_BIGINT) {
    throw new RangeError('Converted base amount exceeds JavaScript safe integer range.');
  }
  return Number(signedResult);
}

export function formatMoney(
  minorAmount: number,
  currency: CurrencyCode,
  language: Language = 'en',
  compact = false
): string {
  const exponent = CURRENCY_EXPONENTS[currency] ?? 2;
  const value = fromMinorUnits(minorAmount, currency);
  const locale = language === 'id' ? 'id-ID' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    notation: compact ? 'compact' : 'standard',
    minimumFractionDigits: compact ? 0 : exponent,
    maximumFractionDigits: compact ? 1 : exponent,
  }).format(value);
}

export function validateProfitAllocations(allocations: ProfitShareEntry[]): void {
  if (allocations.length === 0) {
    throw new Error('At least one allocation entry is required');
  }
  let totalBps = 0;
  for (const entry of allocations) {
    if (!Number.isSafeInteger(entry.basisPoints) || entry.basisPoints < 0) {
      throw new RangeError(`Basis points must be a non-negative integer for ${entry.memberName}`);
    }
    totalBps += entry.basisPoints;
  }
  if (totalBps !== 10000) {
    throw new Error(`Allocation basis points must sum to 10000 (100%), received ${totalBps}`);
  }
}

/**
 * Deterministic largest-remainder distribution using BigInt exclusively.
 * Zero floating-point arithmetic is used for financial allocation.
 * Sum of allocatedMinor ALWAYS equals netProfitMinor exactly.
 */
export function allocateProfitLargestRemainder(
  netProfitMinor: number,
  allocations: ProfitShareEntry[]
): SettlementAllocationResult[] {
  if (!Number.isSafeInteger(netProfitMinor)) {
    throw new RangeError('netProfitMinor must be a safe integer');
  }
  validateProfitAllocations(allocations);

  const sign = netProfitMinor < 0 ? -1n : 1n;
  const pool = BigInt(Math.abs(netProfitMinor));
  const denom = 10000n;

  const baseShares = allocations.map((entry, idx) => {
    const bps = BigInt(entry.basisPoints);
    const numerator = pool * bps;
    const quotient = numerator / denom;
    const remainder = numerator % denom;
    return { idx, entry, quotient, remainder };
  });

  const sumQuotients = baseShares.reduce((acc, s) => acc + s.quotient, 0n);
  let remainingUnits = pool - sumQuotients;

  // Sort deterministically by largest remainder desc, then original index asc
  const ranked = [...baseShares].sort((a, b) => {
    if (b.remainder > a.remainder) return 1;
    if (b.remainder < a.remainder) return -1;
    return a.idx - b.idx;
  });

  for (let i = 0; i < ranked.length && remainingUnits > 0n; i++) {
    ranked[i].quotient += 1n;
    remainingUnits -= 1n;
  }

  // Restore original order and apply sign
  const finalByIdx = new Map(ranked.map((r) => [r.idx, r.quotient * sign]));
  return allocations.map((entry, idx) => ({
    memberName: entry.memberName,
    roleTitle: entry.roleTitle,
    basisPoints: entry.basisPoints,
    allocatedMinor: Number(finalByIdx.get(idx) ?? 0n),
  }));
}

export function isValidPeriod(period: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(period);
}

export function filterTransactionsByPeriod(
  transactions: FinancialTransaction[],
  period: string
): FinancialTransaction[] {
  if (!isValidPeriod(period)) {
    throw new RangeError(`Invalid period "${period}". Expected YYYY-MM.`);
  }
  return transactions.filter((tx) => tx.date.startsWith(period));
}

export function listAvailablePeriods(transactions: FinancialTransaction[]): string[] {
  const periods = new Set<string>();
  for (const tx of transactions) {
    const p = tx.date?.slice(0, 7);
    if (p && isValidPeriod(p)) periods.add(p);
  }
  return Array.from(periods).sort((a, b) => b.localeCompare(a));
}

export function buildDeterministicSettlementId(policyId: string, period: string): string {
  const cleanPolicy = policyId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const cleanPeriod = period.replace(/[^0-9-]/g, '');
  return `set_${cleanPolicy}_${cleanPeriod}`.slice(0, 128);
}

export interface FinancialSummary {
  totalIncomeMinor: number;
  projectExpenseMinor: number;
  overheadExpenseMinor: number;
  grossProfitMinor: number;
  netProfitMinor: number;
}

function assertSafeBigInt(value: bigint, label: string): number {
  if (value > MAX_SAFE_BIGINT || value < MIN_SAFE_BIGINT) {
    throw new RangeError(`${label} exceeds safe integer range.`);
  }
  return Number(value);
}

function resolveReversalTargetType(
  tx: FinancialTransaction,
  byId: Map<string, FinancialTransaction>
): 'income' | 'project_expense' | 'overhead_expense' | null {
  if (
    tx.reversesTransactionType === 'income' ||
    tx.reversesTransactionType === 'project_expense' ||
    tx.reversesTransactionType === 'overhead_expense'
  ) {
    return tx.reversesTransactionType;
  }
  if (tx.reversesTransactionId) {
    const orig = byId.get(tx.reversesTransactionId);
    if (
      orig &&
      (orig.type === 'income' || orig.type === 'project_expense' || orig.type === 'overhead_expense')
    ) {
      return orig.type;
    }
  }
  return null;
}

/**
 * Computes studio financial totals in integer base minor units using BigInt.
 *
 * Double-entry reversal invariant (prevents double-offsetting and misclassified reversals):
 * - All original posted/reversed entries are counted in their native bucket.
 * - Each reversal entry offsets the exact original bucket (`income`, `project_expense`,
 *   or `overhead_expense`) using its signed `baseAmountMinor`:
 *     - Reversing a +100 income entry stores `baseAmountMinor: -100` -> adds -100 to income (net 0).
 *     - Reversing a +40 project_expense entry stores `baseAmountMinor: -40` -> adds -40 to project expense (net 0).
 *     - Reversing a +25 overhead_expense entry stores `baseAmountMinor: -25` -> adds -25 to overhead (net 0).
 * - Optionally pass `allTransactionsForLookup` when computing a period slice so a reversal
 *   whose original entry sits in an earlier month still resolves its exact original bucket.
 */
export function computeFinancialSummary(
  transactions: FinancialTransaction[],
  allTransactionsForLookup?: FinancialTransaction[]
): FinancialSummary {
  const lookupSource = allTransactionsForLookup ?? transactions;
  const byId = new Map<string, FinancialTransaction>();
  for (const tx of lookupSource) {
    byId.set(tx.id, tx);
  }

  let totalIncome = 0n;
  let projectExpense = 0n;
  let overheadExpense = 0n;

  for (const tx of transactions) {
    if (!Number.isSafeInteger(tx.baseAmountMinor)) {
      throw new RangeError(`Transaction ${tx.id} has a non-safe-integer baseAmountMinor.`);
    }
    const amt = BigInt(tx.baseAmountMinor);
    if (tx.type === 'income') {
      totalIncome += amt;
    } else if (tx.type === 'project_expense') {
      projectExpense += amt;
    } else if (tx.type === 'overhead_expense') {
      overheadExpense += amt;
    } else if (tx.type === 'reversal') {
      const targetType = resolveReversalTargetType(tx, byId);
      if (targetType === 'income') {
        totalIncome += amt;
      } else if (targetType === 'project_expense') {
        projectExpense += amt;
      } else if (targetType === 'overhead_expense') {
        overheadExpense += amt;
      } else {
        // Explicit failure instead of silently misclassifying an orphan reversal into overhead
        throw new Error(
          `Reversal transaction ${tx.id} cannot resolve its original transaction type.`
        );
      }
    }
  }

  const grossProfit = totalIncome - projectExpense;
  const netProfit = grossProfit - overheadExpense;

  return {
    totalIncomeMinor: assertSafeBigInt(totalIncome, 'totalIncomeMinor'),
    projectExpenseMinor: assertSafeBigInt(projectExpense, 'projectExpenseMinor'),
    overheadExpenseMinor: assertSafeBigInt(overheadExpense, 'overheadExpenseMinor'),
    grossProfitMinor: assertSafeBigInt(grossProfit, 'grossProfitMinor'),
    netProfitMinor: assertSafeBigInt(netProfit, 'netProfitMinor'),
  };
}

export function computeProjectProfitability(
  projectId: string,
  transactions: FinancialTransaction[],
  allTransactionsForLookup?: FinancialTransaction[]
): { incomeMinor: number; expenseMinor: number; profitMinor: number } {
  const lookupSource = allTransactionsForLookup ?? transactions;
  const byId = new Map<string, FinancialTransaction>();
  for (const tx of lookupSource) {
    byId.set(tx.id, tx);
  }

  let income = 0n;
  let expense = 0n;
  for (const tx of transactions) {
    if (tx.projectId !== projectId) continue;
    if (!Number.isSafeInteger(tx.baseAmountMinor)) {
      throw new RangeError(`Transaction ${tx.id} has a non-safe-integer baseAmountMinor.`);
    }
    const amt = BigInt(tx.baseAmountMinor);
    if (tx.type === 'income') {
      income += amt;
    } else if (tx.type === 'project_expense') {
      expense += amt;
    } else if (tx.type === 'reversal') {
      const targetType = resolveReversalTargetType(tx, byId);
      if (targetType === 'income') income += amt;
      if (targetType === 'project_expense') expense += amt;
    }
  }
  return {
    incomeMinor: assertSafeBigInt(income, 'project incomeMinor'),
    expenseMinor: assertSafeBigInt(expense, 'project expenseMinor'),
    profitMinor: assertSafeBigInt(income - expense, 'project profitMinor'),
  };
}

/**
 * Computes a complete, deterministic, period-scoped settlement preview from a full transaction set.
 * NOTE: Read-only preview only — live authoritative settlements MUST be executed server-side.
 */
export function buildPeriodSettlementPreview(params: {
  orgId: string;
  policy: ProfitPolicy;
  period: string;
  allTransactions: FinancialTransaction[];
  actorUid: string;
  isDemo: boolean;
}): Settlement {
  const { orgId, policy, period, allTransactions, actorUid, isDemo } = params;
  if (!policy.active) {
    throw new Error(`Policy "${policy.name}" is inactive and cannot be settled.`);
  }
  if (!isValidPeriod(period)) {
    throw new Error(`Invalid period "${period}". Expected YYYY-MM.`);
  }
  const periodTxs = filterTransactionsByPeriod(allTransactions, period);
  const summary = computeFinancialSummary(periodTxs, allTransactions);
  const allocations = allocateProfitLargestRemainder(summary.netProfitMinor, policy.allocations);

  return {
    id: buildDeterministicSettlementId(policy.id, period),
    organizationId: orgId,
    policyId: policy.id,
    period,
    netProfitMinor: summary.netProfitMinor,
    currency: policy.currency,
    allocations,
    status: 'settled',
    calculationSnapshot: {
      totalIncomeMinor: summary.totalIncomeMinor,
      projectExpenseMinor: summary.projectExpenseMinor,
      overheadExpenseMinor: summary.overheadExpenseMinor,
      grossProfitMinor: summary.grossProfitMinor,
      netProfitMinor: summary.netProfitMinor,
      transactionCount: periodTxs.length,
      policyName: policy.name,
    },
    isDemo,
    createdBy: actorUid,
    createdAt: new Date().toISOString(),
  };
}

