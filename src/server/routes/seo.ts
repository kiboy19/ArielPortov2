import fs from "node:fs";
import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import type { AppDatabase } from "../db/client.js";
import { blogPosts, profile, projects, socialLinks } from "../db/schema.js";
import { parseStringArray } from "./public.js";
import { resolveSafeUploadPath } from "./upload.js";

export interface SeoDeps {
  db: AppDatabase;
  uploadDir: string;
  baseURL: string;
  clientURL?: string;
}

export interface ResolvedRouteSeo {
  status: 200 | 404;
  title: string;
  description: string;
  canonical: string;
  robots: string;
  ogType: "website" | "article";
  ogImage: string | null;
  faviconHref: string;
  faviconType: string;
  jsonLd: Record<string, unknown> | null;
}

const KNOWN_DASHBOARD_SUBPATHS = new Set([
  "",
  "profile",
  "projects",
  "blog",
  "comments",
  "skills",
  "experience",
  "certificates",
  "socials",
  "messages",
  "cv",
]);

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toIsoDate(value: Date | number | string | null | undefined): string {
  if (!value) return new Date().toISOString().slice(0, 10);
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return new Date().toISOString().slice(0, 10);
  return date.toISOString().slice(0, 10);
}

function toIsoDateTime(value: Date | number | string | null | undefined): string | undefined {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
}

function isSafeHttpUrl(raw: string | null | undefined): raw is string {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function resolveSiteOrigin(
  profileWebsiteUrl: string | null | undefined,
  fallbackOrigin: string
): string {
  for (const candidate of [profileWebsiteUrl, fallbackOrigin]) {
    if (!candidate) continue;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.origin;
      }
    } catch {
      // Ignore invalid origin candidate
    }
  }
  return "https://ariel.web.id";
}

function resolveAbsoluteUrl(origin: string, rawPathOrUrl: string | null | undefined): string | null {
  if (!rawPathOrUrl) return null;
  const trimmed = rawPathOrUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return `${origin}${trimmed}`;
  }
  if (isSafeHttpUrl(trimmed)) return trimmed;
  return null;
}

export function inferFaviconMime(url: string): string {
  const clean = url.split("?")[0]?.split("#")[0]?.toLowerCase() ?? "";
  if (clean.endsWith(".png")) return "image/png";
  if (clean.endsWith(".webp")) return "image/webp";
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
  if (clean.endsWith(".ico")) return "image/x-icon";
  return "image/svg+xml";
}

