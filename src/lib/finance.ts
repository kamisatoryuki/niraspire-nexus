import type {
  CurrencyCode,
  FinancialTransaction,
  Language,
  ProfitShareEntry,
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

export function toMinorUnits(majorAmount: number, currency: CurrencyCode): number {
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
  if (allocations.length === 0) {
    throw new Error('At least one allocation entry is required');
  }

  const totalBps = allocations.reduce((sum, entry) => sum + entry.basisPoints, 0);
  if (totalBps !== 10000) {
    throw new Error(`Allocation basis points must sum to 10000 (100%), received ${totalBps}`);
  }

  const sign = netProfitMinor < 0 ? -1n : 1n;
  const pool = BigInt(Math.abs(netProfitMinor));
  const denom = 10000n;

  const baseShares = allocations.map((entry, idx) => {
    const bps = BigInt(entry.basisPoints);
    if (bps < 0n) {
      throw new RangeError(`Basis points cannot be negative for ${entry.memberName}`);
    }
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

export interface FinancialSummary {
  totalIncomeMinor: number;
  projectExpenseMinor: number;
  overheadExpenseMinor: number;
  grossProfitMinor: number;
  netProfitMinor: number;
}

/**
 * Computes studio financial totals in integer base minor units.
 * Reversal entries neutralize the original posted entry cleanly.
 */
export function computeFinancialSummary(transactions: FinancialTransaction[]): FinancialSummary {
  let totalIncome = 0n;
  let projectExpense = 0n;
  let overheadExpense = 0n;

  for (const tx of transactions) {
    if (tx.status === 'reversed') continue;
    const amt = BigInt(Math.round(tx.baseAmountMinor));
    if (tx.type === 'income') {
      totalIncome += amt;
    } else if (tx.type === 'project_expense') {
      projectExpense += amt;
    } else if (tx.type === 'overhead_expense') {
      overheadExpense += amt;
    } else if (tx.type === 'reversal') {
      // Reversal entries store their signed offsetting effect
      if (amt >= 0n) {
        totalIncome += amt;
      } else {
        overheadExpense += -amt;
      }
    }
  }

  const grossProfit = totalIncome - projectExpense;
  const netProfit = grossProfit - overheadExpense;

  return {
    totalIncomeMinor: Number(totalIncome),
    projectExpenseMinor: Number(projectExpense),
    overheadExpenseMinor: Number(overheadExpense),
    grossProfitMinor: Number(grossProfit),
    netProfitMinor: Number(netProfit),
  };
}

export function computeProjectProfitability(
  projectId: string,
  transactions: FinancialTransaction[]
): { incomeMinor: number; expenseMinor: number; profitMinor: number } {
  let income = 0n;
  let expense = 0n;
  for (const tx of transactions) {
    if (tx.projectId !== projectId || tx.status === 'reversed') continue;
    const amt = BigInt(Math.round(tx.baseAmountMinor));
    if (tx.type === 'income') income += amt;
    if (tx.type === 'project_expense') expense += amt;
  }
  return {
    incomeMinor: Number(income),
    expenseMinor: Number(expense),
    profitMinor: Number(income - expense),
  };
}
