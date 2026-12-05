import type { MiddlewareHandler } from "hono";
import type { AppAuth } from "../auth/index.js";
import type { AppDatabase } from "../db/client.js";
import { user } from "../db/schema.js";

export type AuthSession = NonNullable<Awaited<ReturnType<AppAuth["api"]["getSession"]>>>;

export interface AuthVariables {
  user: AuthSession["user"];
  session: AuthSession["session"];
}

function normalizeAuthPath(rawPath: string): string {
  try {
    return decodeURIComponent(rawPath).replace(/\/+/g, "/").toLowerCase();
  } catch {
    return rawPath.replace(/\/+/g, "/").toLowerCase();
  }
}

/** Rejects public /api/auth/sign-up* requests with 403 once an owner user exists. */
export function blockPublicSignUp(db: AppDatabase): MiddlewareHandler {
  return async (c, next) => {
    const pathname = normalizeAuthPath(c.req.path);
    if (pathname.startsWith("/api/auth/sign-up")) {
      const existing = db.select({ id: user.id }).from(user).limit(1).all();
      if (existing.length > 0) {
        return c.json({ error: "Registrasi publik dinonaktifkan." }, 403);
      }
    }
    await next();
  };
}

/** Requires a valid Better Auth session and attaches user + session to Hono context. */
export function requireAdmin(auth: AppAuth): MiddlewareHandler<{ Variables: AuthVariables }> {
  return async (c, next) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) {
      return c.json({ error: "Unauthorized" }, 401);
    }
    c.set("user", session.user);
    c.set("session", session.session);
    await next();
  };
}
