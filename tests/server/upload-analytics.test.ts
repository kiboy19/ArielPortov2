import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/server/app";
import { createDb } from "../../src/server/db/client";
import {
  blogComments,
  blogPosts,
  contactMessages,
  pageViews,
} from "../../src/server/db/schema";
import { seedDatabase } from "../../src/server/db/seed";

const TEST_SECRET = "TestAuthSecret-9xQ4mL2pW8vK6nR3tY7bZ1";
const SEED_ASSETS_DIR = path.resolve("seed-assets");
const ADMIN_EMAIL = "admin@ariel.web.id";
const ADMIN_PASSWORD = "AdminPassword123!";

// Minimal valid 1x1 PNG
const TINY_PNG = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

// Minimal JPEG JFIF header + EOI
const TINY_JPEG = Uint8Array.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46,
  0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01,
  0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
]);

// Minimal RIFF...WEBP header
const TINY_WEBP = Uint8Array.from([
  0x52, 0x49, 0x46, 0x46, 0x12, 0x00, 0x00, 0x00,
  0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
  0x06, 0x00, 0x00, 0x00, 0x30, 0x01, 0x00, 0x9d,
  0x01, 0x2a,
]);

async function setupApp() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "portfolio-up-ana-"));
  const { db, sqlite } = createDb(":memory:");
  await seedDatabase(db, {
    adminEmail: ADMIN_EMAIL,
    adminPassword: ADMIN_PASSWORD,
    uploadDir: tmpDir,
    seedAssetsDir: SEED_ASSETS_DIR,
  });

  const app = createApp({
    db,
    sqlite,
    env: {
      baseURL: "http://localhost:3001",
      authSecret: TEST_SECRET,
      uploadDir: tmpDir,
      clientURL: "http://localhost:5173",
    },
  });

  async function loginAsAdmin(): Promise<string> {
    const res = await app.request("/api/auth/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
    });
    expect(res.status).toBe(200);
    const setCookie = res.headers.get("set-cookie") ?? "";
    return setCookie.split(";")[0];
  }

  return {
    app,
    db,
    tmpDir,
    loginAsAdmin,
    cleanup: () => {
      sqlite.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

describe("Safe Image Uploads & First-Party Visit Analytics API", () => {
  const cleanups: Array<() => void> = [];

  afterEach(() => {
    vi.useRealTimers();
    while (cleanups.length > 0) {
      cleanups.pop()?.();
    }
  });

  it("rejects unauthenticated upload and analytics admin queries with 401", async () => {
    const { app, cleanup } = await setupApp();
    cleanups.push(cleanup);

    const form = new FormData();
    form.append("file", new File([TINY_PNG], "ok.png", { type: "image/png" }));

    const uploadRes = await app.request("/api/admin/upload", {
      method: "POST",
      body: form,
    });
    expect(uploadRes.status).toBe(401);

    const analyticsRes = await app.request("/api/admin/analytics?range=30d");
    expect(analyticsRes.status).toBe(401);
  });

  it("rejects spoofed magic bytes, SVG/GIF payloads, and missing files with 400", async () => {
    const { app, loginAsAdmin, cleanup } = await setupApp();
    cleanups.push(cleanup);
    const cookie = await loginAsAdmin();

    const spoofedForm = new FormData();
    spoofedForm.append(
      "file",
      new File([new TextEncoder().encode("<script>evil()</script>")], "fake.png", {
        type: "image/png",
      })
    );
    const spoofedRes = await app.request("/api/admin/upload", {
      method: "POST",
      headers: { cookie },
      body: spoofedForm,
    });
    expect(spoofedRes.status).toBe(400);

    const svgForm = new FormData();
    svgForm.append(
      "file",
      new File([new TextEncoder().encode("<svg onload=alert(1)></svg>")], "xss.svg", {
        type: "image/svg+xml",
      })
    );
    const svgRes = await app.request("/api/admin/upload", {
      method: "POST",
      headers: { cookie },
      body: svgForm,
    });
    expect(svgRes.status).toBe(400);

    const riffWavForm = new FormData();
    riffWavForm.append(
      "file",
      new File(
        [Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45])],
        "sound.webp",
        { type: "image/webp" }
      )
    );
    const wavRes = await app.request("/api/admin/upload", {
      method: "POST",
      headers: { cookie },
      body: riffWavForm,
    });
    expect(wavRes.status).toBe(400);

    const emptyForm = new FormData();
    const missingRes = await app.request("/api/admin/upload", {
      method: "POST",
      headers: { cookie },
      body: emptyForm,
    });
    expect(missingRes.status).toBe(400);
  });

  it("rejects files exceeding 5 MB with 413 and accepts valid 5 MB boundary", async () => {
    const { app, loginAsAdmin, cleanup } = await setupApp();
    cleanups.push(cleanup);
    const cookie = await loginAsAdmin();

    const overLimitBytes = new Uint8Array(5 * 1024 * 1024 + 1);
    overLimitBytes.set(TINY_PNG, 0);
    const tooBigForm = new FormData();
    tooBigForm.append("file", new File([overLimitBytes], "too-big.png", { type: "image/png" }));

    const tooBigRes = await app.request("/api/admin/upload", {
      method: "POST",
      headers: { cookie },
      body: tooBigForm,
    });
    expect(tooBigRes.status).toBe(413);

    const exactLimitBytes = new Uint8Array(5 * 1024 * 1024);
    exactLimitBytes.set(TINY_PNG, 0);
    const exactForm = new FormData();
    exactForm.append("file", new File([exactLimitBytes], "exact.png", { type: "image/png" }));

    const exactRes = await app.request("/api/admin/upload", {
      method: "POST",
      headers: { cookie },
      body: exactForm,
    });
    expect(exactRes.status).toBe(201);
  });

  it("accepts valid PNG, JPEG, and WebP uploads, saves UUID filenames, and serves with nosniff", async () => {
    const { app, tmpDir, loginAsAdmin, cleanup } = await setupApp();
    cleanups.push(cleanup);
    const cookie = await loginAsAdmin();

    const cases = [
      { bytes: TINY_PNG, originalName: "evil-name.exe", declaredType: "application/octet-stream", ext: "png", mime: "image/png" },
      { bytes: TINY_JPEG, originalName: "photo.jpg", declaredType: "image/jpeg", ext: "jpg", mime: "image/jpeg" },
      { bytes: TINY_WEBP, originalName: "avatar.webp", declaredType: "image/webp", ext: "webp", mime: "image/webp" },
    ];

    for (const item of cases) {
      const form = new FormData();
      form.append("file", new File([item.bytes], item.originalName, { type: item.declaredType }));

      const upRes = await app.request("/api/admin/upload", {
        method: "POST",
        headers: { cookie },
        body: form,
      });
      expect(upRes.status).toBe(201);

      const body = (await upRes.json()) as { url: string; mimeType: string; size: number };
      expect(body.url).toMatch(
        new RegExp(`^/uploads/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.${item.ext}$`)
      );
      expect(body.mimeType).toBe(item.mime);
      expect(body.size).toBe(item.bytes.byteLength);

      const diskFile = path.join(tmpDir, path.basename(body.url));
      expect(fs.existsSync(diskFile)).toBe(true);

      const serveRes = await app.request(body.url);
      expect(serveRes.status).toBe(200);
      expect(serveRes.headers.get("content-type")).toBe(item.mime);
      expect(serveRes.headers.get("x-content-type-options")).toBe("nosniff");
      expect(serveRes.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
      const servedBytes = new Uint8Array(await serveRes.arrayBuffer());
      expect(servedBytes).toEqual(item.bytes);
    }
  });

  it("serves seeded assets safely and blocks path traversal attacks", async () => {
    const { app, cleanup } = await setupApp();
    cleanups.push(cleanup);

    const seedRes = await app.request("/uploads/seed/portrait-ariel.webp");
    expect(seedRes.status).toBe(200);
    expect(seedRes.headers.get("content-type")).toBe("image/webp");
    expect(seedRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(seedRes.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    const seedBytes = new Uint8Array(await seedRes.arrayBuffer());
    const expectedSeedBytes = new Uint8Array(
      fs.readFileSync(path.join(SEED_ASSETS_DIR, "portrait-ariel.webp"))
    );
    expect(seedBytes).toEqual(expectedSeedBytes);

    const traversalUrls = [
      "/uploads/..%2Fpackage.json",
      "/uploads/%2e%2e%2Fpackage.json",
      "/uploads/seed/..%2F..%2Fpackage.json",
      "/uploads/seed%5C..%5C..%5Cpackage.json",
      "/uploads/C:/Windows/win.ini",
      "/uploads/.gitkeep",
    ];
    for (const url of traversalUrls) {
      const res = await app.request(url);
      expect([400, 404]).toContain(res.status);
      const text = await res.text();
      expect(text).not.toContain('"portfolio-v2"');
    }

    const missingRes = await app.request("/uploads/does-not-exist.webp");
    expect(missingRes.status).toBe(404);
  });

  it("ignores bots and dashboard/auth/api paths on POST /api/analytics/track without inserting rows", async () => {
    const { app, db, cleanup } = await setupApp();
    cleanups.push(cleanup);

    const ignoredRequests = [
      {
        ua: "Googlebot/2.1 (+http://www.google.com/bot.html)",
        body: { path: "/", resourceType: "home" },
      },
      {
        ua: "Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/120.0.0.0 Safari/537.36",
        body: { path: "/projects", resourceType: "project_list" },
      },
      {
        ua: "Chrome-Lighthouse",
        body: { path: "/blog", resourceType: "blog_list" },
      },
      {
        ua: "Pingdom.com_bot_version_1.4",
        body: { path: "/", resourceType: "home" },
      },
      {
        ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0",
        body: { path: "/dashboard", resourceType: "home" },
      },
      {
        ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0",
        body: { path: "/dashboard/projects", resourceType: "home" },
      },
      {
        ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0",
        body: { path: "/login", resourceType: "home" },
      },
      {
        ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0",
        body: { path: "/forgot-password", resourceType: "home" },
      },
      {
        ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0",
        body: { path: "/reset-password?token=abc", resourceType: "home" },
      },
      {
        ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0",
        body: { path: "/api/portfolio", resourceType: "home" },
      },
    ];

    for (const item of ignoredRequests) {
      const res = await app.request("/api/analytics/track", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "user-agent": item.ua,
          "x-forwarded-for": "198.51.100.42",
        },
        body: JSON.stringify(item.body),
      });
      expect(res.status).toBe(204);
    }

    const rows = db.select().from(pageViews).all();
    expect(rows).toHaveLength(0);

    // Invalid schema returns 400
    const badRes = await app.request("/api/analytics/track", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path: "/", resourceType: "invalid_type" }),
    });
    expect(badRes.status).toBe(400);
  });

  it("records valid visits with hashed IPs and aggregates range stats, referrers, devices, and CMS counts", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T14:00:00Z"));

    const { app, db, loginAsAdmin, cleanup } = await setupApp();
    cleanups.push(cleanup);

    // Seed 1 historical view 15 days ago (inside 30d, outside 7d) and 1 view 45 days ago (outside 30d, inside 90d)
    db.insert(pageViews)
      .values([
        {
          path: "/blog",
          resourceType: "blog_list",
          resourceSlug: null,
          visitorHash: "hist-15d",
          referrerHost: "github.com",
          deviceType: "desktop",
          createdAt: new Date("2026-05-31T10:00:00Z"),
        },
        {
          path: "/",
          resourceType: "home",
          resourceSlug: null,
          visitorHash: "hist-45d",
          referrerHost: "google.com",
          deviceType: "tablet",
          createdAt: new Date("2026-05-01T10:00:00Z"),
        },
      ])
      .run();

    // Seed 2 unread messages (1 read, 2 unread) and 1 comment and 1 draft post
    db.insert(contactMessages)
      .values([
        {
          senderName: "Recruiter A",
          senderEmail: "a@corp.test",
          subject: "Role A",
          message: "Msg A",
          isRead: false,
        },
        {
          senderName: "Recruiter B",
          senderEmail: "b@corp.test",
          subject: "Role B",
          message: "Msg B",
          isRead: false,
        },
        {
          senderName: "Old Sender",
          senderEmail: "old@corp.test",
          subject: "Read",
          message: "Msg C",
          isRead: true,
        },
      ])
      .run();

    const firstPost = db.select().from(blogPosts).all()[0];
    db.insert(blogComments)
      .values({
        postId: firstPost.id,
        guestName: "Reader",
        content: "Nice article",
        status: "approved",
      })
      .run();

    db.insert(blogPosts)
      .values({
        title: "Unpublished Draft",
        slug: "unpublished-draft",
        excerpt: "Draft",
        contentMd: "Draft body",
        status: "draft",
      })
      .run();

    // Track 2 views from same mobile visitor (www.linkedin.com + self referrer)
    const res1 = await app.request("/api/analytics/track", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148",
        "x-forwarded-for": "203.0.113.10",
      },
      body: JSON.stringify({
        path: "/projects/rajahemat-v2",
        resourceType: "project_detail",
        resourceSlug: "rajahemat-v2",
        referrer: "https://www.linkedin.com/in/ariel",
      }),
    });
    expect(res1.status).toBe(204);

    const res2 = await app.request("/api/analytics/track", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148",
        "x-forwarded-for": "203.0.113.10",
      },
      body: JSON.stringify({
        path: "/",
        resourceType: "home",
        referrer: "http://localhost:5173/projects/rajahemat-v2",
      }),
    });
    expect(res2.status).toBe(204);

    // Track 1 desktop view with invalid referrer -> null, and 1 tablet view
    const res3 = await app.request("/api/analytics/track", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0",
        "x-real-ip": "198.51.100.99",
      },
      body: JSON.stringify({
        path: "/projects/rajahemat-v2",
        resourceType: "project_detail",
        resourceSlug: "rajahemat-v2",
        referrer: "not-a-valid-url",
      }),
    });
    expect(res3.status).toBe(204);

    const res4 = await app.request("/api/analytics/track", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15",
        "x-forwarded-for": "198.51.100.77",
      },
      body: JSON.stringify({
        path: "/blog/merancang-parallax-60fps-react",
        resourceType: "blog_post",
        resourceSlug: "merancang-parallax-60fps-react",
        referrer: "https://www.google.com/search?q=ariel",
      }),
    });
    expect(res4.status).toBe(204);

    // Verify raw IP is never stored in page_views
    const storedViews = db.select().from(pageViews).all();
    expect(storedViews).toHaveLength(6);
    for (const row of storedViews) {
      expect(row.visitorHash).not.toContain("203.0.113.10");
      expect(row.visitorHash).not.toContain("198.51.100.99");
      expect(row.visitorHash).not.toContain("198.51.100.77");
    }
    const mobileRows = storedViews.filter((r) => r.deviceType === "mobile");
    expect(mobileRows).toHaveLength(2);
    expect(mobileRows[0].visitorHash).toMatch(/^[a-f0-9]{64}$/);
    expect(mobileRows[0].visitorHash).toBe(mobileRows[1].visitorHash);
    expect(mobileRows[0].referrerHost).toBe("linkedin.com");
    expect(mobileRows[1].referrerHost).toBeNull();

    const cookie = await loginAsAdmin();

    // Invalid range -> 400
    expect(
      (await app.request("/api/admin/analytics?range=180d", { headers: { cookie } })).status
    ).toBe(400);

    // 30d aggregation: 4 today + 1 from 15d ago = 5 views, 4 unique visitors
    const stats30Res = await app.request("/api/admin/analytics?range=30d", {
      headers: { cookie },
    });
    expect(stats30Res.status).toBe(200);
    const stats30 = (await stats30Res.json()) as {
      range: string;
      totalViews: number;
      uniqueVisitors: number;
      dailySeries: Array<{ date: string; views: number; uniqueVisitors: number }>;
      topPages: Array<{
        path: string;
        resourceType: string;
        resourceSlug: string | null;
        views: number;
      }>;
      topReferrers: Array<{ host: string; views: number }>;
      devices: { desktop: number; mobile: number; tablet: number };
      counts: {
        unreadMessages: number;
        publishedPosts: number;
        totalProjects: number;
        totalComments: number;
      };
    };

    expect(stats30.range).toBe("30d");
    expect(stats30.totalViews).toBe(5);
    expect(stats30.uniqueVisitors).toBe(4);
    expect(stats30.dailySeries).toHaveLength(30);
    const todayBucket = stats30.dailySeries.find((d) => d.date === "2026-06-15");
    expect(todayBucket).toEqual({ date: "2026-06-15", views: 4, uniqueVisitors: 3 });

    expect(stats30.topPages[0]).toEqual({
      path: "/projects/rajahemat-v2",
      resourceType: "project_detail",
      resourceSlug: "rajahemat-v2",
      views: 2,
    });
    expect(stats30.topReferrers).toEqual(
      expect.arrayContaining([
        { host: "github.com", views: 1 },
        { host: "google.com", views: 1 },
        { host: "linkedin.com", views: 1 },
      ])
    );
    expect(stats30.topReferrers).toHaveLength(3);
    expect(stats30.devices).toEqual({ desktop: 2, mobile: 2, tablet: 1 });
    expect(stats30.counts).toEqual({
      unreadMessages: 2,
      publishedPosts: 3,
      totalProjects: 6,
      totalComments: 1,
    });

    // 7d omits the 15d-ago view; 90d includes both 15d and 45d views
    const stats7 = (await (
      await app.request("/api/admin/analytics?range=7d", { headers: { cookie } })
    ).json()) as { totalViews: number; dailySeries: unknown[] };
    expect(stats7.totalViews).toBe(4);
    expect(stats7.dailySeries).toHaveLength(7);

    const stats90 = (await (
      await app.request("/api/admin/analytics?range=90d", { headers: { cookie } })
    ).json()) as { totalViews: number; dailySeries: unknown[] };
    expect(stats90.totalViews).toBe(6);
    expect(stats90.dailySeries).toHaveLength(90);
  });
});
