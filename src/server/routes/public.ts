import { and, asc, desc, eq, sql } from "drizzle-orm";
import { Hono, type Context } from "hono";
import type { z } from "zod";
import { contactInputSchema, guestCommentInputSchema } from "../../shared/schemas.js";
import type { EmailSender } from "../auth/email.js";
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
  user,
} from "../db/schema.js";
import { createRateLimiter } from "../middleware/rate-limit.js";

export function parseStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function serializeProject(row: typeof projects.$inferSelect) {
  const { stackJson, galleryJson, ...rest } = row;
  return {
    ...rest,
    stack: parseStringArray(stackJson),
    gallery: parseStringArray(galleryJson),
  };
}

export function serializePost(row: typeof blogPosts.$inferSelect, commentCount?: number) {
  const { tagsJson, ...rest } = row;
  return {
    ...rest,
    tags: parseStringArray(tagsJson),
    ...(commentCount !== undefined ? { commentCount } : {}),
  };
}

export function serializeExperience(row: typeof experiences.$inferSelect) {
  const { tagsJson, ...rest } = row;
  return {
    ...rest,
    tags: parseStringArray(tagsJson),
  };
}

export async function parseBody<T>(
  c: Context,
  schema: z.ZodType<T>
): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return { ok: false, response: c.json({ error: "Invalid JSON body" }, 400) };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: c.json(
        {
          error: parsed.error.issues[0]?.message ?? "Validation failed",
          issues: parsed.error.issues,
        },
        400
      ),
    };
  }
  return { ok: true, data: parsed.data };
}

export function getCommentCounts(db: AppDatabase, onlyApproved: boolean): Map<number, number> {
  const query = db
    .select({
      postId: blogComments.postId,
      count: sql<number>`count(*)`,
    })
    .from(blogComments);

  const rows = (onlyApproved ? query.where(eq(blogComments.status, "approved")) : query)
    .groupBy(blogComments.postId)
    .all();

  return new Map(rows.map((r) => [r.postId, Number(r.count)]));
}

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;

