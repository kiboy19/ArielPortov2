import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { createDb } from "../../src/server/db/client";
import { blogPosts, blogComments, projects } from "../../src/server/db/schema";
import {
  analyticsTrackSchema,
  blogPostInputSchema,
  certificateInputSchema,
  contactInputSchema,
  experienceInputSchema,
  guestCommentInputSchema,
  profileUpdateSchema,
  projectInputSchema,
  skillInputSchema,
  socialLinkInputSchema,
} from "../../src/shared/schemas";

describe("DB schema and shared Zod validators", () => {
  it("cascades blog_comments deletion when parent blog_post is deleted", () => {
    const { db, sqlite } = createDb(":memory:");
    try {
      const [post] = db
        .insert(blogPosts)
        .values({
          title: "Test Post",
          slug: "test-post",
          excerpt: "Ex",
          contentMd: "# Hi",
          status: "published",
        })
        .returning()
        .all();

      db.insert(blogComments)
        .values({
          postId: post.id,
          guestName: "Budi",
          content: "Mantap!",
          status: "approved",
        })
        .run();

      db.delete(blogPosts).where(eq(blogPosts.id, post.id)).run();
      const remaining = db.select().from(blogComments).all();
      expect(remaining).toHaveLength(0);
    } finally {
      sqlite.close();
    }
  });

  it("enforces foreign keys and unique slugs across blog_posts and projects", () => {
    const { db, sqlite } = createDb(":memory:");
    try {
      const fkState = sqlite.pragma("foreign_keys", { simple: true });
      expect(fkState).toBe(1);

      db.insert(projects)
        .values({
          title: "Project One",
          slug: "project-one",
          category: "Web",
          year: "2025",
          summary: "Summary",
        })
        .run();

      expect(() =>
        db
          .insert(projects)
          .values({
            title: "Project Duplicate",
            slug: "project-one",
            category: "Web",
            year: "2025",
            summary: "Dup",
          })
          .run()
      ).toThrow();
    } finally {
      sqlite.close();
    }
  });

  it("enables WAL journal mode for file-backed SQLite databases", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "portfolio-db-wal-"));
    const dbFile = path.join(tmpDir, "nested", "test.db");
    const { sqlite } = createDb(dbFile);
    try {
      expect(sqlite.pragma("journal_mode", { simple: true })).toBe("wal");
      expect(sqlite.pragma("foreign_keys", { simple: true })).toBe(1);
    } finally {
      sqlite.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("rejects invalid skill type, empty guest comment, and honeypot payloads", () => {
    expect(skillInputSchema.safeParse({ name: "React", type: "unknown" }).success).toBe(false);
    expect(guestCommentInputSchema.safeParse({ guestName: "", content: "" }).success).toBe(false);
    expect(
      guestCommentInputSchema.safeParse({
        guestName: "Bot",
        content: "Buy now",
        website_hp: "http://spam.example",
      }).success
    ).toBe(false);
    expect(
      contactInputSchema.safeParse({
        senderName: "Bot",
        senderEmail: "bot@spam.com",
        subject: "Spam",
        message: "Hello",
        website_hp: "http://spam.example",
      }).success
    ).toBe(false);
  });

  it("validates shared Zod input schemas for domain entities", () => {
    expect(
      profileUpdateSchema.safeParse({
        fullName: "Muhamad Ariel Septiadi",
        shortName: "Ariel",
        headline: "Front-End Developer & UI/UX Designer",
        availabilityText: "Open for work",
        location: "Bandung, Indonesia",
        campus: "Universitas Pasundan",
        email: "ariel@example.com",
        introText: "Building tactile interfaces.",
        portraitUrl: "/uploads/seed/portrait-ariel.webp",
      }).success
    ).toBe(true);

    expect(
      profileUpdateSchema.safeParse({
        fullName: "Ariel",
        shortName: "Ariel",
        headline: "Dev",
        availabilityText: "Open",
        location: "Bandung",
        campus: "Unpas",
        email: "not-an-email",
        introText: "Hi",
      }).success
    ).toBe(false);

    expect(
      blogPostInputSchema.safeParse({
        title: "Better Auth SQLite",
        excerpt: "Guide",
        contentMd: "# Content",
        tags: ["TypeScript", "Auth"],
        status: "published",
      }).success
    ).toBe(true);

    expect(
      projectInputSchema.safeParse({
        title: "Rajahemat V2",
        category: "Web App",
        year: "2025",
        summary: "SMM platform",
        liveUrl: "javascript:alert(1)",
      }).success
    ).toBe(false);

    expect(
      experienceInputSchema.safeParse({
        category: "work",
        role: "Frontend Developer",
        organization: "PT Naru",
        startDate: "2025",
        description: "Built UI.",
      }).success
    ).toBe(true);

    expect(
      certificateInputSchema.safeParse({
        title: "Alibaba Cloud",
        issuer: "Alibaba",
        issueDate: "2025",
        imageUrl: "/uploads/seed/cert.webp",
      }).success
    ).toBe(true);

    expect(
      socialLinkInputSchema.safeParse({
        platform: "GitHub",
        url: "https://github.com/ariel",
        faIcon: "fa-brands fa-github",
      }).success
    ).toBe(true);

    expect(
      analyticsTrackSchema.safeParse({
        path: "/projects/rajahemat-v2",
        resourceType: "project_detail",
        resourceSlug: "rajahemat-v2",
      }).success
    ).toBe(true);
  });
});
