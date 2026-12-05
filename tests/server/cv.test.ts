import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app";
import { createDb } from "../../src/server/db/client";
import {
  certificates,
  experiences,
  projects,
  skills,
  socialLinks,
} from "../../src/server/db/schema";
import { seedDatabase } from "../../src/server/db/seed";

const TEST_SECRET = "TestAuthSecret-9xQ4mL2pW8vK6nR3tY7bZ1";
const SEED_ASSETS_DIR = path.resolve("seed-assets");
const ADMIN_EMAIL = "admin@ariel.web.id";
const ADMIN_PASSWORD = "AdminPassword123!";

async function setupCvTestApp(opts?: { seed?: boolean }) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "portfolio-cv-test-"));
  const { db, sqlite } = createDb(":memory:");
  if (opts?.seed !== false) {
    await seedDatabase(db, {
      adminEmail: ADMIN_EMAIL,
      adminPassword: ADMIN_PASSWORD,
      uploadDir: tmpDir,
      seedAssetsDir: SEED_ASSETS_DIR,
    });
  }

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

  return {
    app,
    db,
    tmpDir,
    cleanup: () => {
      sqlite.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

/** Extracts readable PDF operator text from uncompressed and FlateDecode streams for verification. */
function extractPdfReadableText(pdfBuffer: Buffer): string {
  const raw = pdfBuffer.toString("latin1");
  const texts: string[] = [raw];
  const streamPattern = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let streamMatch: RegExpExecArray | null;

  while ((streamMatch = streamPattern.exec(raw)) !== null) {
    const streamBytes = Buffer.from(streamMatch[1], "latin1");
    let content: string;
    try {
      content = zlib.inflateSync(streamBytes).toString("latin1");
    } catch {
      content = streamBytes.toString("latin1");
    }
    texts.push(content);

    // PDFKit emits text lines as TJ arrays of hex glyph runs: [<4c617469> 0 <68616e> ...] TJ
    const tjPattern = /\[([^\]]+)\]\s*TJ/g;
    let tjMatch: RegExpExecArray | null;
    while ((tjMatch = tjPattern.exec(content)) !== null) {
      let line = "";
      const hexPattern = /<([0-9a-fA-F]+)>/g;
      let hexMatch: RegExpExecArray | null;
      while ((hexMatch = hexPattern.exec(tjMatch[1])) !== null) {
        line += Buffer.from(hexMatch[1], "hex").toString("latin1");
      }
      if (line) texts.push(line);
    }
  }

  return texts.join("\n");
}

describe("ATS CV Data, PDF Generator & Production Server Entry", () => {
  const cleanups: Array<() => void> = [];

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.();
    }
  });

  it("GET /api/cv/data returns curated showInCv items ordered by sortOrder/id and excludes hidden items", async () => {
    const { app, db, cleanup } = await setupCvTestApp();
    cleanups.push(cleanup);

    // Toggle one normally-included project, skill, experience, certificate, and social link off
    db.update(projects).set({ showInCv: false }).where(eq(projects.slug, "inidoc")).run();
    db.update(skills).set({ showInCv: false }).where(eq(skills.name, "CapCut")).run();
    db.update(experiences)
      .set({ showInCv: false })
      .where(eq(experiences.organization, "Papuac HD"))
      .run();
    db.update(certificates)
      .set({ showInCv: false })
      .where(eq(certificates.title, "Belajar Dasar CSS"))
      .run();
    db.update(socialLinks)
      .set({ isActive: false })
      .where(eq(socialLinks.platform, "TikTok"))
      .run();

    // Add a curated certificate with no imageUrl to verify text-only certificates work without images
    db.insert(certificates)
      .values({
        title: "TypeScript Systems",
        issuer: "Total TypeScript",
        issueDate: "Desember 2026",
        credentialId: "TTS-2026-01",
        credentialUrl: null,
        imageUrl: null,
        showInCv: true,
        sortOrder: 99,
      })
      .run();

    const res = await app.request("/api/cv/data");
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.profile.fullName).toBe("Muhamad Ariel Septiadi");

    // Academic education (showInCv: true) included; academic course projects (showInCv: false) excluded
    expect(data.academicExperiences).toHaveLength(1);
    expect(data.academicExperiences[0].organization).toBe("Universitas Pasundan");
    expect(data.academicExperiences[0].role).toBe("S1 Teknik Informatika");

    // Projects: seeded showInCv: false (rajahemat-v1, game-loot-defense) and toggled inidoc excluded
    const projectSlugs = data.projects.map((p: { slug: string }) => p.slug);
    expect(projectSlugs).toEqual([
      "rajahemat-v2",
      "rajahemattracker-web",
      "rajahemattracker-desktop",
    ]);

    // Work & non-academic experiences respect showInCv
    expect(data.workExperiences.map((e: { organization: string }) => e.organization)).toEqual([
      "PT. Naru Catur Indonesia",
      "Official Rajahemat SMM",
    ]);
    expect(data.nonAcademicExperiences).toHaveLength(3);

    // Skills respect showInCv and separate hard vs soft
    expect(data.hardSkills.some((s: { name: string }) => s.name === "CapCut")).toBe(false);
    expect(data.hardSkills.some((s: { name: string }) => s.name === "React JS")).toBe(true);
    expect(data.softSkills).toHaveLength(6);

    // Certificates respect showInCv and allow null imageUrl
    const certTitles = data.certificates.map((c: { title: string }) => c.title);
    expect(certTitles).not.toContain("Belajar Dasar CSS");
    expect(certTitles).toContain("Alibaba Cloud Developer");
    expect(certTitles).toContain("TypeScript Systems");

    // Social links exclude inactive entries
    expect(data.socials.some((s: { platform: string }) => s.platform === "TikTok")).toBe(false);
    expect(data.socials.some((s: { platform: string }) => s.platform === "GitHub")).toBe(true);
  });

  it("GET /api/cv/pdf generates a valid text-only PDF with zero /Subtype /Image streams and supports ?preview=1", async () => {
    const { app, db, cleanup } = await setupCvTestApp();
    cleanups.push(cleanup);

    // Toggle one project to showInCv: false to ensure PDF reflects curation
    db.update(projects).set({ showInCv: false }).where(eq(projects.slug, "inidoc")).run();

    const pdfRes = await app.request("/api/cv/pdf");
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get("content-type")).toContain("application/pdf");
    expect(pdfRes.headers.get("content-disposition")).toBe(
      'attachment; filename="CV-Muhamad-Ariel-Septiadi.pdf"'
    );
    expect(pdfRes.headers.get("cache-control")).toBe("no-store");

    const buf = Buffer.from(await pdfRes.arrayBuffer());
    const raw = buf.toString("latin1");
    expect(raw.startsWith("%PDF-")).toBe(true);
    expect(raw).not.toContain("/Subtype /Image");

    const decoded = extractPdfReadableText(buf);
    for (const heading of [
      "RINGKASAN PROFESIONAL",
      "KEAHLIAN",
      "PENGALAMAN KERJA",
      "PENDIDIKAN & AKADEMIK",
      "PROJECT PILIHAN",
      "PENGALAMAN ORGANISASI",
      "SERTIFIKAT",
    ]) {
      expect(decoded).toContain(heading);
    }
    expect(decoded).toContain("Universitas Pasundan");
    expect(decoded).toContain("Alibaba Cloud Developer");
    expect(decoded).toContain("ACCD0119700100005260");
    expect(decoded).not.toContain("Inidoc Health Portal");
    expect(decoded).not.toContain("Game Loot Defense");

    const previewRes = await app.request("/api/cv/pdf?preview=1");
    expect(previewRes.status).toBe(200);
    expect(previewRes.headers.get("content-disposition")).toBe(
      'inline; filename="CV-Muhamad-Ariel-Septiadi.pdf"'
    );
    expect(previewRes.headers.get("cache-control")).toBe("no-store");
  });

  it("GET /api/cv/pdf still returns a valid zero-image PDF when profile and tables are empty", async () => {
    const { app, cleanup } = await setupCvTestApp({ seed: false });
    cleanups.push(cleanup);

    const res = await app.request("/api/cv/pdf");
    expect(res.status).toBe(200);
    const buf = Buffer.from(await res.arrayBuffer());
    const raw = buf.toString("latin1");
    expect(raw.startsWith("%PDF-")).toBe(true);
    expect(raw).not.toContain("/Subtype /Image");
  });

  it("serves built SPA static assets and SPA index.html fallback without hijacking /api or /uploads routes", async () => {
    const { app, cleanup } = await setupCvTestApp();
    cleanups.push(cleanup);

    const distClientDir = fs.mkdtempSync(path.join(os.tmpdir(), "portfolio-spa-dist-"));
    cleanups.push(() => fs.rmSync(distClientDir, { recursive: true, force: true }));
    fs.mkdirSync(path.join(distClientDir, "assets"), { recursive: true });
    fs.writeFileSync(
      path.join(distClientDir, "index.html"),
      "<!doctype html><html><body><div id='root'>SPA Shell</div></body></html>",
      "utf8"
    );
    fs.writeFileSync(
      path.join(distClientDir, "assets", "app.js"),
      "console.log('portfolio-spa');",
      "utf8"
    );

    const { attachSpaRoutes } = await import("../../src/server/index");
    const attached = attachSpaRoutes(app, { clientDir: distClientDir, nodeEnv: "production" });
    expect(attached).toBe(true);

    // Static asset
    const assetRes = await app.request("/assets/app.js");
    expect(assetRes.status).toBe(200);
    expect(await assetRes.text()).toContain("portfolio-spa");

    // Root and client-side SPA routes fall back to index.html
    const rootRes = await app.request("/");
    expect(rootRes.status).toBe(200);
    expect(rootRes.headers.get("content-type")).toContain("text/html");
    expect(await rootRes.text()).toContain("SPA Shell");

    const spaRouteRes = await app.request("/projects/rajahemat-v2");
    expect(spaRouteRes.status).toBe(200);
    expect(await spaRouteRes.text()).toContain("SPA Shell");

    // API and upload routes remain intact and never serve index.html on 404
    const cvJsonRes = await app.request("/api/cv/data");
    expect(cvJsonRes.status).toBe(200);

    const missingApiRes = await app.request("/api/does-not-exist");
    expect(missingApiRes.status).toBe(404);

    const missingUploadRes = await app.request("/uploads/does-not-exist.png");
    expect(missingUploadRes.status).toBe(404);
  });
});
