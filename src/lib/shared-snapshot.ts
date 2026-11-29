// Keep references to unchanged JSON subtrees so memoized views and effects only
// update for real changes. Intended for the application's plain JSON snapshots.
export function shareSnapshot<T>(previous: T, next: T): T {
  if (Object.is(previous, next)) return previous;
  if (!previous || !next || typeof previous !== 'object' || typeof next !== 'object') return next;
  if (Array.isArray(previous) !== Array.isArray(next)) return next;
  const a = previous as Record<string, unknown>, b = next as Record<string, unknown>;
  const keys = Object.keys(b);
  let same = Object.keys(a).length === keys.length;
  const result: Record<string, unknown> = Array.isArray(next) ? [] as unknown as Record<string, unknown> : {};
  for (const key of keys) {
    const value = shareSnapshot(a[key], b[key]);
    Object.defineProperty(result, key, { value, enumerable: true, writable: true, configurable: true });
    if (!Object.hasOwn(a, key) || value !== a[key]) same = false;
  }
  return same ? previous : result as T;
}
