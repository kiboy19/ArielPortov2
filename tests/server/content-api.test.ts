import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/server/app";
import type { EmailMessage } from "../../src/server/auth/email";
import { createDb } from "../../src/server/db/client";
import { blogComments, blogPosts, socialLinks } from "../../src/server/db/schema";
import { seedDatabase } from "../../src/server/db/seed";

const TEST_SECRET = "TestAuthSecret-9xQ4mL2pW8vK6nR3tY7bZ1";
const SEED_ASSETS_DIR = path.resolve("seed-assets");
const ADMIN_EMAIL = "admin@ariel.web.id";
const ADMIN_PASSWORD = "AdminPassword123!";

async function setupApp(opts?: { failEmail?: boolean }) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "portfolio-content-test-"));
  const { db, sqlite } = createDb(":memory:");
  await seedDatabase(db, {
    adminEmail: ADMIN_EMAIL,
    adminPassword: ADMIN_PASSWORD,
    uploadDir: tmpDir,
    seedAssetsDir: SEED_ASSETS_DIR,
  });

  const sentEmails: EmailMessage[] = [];
  const app = createApp({
    db,
    sqlite,
    env: {
      baseURL: "http://localhost:3001",
      authSecret: TEST_SECRET,
      uploadDir: tmpDir,
      clientURL: "http://localhost:5173",
    },
    sendEmail: async (msg) => {
      if (opts?.failEmail) {
        throw new Error("SMTP unavailable");
      }
      sentEmails.push(msg);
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
    sentEmails,
    loginAsAdmin,
    cleanup: () => {
      sqlite.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

describe("Public & Admin Content REST APIs", () => {
  const cleanups: Array<() => void> = [];

  afterEach(() => {
    vi.useRealTimers();
    while (cleanups.length > 0) {
      cleanups.pop()?.();
    }
  });

  it("GET /api/portfolio returns seeded profile, featured projects, skills, experiences, certificates, active socials, and latest 3 published posts", async () => {
    const { app, db, cleanup } = await setupApp();
    cleanups.push(cleanup);

    // Add a draft post and an inactive social link to verify public filtering
    db.insert(blogPosts)
      .values({
        title: "Secret Draft Post",
        slug: "secret-draft-post",
        excerpt: "Should stay private",
        contentMd: "Draft body",
        tagsJson: JSON.stringify(["Draft"]),
        status: "draft",
        publishedAt: null,
      })
      .run();

    db.insert(socialLinks)
      .values({
        platform: "Hidden Network",
        url: "https://example.com/hidden",
        faIcon: "fa-solid fa-ghost",
        isActive: false,
        sortOrder: 99,
      })
      .run();

    // Add 1 approved + 1 hidden comment on the newest seeded post
    const newestPost = db.select().from(blogPosts).all()[0];
    db.insert(blogComments)
      .values([
        {
          postId: newestPost.id,
          guestName: "Sari",
          guestEmail: "sari@example.com",
          content: "Artikel sangat membantu!",
          status: "approved",
        },
        {
          postId: newestPost.id,
          guestName: "Spammer",
          guestEmail: "spam@example.com",
          content: "Hidden spam",
          status: "hidden",
        },
      ])
      .run();

    const res = await app.request("/api/portfolio");
    expect(res.status).toBe(200);

    const data = (await res.json()) as {
      profile: { fullName: string; email: string };
      featuredProjects: Array<{ slug: string; stack: string[]; gallery: string[] }>;
      skills: Array<{ name: string; type: string }>;
      experiences: Array<{ role: string; tags: string[] }>;
      certificates: Array<{ title: string }>;
      socials: Array<{ platform: string; isActive: boolean }>;
      latestPosts: Array<{ slug: string; tags: string[]; commentCount: number }>;
    };

    expect(data.profile.fullName).toBe("Muhamad Ariel Septiadi");
    expect(data.featuredProjects).toHaveLength(4);
    expect(Array.isArray(data.featuredProjects[0].stack)).toBe(true);
    expect(Array.isArray(data.featuredProjects[0].gallery)).toBe(true);
    expect(data.skills).toHaveLength(22);
    expect(data.experiences).toHaveLength(10);
    expect(Array.isArray(data.experiences[0].tags)).toBe(true);
    expect(data.certificates).toHaveLength(6);
    expect(data.socials).toHaveLength(6);
    expect(data.socials.every((s) => s.isActive)).toBe(true);
    expect(data.latestPosts).toHaveLength(3);
    expect(data.latestPosts.some((p) => p.slug === "secret-draft-post")).toBe(false);
    expect(Array.isArray(data.latestPosts[0].tags)).toBe(true);

    const commentedPost = data.latestPosts.find((p) => p.slug === newestPost.slug);
    expect(commentedPost?.commentCount).toBe(1);
  });

  it("GET /api/projects filters by query/category and GET /api/projects/:slug handles found + 404", async () => {
    const { app, cleanup } = await setupApp();
    cleanups.push(cleanup);

    const allRes = await app.request("/api/projects");
    expect(allRes.status).toBe(200);
    const allData = (await allRes.json()) as {
      projects: Array<{ slug: string; sortOrder: number; stack: string[] }>;
    };
    expect(allData.projects).toHaveLength(6);
    expect(allData.projects[0].sortOrder).toBe(1);

    const filteredRes = await app.request("/api/projects?q=laravel&category=Fullstack%20Web%20Platform");
    expect(filteredRes.status).toBe(200);
    const filteredData = (await filteredRes.json()) as { projects: Array<{ slug: string }> };
    expect(filteredData.projects).toHaveLength(1);
    expect(filteredData.projects[0].slug).toBe("rajahemat-v2");

    const detailRes = await app.request("/api/projects/rajahemat-v2");
    expect(detailRes.status).toBe(200);
    const detailData = (await detailRes.json()) as { project: { title: string; stack: string[] } };
    expect(detailData.project.title).toBe("Rajahemat V2");
    expect(detailData.project.stack).toContain("React JS");

    const missingRes = await app.request("/api/projects/does-not-exist");
    expect(missingRes.status).toBe(404);
  });

  it("GET /api/blog?q=Better%20Auth filters accurately and never exposes draft posts", async () => {
    const { app, db, cleanup } = await setupApp();
    cleanups.push(cleanup);

    db.insert(blogPosts)
      .values({
        title: "Draft Better Auth Notes",
        slug: "draft-better-auth-notes",
        excerpt: "Internal draft about Better Auth",
        contentMd: "Better Auth secret draft",
        tagsJson: JSON.stringify(["Better Auth"]),
        status: "draft",
        publishedAt: null,
      })
      .run();

    const searchRes = await app.request("/api/blog?q=Better%20Auth");
    expect(searchRes.status).toBe(200);
    const searchData = (await searchRes.json()) as {
      posts: Array<{ slug: string; title: string; tags: string[]; commentCount: number }>;
    };
    expect(searchData.posts).toHaveLength(1);
    expect(searchData.posts[0].slug).toBe("implementasi-better-auth-sqlite");
    expect(searchData.posts[0].tags).toContain("Better Auth");

    const tagRes = await app.request("/api/blog?tag=gsap");
    expect(tagRes.status).toBe(200);
    const tagData = (await tagRes.json()) as { posts: Array<{ slug: string }> };
    expect(tagData.posts).toHaveLength(1);
    expect(tagData.posts[0].slug).toBe("merancang-parallax-60fps-react");

    const draftDetailRes = await app.request("/api/blog/draft-better-auth-notes");
    expect(draftDetailRes.status).toBe(404);
  });

  it("POST /api/blog/:slug/comments creates approved comment (201) without leaking guestEmail and enforces 429 rate limit on 6th request", async () => {
    const { app, cleanup } = await setupApp();
    cleanups.push(cleanup);

    const createRes = await app.request("/api/blog/implementasi-better-auth-sqlite/comments", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "203.0.113.10, 10.0.0.1",
      },
      body: JSON.stringify({
        guestName: "Budi Santoso",
        guestEmail: "budi.private@example.com",
        content: "Penjelasan single-owner lockout-nya sangat jelas!",
        website_hp: "",
      }),
    });
    expect(createRes.status).toBe(201);
    const createdBody = (await createRes.json()) as {
      comment: Record<string, unknown>;
    };
    expect(createdBody.comment.guestName).toBe("Budi Santoso");
    expect(createdBody.comment.content).toBe("Penjelasan single-owner lockout-nya sangat jelas!");
    expect(createdBody.comment.guestEmail).toBeUndefined();
    expect("guestEmail" in createdBody.comment).toBe(false);

    // Public blog detail must return comment WITHOUT guestEmail
    const detailRes = await app.request("/api/blog/implementasi-better-auth-sqlite");
    expect(detailRes.status).toBe(200);
    const detailBody = (await detailRes.json()) as {
      post: { commentCount: number };
      comments: Array<Record<string, unknown>>;
    };
    expect(detailBody.post.commentCount).toBe(1);
    expect(detailBody.comments).toHaveLength(1);
    expect(detailBody.comments[0].guestName).toBe("Budi Santoso");
    expect(detailBody.comments[0].guestEmail).toBeUndefined();
    expect("guestEmail" in detailBody.comments[0]).toBe(false);

    // Requests 2..5 from same IP succeed; 6th request hits 429
    for (let i = 2; i <= 5; i++) {
      const okRes = await app.request("/api/blog/implementasi-better-auth-sqlite/comments", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "203.0.113.10",
        },
        body: JSON.stringify({
          guestName: `Visitor ${i}`,
          content: `Komentar ke-${i}`,
        }),
      });
      expect(okRes.status).toBe(201);
    }

    const limitedRes = await app.request("/api/blog/implementasi-better-auth-sqlite/comments", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "203.0.113.10",
      },
      body: JSON.stringify({
        guestName: "Visitor 6",
        content: "Harus ditolak rate limit",
      }),
    });
    expect(limitedRes.status).toBe(429);

    // Different IP is unaffected
    const otherIpRes = await app.request("/api/blog/implementasi-better-auth-sqlite/comments", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-real-ip": "198.51.100.77",
      },
      body: JSON.stringify({
        guestName: "Other Visitor",
        content: "Dari IP lain tetap masuk",
      }),
    });
    expect(otherIpRes.status).toBe(201);
  });

  it("POST /api/blog/:slug/comments rejects honeypot (400) and missing/draft post (404)", async () => {
    const { app, cleanup } = await setupApp();
    cleanups.push(cleanup);

    const hpRes = await app.request("/api/blog/implementasi-better-auth-sqlite/comments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        guestName: "Spam Bot",
        content: "Buy links",
        website_hp: "http://spam.example",
      }),
    });
    expect(hpRes.status).toBe(400);

    const missingPostRes = await app.request("/api/blog/non-existent-slug/comments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        guestName: "Reader",
        content: "Hello?",
      }),
    });
    expect(missingPostRes.status).toBe(404);
  });

  it("POST /api/contact rejects honeypot (400), persists valid contact even if email fails, notifies via sendEmail, and rate-limits 6th request", async () => {
    const { app, sentEmails, loginAsAdmin, cleanup } = await setupApp();
    cleanups.push(cleanup);

    const spamRes = await app.request("/api/contact", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "192.0.2.50",
      },
      body: JSON.stringify({
        senderName: "Bot",
        senderEmail: "bot@spam.test",
        subject: "SEO Offer",
        message: "Click here",
        website_hp: "https://spam.invalid",
      }),
    });
    expect(spamRes.status).toBe(400);

    const validRes = await app.request("/api/contact", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "192.0.2.51",
      },
      body: JSON.stringify({
        senderName: "Rina Recruiter",
        senderEmail: "rina@company.id",
        subject: "Frontend Engineer Opportunity",
        message: "Halo Ariel, kami tertarik berdiskusi tentang posisi Frontend.",
        website_hp: "",
      }),
    });
    expect(validRes.status).toBe(201);
    const validBody = (await validRes.json()) as {
      message: { id: number; createdAt: string };
    };
    expect(validBody.message.id).toBeTypeOf("number");
    expect(validBody.message.createdAt).toBeTruthy();
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe("arielseptiadi3@gmail.com");

    const cookie = await loginAsAdmin();
    const inboxRes = await app.request("/api/admin/messages", {
      headers: { cookie },
    });
    expect(inboxRes.status).toBe(200);
    const inboxBody = (await inboxRes.json()) as {
      messages: Array<{ id: number; senderEmail: string; isRead: boolean }>;
    };
    expect(inboxBody.messages).toHaveLength(1);
    expect(inboxBody.messages[0].id).toBe(validBody.message.id);
    expect(inboxBody.messages[0].senderEmail).toBe("rina@company.id");
    expect(inboxBody.messages[0].isRead).toBe(false);

    // Rate limit test on contact: 4 more allowed from 192.0.2.51, 6th hits 429
    for (let i = 2; i <= 5; i++) {
      const okRes = await app.request("/api/contact", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "192.0.2.51",
        },
        body: JSON.stringify({
          senderName: `Sender ${i}`,
          senderEmail: `sender${i}@example.com`,
          subject: `Subject ${i}`,
          message: `Message ${i}`,
        }),
      });
      expect(okRes.status).toBe(201);
    }
    const blockedRes = await app.request("/api/contact", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "192.0.2.51",
      },
      body: JSON.stringify({
        senderName: "Sender 6",
        senderEmail: "sender6@example.com",
        subject: "Subject 6",
        message: "Too many messages",
      }),
    });
    expect(blockedRes.status).toBe(429);

    // Email failure must NOT fail DB write
    const failingEmailSetup = await setupApp({ failEmail: true });
    cleanups.push(failingEmailSetup.cleanup);
    const resilientRes = await failingEmailSetup.app.request("/api/contact", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        senderName: "Resilient Sender",
        senderEmail: "ok@example.com",
        subject: "Still works",
        message: "Even when SMTP fails",
      }),
    });
    expect(resilientRes.status).toBe(201);
  });

  it("blocks unauthenticated requests across /api/admin/* endpoints with 401", async () => {
    const { app, cleanup } = await setupApp();
    cleanups.push(cleanup);

    const checks: Array<{ method: string; url: string }> = [
      { method: "GET", url: "/api/admin/certificates" },
      { method: "GET", url: "/api/admin/profile" },
      { method: "PUT", url: "/api/admin/profile" },
      { method: "GET", url: "/api/admin/projects" },
      { method: "POST", url: "/api/admin/projects" },
      { method: "GET", url: "/api/admin/blog" },
      { method: "GET", url: "/api/admin/comments" },
      { method: "GET", url: "/api/admin/skills" },
      { method: "GET", url: "/api/admin/experiences" },
      { method: "GET", url: "/api/admin/socials" },
      { method: "GET", url: "/api/admin/messages" },
    ];

    for (const req of checks) {
      const res = await app.request(req.url, { method: req.method });
      expect(res.status).toBe(401);
    }
  });

  it("authenticated admin can perform full CRUD on all content entities, moderate comments, update profile, and manage messages", async () => {
    const { app, loginAsAdmin, cleanup } = await setupApp();
    cleanups.push(cleanup);
    const cookie = await loginAsAdmin();
    const authHeaders = {
      "content-type": "application/json",
      cookie,
    };

    // 1. Profile GET + PUT + invalid 400
    const getProf = await app.request("/api/admin/profile", { headers: { cookie } });
    expect(getProf.status).toBe(200);
    const invalidProf = await app.request("/api/admin/profile", {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify({ fullName: "" }),
    });
    expect(invalidProf.status).toBe(400);

    const putProf = await app.request("/api/admin/profile", {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify({
        fullName: "Muhamad Ariel Septiadi",
        shortName: "Ariel S.",
        headline: "Senior Frontend Engineer",
        availabilityText: "Available Now",
        location: "Bandung, ID",
        campus: "Universitas Pasundan",
        email: "arielseptiadi3@gmail.com",
        phone: "+6283112294774",
        websiteUrl: "https://ariel.web.id",
        introText: "Updated bio intro.",
        portraitUrl: "/uploads/seed/portrait-ariel.webp",
      }),
    });
    expect(putProf.status).toBe(200);
    const putProfBody = (await putProf.json()) as { profile: { shortName: string } };
    expect(putProfBody.profile.shortName).toBe("Ariel S.");

    // 2. Projects CRUD + duplicate slug 409 + 404 + invalid ID 400
    const createProj = await app.request("/api/admin/projects", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        title: "Portfolio V2 CMS",
        category: "Fullstack Web",
        year: "2026",
        summary: "Portfolio engine",
        contentMd: "## Details",
        stack: ["Hono", "React 19"],
        gallery: ["/uploads/seed/proj-rajahemat-v2.webp"],
        isFeatured: true,
        showInCv: true,
        sortOrder: 0,
      }),
    });
    expect(createProj.status).toBe(201);
    const createdProj = ((await createProj.json()) as {
      project: { id: number; slug: string; stack: string[] };
    }).project;
    expect(createdProj.slug).toBe("portfolio-v2-cms");
    expect(createdProj.stack).toEqual(["Hono", "React 19"]);

    const dupProj = await app.request("/api/admin/projects", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        title: "Duplicate",
        slug: "portfolio-v2-cms",
        category: "Web",
        year: "2026",
        summary: "Dup",
      }),
    });
    expect(dupProj.status).toBe(409);

    const updateProj = await app.request(`/api/admin/projects/${createdProj.id}`, {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify({
        title: "Portfolio V2 CMS Updated",
        slug: "portfolio-v2-cms",
        category: "Fullstack Web",
        year: "2026",
        summary: "Updated summary",
        stack: ["Hono", "React 19", "SQLite"],
      }),
    });
    expect(updateProj.status).toBe(200);
    expect(
      ((await updateProj.json()) as { project: { title: string } }).project.title
    ).toBe("Portfolio V2 CMS Updated");

    expect((await app.request("/api/admin/projects/abc", { method: "DELETE", headers: { cookie } })).status).toBe(400);
    expect((await app.request("/api/admin/projects/99999", { method: "DELETE", headers: { cookie } })).status).toBe(404);
    expect((await app.request(`/api/admin/projects/${createdProj.id}`, { method: "DELETE", headers: { cookie } })).status).toBe(200);

    // 3. Blog CRUD (draft -> published) + search + duplicate slug 409
    const createDraft = await app.request("/api/admin/blog", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        title: "Panduan Drizzle SQLite",
        excerpt: "Tips Drizzle ORM",
        contentMd: "# Drizzle\nKonten draft.",
        tags: ["Drizzle", "SQLite"],
        status: "draft",
      }),
    });
    expect(createDraft.status).toBe(201);
    const draftPost = ((await createDraft.json()) as {
      post: { id: number; slug: string; status: string; publishedAt: string | null };
    }).post;
    expect(draftPost.slug).toBe("panduan-drizzle-sqlite");
    expect(draftPost.status).toBe("draft");
    expect(draftPost.publishedAt).toBeNull();

    const adminBlogDrafts = await app.request("/api/admin/blog?status=draft&q=Drizzle", {
      headers: { cookie },
    });
    expect(adminBlogDrafts.status).toBe(200);
    expect(((await adminBlogDrafts.json()) as { posts: unknown[] }).posts).toHaveLength(1);

    // Not visible publicly yet
    expect((await app.request(`/api/blog/${draftPost.slug}`)).status).toBe(404);

    // Publish it
    const publishPost = await app.request(`/api/admin/blog/${draftPost.id}`, {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify({
        title: "Panduan Drizzle SQLite",
        slug: draftPost.slug,
        excerpt: "Tips Drizzle ORM",
        contentMd: "# Drizzle\nKonten terbit.",
        tags: ["Drizzle", "SQLite"],
        status: "published",
      }),
    });
    expect(publishPost.status).toBe(200);
    const published = ((await publishPost.json()) as {
      post: { status: string; publishedAt: string | null };
    }).post;
    expect(published.status).toBe("published");
    expect(published.publishedAt).not.toBeNull();

    // Now visible publicly
    expect((await app.request(`/api/blog/${draftPost.slug}`)).status).toBe(200);

    // Duplicate slug on blog
    const dupBlog = await app.request("/api/admin/blog", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        title: "Another",
        slug: draftPost.slug,
        excerpt: "Ex",
        contentMd: "Body",
      }),
    });
    expect(dupBlog.status).toBe(409);

    // 4. Guest Comment -> Admin hide -> hidden publicly -> Admin delete
    const addComment = await app.request(`/api/blog/${draftPost.slug}/comments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        guestName: "Dina",
        guestEmail: "dina@example.com",
        content: "Mantap!",
      }),
    });
    expect(addComment.status).toBe(201);
    const commentId = ((await addComment.json()) as { comment: { id: number } }).comment.id;

    const adminComments = await app.request("/api/admin/comments", { headers: { cookie } });
    expect(adminComments.status).toBe(200);
    const adminCommentList = ((await adminComments.json()) as {
      comments: Array<{ id: number; postSlug: string; postTitle: string; guestEmail: string | null }>;
    }).comments;
    expect(adminCommentList[0].postSlug).toBe(draftPost.slug);
    expect(adminCommentList[0].postTitle).toBe("Panduan Drizzle SQLite");
    expect(adminCommentList[0].guestEmail).toBe("dina@example.com");

    const hideComment = await app.request(`/api/admin/comments/${commentId}`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ status: "hidden" }),
    });
    expect(hideComment.status).toBe(200);

    const publicAfterHide = (await (await app.request(`/api/blog/${draftPost.slug}`)).json()) as {
      comments: unknown[];
      post: { commentCount: number };
    };
    expect(publicAfterHide.comments).toHaveLength(0);
    expect(publicAfterHide.post.commentCount).toBe(0);

    expect((await app.request(`/api/admin/comments/${commentId}`, { method: "DELETE", headers: { cookie } })).status).toBe(200);
    expect((await app.request(`/api/admin/blog/${draftPost.id}`, { method: "DELETE", headers: { cookie } })).status).toBe(200);

    // 5. Skills CRUD
    const createSkill = await app.request("/api/admin/skills", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ name: "TypeScript", type: "hard", category: "Web Dev", sortOrder: 1 }),
    });
    expect(createSkill.status).toBe(201);
    const skillId = ((await createSkill.json()) as { skill: { id: number } }).skill.id;
    expect(
      (
        await app.request(`/api/admin/skills/${skillId}`, {
          method: "PUT",
          headers: authHeaders,
          body: JSON.stringify({ name: "TypeScript 7", type: "hard", category: "Web Dev" }),
        })
      ).status
    ).toBe(200);
    expect((await app.request("/api/admin/skills", { headers: { cookie } })).status).toBe(200);
    expect((await app.request(`/api/admin/skills/${skillId}`, { method: "DELETE", headers: { cookie } })).status).toBe(200);

    // 6. Experiences CRUD
    const createExp = await app.request("/api/admin/experiences", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        category: "work",
        role: "Frontend Engineer",
        organization: "Acme Tech",
        startDate: "2026",
        description: "Built SPA",
        tags: ["React", "TypeScript"],
      }),
    });
    expect(createExp.status).toBe(201);
    const expId = ((await createExp.json()) as { experience: { id: number; tags: string[] } }).experience.id;
    expect(
      (
        await app.request(`/api/admin/experiences/${expId}`, {
          method: "PUT",
          headers: authHeaders,
          body: JSON.stringify({
            category: "work",
            role: "Senior Frontend Engineer",
            organization: "Acme Tech",
            startDate: "2026",
            description: "Led SPA architecture",
            tags: ["React"],
          }),
        })
      ).status
    ).toBe(200);
    expect((await app.request("/api/admin/experiences", { headers: { cookie } })).status).toBe(200);
    expect((await app.request(`/api/admin/experiences/${expId}`, { method: "DELETE", headers: { cookie } })).status).toBe(200);

    // 7. Certificates CRUD
    const createCert = await app.request("/api/admin/certificates", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        title: "AWS Cloud Practitioner",
        issuer: "AWS",
        issueDate: "2026",
      }),
    });
    expect(createCert.status).toBe(201);
    const certId = ((await createCert.json()) as { certificate: { id: number } }).certificate.id;
    expect(
      (
        await app.request(`/api/admin/certificates/${certId}`, {
          method: "PUT",
          headers: authHeaders,
          body: JSON.stringify({
            title: "AWS Solutions Architect",
            issuer: "AWS",
            issueDate: "2026",
          }),
        })
      ).status
    ).toBe(200);
    expect((await app.request("/api/admin/certificates", { headers: { cookie } })).status).toBe(200);
    expect((await app.request(`/api/admin/certificates/${certId}`, { method: "DELETE", headers: { cookie } })).status).toBe(200);

    // 8. Socials CRUD
    const createSocial = await app.request("/api/admin/socials", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        platform: "LinkedIn",
        url: "https://linkedin.com/in/ariel",
        faIcon: "fa-brands fa-linkedin",
        isActive: true,
        sortOrder: 7,
      }),
    });
    expect(createSocial.status).toBe(201);
    const socialId = ((await createSocial.json()) as { social: { id: number } }).social.id;
    expect(
      (
        await app.request(`/api/admin/socials/${socialId}`, {
          method: "PUT",
          headers: authHeaders,
          body: JSON.stringify({
            platform: "LinkedIn",
            url: "https://linkedin.com/in/ariel-septiadi",
            faIcon: "fa-brands fa-linkedin",
            isActive: false,
            sortOrder: 7,
          }),
        })
      ).status
    ).toBe(200);
    expect((await app.request("/api/admin/socials", { headers: { cookie } })).status).toBe(200);
    expect((await app.request(`/api/admin/socials/${socialId}`, { method: "DELETE", headers: { cookie } })).status).toBe(200);

    // 9. Contact Messages mark-read + delete
    const contactRes = await app.request("/api/contact", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        senderName: "Budi",
        senderEmail: "budi@example.com",
        subject: "Project Inquiry",
        message: "Hi Ariel!",
      }),
    });
    expect(contactRes.status).toBe(201);
    const msgId = ((await contactRes.json()) as { message: { id: number } }).message.id;

    const markRead = await app.request(`/api/admin/messages/${msgId}`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ isRead: true }),
    });
    expect(markRead.status).toBe(200);
    expect(((await markRead.json()) as { message: { isRead: boolean } }).message.isRead).toBe(true);

    expect((await app.request(`/api/admin/messages/${msgId}`, { method: "DELETE", headers: { cookie } })).status).toBe(200);
    expect((await app.request(`/api/admin/messages/${msgId}`, { method: "DELETE", headers: { cookie } })).status).toBe(404);

    // 10. Malformed JSON, invalid PATCH payloads, invalid publishedAt, and PUT duplicate slug 409
    expect(
      (
        await app.request("/api/admin/skills", {
          method: "POST",
          headers: authHeaders,
          body: "{not-json",
        })
      ).status
    ).toBe(400);

    expect(
      (
        await app.request("/api/admin/blog", {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            title: "Bad Date Post",
            excerpt: "Ex",
            contentMd: "Body",
            publishedAt: "not-a-valid-date",
          }),
        })
      ).status
    ).toBe(400);

    expect(
      (
        await app.request("/api/admin/blog/1", {
          method: "PUT",
          headers: authHeaders,
          body: JSON.stringify({
            title: "Collide Slug",
            slug: "implementasi-better-auth-sqlite",
            excerpt: "Ex",
            contentMd: "Body",
          }),
        })
      ).status
    ).toBe(409);

    expect(
      (
        await app.request("/api/admin/comments/1", {
          method: "PATCH",
          headers: authHeaders,
          body: JSON.stringify({ status: "pending" }),
        })
      ).status
    ).toBe(400);

    expect(
      (
        await app.request("/api/admin/messages/1", {
          method: "PATCH",
          headers: authHeaders,
          body: JSON.stringify({ isRead: "yes" }),
        })
      ).status
    ).toBe(400);
  });

  it("sliding-window rate limiter resets after windowMs expires", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-05T10:00:00Z"));
    const { app, cleanup } = await setupApp();
    cleanups.push(cleanup);

    for (let i = 1; i <= 5; i++) {
      const res = await app.request("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.22" },
        body: JSON.stringify({
          senderName: `User ${i}`,
          senderEmail: `u${i}@example.com`,
          subject: "Hello",
          message: "Msg",
        }),
      });
      expect(res.status).toBe(201);
    }

    const blocked = await app.request("/api/contact", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.22" },
      body: JSON.stringify({
        senderName: "User 6",
        senderEmail: "u6@example.com",
        subject: "Hello",
        message: "Msg",
      }),
    });
    expect(blocked.status).toBe(429);

    // Advance past 10-minute sliding window
    vi.advanceTimersByTime(10 * 60 * 1000 + 1);

    const allowedAgain = await app.request("/api/contact", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.22" },
      body: JSON.stringify({
        senderName: "User 7",
        senderEmail: "u7@example.com",
        subject: "Hello again",
        message: "Msg",
      }),
    });
    expect(allowedAgain.status).toBe(201);
  });
});
