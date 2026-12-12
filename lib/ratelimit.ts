// In-memory limiter: per client plus one global cap that protects model spend. Resets per serverless instance.
const hits = new Map<string, number[]>();
const WINDOW = 60_000;
const LIMIT = Number(process.env.RATE_LIMIT_PER_MIN) || 20;
const GLOBAL_LIMIT = Number(process.env.RATE_LIMIT_GLOBAL_PER_MIN) || 300;
const MAX_KEYS = 5000;
let global: number[] = [];

export function rateLimited(ip: string): boolean {
  const now = Date.now();
  global = global.filter((t) => now - t < WINDOW);
  global.push(now);

  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > MAX_KEYS) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= WINDOW)) hits.delete(k);
    // still too many live keys (a flood of distinct addresses): drop the oldest so memory stays bounded
    while (hits.size > MAX_KEYS) hits.delete(hits.keys().next().value as string);
  }
  return list.length > LIMIT || global.length > GLOBAL_LIMIT;
}

/** The address of the client as seen by our own proxy. X-Forwarded-For can be forged by the client, so the
 *  platform headers come first and, failing those, the LAST entry (the one our proxy appended) is used. */
export function clientIp(h: Headers): string {
  const platform = h.get("x-vercel-forwarded-for") ?? h.get("x-real-ip");
  if (platform) return platform.split(",")[0].trim();
  const parts = (h.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return parts[parts.length - 1] ?? "local";
}