/** Creates public read, blog search, guest comment, and contact endpoints mounted under /api. */
export function createPublicRoutes(db: AppDatabase, opts?: { sendEmail?: EmailSender }) {
  const app = new Hono();
  const commentRateLimit = createRateLimiter({
    maxRequests: RATE_LIMIT_MAX_REQUESTS,
    windowMs: RATE_LIMIT_WINDOW_MS,
  });
  const contactRateLimit = createRateLimiter({
    maxRequests: RATE_LIMIT_MAX_REQUESTS,
    windowMs: RATE_LIMIT_WINDOW_MS,
  });

  app.get("/portfolio", (c) => {
    const profileRow = db.select().from(profile).limit(1).get() ?? null;
    const featuredProjects = db
      .select()
      .from(projects)
      .where(eq(projects.isFeatured, true))
      .orderBy(asc(projects.sortOrder), desc(projects.id))
      .all()
      .map(serializeProject);

    const allSkills = db.select().from(skills).orderBy(asc(skills.sortOrder), asc(skills.id)).all();
    const allExperiences = db
      .select()
      .from(experiences)
      .orderBy(asc(experiences.sortOrder), asc(experiences.id))
      .all()
      .map(serializeExperience);
    const allCertificates = db
      .select()
      .from(certificates)
      .orderBy(asc(certificates.sortOrder), asc(certificates.id))
      .all();
    const activeSocials = db
      .select()
      .from(socialLinks)
      .where(eq(socialLinks.isActive, true))
      .orderBy(asc(socialLinks.sortOrder), asc(socialLinks.id))
      .all();

    const approvedCounts = getCommentCounts(db, true);
    const latestPosts = db
      .select()
      .from(blogPosts)
      .where(eq(blogPosts.status, "published"))
      .orderBy(desc(blogPosts.publishedAt), desc(blogPosts.id))
      .limit(3)
      .all()
      .map((post) => serializePost(post, approvedCounts.get(post.id) ?? 0));

    return c.json({
      profile: profileRow,
      featuredProjects,
      skills: allSkills,
      experiences: allExperiences,
      certificates: allCertificates,
      socials: activeSocials,
      latestPosts,
    });
  });

  app.get("/projects", (c) => {
    const q = c.req.query("q")?.trim().toLowerCase() ?? "";
    const category = c.req.query("category")?.trim().toLowerCase() ?? "";

    const rows = db
      .select()
      .from(projects)
      .orderBy(asc(projects.sortOrder), desc(projects.id))
      .all()
      .map(serializeProject);

    const filtered = rows.filter((item) => {
      if (category && item.category.toLowerCase() !== category) {
        return false;
      }
      if (!q) return true;
      return [item.title, item.summary, item.category, item.year, item.contentMd, ...item.stack].some(
        (field) => field.toLowerCase().includes(q)
      );
    });

    return c.json({ projects: filtered });
  });

  app.get("/projects/:slug", (c) => {
    const row = db
      .select()
      .from(projects)
      .where(eq(projects.slug, c.req.param("slug")))
      .get();
    if (!row) {
      return c.json({ error: "Project not found" }, 404);
    }
    return c.json({ project: serializeProject(row) });
  });

  app.get("/blog", (c) => {
    const q = c.req.query("q")?.trim().toLowerCase() ?? "";
    const tag = c.req.query("tag")?.trim().toLowerCase() ?? "";

    const approvedCounts = getCommentCounts(db, true);
    const rows = db
      .select()
      .from(blogPosts)
      .where(eq(blogPosts.status, "published"))
      .orderBy(desc(blogPosts.publishedAt), desc(blogPosts.id))
      .all()
      .map((post) => serializePost(post, approvedCounts.get(post.id) ?? 0));

    const filtered = rows.filter((post) => {
      if (tag && !post.tags.some((t) => t.toLowerCase() === tag)) {
        return false;
      }
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.contentMd.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    return c.json({ posts: filtered });
  });

  app.get("/blog/:slug", (c) => {
    const post = db
      .select()
      .from(blogPosts)
      .where(and(eq(blogPosts.slug, c.req.param("slug")), eq(blogPosts.status, "published")))
      .get();

    if (!post) {
      return c.json({ error: "Post not found" }, 404);
    }

    // Explicit public projection ensures guestEmail never leaks into any public response.
    const comments = db
      .select({
        id: blogComments.id,
        postId: blogComments.postId,
        guestName: blogComments.guestName,
        content: blogComments.content,
        createdAt: blogComments.createdAt,
      })
      .from(blogComments)
      .where(and(eq(blogComments.postId, post.id), eq(blogComments.status, "approved")))
      .orderBy(desc(blogComments.createdAt), desc(blogComments.id))
      .all();

    return c.json({
      post: serializePost(post, comments.length),
      comments,
    });
  });

  app.post("/blog/:slug/comments", commentRateLimit, async (c) => {
    const parsed = await parseBody(c, guestCommentInputSchema);
    if (!parsed.ok) return parsed.response;

    const post = db
      .select({ id: blogPosts.id })
      .from(blogPosts)
      .where(and(eq(blogPosts.slug, c.req.param("slug")), eq(blogPosts.status, "published")))
      .get();

    if (!post) {
      return c.json({ error: "Post not found" }, 404);
    }

    const comment = db
      .insert(blogComments)
      .values({
        postId: post.id,
        guestName: parsed.data.guestName,
        guestEmail: parsed.data.guestEmail || null,
        content: parsed.data.content,
        status: "approved",
      })
      .returning({
        id: blogComments.id,
        postId: blogComments.postId,
        guestName: blogComments.guestName,
        content: blogComments.content,
        createdAt: blogComments.createdAt,
      })
      .get();

    return c.json({ comment }, 201);
  });

  app.post("/contact", contactRateLimit, async (c) => {
    const parsed = await parseBody(c, contactInputSchema);
    if (!parsed.ok) return parsed.response;

    const inserted = db
      .insert(contactMessages)
      .values({
        senderName: parsed.data.senderName,
        senderEmail: parsed.data.senderEmail,
        subject: parsed.data.subject,
        message: parsed.data.message,
        isRead: false,
      })
      .returning({
        id: contactMessages.id,
        createdAt: contactMessages.createdAt,
      })
      .get();

    if (opts?.sendEmail) {
      const recipient =
        db.select({ email: profile.email }).from(profile).limit(1).get()?.email ??
        db.select({ email: user.email }).from(user).limit(1).get()?.email;
      if (recipient) {
        try {
          await opts.sendEmail({
            to: recipient,
            subject: `[Portfolio Contact] ${parsed.data.subject}`,
            text: `Dari: ${parsed.data.senderName} <${parsed.data.senderEmail}>\n\n${parsed.data.message}`,
          });
        } catch (err) {
          console.warn(
            "[contact] Notification email skipped:",
            err instanceof Error ? err.message : err
          );
        }
      }
    }

    return c.json({ message: inserted }, 201);
  });

  return app;
}
