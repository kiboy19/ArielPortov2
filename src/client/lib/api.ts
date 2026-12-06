import type { ANALYTICS_RESOURCE_TYPES } from "../../shared/schemas";

export type AnalyticsResourceType = (typeof ANALYTICS_RESOURCE_TYPES)[number];

export interface ProfileDto {
  id: number;
  fullName: string;
  shortName: string;
  headline: string;
  availabilityText: string;
  location: string;
  campus: string;
  email: string;
  phone: string;
  websiteUrl: string;
  introText: string;
  portraitUrl: string;
  faviconUrl?: string;
  updatedAt: string | number | Date;
}

export interface SocialLinkDto {
  id: number;
  platform: string;
  url: string;
  faIcon: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string | number | Date;
}

export interface SkillDto {
  id: number;
  name: string;
  type: "hard" | "soft";
  category: string;
  note: string | null;
  logoUrl: string | null;
  faIcon: string | null;
  showInCv: boolean;
  sortOrder: number;
  createdAt: string | number | Date;
}

export interface ExperienceDto {
  id: number;
  category: "work" | "academic" | "nonacademic";
  role: string;
  organization: string;
  location: string | null;
  startDate: string;
  endDate: string | null;
  description: string;
  tags: string[];
  showInCv: boolean;
  sortOrder: number;
  createdAt: string | number | Date;
}

export interface ProjectDto {
  id: number;
  title: string;
  slug: string;
  category: string;
  year: string;
  summary: string;
  contentMd: string;
  stack: string[];
  coverImageUrl: string | null;
  gallery: string[];
  liveUrl: string | null;
  repoUrl: string | null;
  isFeatured: boolean;
  showInCv: boolean;
  sortOrder: number;
  createdAt: string | number | Date;
  updatedAt: string | number | Date;
}

export interface CertificateDto {
  id: number;
  title: string;
  issuer: string;
  issueDate: string;
  credentialId: string | null;
  credentialUrl: string | null;
  imageUrl: string | null;
  showInCv: boolean;
  sortOrder: number;
  createdAt: string | number | Date;
}

export interface BlogPostDto {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  contentMd: string;
  coverImageUrl: string | null;
  tags: string[];
  status: "draft" | "published";
  publishedAt: string | number | Date | null;
  createdAt: string | number | Date;
  updatedAt: string | number | Date;
  commentCount?: number;
}

export interface BlogCommentDto {
  id: number;
  postId: number;
  guestName: string;
  content: string;
  createdAt: string | number | Date;
}

export interface AdminCommentDto {
  id: number;
  postId: number;
  guestName: string;
  guestEmail: string | null;
  content: string;
  status: "approved" | "hidden";
  createdAt: string | number | Date;
  postTitle: string;
  postSlug: string;
}

export interface ContactMessageDto {
  id: number;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string | number | Date;
}

export interface ProjectsListDto {
  projects: ProjectDto[];
}

export interface ProjectDetailDto {
  project: ProjectDto;
}

export interface BlogListDto {
  posts: BlogPostDto[];
}

export interface BlogDetailDto {
  post: BlogPostDto;
  comments: BlogCommentDto[];
}

export interface PortfolioDataDto {
  profile: ProfileDto | null;
  featuredProjects: ProjectDto[];
  skills: SkillDto[];
  experiences: ExperienceDto[];
  certificates: CertificateDto[];
  socials: SocialLinkDto[];
  latestPosts: BlogPostDto[];
}

export interface CvDataDto {
  profile: ProfileDto | null;
  socials: SocialLinkDto[];
  hardSkills: SkillDto[];
  softSkills: SkillDto[];
  workExperiences: ExperienceDto[];
  academicExperiences: ExperienceDto[];
  nonAcademicExperiences: ExperienceDto[];
  projects: ProjectDto[];
  certificates: CertificateDto[];
}

export type AnalyticsRange = "7d" | "30d" | "90d";

export interface AnalyticsDailyPointDto {
  date: string;
  views: number;
  uniqueVisitors?: number;
}

export interface AnalyticsTopPageDto {
  path: string;
  resourceType: string;
  resourceSlug: string | null;
  views: number;
}

export interface AnalyticsReferrerDto {
  host: string;
  views: number;
}

export interface AnalyticsOverviewDto {
  range: AnalyticsRange;
  totalViews: number;
  uniqueVisitors: number;
  dailySeries: AnalyticsDailyPointDto[];
  topPages: AnalyticsTopPageDto[];
  topReferrers: AnalyticsReferrerDto[];
  devices: {
    desktop: number;
    mobile: number;
    tablet: number;
  };
  counts: {
    unreadMessages: number;
    publishedPosts: number;
    totalProjects: number;
    totalComments: number;
  };
}

export class ApiError extends Error {
  status: number;
  issues?: unknown;

  constructor(message: string, status: number, issues?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.issues = issues;
  }
}

/** Fetches a JSON API endpoint with cookies and throws ApiError on failure. */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (typeof init?.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: "include",
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const payload: unknown = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const errRecord = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
    const message =
      (typeof errRecord?.error === "string" && errRecord.error) ||
      (typeof errRecord?.message === "string" && errRecord.message) ||
      response.statusText ||
      `Request failed (${response.status})`;
    throw new ApiError(message, response.status, errRecord?.issues);
  }

  return payload as T;
}

const SKIPPED_ANALYTICS_PREFIXES = [
  "/dashboard",
  "/login",
  "/forgot-password",
  "/reset-password",
  "/api",
] as const;

export interface TrackPageViewPayload {
  path: string;
  resourceType: AnalyticsResourceType;
  resourceSlug?: string | null;
}

export function isTrackablePublicPath(rawPath: string): boolean {
  const normalized = rawPath.replace(/^\/+/, "/").split(/[?#]/)[0]?.toLowerCase() ?? "/";
  return !SKIPPED_ANALYTICS_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

/** Sends a non-blocking first-party analytics beacon for public routes only. */
export function trackPageView(payload: TrackPageViewPayload): void {
  if (!isTrackablePublicPath(payload.path)) {
    return;
  }

  const body = JSON.stringify({
    path: payload.path,
    resourceType: payload.resourceType,
    resourceSlug: payload.resourceSlug ?? null,
    referrer: typeof document !== "undefined" && document.referrer ? document.referrer : null,
  });

  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const sent = navigator.sendBeacon(
        "/api/analytics/track",
        new Blob([body], { type: "application/json" })
      );
      if (sent) return;
    }

    if (typeof fetch === "function") {
      void fetch("/api/analytics/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
        credentials: "include",
      }).catch(() => {});
    }
  } catch {
    // Ignore beacon failures so navigation is never blocked
  }
}
