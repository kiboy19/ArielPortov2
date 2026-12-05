import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createDb } from "../../src/server/db/client";
import { user } from "../../src/server/db/schema";
import { seedDatabase } from "../../src/server/db/seed";
import { createApp } from "../../src/server/app";
import { createAuth } from "../../src/server/auth";
import { createEmailSender } from "../../src/server/auth/email";

const TEST_SECRET = "TestAuthSecret-9xQ4mL2pW8vK6nR3tY7bZ1";
const SEED_ASSETS_DIR = path.resolve("seed-assets");

async function setupSeededAuthApp() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "portfolio-auth-test-"));
  const { db, sqlite } = createDb(":memory:");
  await seedDatabase(db, {
    adminEmail: "admin@ariel.web.id",
    adminPassword: "OldPassword123!",
    uploadDir: tmpDir,
    seedAssetsDir: SEED_ASSETS_DIR,
  });

  const sentEmails: Array<{ to: string; subject: string; text: string; html?: string }> = [];
  const app = createApp({
    db,
    env: {
      baseURL: "http://localhost:3001",
      authSecret: TEST_SECRET,
      uploadDir: tmpDir,
      clientURL: "http://localhost:5173",
    },
    sendEmail: async (msg) => {
      sentEmails.push(msg);
    },
  });

  return {
    app,
    db,
    sentEmails,
    cleanup: () => {
      sqlite.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

describe("Better Auth single-owner lockout, session guard & password reset", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("blocks public signup endpoints with 403 once an admin user exists", async () => {
    const { app, db, cleanup } = await setupSeededAuthApp();
    try {
      const emailSignupRes = await app.request("/api/auth/sign-up/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "intruder@example.com",
          password: "Password123!",
          name: "Intruder",
        }),
      });
      expect(emailSignupRes.status).toBe(403);
      expect(await emailSignupRes.json()).toEqual({
        error: "Registrasi publik dinonaktifkan.",
      });

      const subPathSignupRes = await app.request("/api/auth/sign-up/social", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ provider: "github" }),
      });
      expect(subPathSignupRes.status).toBe(403);

      const rootSignupRes = await app.request("/api/auth/sign-up", {
        method: "POST",
      });
      expect(rootSignupRes.status).toBe(403);

      const users = db.select().from(user).all();
      expect(users).toHaveLength(1);
      expect(users[0].email).toBe("admin@ariel.web.id");
    } finally {
      cleanup();
    }
  });

  it("enforces single-owner lockout at Better Auth databaseHooks layer even if Hono middleware is bypassed", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "portfolio-auth-hook-"));
    const { db, sqlite } = createDb(":memory:");
    try {
      await seedDatabase(db, {
        adminEmail: "admin@ariel.web.id",
        adminPassword: "OldPassword123!",
        uploadDir: tmpDir,
        seedAssetsDir: SEED_ASSETS_DIR,
      });

      const auth = createAuth(db, {
        baseURL: "http://localhost:3001",
        secret: TEST_SECRET,
        trustedOrigins: ["http://localhost:3001", "http://localhost:5173"],
        sendEmail: async () => {},
      });

      // Direct call to Better Auth handler (bypassing Hono blockPublicSignUp middleware)
      const directRes = await auth.handler(
        new Request("http://localhost:3001/api/auth/sign-up/email", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            email: "bypass@example.com",
            password: "Password123!",
            name: "Bypass User",
          }),
        })
      );
      expect(directRes.status).toBe(403);

      // Direct server-side API call
      await expect(
        auth.api.signUpEmail({
          body: {
            email: "api-bypass@example.com",
            password: "Password123!",
            name: "API Bypass",
          },
        })
      ).rejects.toMatchObject({ statusCode: 403 });

      expect(db.select().from(user).all()).toHaveLength(1);
    } finally {
      sqlite.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("rejects unauthenticated /api/admin/me and allows login + authenticated /api/admin/me", async () => {
    const { app, cleanup } = await setupSeededAuthApp();
    try {
      const unauthRes = await app.request("/api/admin/me");
      expect(unauthRes.status).toBe(401);
      expect(await unauthRes.json()).toEqual({ error: "Unauthorized" });

      const forgedRes = await app.request("/api/admin/me", {
        headers: { cookie: "better-auth.session_token=forged-invalid-token" },
      });
      expect(forgedRes.status).toBe(401);

      const wrongPassRes = await app.request("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "admin@ariel.web.id",
          password: "WrongPassword999!",
        }),
      });
      expect(wrongPassRes.status).toBe(401);

      const loginRes = await app.request("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "admin@ariel.web.id",
          password: "OldPassword123!",
        }),
      });
      expect(loginRes.status).toBe(200);
      const setCookie = loginRes.headers.get("set-cookie") ?? "";
      expect(setCookie).toContain("better-auth");

      const sessionCookie = setCookie.split(";")[0];
      const meRes = await app.request("/api/admin/me", {
        headers: { cookie: sessionCookie },
      });
      expect(meRes.status).toBe(200);
      const meBody = (await meRes.json()) as {
        user: { email: string; name: string };
      };
      expect(meBody.user.email).toBe("admin@ariel.web.id");
      expect(meBody.user.name).toBe("Muhamad Ariel Septiadi");
    } finally {
      cleanup();
    }
  });

  it("sends reset URL with token via /api/auth/request-password-reset and resets credentials", async () => {
    const { app, sentEmails, cleanup } = await setupSeededAuthApp();
    try {
      const forgotRes = await app.request("/api/auth/request-password-reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "admin@ariel.web.id",
          redirectTo: "http://localhost:5173/reset-password",
        }),
      });
      expect(forgotRes.status).toBe(200);
      expect(sentEmails).toHaveLength(1);
      expect(sentEmails[0].to).toBe("admin@ariel.web.id");

      const tokenMatch = sentEmails[0].text.match(/token=([^\s&]+)/);
      expect(tokenMatch?.[1]).toBeTruthy();
      const resetToken = tokenMatch![1];

      const resetRes = await app.request("/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          newPassword: "NewPassword456!",
          token: resetToken,
        }),
      });
      expect(resetRes.status).toBe(200);

      // Reusing single-use token must fail
      const reuseRes = await app.request("/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          newPassword: "AnotherPassword789!",
          token: resetToken,
        }),
      });
      expect(reuseRes.status).toBe(400);

      // Old password must now fail (401)
      const oldLoginRes = await app.request("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "admin@ariel.web.id",
          password: "OldPassword123!",
        }),
      });
      expect(oldLoginRes.status).toBe(401);

      // New password must succeed (200)
      const newLoginRes = await app.request("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "admin@ariel.web.id",
          password: "NewPassword456!",
        }),
      });
      expect(newLoginRes.status).toBe(200);
    } finally {
      cleanup();
    }
  });

  it("rejects backslash-prefixed, protocol-relative, and untrusted redirectTo values in reset URL", async () => {
    const { app, sentEmails, cleanup } = await setupSeededAuthApp();
    try {
      const maliciousRedirects = ["/\\evil.com", "//evil.com", "https://evil.example/steal"];
      for (const redirectTo of maliciousRedirects) {
        const res = await app.request("/api/auth/request-password-reset", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            email: "admin@ariel.web.id",
            redirectTo,
          }),
        });
        expect(res.status).toBe(200);
      }

      expect(sentEmails).toHaveLength(3);
      for (const email of sentEmails) {
        expect(email.text).toContain("http://localhost:3001/reset-password?token=");
        expect(email.text).not.toContain("evil.com");
        expect(email.text).not.toContain("evil.example");
      }
    } finally {
      cleanup();
    }
  });

  it("handles CORS credentials for configured clientURL and rejects untrusted origins", async () => {
    const { app, cleanup } = await setupSeededAuthApp();
    try {
      const allowedPreflight = await app.request("/api/admin/me", {
        method: "OPTIONS",
        headers: {
          origin: "http://localhost:5173",
          "access-control-request-method": "GET",
        },
      });
      expect(allowedPreflight.headers.get("access-control-allow-origin")).toBe(
        "http://localhost:5173"
      );
      expect(allowedPreflight.headers.get("access-control-allow-credentials")).toBe("true");

      const blockedPreflight = await app.request("/api/admin/me", {
        method: "OPTIONS",
        headers: {
          origin: "https://evil.example",
          "access-control-request-method": "GET",
        },
      });
      expect(blockedPreflight.headers.get("access-control-allow-origin")).toBeNull();
    } finally {
      cleanup();
    }
  });

  it("creates dev logger fallback and Resend REST sender from EmailEnv", async () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const devSender = createEmailSender({});
    await devSender({
      to: "admin@ariel.web.id",
      subject: "Reset Password",
      text: "Click http://localhost:5173/reset-password?token=abc",
    });
    expect(infoSpy).toHaveBeenCalledTimes(1);
    expect(String(infoSpy.mock.calls[0]?.join(" "))).toContain("token=abc");

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "email_1" }), { status: 200 }))
      .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);

    const resendSender = createEmailSender({
      RESEND_API_KEY: "re_test_123",
      SMTP_FROM: "Portfolio <noreply@ariel.web.id>",
    });
    await resendSender({
      to: "admin@ariel.web.id",
      subject: "Reset Password",
      text: "Reset link",
      html: "<p>Reset link</p>",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer re_test_123",
        }),
      })
    );

    await expect(
      resendSender({
        to: "admin@ariel.web.id",
        subject: "Reset Password",
        text: "Reset link",
      })
    ).rejects.toThrow(/Resend/i);

    infoSpy.mockClear();
    const prodSender = createEmailSender({ NODE_ENV: "production" });
    await expect(
      prodSender({
        to: "admin@ariel.web.id",
        subject: "Reset Password",
        text: "Click http://localhost:3001/reset-password?token=secret-token",
      })
    ).rejects.toThrow(/SMTP_HOST|RESEND_API_KEY/i);
    expect(infoSpy).not.toHaveBeenCalled();
  });
});
