import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import type { Env, Hono } from "hono";
import { createApp } from "./app.js";
import { createDb, type AppDatabase } from "./db/client.js";
import { injectSeoIntoHtml, resolveRouteSeo } from "./routes/seo.js";

function isBackendRoute(reqPath: string): boolean {
  return (
    reqPath === "/api" ||
    reqPath.startsWith("/api/") ||
    reqPath === "/uploads" ||
    reqPath.startsWith("/uploads/") ||
    reqPath === "/robots.txt" ||
    reqPath === "/sitemap.xml" ||
    reqPath === "/favicon.ico"
  );
}

function resolveClientDistDir(explicitDir?: string): string {
  if (explicitDir) return path.resolve(explicitDir);

  const cwdDist = path.resolve("dist/client");
  if (fs.existsSync(path.join(cwdDist, "index.html"))) {
    return cwdDist;
  }

  // Fallback for running compiled dist/server/index.js from outside the repo root
  const siblingDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../client");
  if (fs.existsSync(path.join(siblingDist, "index.html"))) {
    return siblingDist;
  }

  return cwdDist;
}

/** Attaches static Vite SPA serving and SEO-injected index.html fallback when dist/client/index.html exists. */
export function attachSpaRoutes<E extends Env>(
  app: Hono<E>,
  opts?: { clientDir?: string; nodeEnv?: string; db?: AppDatabase; siteOrigin?: string }
): boolean {
  const clientDir = resolveClientDistDir(opts?.clientDir);
  const indexHtmlPath = path.join(clientDir, "index.html");
  if (!fs.existsSync(indexHtmlPath)) {
    if ((opts?.nodeEnv ?? process.env.NODE_ENV) === "production") {
      console.warn(`[server] SPA build not found at ${indexHtmlPath}; serving API only.`);
    }
    return false;
  }

  const staticMiddleware = serveStatic({ root: clientDir });

  app.use("*", async (c, next) => {
    if (isBackendRoute(c.req.path) || c.req.path === "/" || c.req.path === "/index.html") {
      return next();
    }
    return staticMiddleware(c, next);
  });

  app.get("*", async (c, next) => {
    if (isBackendRoute(c.req.path)) return next();
    const rawHtml = await fs.promises.readFile(indexHtmlPath, "utf8");
    if (!opts?.db) {
      return c.html(rawHtml);
    }
    const fallbackOrigin = opts.siteOrigin || new URL(c.req.url).origin;
    const seo = resolveRouteSeo(opts.db, c.req.path, fallbackOrigin);
    return c.html(injectSeoIntoHtml(rawHtml, seo), seo.status);
  });

  return true;
}

function isDirectCliRun(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  const resolvedEntry = path.resolve(entry);
  const resolvedSelf = path.resolve(fileURLToPath(import.meta.url));
  return process.platform === "win32"
    ? resolvedEntry.toLowerCase() === resolvedSelf.toLowerCase()
    : resolvedEntry === resolvedSelf;
}

function startServer(): void {
  if (fs.existsSync(".env") && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(".env");
  }

  const nodeEnv = process.env.NODE_ENV;
  const parsedPort = Number(process.env.PORT);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3001;
  const authSecret =
    process.env.BETTER_AUTH_SECRET ||
    (nodeEnv === "production"
      ? (() => {
          throw new Error("BETTER_AUTH_SECRET must be set in production");
        })()
      : "dev-only-insecure-secret-change-in-env");
  const baseURL = process.env.BETTER_AUTH_URL || `http://localhost:${port}`;
  const uploadDir = process.env.UPLOAD_DIR || "./uploads";
  const clientURL = process.env.CLIENT_URL || undefined;

  const { db, sqlite } = createDb(process.env.DATABASE_URL || "./data/portfolio.db");
  const app = createApp({
    db,
    sqlite,
    env: { baseURL, authSecret, uploadDir, clientURL, nodeEnv },
  });

  const spaAttached = attachSpaRoutes(app, {
    nodeEnv,
    db,
    siteOrigin: clientURL || baseURL,
  });

  const server = serve({ fetch: app.fetch, port }, (info) => {
    console.info(
      `[server] Listening on http://localhost:${info.port} (spa=${spaAttached ? "enabled" : "api-only"})`
    );
  });

  const shutdown = () => {
    server.close(() => {
      sqlite.close();
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

if (isDirectCliRun()) {
  startServer();
}
