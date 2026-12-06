import { asc, desc, eq } from "drizzle-orm";
import { Hono, type Context } from "hono";
import { z } from "zod";
import {
  COMMENT_STATUSES,
  blogPostInputSchema,
  certificateInputSchema,
  experienceInputSchema,
  profileUpdateSchema,
  projectInputSchema,
  skillInputSchema,
  socialLinkInputSchema,
} from "../../shared/schemas.js";
import type { AppDatabase } from "../db/client.js";
import {
  blogComments,
  blogPosts,
  certificates,
  contactMessages,
  experiences,
  profile,
  projects,
  skills,
  socialLinks,
} from "../db/schema.js";
import type { AuthVariables } from "../middleware/auth.js";
import {
  getCommentCounts,
  parseBody,
  serializeExperience,
  serializePost,
  serializeProject,
} from "./public.js";

const commentStatusPatchSchema = z.object({
  status: z.enum(COMMENT_STATUSES),
});

const messageReadPatchSchema = z.object({
  isRead: z.boolean(),
});

function parseId(c: Context): { ok: true; id: number } | { ok: false; response: Response } {
  const raw = c.req.param("id") ?? "";
  if (!/^\d+$/.test(raw)) {
    return { ok: false, response: c.json({ error: "Invalid ID" }, 400) };
  }
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return { ok: false, response: c.json({ error: "Invalid ID" }, 400) };
  }
  return { ok: true, id };
}

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);
  return base || "item";
}

function isUniqueConstraintError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const code = "code" in err ? String(err.code) : "";
  const message = "message" in err ? String(err.message) : "";
  return code === "SQLITE_CONSTRAINT_UNIQUE" || message.includes("UNIQUE constraint failed");
}

function resolvePublishedAt(
  raw: number | string | Date | null | undefined,
  status: "draft" | "published",
  existing: Date | null
): { ok: true; value: Date | null } | { ok: false } {
  if (raw === undefined) {
    return { ok: true, value: status === "published" ? (existing ?? new Date()) : existing };
  }
  if (raw === null || raw === "") {
    return { ok: true, value: status === "published" ? new Date() : null };
  }
  const parsed = raw instanceof Date ? raw : new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return { ok: false };
  }
  return { ok: true, value: parsed };
}

function deleteResponse(c: Context, deleted: { id: number } | undefined, label: string) {
  if (!deleted) {
    return c.json({ error: `${label} not found` }, 404);
  }
  return c.json({ ok: true, id: deleted.id });
}

