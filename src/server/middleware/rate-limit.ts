import type { Context, MiddlewareHandler } from "hono";

export interface RateLimiterOptions {
  maxRequests: number;
  windowMs: number;
}

export function getClientIp(c: Context): string {
  const forwarded = c.req.header("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = c.req.header("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local";
}

/** Sliding-window per-IP rate limiter middleware. */
export function createRateLimiter(opts: RateLimiterOptions): MiddlewareHandler {
  const hits = new Map<string, number[]>();
  let lastSweep = Date.now();

  return async (c, next) => {
    const now = Date.now();
    const cutoff = now - opts.windowMs;

    if (now - lastSweep >= opts.windowMs) {
      for (const [entryKey, timestamps] of hits) {
        const active = timestamps.filter((t) => t > cutoff);
        if (active.length === 0) {
          hits.delete(entryKey);
        } else {
          hits.set(entryKey, active);
        }
      }
      lastSweep = now;
    }

    const key = getClientIp(c);
    const recent = (hits.get(key) ?? []).filter((t) => t > cutoff);

    if (recent.length >= opts.maxRequests) {
      hits.set(key, recent);
      const retryAfterSec = Math.max(
        1,
        Math.ceil(((recent[0] ?? now) + opts.windowMs - now) / 1000)
      );
      c.header("Retry-After", String(retryAfterSec));
      return c.json({ error: "Terlalu banyak permintaan. Silakan coba lagi nanti." }, 429);
    }

    recent.push(now);
    hits.set(key, recent);
    await next();
  };
}
