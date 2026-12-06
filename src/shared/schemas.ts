import { z } from "zod";

export const BLOG_STATUSES = ["draft", "published"] as const;
export const COMMENT_STATUSES = ["approved", "hidden"] as const;
export const SKILL_TYPES = ["hard", "soft"] as const;
export const EXPERIENCE_CATEGORIES = ["work", "academic", "nonacademic"] as const;
export const ANALYTICS_RESOURCE_TYPES = [
  "home",
  "blog_list",
  "blog_post",
  "project_list",
  "project_detail",
] as const;
export const DEVICE_TYPES = ["desktop", "mobile", "tablet"] as const;

function hasProtocol(raw: string, allowedProtocols: readonly string[]): boolean {
  try {
    const parsed = new URL(raw);
    return allowedProtocols.includes(parsed.protocol);
  } catch {
    return false;
  }
}

function isSafeHttpOrRelativeUrl(raw: string): boolean {
  if (raw.startsWith("/") && !raw.startsWith("//")) return true;
  return hasProtocol(raw, ["http:", "https:"]);
}

function isSafeLinkUrl(raw: string): boolean {
  if (raw.startsWith("/") && !raw.startsWith("//")) return true;
  return hasProtocol(raw, ["http:", "https:", "mailto:", "tel:"]);
}

const safeHttpOrRelativeUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => isSafeHttpOrRelativeUrl(v), {
    message: "URL must be http(s) or a relative path starting with /",
  });

const optionalSafeUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || isSafeHttpOrRelativeUrl(v), {
    message: "URL must be http(s) or a relative path starting with /",
  })
  .nullable()
  .optional();

const safeSocialUrl = z
  .string()
  .trim()
  .min(1, "URL is required")
  .max(500)
  .refine((v) => isSafeLinkUrl(v), {
    message: "URL must use http(s), mailto, tel, or a relative path",
  });

const optionalSlug = z
  .union([
    z.literal(""),
    z
      .string()
      .trim()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase alphanumeric with hyphens")
      .max(200),
  ])
  .optional();

const optionalEmail = z
  .union([z.literal(""), z.string().trim().email("Invalid email address").max(160)])
  .nullable()
  .optional();

const stringTagList = z.array(z.string().trim().min(1).max(50)).max(30).optional().default([]);

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  shortName: z.string().trim().min(1).max(60),
  headline: z.string().trim().min(1).max(180),
  availabilityText: z.string().trim().min(1).max(120),
  location: z.string().trim().min(1).max(120),
  campus: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(40).nullable().optional(),
  websiteUrl: optionalSafeUrl,
  introText: z.string().trim().min(1).max(2000),
  portraitUrl: optionalSafeUrl,
  faviconUrl: optionalSafeUrl,
});

export const blogPostInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  slug: optionalSlug,
  excerpt: z.string().trim().min(1).max(500),
  contentMd: z.string().trim().min(1).max(100000),
  coverImageUrl: optionalSafeUrl,
  tags: stringTagList,
  status: z.enum(BLOG_STATUSES).optional().default("draft"),
  publishedAt: z.union([z.number().int(), z.string().trim(), z.date()]).nullable().optional(),
});

export const guestCommentInputSchema = z.object({
  guestName: z.string().trim().min(1, "Name is required").max(80),
  guestEmail: optionalEmail,
  content: z.string().trim().min(1, "Comment cannot be empty").max(2000),
  website_hp: z.string().max(0, "Invalid submission").optional().default(""),
});

export const projectInputSchema = z.object({
  title: z.string().trim().min(1).max(160),
  slug: optionalSlug,
  category: z.string().trim().min(1).max(80),
  year: z.string().trim().min(2).max(30),
  summary: z.string().trim().min(1).max(600),
  contentMd: z.string().trim().max(100000).optional().default(""),
  stack: stringTagList,
  coverImageUrl: optionalSafeUrl,
  gallery: z.array(safeHttpOrRelativeUrl).max(20).optional().default([]),
  liveUrl: optionalSafeUrl,
  repoUrl: optionalSafeUrl,
  isFeatured: z.boolean().optional().default(false),
  showInCv: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
});

export const skillInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: z.enum(SKILL_TYPES),
  category: z.string().trim().min(1).max(80).optional().default("General"),
  note: z.string().trim().max(300).nullable().optional(),
  logoUrl: optionalSafeUrl,
  faIcon: z.string().trim().max(80).nullable().optional(),
  showInCv: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
});

export const experienceInputSchema = z.object({
  category: z.enum(EXPERIENCE_CATEGORIES),
  role: z.string().trim().min(1).max(160),
  organization: z.string().trim().min(1).max(160),
  location: z.string().trim().max(120).nullable().optional(),
  startDate: z.string().trim().min(1).max(40),
  endDate: z.string().trim().max(40).nullable().optional(),
  description: z.string().trim().min(1).max(4000),
  tags: stringTagList,
  showInCv: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
});

export const certificateInputSchema = z.object({
  title: z.string().trim().min(1).max(180),
  issuer: z.string().trim().min(1).max(160),
  issueDate: z.string().trim().min(1).max(60),
  credentialId: z.string().trim().max(120).nullable().optional(),
  credentialUrl: optionalSafeUrl,
  imageUrl: optionalSafeUrl,
  showInCv: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
});

export const socialLinkInputSchema = z.object({
  platform: z.string().trim().min(1).max(60),
  url: safeSocialUrl,
  faIcon: z.string().trim().min(1).max(80),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
});

export const contactInputSchema = z.object({
  senderName: z.string().trim().min(1).max(100),
  senderEmail: z.string().trim().email().max(160),
  subject: z.string().trim().min(1).max(180),
  message: z.string().trim().min(1).max(5000),
  website_hp: z.string().max(0, "Invalid submission").optional().default(""),
});

export const analyticsTrackSchema = z.object({
  path: z.string().trim().min(1).max(500),
  resourceType: z.enum(ANALYTICS_RESOURCE_TYPES),
  resourceSlug: z.string().trim().max(200).nullable().optional(),
  referrer: z.string().trim().max(500).nullable().optional(),
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type BlogPostInput = z.infer<typeof blogPostInputSchema>;
export type GuestCommentInput = z.infer<typeof guestCommentInputSchema>;
export type ProjectInput = z.infer<typeof projectInputSchema>;
export type SkillInput = z.infer<typeof skillInputSchema>;
export type ExperienceInput = z.infer<typeof experienceInputSchema>;
export type CertificateInput = z.infer<typeof certificateInputSchema>;
export type SocialLinkInput = z.infer<typeof socialLinkInputSchema>;
export type ContactInput = z.infer<typeof contactInputSchema>;
export type AnalyticsTrackInput = z.infer<typeof analyticsTrackSchema>;
