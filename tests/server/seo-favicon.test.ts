import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app";
import { createDb, initSchema } from "../../src/server/db/client";
import { blogPosts } from "../../src/server/db/schema";
import { seedDatabase } from "../../src/server/db/seed";
import { attachSpaRoutes } from "../../src/server/index";

const TEST_SECRET = "TestAuthSecret-9xQ4mL2pW8vK6nR3tY7bZ1";
const SEED_ASSETS_DIR = path.resolve("seed-assets");
const ADMIN_EMAIL = "admin@ariel.web.id";
const ADMIN_PASSWORD = "AdminPassword123!";

// Minimal valid ICO header (1 image entry, 22 bytes)
const VALID_ICO_BYTES = new Uint8Array([
  0x00, 0x00, 0x01, 0x00, 0x01, 0x00,
  0x10, 0x10, 0x00, 0x00, 0x01, 0x00, 0x20, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
]);

function extractCookieHeader(res: Response): string {
  const getSetCookie = (res.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
  const raw = typeof getSetCookie === "function" ? getSetCookie.call(res.headers) : [];
  return raw.map((c) => c.split(";")[0]).join("; ");
}

async function setupSeoApp() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "portfolio-seo-test-"));
  const uploadDir = path.join(tmpDir, "uploads");
  const clientDir = path.join(tmpDir, "client");
  fs.mkdirSync(uploadDir, { recursive: true });
  fs.mkdirSync(clientDir, { recursive: true });
  fs.writeFileSync(
    path.join(clientDir, "index.html"),
    [
      "<!doctype html>",
      '<html lang="id">',
      "  <head>",
      '    <meta charset="UTF-8" />',
      '    <meta name="description" content="Default static description" />',
      "    <title>Default Title</title>",
      '    <link rel="icon" href="/favicon.ico" />',
      "  </head>",
      '  <body><div id="root"></div></body>',
      "</html>",
    ].join("\n"),
    "utf8"
  );

  const { db, sqlite } = createDb(":memory:");
  await seedDatabase(db, {
    adminEmail: ADMIN_EMAIL,
    adminPassword: ADMIN_PASSWORD,
    uploadDir,
    seedAssetsDir: SEED_ASSETS_DIR,
  });

  // Insert one draft blog post to confirm sitemap & public SEO never expose drafts
  db.insert(blogPosts)
    .values({
      title: "Rahasia Draft",
      slug: "rahasia-draft",
      excerpt: "Tidak boleh muncul di sitemap.",
      contentMd: "Konten draft.",
      tagsJson: "[]",
      status: "draft",
    })
    .run();

  const app = createApp({
    db,
    sqlite,
    env: {
      baseURL: "http://localhost:3001",
      authSecret: TEST_SECRET,
      uploadDir,
      clientURL: "http://localhost:5173",
    },
  });

  attachSpaRoutes(app, { clientDir, db, siteOrigin: "http://localhost:3001" });

  return {
    app,
    db,
    cleanup: () => {
      sqlite.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

describe("SEO Routes, Server HTML Injection & Dynamic Favicon", () => {
  const cleanups: Array<() => void> = [];

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.();
    }
  });

  it("serves /robots.txt and dynamic /sitemap.xml including published routes only", async () => {
    const ctx = await setupSeoApp();
    cleanups.push(ctx.cleanup);

    const robotsRes = await ctx.app.request("/robots.txt");
    expect(robotsRes.status).toBe(200);
    expect(robotsRes.headers.get("content-type")).toContain("text/plain");
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain("Disallow: /dashboard");
    expect(robotsText).toContain("Disallow: /login");
    expect(robotsText).toContain("Sitemap: https://ariel.web.id/sitemap.xml");

    const sitemapRes = await ctx.app.request("/sitemap.xml");
    expect(sitemapRes.status).toBe(200);
    expect(sitemapRes.headers.get("content-type")).toContain("application/xml");
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain("<loc>https://ariel.web.id/</loc>");
    expect(sitemapXml).toContain("<loc>https://ariel.web.id/projects</loc>");
    expect(sitemapXml).toContain("<loc>https://ariel.web.id/blog</loc>");
    expect(sitemapXml).toContain("<loc>https://ariel.web.id/projects/rajahemat-v2</loc>");
    expect(sitemapXml).not.toContain("rahasia-draft");
  });

  it("serves default SVG monogram on /favicon.ico and switches dynamically after admin ICO upload & profile save", async () => {
    const ctx = await setupSeoApp();
    cleanups.push(ctx.cleanup);

    // 1) Default favicon before custom upload
    const defaultRes = await ctx.app.request("/favicon.ico");
    expect(defaultRes.status).toBe(200);
    expect(defaultRes.headers.get("content-type")).toContain("image/svg+xml");
    const svgText = await defaultRes.text();
    expect(svgText).toContain("<svg");
    expect(svgText).toContain("AS");

    // 2) Login as admin
    const loginRes = await ctx.app.request("/api/auth/sign-in/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
    });
    expect(loginRes.status).toBe(200);
    const cookie = extractCookieHeader(loginRes);

    // 3) Upload valid ICO file
    const form = new FormData();
    form.append("file", new File([VALID_ICO_BYTES], "brand.ico", { type: "image/x-icon" }));
    const uploadRes = await ctx.app.request("/api/admin/upload", {
      method: "POST",
      headers: { Cookie: cookie },
      body: form,
    });
    expect(uploadRes.status).toBe(201);
    const uploaded = (await uploadRes.json()) as { url: string; mimeType: string };
    expect(uploaded.url).toMatch(/^\/uploads\/.+\.ico$/);
    expect(uploaded.mimeType).toBe("image/x-icon");

    // 4) Save custom faviconUrl in profile
    const profileRes = await ctx.app.request("/api/admin/profile", {
      headers: { Cookie: cookie },
    });
    const { profile: existing } = (await profileRes.json()) as { profile: Record<string, unknown> };
    const updateRes = await ctx.app.request("/api/admin/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        fullName: existing.fullName,
        shortName: existing.shortName,
        headline: existing.headline,
        availabilityText: existing.availabilityText,
        location: existing.location,
        campus: existing.campus,
        email: existing.email,
        phone: existing.phone,
        websiteUrl: existing.websiteUrl,
        introText: existing.introText,
        portraitUrl: existing.portraitUrl,
        faviconUrl: uploaded.url,
      }),
    });
    expect(updateRes.status).toBe(200);

    // 5) /favicon.ico now serves the uploaded ICO binary dynamically
    const customFaviconRes = await ctx.app.request("/favicon.ico");
    expect(customFaviconRes.status).toBe(200);
    expect(customFaviconRes.headers.get("content-type")).toBe("image/x-icon");
    expect(customFaviconRes.headers.get("x-content-type-options")).toBe("nosniff");
    const customBytes = new Uint8Array(await customFaviconRes.arrayBuffer());
    expect(customBytes).toEqual(VALID_ICO_BYTES);

    // 6) Server-rendered SPA HTML embeds the custom favicon link
    const homeHtmlRes = await ctx.app.request("/");
    expect(homeHtmlRes.status).toBe(200);
    const homeHtml = await homeHtmlRes.text();
    expect(homeHtml).toContain(`href="${uploaded.url}"`);
    expect(homeHtml).toContain('type="image/x-icon"');
  });

  it("injects route-specific OG/canonical/JSON-LD, marks private routes noindex, and returns HTTP 404 for unknown/draft routes", async () => {
    const ctx = await setupSeoApp();
    cleanups.push(ctx.cleanup);

    // Home -> Person + WebSite JSON-LD & canonical
    const homeRes = await ctx.app.request("/");
    expect(homeRes.status).toBe(200);
    const homeHtml = await homeRes.text();
    expect(homeHtml).toContain("<title>Muhamad Ariel Septiadi");
    expect(homeHtml).toContain('<link rel="canonical" href="https://ariel.web.id/" />');
    expect(homeHtml).toContain('property="og:image"');
    expect(homeHtml).toContain('"@type":"Person"');
    expect(homeHtml).toContain('"@type":"WebSite"');

    // Project detail -> CreativeWork JSON-LD & project-specific title
    const projectRes = await ctx.app.request("/projects/rajahemat-v2");
    expect(projectRes.status).toBe(200);
    const projectHtml = await projectRes.text();
    expect(projectHtml).toContain("Rajahemat V2");
    expect(projectHtml).toContain('property="og:type" content="article"');
    expect(projectHtml).toContain('"@type":"CreativeWork"');

    // Private routes -> HTTP 200 with noindex, nofollow
    const dashRes = await ctx.app.request("/dashboard");
    expect(dashRes.status).toBe(200);
    expect(await dashRes.text()).toContain('<meta name="robots" content="noindex, nofollow" />');

    const loginRes = await ctx.app.request("/login");
    expect(loginRes.status).toBe(200);
    expect(await loginRes.text()).toContain('<meta name="robots" content="noindex, nofollow" />');

    // Draft blog post & unknown path -> real HTTP 404 (no Soft 404)
    const draftRes = await ctx.app.request("/blog/rahasia-draft");
    expect(draftRes.status).toBe(404);
    expect(await draftRes.text()).toContain('<meta name="robots" content="noindex, nofollow" />');

    const missingRes = await ctx.app.request("/halaman-tidak-ada");
    expect(missingRes.status).toBe(404);
    expect(await missingRes.text()).toContain('<meta name="robots" content="noindex, nofollow" />');
  });

  it("auto-migrates legacy SQLite profile tables missing favicon_url column", () => {
    const sqlite = new Database(":memory:");
    cleanups.push(() => sqlite.close());

    sqlite.exec(`
      CREATE TABLE profile (
        id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
        full_name TEXT NOT NULL,
        short_name TEXT NOT NULL,
        headline TEXT NOT NULL,
        availability_text TEXT NOT NULL,
        location TEXT NOT NULL,
        campus TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        website_url TEXT NOT NULL DEFAULT '',
        intro_text TEXT NOT NULL,
        portrait_url TEXT NOT NULL DEFAULT '',
        updated_at INTEGER NOT NULL DEFAULT 0
      );
    `);

    initSchema(sqlite);

    const cols = sqlite.prepare("PRAGMA table_info(profile)").all() as Array<{ name: string }>;
    expect(cols.some((c) => c.name === "favicon_url")).toBe(true);
  });
});
