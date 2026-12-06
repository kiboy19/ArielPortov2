import { useEffect } from "react";
import { isSafeMediaUrl } from "../components/landing/bento-shared";

export interface PageSeoOptions {
  title: string;
  description: string;
  canonicalPath?: string;
  siteUrl?: string;
  robots?: string;
  ogType?: "website" | "article";
  ogImage?: string | null;
  jsonLd?: Record<string, unknown> | null;
}

function inferFaviconMime(url: string): string {
  const clean = url.split("?")[0]?.split("#")[0]?.toLowerCase() ?? "";
  if (clean.endsWith(".png")) return "image/png";
  if (clean.endsWith(".webp")) return "image/webp";
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
  if (clean.endsWith(".ico")) return "image/x-icon";
  return "image/svg+xml";
}

function resolveOrigin(siteUrl?: string): string {
  if (siteUrl) {
    try {
      const parsed = new URL(siteUrl);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.origin;
      }
    } catch {
      // Fallback to window.location.origin
    }
  }
  if (typeof window !== "undefined" && window.location?.origin && window.location.origin !== "null") {
    return window.location.origin;
  }
  return "https://ariel.web.id";
}

function resolveAbsoluteMedia(origin: string, raw?: string | null): string | null {
  if (!isSafeMediaUrl(raw)) return null;
  if (raw.startsWith("/")) return `${origin}${raw}`;
  return raw;
}

function upsertMeta(attr: "name" | "property", key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function removeMeta(attr: "name" | "property", key: string): void {
  document.head.querySelector(`meta[${attr}="${key}"]`)?.remove();
}

function upsertLink(rel: string, href: string, type?: string): void {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
  if (type) {
    el.setAttribute("type", type);
  } else {
    el.removeAttribute("type");
  }
}

/** Updates <link rel="icon"> and <link rel="apple-touch-icon"> dynamically from profile settings. */
export function applyFavicon(faviconUrl?: string | null, cacheBust = false): void {
  if (typeof document === "undefined") return;
  const trimmed = faviconUrl?.trim() ?? "";
  const validCustom = isSafeMediaUrl(trimmed) ? trimmed : "";
  const baseHref = validCustom || "/favicon.ico";
  const href =
    cacheBust && !validCustom ? `${baseHref}?v=${Date.now()}` : baseHref;
  const mime = validCustom ? inferFaviconMime(validCustom) : "image/svg+xml";

  upsertLink("icon", href, mime);
  upsertLink("apple-touch-icon", href);
}

/** Synchronizes document title, meta description, canonical, Open Graph, Twitter Card, robots, and JSON-LD. */
export function usePageSeo(options: PageSeoOptions): void {
  const jsonLdStr = options.jsonLd ? JSON.stringify(options.jsonLd) : "";

  useEffect(() => {
    if (typeof document === "undefined") return;

    const origin = resolveOrigin(options.siteUrl);
    const pathname =
      options.canonicalPath ??
      (typeof window !== "undefined" ? window.location.pathname : "/");
    const normalizedPath = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
    const canonical = `${origin}${normalizedPath}`;
    const robots = options.robots ?? "index, follow";
    const ogType = options.ogType ?? "website";
    const absImage = resolveAbsoluteMedia(origin, options.ogImage);

    document.title = options.title;
    upsertMeta("name", "description", options.description);
    upsertMeta("name", "robots", robots);
    upsertLink("canonical", canonical);

    upsertMeta("property", "og:type", ogType);
    upsertMeta("property", "og:title", options.title);
    upsertMeta("property", "og:description", options.description);
    upsertMeta("property", "og:url", canonical);
    upsertMeta("property", "og:locale", "id_ID");

    upsertMeta("name", "twitter:card", absImage ? "summary_large_image" : "summary");
    upsertMeta("name", "twitter:title", options.title);
    upsertMeta("name", "twitter:description", options.description);

    if (absImage) {
      upsertMeta("property", "og:image", absImage);
      upsertMeta("name", "twitter:image", absImage);
    } else {
      removeMeta("property", "og:image");
      removeMeta("name", "twitter:image");
    }

    const existingScript = document.head.querySelector<HTMLScriptElement>(
      'script[type="application/ld+json"]#seo-json-ld'
    );
    if (jsonLdStr) {
      const script = existingScript ?? document.createElement("script");
      script.type = "application/ld+json";
      script.id = "seo-json-ld";
      script.textContent = jsonLdStr;
      if (!existingScript) {
        document.head.appendChild(script);
      }
    } else {
      existingScript?.remove();
    }
  }, [
    options.title,
    options.description,
    options.canonicalPath,
    options.siteUrl,
    options.robots,
    options.ogType,
    options.ogImage,
    jsonLdStr,
  ]);
}
