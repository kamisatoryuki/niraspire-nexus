import type { ResearchDataset } from '../types/nexus';

export interface NL2SQLValidationResult {
  allowed: boolean;
  reason?: string;
  normalizedQuery?: string;
  tableName?: string;
  selectedColumns?: string[];
  limit?: number;
}

const FORBIDDEN_KEYWORDS = [
  'INSERT',
  'UPDATE',
  'DELETE',
  'DROP',
  'ALTER',
  'CREATE',
  'TRUNCATE',
  'REPLACE',
  'MERGE',
  'GRANT',
  'REVOKE',
  'EXEC',
  'EXECUTE',
  'PRAGMA',
  'ATTACH',
  'UNION',
];

/**
 * Strict SELECT-only SQL validation strategy against an isolated demo dataset.
 * Never connects to production business data.
 */
export function validateSafeSelectSQL(
  rawQuery: string,
  allowedTables: Record<string, string[]>,
  maxRows = 25
): NL2SQLValidationResult {
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return { allowed: false, reason: 'Query cannot be empty.' };
  }

  // Block multi-statement injections and SQL comments
  if (trimmed.includes(';') || trimmed.includes('--') || trimmed.includes('/*') || trimmed.includes('*/')) {
    return {
      allowed: false,
      reason: 'Multi-statement semicolons and SQL comments are strictly prohibited.',
    };
  }

  const upper = trimmed.toUpperCase();
  if (!upper.startsWith('SELECT ')) {
    return { allowed: false, reason: 'Only SELECT statements are permitted in the NL2SQL sandbox.' };
  }

  for (const kw of FORBIDDEN_KEYWORDS) {
    const pattern = new RegExp(`\\b${kw}\\b`, 'i');
    if (pattern.test(trimmed)) {
      return { allowed: false, reason: `Forbidden SQL keyword detected: ${kw}.` };
    }
  }

  const match = trimmed.match(/^SELECT\s+(.+?)\s+FROM\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s+WHERE\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*(=|>|<|>=|<=)\s*(?:'([^']*)'|([0-9]+(?:\.[0-9]+)?)))?(?:\s+LIMIT\s+([0-9]+))?$/i);

  if (!match) {
    return {
      allowed: false,
      reason: 'Supported syntax: SELECT <cols|*> FROM <table> [WHERE <col> <op> <val>] [LIMIT <n>].',
    };
  }

  const [, colList, tableName, whereCol, , , , limitStr] = match;
  const allowedCols = allowedTables[tableName];
  if (!allowedCols) {
    return {
      allowed: false,
      reason: `Table '${tableName}' is not in the isolated sandbox allowlist.`,
    };
  }

  const selectedColumns =
    colList.trim() === '*'
      ? allowedCols
      : colList.split(',').map((c) => c.trim());

  for (const col of selectedColumns) {
    if (!allowedCols.includes(col)) {
      return {
        allowed: false,
        reason: `Column '${col}' is not allowed on table '${tableName}'.`,
      };
    }
  }

  if (whereCol && !allowedCols.includes(whereCol)) {
    return {
      allowed: false,
      reason: `Filter column '${whereCol}' is not allowed on table '${tableName}'.`,
    };
  }

  const requestedLimit = limitStr ? parseInt(limitStr, 10) : maxRows;
  const effectiveLimit = Math.min(Math.max(1, requestedLimit), maxRows);

  return {
    allowed: true,
    normalizedQuery: trimmed,
    tableName,
    selectedColumns,
    limit: effectiveLimit,
  };
}

export function executeSandboxQuery(
  rawQuery: string,
  datasets: ResearchDataset[]
): { ok: boolean; error?: string; columns: string[]; rows: Record<string, string | number>[]; executionMs: number } {
  const start = performance.now();
  const allowedTables: Record<string, string[]> = {};
  for (const ds of datasets) {
    if (ds.rows.length > 0) {
      allowedTables[ds.id] = Object.keys(ds.rows[0]);
    }
  }

  const validation = validateSafeSelectSQL(rawQuery, allowedTables, 25);
  if (!validation.allowed || !validation.tableName || !validation.selectedColumns) {
    return {
      ok: false,
      error: validation.reason,
      columns: [],
      rows: [],
      executionMs: Math.round((performance.now() - start) * 100) / 100,
    };
  }

  const dataset = datasets.find((d) => d.id === validation.tableName);
  if (!dataset) {
    return { ok: false, error: 'Dataset not found.', columns: [], rows: [], executionMs: 0 };
  }

  const whereMatch = rawQuery.trim().match(/\sWHERE\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*(=|>|<|>=|<=)\s*(?:'([^']*)'|([0-9]+(?:\.[0-9]+)?))/i);

  let filtered = dataset.rows;
  if (whereMatch) {
    const [, col, op, strVal, numVal] = whereMatch;
    const target = numVal !== undefined ? Number(numVal) : strVal;
    filtered = filtered.filter((row) => {
      const actual = row[col];
      if (op === '=') return String(actual).toLowerCase() === String(target).toLowerCase();
      const aNum = Number(actual);
      const tNum = Number(target);
      if (Number.isNaN(aNum) || Number.isNaN(tNum)) return false;
      if (op === '>') return aNum > tNum;
      if (op === '<') return aNum < tNum;
      if (op === '>=') return aNum >= tNum;
      if (op === '<=') return aNum <= tNum;
      return false;
    });
  }

  const limited = filtered.slice(0, validation.limit ?? 25).map((row) => {
    const projected: Record<string, string | number> = {};
    for (const col of validation.selectedColumns!) {
      projected[col] = row[col];
    }
    return projected;
  });

  return {
    ok: true,
    columns: validation.selectedColumns,
    rows: limited,
    executionMs: Math.round((performance.now() - start) * 100) / 100,
  };
}
