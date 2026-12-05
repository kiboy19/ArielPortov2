import { betterAuth } from "better-auth";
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

// Better Auth builds `/api/auth/reset-password/:token?callbackURL=...`; turn that into the SPA `?token=` URL.
function buildResetUrl(url: string, token: string): string {
  const parsed = new URL(url);
  const callbackURL = parsed.searchParams.get("callbackURL");
  const safeCallback = callbackURL && !callbackURL.startsWith("//") ? callbackURL : null;
  const target = safeCallback
    ? new URL(safeCallback, parsed.origin)
    : new URL("/reset-password", parsed.origin);
  target.searchParams.set("token", token);
  return target.toString();
}

/** Creates the single-owner Better Auth instance backed by Drizzle SQLite. */
export function createAuth(db: AppDatabase, opts: CreateAuthOptions) {
  const sendEmail = opts.sendEmail ?? createEmailSender();

  return betterAuth({
    database: drizzleAdapter(db, { provider: "sqlite", schema }),
    baseURL: opts.baseURL,
    basePath: "/api/auth",
    secret: opts.secret,
    trustedOrigins: opts.trustedOrigins,
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({ user, url, token }) {
        const resetUrl = buildResetUrl(url, token);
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
