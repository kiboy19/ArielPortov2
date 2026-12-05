import { APIError, betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import type { AppDatabase } from "../db/client.js";
import * as schema from "../db/schema.js";
import { createEmailSender, type EmailSender } from "./email.js";

export interface CreateAuthOptions {
  baseURL: string;
  secret: string;
  trustedOrigins?: string[];
  sendEmail?: EmailSender;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function collectAllowedOrigins(baseURL: string, trustedOrigins?: string[]): Set<string> {
  const origins = new Set<string>();
  for (const entry of [baseURL, ...(trustedOrigins ?? [])]) {
    if (!entry) continue;
    try {
      origins.add(new URL(entry).origin);
    } catch {
      // Ignore wildcard or malformed patterns; URL validation requires concrete origins
    }
  }
  return origins;
}

function isSafeCallbackInput(raw: string | null): raw is string {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("//") || trimmed.includes("\\")) return false;
  if (/%5c/i.test(trimmed) || /^\/%2f/i.test(trimmed)) return false;
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return false;
  return true;
}

// Better Auth builds `/api/auth/reset-password/:token?callbackURL=...`; turn that into a trusted SPA `?token=` URL.
function buildResetUrl(
  url: string,
  token: string,
  allowedOrigins: ReadonlySet<string>
): string {
  const parsed = new URL(url);
  const fallback = new URL("/reset-password", parsed.origin);
  const callbackURL = parsed.searchParams.get("callbackURL");

  let target = fallback;
  if (isSafeCallbackInput(callbackURL)) {
    try {
      const candidate = new URL(callbackURL, parsed.origin);
      const isHttp = candidate.protocol === "http:" || candidate.protocol === "https:";
      const isTrusted = candidate.origin === parsed.origin || allowedOrigins.has(candidate.origin);
      if (isHttp && isTrusted) {
        target = candidate;
      }
    } catch {
      // Malformed callbackURL falls back to parsed.origin + "/reset-password"
    }
  }

  target.searchParams.set("token", token);
  return target.toString();
}

/** Creates the single-owner Better Auth instance backed by Drizzle SQLite. */
export function createAuth(db: AppDatabase, opts: CreateAuthOptions) {
  const sendEmail = opts.sendEmail ?? createEmailSender();
  const allowedOrigins = collectAllowedOrigins(opts.baseURL, opts.trustedOrigins);

  return betterAuth({
    database: drizzleAdapter(db, { provider: "sqlite", schema }),
    baseURL: opts.baseURL,
    basePath: "/api/auth",
    secret: opts.secret,
    trustedOrigins: opts.trustedOrigins,
    databaseHooks: {
      user: {
        create: {
          // Defense-in-depth behind blockPublicSignUp middleware so Better Auth never creates a 2nd user.
          async before() {
            const existing = db.select({ id: schema.user.id }).from(schema.user).limit(1).all();
            if (existing.length > 0) {
              throw new APIError("FORBIDDEN", {
                code: "PUBLIC_SIGNUP_DISABLED",
                message: "Registrasi publik dinonaktifkan.",
              });
            }
          },
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({ user, url, token }) {
        const resetUrl = buildResetUrl(url, token, allowedOrigins);
        await sendEmail({
          to: user.email,
          subject: "Reset Password Dashboard Portfolio",
          text: `Halo ${user.name},\n\nGunakan tautan berikut untuk mengatur ulang password admin Anda:\n${resetUrl}\n\nTautan berlaku selama 1 jam.`,
          html: `<p>Halo ${escapeHtml(user.name)},</p><p>Gunakan tautan berikut untuk mengatur ulang password admin Anda:</p><p><a href="${escapeHtml(resetUrl)}">${escapeHtml(resetUrl)}</a></p><p>Tautan berlaku selama 1 jam.</p>`,
        });
      },
    },
  });
}

export type AppAuth = ReturnType<typeof createAuth>;
