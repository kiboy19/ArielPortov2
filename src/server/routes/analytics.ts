import { createHash } from "node:crypto";
import { eq, gte, sql } from "drizzle-orm";
import { Hono } from "hono";
import { analyticsTrackSchema, type DEVICE_TYPES } from "../../shared/schemas.js";
import type { AppDatabase } from "../db/client.js";
import {
  blogComments,
  blogPosts,
  contactMessages,
  pageViews,
  projects,
} from "../db/schema.js";
import type { AuthVariables } from "../middleware/auth.js";
import { getClientIp } from "../middleware/rate-limit.js";
import { parseBody } from "./public.js";

const BOT_UA_RE = /bot|crawl|spider|headless|slurp|lighthouse|pingdom/i;
const IGNORED_PATH_PREFIXES = [
  "/dashboard",
  "/login",
  "/forgot-password",
  "/reset-password",
  "/api",
] as const;

const RANGE_DAYS = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
} as const;

type AnalyticsRange = keyof typeof RANGE_DAYS;
type DeviceType = (typeof DEVICE_TYPES)[number];

export interface AnalyticsEnv {
  authSecret: string;
  baseURL: string;
  clientURL?: string;
}

function normalizeHost(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, "");
}

function resolveSelfHosts(env: AnalyticsEnv, requestHostHeader?: string): Set<string> {
  const hosts = new Set<string>();
  for (const rawUrl of [env.baseURL, env.clientURL]) {
    if (!rawUrl) continue;
    try {
      hosts.add(normalizeHost(new URL(rawUrl).hostname));
    } catch {
      // Ignore malformed optional URL
    }
  }
  if (requestHostHeader) {
    try {
      hosts.add(normalizeHost(new URL(`http://${requestHostHeader}`).hostname));
    } catch {
      // Ignore malformed Host header
    }
  }
  return hosts;
}

function extractReferrerHost(
  rawReferrer: string | null | undefined,
  selfHosts: Set<string>
): string | null {
  if (!rawReferrer) return null;
  try {
    const parsed = new URL(rawReferrer);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    const host = normalizeHost(parsed.hostname);
    if (!host || selfHosts.has(host)) {
      return null;
    }
    return host;
  } catch {
    return null;
  }
}

function detectDeviceType(ua: string): DeviceType {
  if (/ipad|tablet|playbook|silk|kindle|android(?!.*mobi)/i.test(ua)) {
    return "tablet";
  }
  if (/mobi|iphone|ipod|android.*mobile|blackberry|iemobile|opera mini|windows phone/i.test(ua)) {
    return "mobile";
  }
  return "desktop";
}

