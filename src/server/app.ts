import type { Database as BetterSqlite3Database } from "better-sqlite3";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { createAuth } from "./auth/index.js";
import { createEmailSender, type EmailSender } from "./auth/email.js";
import type { AppDatabase } from "./db/client.js";
import { blockPublicSignUp, requireAdmin, type AuthVariables } from "./middleware/auth.js";
import { createAdminRoutes } from "./routes/admin.js";
import { createAnalyticsAdminRoutes, createAnalyticsPublicRoutes } from "./routes/analytics.js";
import { createCvRoutes } from "./routes/cv.js";
import { createPublicRoutes } from "./routes/public.js";
import { createSeoRoutes } from "./routes/seo.js";
import { createUploadAdminRoutes, createUploadPublicRoutes } from "./routes/upload.js";

export interface ServerEnv {
  baseURL: string;
  authSecret: string;
  uploadDir: string;
  clientURL?: string;
  nodeEnv?: string;
}

export interface AppDeps {
  db: AppDatabase;
  sqlite?: BetterSqlite3Database;
  env: ServerEnv;
  sendEmail?: EmailSender;
}

function resolveAllowedOrigins(env: ServerEnv): string[] {
  const origins = new Set<string>();
  for (const candidate of [env.baseURL, env.clientURL]) {
    if (!candidate) continue;
    try {
      origins.add(new URL(candidate).origin);
    } catch {
      // Ignore invalid optional origin entries
    }
  }
  if (env.nodeEnv !== "production" && !env.clientURL) {
    origins.add("http://localhost:5173");
  }
  return [...origins];
}

/** Creates the configured Hono application with CORS, Better Auth lockout, and admin routes. */
export function createApp(deps: AppDeps) {
  const app = new Hono<{ Variables: AuthVariables }>();
  const allowedOrigins = resolveAllowedOrigins(deps.env);
  const sendEmail =
    deps.sendEmail ??
    createEmailSender(
      deps.env.nodeEnv ? { ...process.env, NODE_ENV: deps.env.nodeEnv } : process.env
    );
  const auth = createAuth(deps.db, {
    baseURL: deps.env.baseURL,
    secret: deps.env.authSecret,
    trustedOrigins: allowedOrigins,
    sendEmail,
  });

  app.use(
    "/api/*",
    cors({
      origin: allowedOrigins,
      allowHeaders: ["Content-Type", "Authorization"],
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      credentials: true,
    })
  );

  app.use("/api/auth/*", blockPublicSignUp(deps.db));
  app.all("/api/auth/*", (c) => auth.handler(c.req.raw));

  app.route("/api", createPublicRoutes(deps.db, { sendEmail }));
  app.route("/api", createAnalyticsPublicRoutes(deps.db, deps.env));
  app.route("/api", createCvRoutes(deps.db));

  app.use("/api/admin/*", requireAdmin(auth));
  app.get("/api/admin/me", (c) => {
    const currentUser = c.get("user");
    return c.json({
      user: {
        id: currentUser.id,
        email: currentUser.email,
        name: currentUser.name,
        emailVerified: currentUser.emailVerified,
        image: currentUser.image ?? null,
      },
    });
  });
  app.route("/api/admin", createAdminRoutes(deps.db));
  app.route("/api/admin", createUploadAdminRoutes(deps.env.uploadDir));
  app.route("/api/admin", createAnalyticsAdminRoutes(deps.db));

  app.route("/uploads", createUploadPublicRoutes(deps.env.uploadDir));
  app.route(
    "/",
    createSeoRoutes({
      db: deps.db,
      uploadDir: deps.env.uploadDir,
      baseURL: deps.env.baseURL,
      clientURL: deps.env.clientURL,
    })
  );

  return app;
}
