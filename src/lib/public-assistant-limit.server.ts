// Bounded issuance budget per server process. No visitor identifiers are persisted.
const buckets = new Map<string, { count: number; until: number }>();
export function allowPublicAssistant(ip: string, live: boolean, now = Date.now()) {
  for (const [key, value] of buckets) if (value.until <= now) buckets.delete(key);
  const prefix = live ? "live:" : "facts:";
  const keys = [prefix + ip.slice(0, 100), prefix + "global"];
  const limits = live ? [4, 30] : [60, 600];
  if (buckets.size > 5000) return false;
  if (keys.some((key, i) => (buckets.get(key)?.count ?? 0) >= limits[i]!)) return false;
  keys.forEach(key => { const b = buckets.get(key) ?? { count: 0, until: now + 60000 }; b.count++; buckets.set(key, b); });
  return true;
}
