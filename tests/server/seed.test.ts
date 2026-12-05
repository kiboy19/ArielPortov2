import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { verifyPassword } from "better-auth/crypto";
import { createDb } from "../../src/server/db/client";
import { seedDatabase } from "../../src/server/db/seed";
import {
  account,
  blogPosts,
  certificates,
  experiences,
  profile,
  projects,
  skills,
  socialLinks,
  user,
} from "../../src/server/db/schema";

const SEED_ASSETS_DIR = path.resolve("seed-assets");

describe("seedDatabase", () => {
  it("seeds Ariel's portfolio data and Better Auth admin credentials idempotently", async () => {
    const tmpUploads = fs.mkdtempSync(path.join(os.tmpdir(), "portfolio-seed-"));
    const { db, sqlite } = createDb(":memory:");

    try {
      const opts = {
        adminEmail: "arielseptiadi3@gmail.com",
        adminPassword: "ChangeMe123!",
        uploadDir: tmpUploads,
        seedAssetsDir: SEED_ASSETS_DIR,
      };

      const first = await seedDatabase(db, opts);
      const second = await seedDatabase(db, opts);

      expect(first.seeded).toBe(true);
      expect(second.seeded).toBe(false);

      // Admin user + Better Auth credential account
      const users = db.select().from(user).all();
      expect(users).toHaveLength(1);
      expect(users[0].email).toBe("arielseptiadi3@gmail.com");

      const accounts = db.select().from(account).all();
      expect(accounts).toHaveLength(1);
      expect(accounts[0].providerId).toBe("credential");
      expect(accounts[0].accountId).toBe(users[0].id);
      expect(accounts[0].userId).toBe(users[0].id);
      expect(accounts[0].password).toBeTruthy();
      expect(
        await verifyPassword({ hash: accounts[0].password!, password: "ChangeMe123!" })
      ).toBe(true);

      // Profile
      const profiles = db.select().from(profile).all();
      expect(profiles).toHaveLength(1);
      expect(profiles[0].fullName).toBe("Muhamad Ariel Septiadi");
      expect(profiles[0].shortName).toBe("Ariel Septiadi");
      expect(profiles[0].portraitUrl).toBe("/uploads/seed/portrait-ariel.webp");

      // Projects (6: 4 featured + showInCv, 2 non-featured + !showInCv)
      const allProjects = db.select().from(projects).all();
      expect(allProjects).toHaveLength(6);
      expect(allProjects.filter((p) => p.isFeatured)).toHaveLength(4);
      expect(allProjects.filter((p) => p.showInCv)).toHaveLength(4);

      // Skills (16 hard + 6 soft = 22)
      const allSkills = db.select().from(skills).all();
      expect(allSkills.length).toBeGreaterThanOrEqual(22);
      const hardSkills = allSkills.filter((s) => s.type === "hard");
      const softSkills = allSkills.filter((s) => s.type === "soft");
      expect(hardSkills).toHaveLength(16);
      expect(softSkills).toHaveLength(6);
      expect(hardSkills.every((s) => s.logoUrl?.startsWith("/uploads/seed/"))).toBe(true);
      expect(softSkills.every((s) => s.faIcon?.startsWith("fa-solid "))).toBe(true);

      // Experiences: work (3), academic (1 formal education showInCv=true + 3 course projects showInCv=false), nonacademic (3)
      const allExps = db.select().from(experiences).all();
      expect(allExps.filter((e) => e.category === "work")).toHaveLength(3);
      expect(allExps.filter((e) => e.category === "nonacademic")).toHaveLength(3);

      const academicExps = allExps.filter((e) => e.category === "academic");
      expect(academicExps).toHaveLength(4);
      const formalEdu = academicExps.filter((e) => e.showInCv);
      expect(formalEdu).toHaveLength(1);
      expect(formalEdu[0].role).toContain("S1 Teknik Informatika");
      expect(formalEdu[0].organization).toContain("Universitas Pasundan");
      expect(formalEdu[0].startDate).toBe("2022");
      expect(formalEdu[0].endDate).toBeNull();
      expect(academicExps.filter((e) => !e.showInCv)).toHaveLength(3);

      // Certificates (6)
      const allCerts = db.select().from(certificates).all();
      expect(allCerts).toHaveLength(6);
      expect(allCerts.every((c) => c.showInCv)).toBe(true);

      // Social Links (6 active)
      const allSocials = db.select().from(socialLinks).all();
      expect(allSocials).toHaveLength(6);
      expect(allSocials.every((s) => s.isActive)).toBe(true);

      // Blog Posts (3 published with markdown code blocks)
      const allPosts = db.select().from(blogPosts).all();
      expect(allPosts).toHaveLength(3);
      expect(allPosts.every((p) => p.status === "published" && p.publishedAt !== null)).toBe(true);
      expect(allPosts.every((p) => p.contentMd.includes("```"))).toBe(true);

      // ZERO external http(s) URLs in any image column, and every /uploads/seed/* URL exists in uploadDir/seed
      const imageValues: Array<string | null> = [
        profiles[0].portraitUrl,
        ...allProjects.map((p) => p.coverImageUrl),
        ...hardSkills.map((s) => s.logoUrl),
        ...allCerts.map((c) => c.imageUrl),
        ...allPosts.map((p) => p.coverImageUrl),
      ];
      for (const img of imageValues) {
        if (!img) continue;
        expect(img).not.toMatch(/^https?:\/\//i);
        expect(img).toMatch(/^\/uploads\/seed\//);
        const rel = img.replace(/^\/uploads\//, "");
        const copiedPath = path.join(tmpUploads, rel);
        expect(fs.existsSync(copiedPath)).toBe(true);
        expect(fs.statSync(copiedPath).size).toBeGreaterThan(0);
      }

      // Copied file check for portrait
      const portraitDest = path.join(tmpUploads, "seed", "portrait-ariel.webp");
      expect(fs.existsSync(portraitDest)).toBe(true);
      expect(fs.statSync(portraitDest).size).toBeGreaterThan(0);
    } finally {
      sqlite.close();
      fs.rmSync(tmpUploads, { recursive: true, force: true });
    }
  });
});
