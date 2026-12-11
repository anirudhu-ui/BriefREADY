// In-memory per-IP limiter. Resets per serverless instance (acceptable for the hackathon).
const hits = new Map<string, number[]>();
const WINDOW = 60_000;
const LIMIT = Number(process.env.RATE_LIMIT_PER_MIN) || 20;

export function rateLimited(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (v.every((t) => now - t >= WINDOW)) hits.delete(k);
  return list.length > LIMIT;
}