function getInitials(shortName: string | null | undefined): string {
  const parts = (shortName || "AS").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? "A"}${parts[1][0] ?? "S"}`.toUpperCase();
}

/** Generates the default Tactile Bento OS Blue Cobalt monogram SVG favicon when no custom favicon is set. */
export function buildDefaultFaviconSvg(shortName?: string | null): string {
  const initials = escapeXml(getInitials(shortName));
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">',
    "<defs>",
    '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">',
    '<stop offset="0%" stop-color="#3B82F6"/>',
    '<stop offset="100%" stop-color="#1D4ED8"/>',
    "</linearGradient>",
    "</defs>",
    '<rect width="64" height="64" rx="16" fill="#09090B"/>',
    '<rect x="3" y="3" width="58" height="58" rx="13" fill="url(#g)" fill-opacity="0.18" stroke="#3B82F6" stroke-width="2.5"/>',
    `<text x="32" y="40" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="25" font-weight="800" fill="#FAFAFA" letter-spacing="-0.5">${initials}</text>`,
    "</svg>",
  ].join("");
}

/** Resolves route-specific title, meta tags, Open Graph, canonical, favicon, JSON-LD, and HTTP status. */
export function resolveRouteSeo(
  db: AppDatabase,
  rawPathname: string,
  fallbackOrigin: string
): ResolvedRouteSeo {
  const pathname = rawPathname === "/" ? "/" : rawPathname.replace(/\/+$/, "");
  const profileRow = db.select().from(profile).limit(1).get() ?? null;
  const origin = resolveSiteOrigin(profileRow?.websiteUrl, fallbackOrigin);

  const fullName = profileRow?.fullName || "Muhamad Ariel Septiadi";
  const shortName = profileRow?.shortName || "Ariel Septiadi";
  const headline = profileRow?.headline || "Front-End Developer & UI/UX Designer";
  const defaultDescription =
    profileRow?.introText ||
    `Portfolio & CMS pribadi ${fullName} — ${headline}.`;
  const defaultOgImage = resolveAbsoluteUrl(origin, profileRow?.portraitUrl);
  const customFavicon = profileRow?.faviconUrl?.trim() || "";
  const faviconHref = customFavicon || "/favicon.ico";
  const faviconType = customFavicon ? inferFaviconMime(customFavicon) : "image/svg+xml";

  const makeCanonical = (routePath: string) =>
    routePath === "/" ? `${origin}/` : `${origin}${routePath}`;

  if (pathname === "/") {
    const socials = db
      .select({ url: socialLinks.url, isActive: socialLinks.isActive })
      .from(socialLinks)
      .all()
      .filter((s) => s.isActive && isSafeHttpUrl(s.url))
      .map((s) => s.url);

    return {
      status: 200,
      title: `${fullName} — ${headline}`,
      description: defaultDescription,
      canonical: makeCanonical("/"),
      robots: "index, follow",
      ogType: "website",
      ogImage: defaultOgImage,
      faviconHref,
      faviconType,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Person",
            name: fullName,
            alternateName: shortName,
            jobTitle: headline,
            description: defaultDescription,
            url: makeCanonical("/"),
            ...(defaultOgImage ? { image: defaultOgImage } : {}),
            ...(socials.length > 0 ? { sameAs: socials } : {}),
          },
          {
            "@type": "WebSite",
            name: `${shortName} Portfolio`,
            url: makeCanonical("/"),
            inLanguage: "id-ID",
          },
        ],
      },
    };
  }

  if (pathname === "/projects") {
    return {
      status: 200,
      title: `Arsip Project — ${shortName}`,
      description: `Kumpulan aplikasi web, studi kasus, dan proyek pilihan oleh ${fullName}.`,
      canonical: makeCanonical("/projects"),
      robots: "index, follow",
      ogType: "website",
      ogImage: defaultOgImage,
      faviconHref,
      faviconType,
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: `Arsip Project — ${shortName}`,
        url: makeCanonical("/projects"),
        inLanguage: "id-ID",
      },
    };
  }

  if (pathname.startsWith("/projects/")) {
    const rawSlug = pathname.slice("/projects/".length);
    const slug = !rawSlug.includes("/") ? decodeURIComponent(rawSlug).trim() : "";
    const row = slug
      ? db.select().from(projects).where(eq(projects.slug, slug)).limit(1).get()
      : undefined;

    if (!row) {
      return {
        status: 404,
        title: `Project Tidak Ditemukan — ${shortName}`,
        description: "Project yang Anda cari tidak tersedia atau telah dihapus.",
        canonical: makeCanonical(pathname),
        robots: "noindex, nofollow",
        ogType: "website",
        ogImage: defaultOgImage,
        faviconHref,
        faviconType,
        jsonLd: null,
      };
    }

    const ogImage = resolveAbsoluteUrl(origin, row.coverImageUrl) ?? defaultOgImage;
    const stack = parseStringArray(row.stackJson);
    const canonical = makeCanonical(`/projects/${row.slug}`);
    return {
      status: 200,
      title: `${row.title} — Project | ${shortName}`,
      description: row.summary,
      canonical,
      robots: "index, follow",
      ogType: "article",
      ogImage,
      faviconHref,
      faviconType,
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "CreativeWork",
        name: row.title,
        description: row.summary,
        url: canonical,
        ...(ogImage ? { image: ogImage } : {}),
        ...(stack.length > 0 ? { keywords: stack.join(", ") } : {}),
        dateCreated: row.year,
        dateModified: toIsoDateTime(row.updatedAt),
        author: { "@type": "Person", name: fullName, url: makeCanonical("/") },
      },
    };
  }

  if (pathname === "/blog") {
    return {
      status: 200,
      title: `Blog & Catatan Teknis — ${shortName}`,
      description: `Artikel mendalam tentang React, TypeScript, arsitektur web, dan UI/UX oleh ${fullName}.`,
      canonical: makeCanonical("/blog"),
      robots: "index, follow",
      ogType: "website",
      ogImage: defaultOgImage,
      faviconHref,
      faviconType,
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "Blog",
        name: `Blog & Catatan Teknis — ${shortName}`,
        url: makeCanonical("/blog"),
        inLanguage: "id-ID",
      },
    };
  }

  if (pathname.startsWith("/blog/")) {
    const rawSlug = pathname.slice("/blog/".length);
    const slug = !rawSlug.includes("/") ? decodeURIComponent(rawSlug).trim() : "";
    const row = slug
      ? db
          .select()
          .from(blogPosts)
          .where(and(eq(blogPosts.slug, slug), eq(blogPosts.status, "published")))
          .limit(1)
          .get()
      : undefined;

    if (!row) {
      return {
        status: 404,
        title: `Artikel Tidak Ditemukan — ${shortName}`,
        description: "Artikel yang Anda cari belum diterbitkan atau sudah dipindahkan.",
        canonical: makeCanonical(pathname),
        robots: "noindex, nofollow",
        ogType: "website",
        ogImage: defaultOgImage,
        faviconHref,
        faviconType,
        jsonLd: null,
      };
    }

    const ogImage = resolveAbsoluteUrl(origin, row.coverImageUrl) ?? defaultOgImage;
    const tags = parseStringArray(row.tagsJson);
    const canonical = makeCanonical(`/blog/${row.slug}`);
    return {
      status: 200,
      title: `${row.title} — Blog | ${shortName}`,
      description: row.excerpt,
      canonical,
      robots: "index, follow",
      ogType: "article",
      ogImage,
      faviconHref,
      faviconType,
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: row.title,
        description: row.excerpt,
        mainEntityOfPage: canonical,
        url: canonical,
        inLanguage: "id-ID",
        ...(ogImage ? { image: ogImage } : {}),
        ...(tags.length > 0 ? { keywords: tags.join(", ") } : {}),
        datePublished: toIsoDateTime(row.publishedAt ?? row.createdAt),
        dateModified: toIsoDateTime(row.updatedAt),
        author: { "@type": "Person", name: fullName, url: makeCanonical("/") },
      },
    };
  }

  if (
    pathname === "/login" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname === "/dashboard" ||
    (pathname.startsWith("/dashboard/") &&
      KNOWN_DASHBOARD_SUBPATHS.has(pathname.slice("/dashboard/".length)))
  ) {
    return {
      status: 200,
      title: pathname.startsWith("/dashboard") ? `Dashboard CMS — ${shortName}` : `Masuk Admin — ${shortName}`,
      description: `Panel administrasi pribadi ${fullName}.`,
      canonical: makeCanonical(pathname),
      robots: "noindex, nofollow",
      ogType: "website",
      ogImage: null,
      faviconHref,
      faviconType,
      jsonLd: null,
    };
  }

  return {
    status: 404,
    title: `Halaman Tidak Ditemukan — ${shortName}`,
    description: "Tautan yang Anda buka tidak tersedia atau telah dipindahkan.",
    canonical: makeCanonical(pathname),
    robots: "noindex, nofollow",
    ogType: "website",
    ogImage: defaultOgImage,
    faviconHref,
    faviconType,
    jsonLd: null,
  };
}

/** Injects route-specific SEO tags, Open Graph, Twitter Card, dynamic favicon, and JSON-LD into SPA HTML. */
export function injectSeoIntoHtml(baseHtml: string, seo: ResolvedRouteSeo): string {
  const escapedTitle = escapeHtmlAttr(seo.title);
  const escapedDesc = escapeHtmlAttr(seo.description);
  const escapedCanonical = escapeHtmlAttr(seo.canonical);
  const escapedRobots = escapeHtmlAttr(seo.robots);
  const escapedFavicon = escapeHtmlAttr(seo.faviconHref);
  const escapedFaviconType = escapeHtmlAttr(seo.faviconType);

  let html = baseHtml
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapedTitle}</title>`)
    .replace(
      /<meta\s+name="description"[\s\S]*?\/>/i,
      `<meta name="description" content="${escapedDesc}" />`
    )
    .replace(/<link\s+rel="(?:icon|shortcut icon|apple-touch-icon|canonical)"[^>]*\/?>\s*/gi, "")
    .replace(/<meta\s+(?:name="(?:robots|twitter:[^"]+)"|property="og:[^"]+")[^>]*\/?>\s*/gi, "");

  const headLines = [
    `<meta name="robots" content="${escapedRobots}" />`,
    `<link rel="canonical" href="${escapedCanonical}" />`,
    `<link rel="icon" href="${escapedFavicon}" type="${escapedFaviconType}" />`,
    `<link rel="apple-touch-icon" href="${escapedFavicon}" />`,
    `<meta property="og:site_name" content="${escapedTitle.split("—").pop()?.trim() || "Portfolio"}" />`,
    `<meta property="og:type" content="${seo.ogType}" />`,
    `<meta property="og:title" content="${escapedTitle}" />`,
    `<meta property="og:description" content="${escapedDesc}" />`,
    `<meta property="og:url" content="${escapedCanonical}" />`,
    `<meta property="og:locale" content="id_ID" />`,
    `<meta name="twitter:card" content="${seo.ogImage ? "summary_large_image" : "summary"}" />`,
    `<meta name="twitter:title" content="${escapedTitle}" />`,
    `<meta name="twitter:description" content="${escapedDesc}" />`,
  ];

  if (seo.ogImage) {
    const escapedImg = escapeHtmlAttr(seo.ogImage);
    headLines.push(`<meta property="og:image" content="${escapedImg}" />`);
    headLines.push(`<meta name="twitter:image" content="${escapedImg}" />`);
  }

  if (seo.jsonLd) {
    const safeJson = JSON.stringify(seo.jsonLd).replace(/<\/script/gi, "<\\/script");
    headLines.push(`<script type="application/ld+json" id="seo-json-ld">${safeJson}</script>`);
  }

  return html.replace(/<\/head>/i, `    ${headLines.join("\n    ")}\n  </head>`);
}

