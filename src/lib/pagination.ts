/**
 * Pure, framework-agnostic pagination helpers safe for both browser and Node unit tests.
 */

/**
 * Deduplicates paginated records cleanly by `id` (or `userId` for members).
 * Preserves insertion order of existing keys while replacing stale records with incoming updates.
 */
export function mergeUniqueByKey<T extends Record<string, unknown>>(
  existing: T[],
  incoming: T[],
  keyField = 'id'
): T[] {
  const map = new Map<string, T>();
  for (const item of existing) {
    const k = String(item[keyField] ?? '');
    if (k) map.set(k, item);
  }
  for (const item of incoming) {
    const k = String(item[keyField] ?? '');
    if (k) map.set(k, item);
  }
  return Array.from(map.values());
}
