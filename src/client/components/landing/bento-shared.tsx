import { useEffect, useState, type MouseEvent } from "react";
import { FaIcon } from "../../lib/icons";

/** Checks whether a link URL uses a safe http(s), mailto, tel, or relative path scheme. */
export function isSafeUrl(raw: string | null | undefined): raw is string {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return ["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol);
  } catch {
    return false;
  }
}

/** Checks whether an image source uses a safe http(s) or relative path scheme. */
export function isSafeMediaUrl(raw: string | null | undefined): raw is string {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Updates pointer spotlight CSS coordinates directly on the DOM node without React re-renders. */
export function handleTilePointerMove(event: MouseEvent<HTMLElement>): void {
  if (prefersReducedMotion()) return;
  const rect = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`);
  event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`);
}

export function formatIdDate(raw: string | number | Date | null | undefined): string {
  if (!raw) return "";
  const parsed = raw instanceof Date ? raw : new Date(raw);
  if (Number.isNaN(parsed.getTime())) return String(raw);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

export interface CobaltMediaTileProps {
  src: string | null | undefined;
  alt: string;
  icon: string;
  title: string;
  badge?: string;
  subtitle?: string;
  imgClassName?: string;
  fallbackClassName?: string;
  loading?: "eager" | "lazy";
}

/** Renders an image when valid or an intentional Blue Cobalt typographic/icon fallback when null or broken. */
export function CobaltMediaTile({
  src,
  alt,
  icon,
  title,
  badge,
  subtitle,
  imgClassName = "h-full w-full object-cover",
  fallbackClassName = "h-full w-full",
  loading = "lazy",
}: CobaltMediaTileProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (isSafeMediaUrl(src) && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        loading={loading}
        className={imgClassName}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden bg-[linear-gradient(145deg,var(--surface-2),color-mix(in_srgb,var(--accent)_18%,var(--surface)))] p-5 text-[var(--text)] ${fallbackClassName}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, color-mix(in srgb, var(--accent-text) 55%, transparent) 1px, transparent 0)",
          backgroundSize: "18px 18px",
        }}
      />
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="grid h-10 w-10 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface)]/80 text-[var(--accent-text)]">
          <FaIcon icon={icon} />
        </span>
        {badge ? (
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface)]/80 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-text)]">
            {badge}
          </span>
        ) : null}
      </div>
      <div className="relative z-10 mt-4">
        <p className="font-display text-base font-bold leading-snug text-[var(--text)] line-clamp-2">
          {title}
        </p>
        {subtitle ? (
          <p className="mt-1 truncate font-mono text-[11px] text-[var(--muted)]">{subtitle}</p>
        ) : null}
      </div>
    </div>
  );
}