/** Creates /robots.txt, dynamic /sitemap.xml, and dynamic /favicon.ico endpoints. */
export function createSeoRoutes(deps: SeoDeps) {
  const app = new Hono();
  const fallbackOrigin = deps.clientURL || deps.baseURL;

  app.get("/robots.txt", (c) => {
    const profileRow = deps.db
      .select({ websiteUrl: profile.websiteUrl })
      .from(profile)
      .limit(1)
      .get();
    const origin = resolveSiteOrigin(profileRow?.websiteUrl, fallbackOrigin);
    const body = [
      "User-agent: *",
      "Allow: /",
      "Disallow: /dashboard",
      "Disallow: /dashboard/",
      "Disallow: /login",
      "Disallow: /forgot-password",
      "Disallow: /reset-password",
      "Disallow: /api/",
      "",
      `Sitemap: ${origin}/sitemap.xml`,
      "",
    ].join("\n");

    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  });

  app.get("/sitemap.xml", (c) => {
    const profileRow = deps.db
      .select({ websiteUrl: profile.websiteUrl, updatedAt: profile.updatedAt })
      .from(profile)
      .limit(1)
      .get();
    const origin = resolveSiteOrigin(profileRow?.websiteUrl, fallbackOrigin);

    const projectRows = deps.db
      .select({ slug: projects.slug, updatedAt: projects.updatedAt })
      .from(projects)
      .orderBy(desc(projects.updatedAt))
      .all();

    const postRows = deps.db
      .select({ slug: blogPosts.slug, updatedAt: blogPosts.updatedAt, publishedAt: blogPosts.publishedAt })
      .from(blogPosts)
      .where(eq(blogPosts.status, "published"))
      .orderBy(desc(blogPosts.publishedAt), desc(blogPosts.updatedAt))
      .all();

    const entries: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [
      { loc: `${origin}/`, lastmod: toIsoDate(profileRow?.updatedAt), changefreq: "weekly", priority: "1.0" },
      {
        loc: `${origin}/projects`,
        lastmod: toIsoDate(projectRows[0]?.updatedAt ?? profileRow?.updatedAt),
        changefreq: "weekly",
        priority: "0.8",
      },
      {
        loc: `${origin}/blog`,
        lastmod: toIsoDate(postRows[0]?.updatedAt ?? profileRow?.updatedAt),
        changefreq: "weekly",
        priority: "0.8",
      },
      ...projectRows.map((p) => ({
        loc: `${origin}/projects/${encodeURIComponent(p.slug)}`,
        lastmod: toIsoDate(p.updatedAt),
        changefreq: "monthly",
        priority: "0.7",
      })),
      ...postRows.map((p) => ({
        loc: `${origin}/blog/${encodeURIComponent(p.slug)}`,
        lastmod: toIsoDate(p.updatedAt ?? p.publishedAt),
        changefreq: "monthly",
        priority: "0.7",
      })),
    ];

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...entries.map(
        (e) =>
          `  <url><loc>${escapeXml(e.loc)}</loc><lastmod>${e.lastmod}</lastmod><changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`
      ),
      "</urlset>",
    ].join("\n");

    return new Response(xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=600",
      },
    });
  });

  app.get("/favicon.ico", async (c) => {
    const profileRow = deps.db
      .select({ faviconUrl: profile.faviconUrl, shortName: profile.shortName })
      .from(profile)
      .limit(1)
      .get();

    const customUrl = profileRow?.faviconUrl?.trim() || "";
    if (customUrl.startsWith("/uploads/")) {
      const resolved = await resolveSafeUploadPath(deps.uploadDir, customUrl);
      if (resolved.ok) {
        const buffer = await fs.promises.readFile(resolved.filePath);
        const bytes = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
        return new Response(bytes, {
          status: 200,
          headers: {
            "Content-Type": resolved.contentType,
            "Content-Length": String(bytes.byteLength),
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "public, max-age=300",
          },
        });
      }
    } else if (isSafeHttpUrl(customUrl)) {
      return c.redirect(customUrl, 302);
    }

    const svg = buildDefaultFaviconSvg(profileRow?.shortName);
    return new Response(svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=300",
      },
    });
  });

  return app;
}