function isIgnoredAnalyticsPath(rawPath: string): boolean {
  const normalized = rawPath.replace(/^\/+/, "/").split(/[?#]/)[0]?.toLowerCase() ?? "";
  return IGNORED_PATH_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

function countRows(query: { get(): { count: number } | undefined }): number {
  return Number(query.get()?.count ?? 0);
}

/** Creates public first-party visit tracking endpoint mounted under /api. */
export function createAnalyticsPublicRoutes(db: AppDatabase, env: AnalyticsEnv) {
  const app = new Hono();

  app.post("/analytics/track", async (c) => {
    const parsed = await parseBody(c, analyticsTrackSchema);
    if (!parsed.ok) return parsed.response;

    const ua = c.req.header("user-agent") ?? "";
    if (BOT_UA_RE.test(ua) || isIgnoredAnalyticsPath(parsed.data.path)) {
      return c.body(null, 204);
    }

    const ip = getClientIp(c);
    const now = new Date();
    const dayKey = now.toISOString().slice(0, 10);
    const visitorHash = createHash("sha256")
      .update(`${ip}|${ua}|${dayKey}|${env.authSecret}`)
      .digest("hex");

    const selfHosts = resolveSelfHosts(env, c.req.header("host"));
    const referrerHost = extractReferrerHost(parsed.data.referrer, selfHosts);
    const deviceType = detectDeviceType(ua);

    db.insert(pageViews)
      .values({
        path: parsed.data.path,
        resourceType: parsed.data.resourceType,
        resourceSlug: parsed.data.resourceSlug || null,
        visitorHash,
        referrerHost,
        deviceType,
        createdAt: now,
      })
      .run();

    return c.body(null, 204);
  });

  return app;
}

/** Creates authenticated analytics aggregation endpoint mounted under /api/admin. */
export function createAnalyticsAdminRoutes(db: AppDatabase) {
  const app = new Hono<{ Variables: AuthVariables }>();

  app.get("/analytics", (c) => {
    const rawRange = c.req.query("range")?.trim() || "30d";
    if (!(rawRange in RANGE_DAYS)) {
      return c.json({ error: "Invalid range. Allowed: 7d, 30d, 90d" }, 400);
    }
    const range = rawRange as AnalyticsRange;
    const days = RANGE_DAYS[range];

    const now = new Date();
    const todayUtcMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const startMs = todayUtcMs - (days - 1) * 86_400_000;
    const cutoff = new Date(startMs);

    const dailyBuckets = new Map<string, { views: number; visitors: Set<string> }>();
    for (let i = 0; i < days; i++) {
      const dateKey = new Date(startMs + i * 86_400_000).toISOString().slice(0, 10);
      dailyBuckets.set(dateKey, { views: 0, visitors: new Set<string>() });
    }

    const rows = db
      .select({
        path: pageViews.path,
        resourceType: pageViews.resourceType,
        resourceSlug: pageViews.resourceSlug,
        visitorHash: pageViews.visitorHash,
        referrerHost: pageViews.referrerHost,
        deviceType: pageViews.deviceType,
        createdAt: pageViews.createdAt,
      })
      .from(pageViews)
      .where(gte(pageViews.createdAt, cutoff))
      .all();

    const uniqueVisitors = new Set<string>();
    const pageMap = new Map<
      string,
      { path: string; resourceType: string; resourceSlug: string | null; views: number }
    >();
    const referrerMap = new Map<string, number>();
    const devices: Record<DeviceType, number> = { desktop: 0, mobile: 0, tablet: 0 };

    for (const row of rows) {
      uniqueVisitors.add(row.visitorHash);

      const dateKey = row.createdAt.toISOString().slice(0, 10);
      const bucket = dailyBuckets.get(dateKey);
      if (bucket) {
        bucket.views += 1;
        bucket.visitors.add(row.visitorHash);
      }

      const pageKey = `${row.path}\0${row.resourceType}\0${row.resourceSlug ?? ""}`;
      const existingPage = pageMap.get(pageKey);
      if (existingPage) {
        existingPage.views += 1;
      } else {
        pageMap.set(pageKey, {
          path: row.path,
          resourceType: row.resourceType,
          resourceSlug: row.resourceSlug,
          views: 1,
        });
      }

      if (row.referrerHost) {
        referrerMap.set(row.referrerHost, (referrerMap.get(row.referrerHost) ?? 0) + 1);
      }

      devices[row.deviceType] += 1;
    }

    const dailySeries = Array.from(dailyBuckets.entries(), ([date, bucket]) => ({
      date,
      views: bucket.views,
      uniqueVisitors: bucket.visitors.size,
    }));

    const topPages = Array.from(pageMap.values())
      .sort((a, b) => b.views - a.views || a.path.localeCompare(b.path))
      .slice(0, 10);

    const topReferrers = Array.from(referrerMap.entries(), ([host, views]) => ({
      host,
      views,
    }))
      .sort((a, b) => b.views - a.views || a.host.localeCompare(b.host))
      .slice(0, 10);

    const counts = {
      unreadMessages: countRows(
        db
          .select({ count: sql<number>`count(*)` })
          .from(contactMessages)
          .where(eq(contactMessages.isRead, false))
      ),
      publishedPosts: countRows(
        db
          .select({ count: sql<number>`count(*)` })
          .from(blogPosts)
          .where(eq(blogPosts.status, "published"))
      ),
      totalProjects: countRows(
        db.select({ count: sql<number>`count(*)` }).from(projects)
      ),
      totalComments: countRows(
        db.select({ count: sql<number>`count(*)` }).from(blogComments)
      ),
    };

    return c.json({
      range,
      totalViews: rows.length,
      uniqueVisitors: uniqueVisitors.size,
      dailySeries,
      topPages,
      topReferrers,
      devices,
      counts,
    });
  });

  return app;
}