/** Creates authenticated CMS CRUD routes mounted under /api/admin. */
export function createAdminRoutes(db: AppDatabase) {
  const app = new Hono<{ Variables: AuthVariables }>();

  // Profile
  app.get("/profile", (c) => {
    const row = db.select().from(profile).limit(1).get() ?? null;
    return c.json({ profile: row });
  });

  app.put("/profile", async (c) => {
    const parsed = await parseBody(c, profileUpdateSchema);
    if (!parsed.ok) return parsed.response;

    const values = {
      fullName: parsed.data.fullName,
      shortName: parsed.data.shortName,
      headline: parsed.data.headline,
      availabilityText: parsed.data.availabilityText,
      location: parsed.data.location,
      campus: parsed.data.campus,
      email: parsed.data.email,
      phone: parsed.data.phone ?? "",
      websiteUrl: parsed.data.websiteUrl ?? "",
      introText: parsed.data.introText,
      portraitUrl: parsed.data.portraitUrl ?? "",
      faviconUrl: parsed.data.faviconUrl ?? "",
    };

    const existing = db.select({ id: profile.id }).from(profile).limit(1).get();
    const updated = existing
      ? db
          .update(profile)
          .set({ ...values, updatedAt: new Date() })
          .where(eq(profile.id, existing.id))
          .returning()
          .get()
      : db.insert(profile).values(values).returning().get();

    return c.json({ profile: updated });
  });

  // Projects
  app.get("/projects", (c) => {
    const rows = db
      .select()
      .from(projects)
      .orderBy(asc(projects.sortOrder), desc(projects.id))
      .all()
      .map(serializeProject);
    return c.json({ projects: rows });
  });

  app.post("/projects", async (c) => {
    const parsed = await parseBody(c, projectInputSchema);
    if (!parsed.ok) return parsed.response;

    const slug = parsed.data.slug || slugify(parsed.data.title);
    const clash = db
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.slug, slug))
      .get();
    if (clash) {
      return c.json({ error: "Slug already exists" }, 409);
    }

    try {
      const inserted = db
        .insert(projects)
        .values({
          title: parsed.data.title,
          slug,
          category: parsed.data.category,
          year: parsed.data.year,
          summary: parsed.data.summary,
          contentMd: parsed.data.contentMd,
          stackJson: JSON.stringify(parsed.data.stack),
          coverImageUrl: parsed.data.coverImageUrl || null,
          galleryJson: JSON.stringify(parsed.data.gallery),
          liveUrl: parsed.data.liveUrl || null,
          repoUrl: parsed.data.repoUrl || null,
          isFeatured: parsed.data.isFeatured,
          showInCv: parsed.data.showInCv,
          sortOrder: parsed.data.sortOrder,
        })
        .returning()
        .get();
      return c.json({ project: serializeProject(inserted) }, 201);
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return c.json({ error: "Slug already exists" }, 409);
      }
      throw err;
    }
  });

  app.put("/projects/:id", async (c) => {
    const idCheck = parseId(c);
    if (!idCheck.ok) return idCheck.response;

    const existing = db.select().from(projects).where(eq(projects.id, idCheck.id)).get();
    if (!existing) {
      return c.json({ error: "Project not found" }, 404);
    }

    const parsed = await parseBody(c, projectInputSchema);
    if (!parsed.ok) return parsed.response;

    const slug = parsed.data.slug || existing.slug;
    if (slug !== existing.slug) {
      const clash = db
        .select({ id: projects.id })
        .from(projects)
        .where(eq(projects.slug, slug))
        .get();
      if (clash && clash.id !== existing.id) {
        return c.json({ error: "Slug already exists" }, 409);
      }
    }

    try {
      const updated = db
        .update(projects)
        .set({
          title: parsed.data.title,
          slug,
          category: parsed.data.category,
          year: parsed.data.year,
          summary: parsed.data.summary,
          contentMd: parsed.data.contentMd,
          stackJson: JSON.stringify(parsed.data.stack),
          coverImageUrl: parsed.data.coverImageUrl || null,
          galleryJson: JSON.stringify(parsed.data.gallery),
          liveUrl: parsed.data.liveUrl || null,
          repoUrl: parsed.data.repoUrl || null,
          isFeatured: parsed.data.isFeatured,
          showInCv: parsed.data.showInCv,
          sortOrder: parsed.data.sortOrder,
          updatedAt: new Date(),
        })
        .where(eq(projects.id, idCheck.id))
        .returning()
        .get();
      return c.json({ project: serializeProject(updated) });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return c.json({ error: "Slug already exists" }, 409);
      }
      throw err;
    }
  });

  app.delete("/projects/:id", (c) => {
    const idCheck = parseId(c);
    if (!idCheck.ok) return idCheck.response;
    const deleted = db
      .delete(projects)
      .where(eq(projects.id, idCheck.id))
      .returning({ id: projects.id })
      .get();
    return deleteResponse(c, deleted, "Project");
  });

  // Blog posts
  app.get("/blog", (c) => {
    const q = c.req.query("q")?.trim().toLowerCase() ?? "";
    const status = c.req.query("status")?.trim().toLowerCase() ?? "";

    const counts = getCommentCounts(db, false);
    const rows = db
      .select()
      .from(blogPosts)
      .orderBy(desc(blogPosts.createdAt), desc(blogPosts.id))
      .all()
      .map((post) => serializePost(post, counts.get(post.id) ?? 0));

    const filtered = rows.filter((post) => {
      if (status && post.status.toLowerCase() !== status) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.slug.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.contentMd.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    return c.json({ posts: filtered });
  });

  app.post("/blog", async (c) => {
    const parsed = await parseBody(c, blogPostInputSchema);
    if (!parsed.ok) return parsed.response;

    const slug = parsed.data.slug || slugify(parsed.data.title);
    const clash = db
      .select({ id: blogPosts.id })
      .from(blogPosts)
      .where(eq(blogPosts.slug, slug))
      .get();
    if (clash) {
      return c.json({ error: "Slug already exists" }, 409);
    }

    const publishedAt = resolvePublishedAt(parsed.data.publishedAt, parsed.data.status, null);
    if (!publishedAt.ok) {
      return c.json({ error: "Invalid publishedAt date" }, 400);
    }

    try {
      const inserted = db
        .insert(blogPosts)
        .values({
          title: parsed.data.title,
          slug,
          excerpt: parsed.data.excerpt,
          contentMd: parsed.data.contentMd,
          coverImageUrl: parsed.data.coverImageUrl || null,
          tagsJson: JSON.stringify(parsed.data.tags),
          status: parsed.data.status,
          publishedAt: publishedAt.value,
        })
        .returning()
        .get();
      return c.json({ post: serializePost(inserted, 0) }, 201);
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return c.json({ error: "Slug already exists" }, 409);
      }
      throw err;
    }
  });

  app.put("/blog/:id", async (c) => {
    const idCheck = parseId(c);
    if (!idCheck.ok) return idCheck.response;

    const existing = db.select().from(blogPosts).where(eq(blogPosts.id, idCheck.id)).get();
    if (!existing) {
      return c.json({ error: "Post not found" }, 404);
    }

    const parsed = await parseBody(c, blogPostInputSchema);
    if (!parsed.ok) return parsed.response;

    const slug = parsed.data.slug || existing.slug;
    if (slug !== existing.slug) {
      const clash = db
        .select({ id: blogPosts.id })
        .from(blogPosts)
        .where(eq(blogPosts.slug, slug))
        .get();
      if (clash && clash.id !== existing.id) {
        return c.json({ error: "Slug already exists" }, 409);
      }
    }

    const publishedAt = resolvePublishedAt(
      parsed.data.publishedAt,
      parsed.data.status,
      existing.publishedAt
    );
    if (!publishedAt.ok) {
      return c.json({ error: "Invalid publishedAt date" }, 400);
    }

    try {
      const updated = db
        .update(blogPosts)
        .set({
          title: parsed.data.title,
          slug,
          excerpt: parsed.data.excerpt,
          contentMd: parsed.data.contentMd,
          coverImageUrl: parsed.data.coverImageUrl || null,
          tagsJson: JSON.stringify(parsed.data.tags),
          status: parsed.data.status,
          publishedAt: publishedAt.value,
          updatedAt: new Date(),
        })
        .where(eq(blogPosts.id, idCheck.id))
        .returning()
        .get();
      const commentCount = getCommentCounts(db, false).get(updated.id) ?? 0;
      return c.json({ post: serializePost(updated, commentCount) });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return c.json({ error: "Slug already exists" }, 409);
      }
      throw err;
    }
  });

  app.delete("/blog/:id", (c) => {
    const idCheck = parseId(c);
    if (!idCheck.ok) return idCheck.response;
    const deleted = db
      .delete(blogPosts)
      .where(eq(blogPosts.id, idCheck.id))
      .returning({ id: blogPosts.id })
      .get();
    return deleteResponse(c, deleted, "Post");
  });

  // Comments moderation
  app.get("/comments", (c) => {
    const rows = db
      .select({
        id: blogComments.id,
        postId: blogComments.postId,
        guestName: blogComments.guestName,
        guestEmail: blogComments.guestEmail,
        content: blogComments.content,
        status: blogComments.status,
        createdAt: blogComments.createdAt,
        postTitle: blogPosts.title,
        postSlug: blogPosts.slug,
      })
      .from(blogComments)
      .innerJoin(blogPosts, eq(blogComments.postId, blogPosts.id))
      .orderBy(desc(blogComments.createdAt), desc(blogComments.id))
      .all();
    return c.json({ comments: rows });
  });

  app.patch("/comments/:id", async (c) => {
    const idCheck = parseId(c);
    if (!idCheck.ok) return idCheck.response;
    const parsed = await parseBody(c, commentStatusPatchSchema);
    if (!parsed.ok) return parsed.response;

    const updated = db
      .update(blogComments)
      .set({ status: parsed.data.status })
      .where(eq(blogComments.id, idCheck.id))
      .returning()
      .get();

    if (!updated) {
      return c.json({ error: "Comment not found" }, 404);
    }
    return c.json({ comment: updated });
  });

  app.delete("/comments/:id", (c) => {
    const idCheck = parseId(c);
    if (!idCheck.ok) return idCheck.response;
    const deleted = db
      .delete(blogComments)
      .where(eq(blogComments.id, idCheck.id))
      .returning({ id: blogComments.id })
      .get();
    return deleteResponse(c, deleted, "Comment");
  });

  // Skills
  app.get("/skills", (c) => {
    const rows = db.select().from(skills).orderBy(asc(skills.sortOrder), asc(skills.id)).all();
    return c.json({ skills: rows });
  });

  app.post("/skills", async (c) => {
    const parsed = await parseBody(c, skillInputSchema);
    if (!parsed.ok) return parsed.response;

    const inserted = db
      .insert(skills)
      .values({
        name: parsed.data.name,
        type: parsed.data.type,
        category: parsed.data.category,
        note: parsed.data.note || null,
        logoUrl: parsed.data.logoUrl || null,
        faIcon: parsed.data.faIcon || null,
        showInCv: parsed.data.showInCv,
        sortOrder: parsed.data.sortOrder,
      })
      .returning()
      .get();
    return c.json({ skill: inserted }, 201);
  });

  app.put("/skills/:id", async (c) => {
    const idCheck = parseId(c);
    if (!idCheck.ok) return idCheck.response;
    const parsed = await parseBody(c, skillInputSchema);
    if (!parsed.ok) return parsed.response;

    const updated = db
      .update(skills)
      .set({
        name: parsed.data.name,
        type: parsed.data.type,
        category: parsed.data.category,
        note: parsed.data.note || null,
        logoUrl: parsed.data.logoUrl || null,
        faIcon: parsed.data.faIcon || null,
        showInCv: parsed.data.showInCv,
        sortOrder: parsed.data.sortOrder,
      })
      .where(eq(skills.id, idCheck.id))
      .returning()
      .get();

    if (!updated) {
      return c.json({ error: "Skill not found" }, 404);
    }
    return c.json({ skill: updated });
  });

  app.delete("/skills/:id", (c) => {
    const idCheck = parseId(c);
    if (!idCheck.ok) return idCheck.response;
    const deleted = db
      .delete(skills)
      .where(eq(skills.id, idCheck.id))
      .returning({ id: skills.id })
      .get();
    return deleteResponse(c, deleted, "Skill");
  });

  // Experiences
  app.get("/experiences", (c) => {
    const rows = db
      .select()
      .from(experiences)
      .orderBy(asc(experiences.sortOrder), asc(experiences.id))
      .all()
      .map(serializeExperience);
    return c.json({ experiences: rows });
  });

  app.post("/experiences", async (c) => {
    const parsed = await parseBody(c, experienceInputSchema);
    if (!parsed.ok) return parsed.response;

    const inserted = db
      .insert(experiences)
      .values({
        category: parsed.data.category,
        role: parsed.data.role,
        organization: parsed.data.organization,
        location: parsed.data.location || null,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate || null,
        description: parsed.data.description,
        tagsJson: JSON.stringify(parsed.data.tags),
        showInCv: parsed.data.showInCv,
        sortOrder: parsed.data.sortOrder,
      })
      .returning()
      .get();
    return c.json({ experience: serializeExperience(inserted) }, 201);
  });

  app.put("/experiences/:id", async (c) => {
    const idCheck = parseId(c);
    if (!idCheck.ok) return idCheck.response;
    const parsed = await parseBody(c, experienceInputSchema);
    if (!parsed.ok) return parsed.response;

    const updated = db
      .update(experiences)
      .set({
        category: parsed.data.category,
        role: parsed.data.role,
        organization: parsed.data.organization,
        location: parsed.data.location || null,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate || null,
        description: parsed.data.description,
        tagsJson: JSON.stringify(parsed.data.tags),
        showInCv: parsed.data.showInCv,
        sortOrder: parsed.data.sortOrder,
      })
      .where(eq(experiences.id, idCheck.id))
      .returning()
      .get();

    if (!updated) {
      return c.json({ error: "Experience not found" }, 404);
    }
    return c.json({ experience: serializeExperience(updated) });
  });

  app.delete("/experiences/:id", (c) => {
    const idCheck = parseId(c);
    if (!idCheck.ok) return idCheck.response;
    const deleted = db
      .delete(experiences)
      .where(eq(experiences.id, idCheck.id))
      .returning({ id: experiences.id })
      .get();
    return deleteResponse(c, deleted, "Experience");
  });

  // Certificates
  app.get("/certificates", (c) => {
    const rows = db
      .select()
      .from(certificates)
      .orderBy(asc(certificates.sortOrder), asc(certificates.id))
      .all();
    return c.json({ certificates: rows });
  });

  app.post("/certificates", async (c) => {
    const parsed = await parseBody(c, certificateInputSchema);
    if (!parsed.ok) return parsed.response;

    const inserted = db
      .insert(certificates)
      .values({
        title: parsed.data.title,
        issuer: parsed.data.issuer,
        issueDate: parsed.data.issueDate,
        credentialId: parsed.data.credentialId || null,
        credentialUrl: parsed.data.credentialUrl || null,
        imageUrl: parsed.data.imageUrl || null,
        showInCv: parsed.data.showInCv,
        sortOrder: parsed.data.sortOrder,
      })
      .returning()
      .get();
    return c.json({ certificate: inserted }, 201);
  });

  app.put("/certificates/:id", async (c) => {
    const idCheck = parseId(c);
    if (!idCheck.ok) return idCheck.response;
    const parsed = await parseBody(c, certificateInputSchema);
    if (!parsed.ok) return parsed.response;

    const updated = db
      .update(certificates)
      .set({
        title: parsed.data.title,
        issuer: parsed.data.issuer,
        issueDate: parsed.data.issueDate,
        credentialId: parsed.data.credentialId || null,
        credentialUrl: parsed.data.credentialUrl || null,
        imageUrl: parsed.data.imageUrl || null,
        showInCv: parsed.data.showInCv,
        sortOrder: parsed.data.sortOrder,
      })
      .where(eq(certificates.id, idCheck.id))
      .returning()
      .get();

    if (!updated) {
      return c.json({ error: "Certificate not found" }, 404);
    }
    return c.json({ certificate: updated });
  });

  app.delete("/certificates/:id", (c) => {
    const idCheck = parseId(c);
    if (!idCheck.ok) return idCheck.response;
    const deleted = db
      .delete(certificates)
      .where(eq(certificates.id, idCheck.id))
      .returning({ id: certificates.id })
      .get();
    return deleteResponse(c, deleted, "Certificate");
  });

  // Social links
  app.get("/socials", (c) => {
    const rows = db
      .select()
      .from(socialLinks)
      .orderBy(asc(socialLinks.sortOrder), asc(socialLinks.id))
      .all();
    return c.json({ socials: rows });
  });

  app.post("/socials", async (c) => {
    const parsed = await parseBody(c, socialLinkInputSchema);
    if (!parsed.ok) return parsed.response;

    const inserted = db
      .insert(socialLinks)
      .values({
        platform: parsed.data.platform,
        url: parsed.data.url,
        faIcon: parsed.data.faIcon,
        isActive: parsed.data.isActive,
        sortOrder: parsed.data.sortOrder,
      })
      .returning()
      .get();
    return c.json({ social: inserted }, 201);
  });

  app.put("/socials/:id", async (c) => {
    const idCheck = parseId(c);
    if (!idCheck.ok) return idCheck.response;
    const parsed = await parseBody(c, socialLinkInputSchema);
    if (!parsed.ok) return parsed.response;

    const updated = db
      .update(socialLinks)
      .set({
        platform: parsed.data.platform,
        url: parsed.data.url,
        faIcon: parsed.data.faIcon,
        isActive: parsed.data.isActive,
        sortOrder: parsed.data.sortOrder,
      })
      .where(eq(socialLinks.id, idCheck.id))
      .returning()
      .get();

    if (!updated) {
      return c.json({ error: "Social link not found" }, 404);
    }
    return c.json({ social: updated });
  });

  app.delete("/socials/:id", (c) => {
    const idCheck = parseId(c);
    if (!idCheck.ok) return idCheck.response;
    const deleted = db
      .delete(socialLinks)
      .where(eq(socialLinks.id, idCheck.id))
      .returning({ id: socialLinks.id })
      .get();
    return deleteResponse(c, deleted, "Social link");
  });

  // Contact messages inbox
  app.get("/messages", (c) => {
    const rows = db
      .select()
      .from(contactMessages)
      .orderBy(desc(contactMessages.createdAt), desc(contactMessages.id))
      .all();
    return c.json({ messages: rows });
  });

  app.patch("/messages/:id", async (c) => {
    const idCheck = parseId(c);
    if (!idCheck.ok) return idCheck.response;
    const parsed = await parseBody(c, messageReadPatchSchema);
    if (!parsed.ok) return parsed.response;

    const updated = db
      .update(contactMessages)
      .set({ isRead: parsed.data.isRead })
      .where(eq(contactMessages.id, idCheck.id))
      .returning()
      .get();

    if (!updated) {
      return c.json({ error: "Message not found" }, 404);
    }
    return c.json({ message: updated });
  });

  app.delete("/messages/:id", (c) => {
    const idCheck = parseId(c);
    if (!idCheck.ok) return idCheck.response;
    const deleted = db
      .delete(contactMessages)
      .where(eq(contactMessages.id, idCheck.id))
      .returning({ id: contactMessages.id })
      .get();
    return deleteResponse(c, deleted, "Message");
  });

  return app;
}
