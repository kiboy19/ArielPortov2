import { useEffect, useState, type ReactNode } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ApiError } from "../../lib/api";
import { FaIcon } from "../../lib/icons";
import { isSafeUrl } from "../landing/bento-shared";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Validates an optional URL slug against lowercase alphanumeric hyphenated format. */
export function validateOptionalSlug(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > 200) return "Slug maksimal 200 karakter.";
  if (!SLUG_PATTERN.test(trimmed)) {
    return "Slug hanya boleh huruf kecil, angka, dan tanda hubung (-).";
  }
  return undefined;
}

/** Validates an optional URL field using isSafeUrl when non-empty. */
export function validateOptionalUrl(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (!isSafeUrl(trimmed)) {
    return "URL tidak valid. Awali dengan https://, http://, atau /.";
  }
  return undefined;
}

export const DASHBOARD_INPUT_CLASS =
  "w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)]/75 transition-colors focus:border-[var(--accent)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60";

export const DASHBOARD_TEXTAREA_CLASS =
  "w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)]/75 transition-colors focus:border-[var(--accent)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60";

/** Parses comma-separated tags or tech stack strings into a deduplicated string array. */
export function parseCommaList(raw: string): string[] {
  const seen = new Set<string>();
  const items: string[] = [];
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      items.push(trimmed);
    }
  }
  return items;
}

/** Formats non-negative integer sortOrder safely within 0..9999. */
export function parseSortOrder(raw: string | number): number {
  const num = typeof raw === "number" ? raw : Number.parseInt(raw, 10);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(9999, Math.trunc(num)));
}

/** Extracts a concise readable error message from ApiError or generic Error. */
export function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError && err.message.trim()) return err.message;
  if (err instanceof Error && err.message.trim()) return err.message;
  return fallback;
}

/** Invalidates admin query keys plus public portfolio, CV, and analytics caches. */
export async function invalidateCmsCaches(
  queryClient: QueryClient,
  adminKeys: ReadonlyArray<readonly unknown[]>,
  extraPublicKeys: ReadonlyArray<readonly unknown[]> = []
): Promise<void> {
  const allKeys: Array<readonly unknown[]> = [
    ...adminKeys,
    ...extraPublicKeys,
    ["portfolio"],
    ["cv"],
    ["cv-data"],
    ["admin", "analytics"],
    ["analytics"],
  ];
  await Promise.all(allKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
}

/** Redirects to /login when an authenticated admin request returns HTTP 401. */
export function useUnauthorizedRedirect(error: unknown): void {
  const navigate = useNavigate();
  useEffect(() => {
    if (error instanceof ApiError && error.status === 401) {
      void navigate({ to: "/login", replace: true });
    }
  }, [error, navigate]);
}

export function AdminPageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-bold text-[var(--text)] sm:text-3xl">{title}</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">{description}</p>
      </div>
      {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
    </div>
  );
}

export function AdminBanner({
  variant,
  message,
  onDismiss,
}: {
  variant: "success" | "error" | "info";
  message: string;
  onDismiss?: () => void;
}) {
  const styles =
    variant === "error"
      ? "border-red-500/35 bg-red-500/10 text-red-400 [[data-theme=light]_&]:text-red-700"
      : variant === "success"
        ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-400 [[data-theme=light]_&]:text-emerald-700"
        : "border-[var(--accent)]/35 bg-[var(--accent)]/10 text-[var(--accent-text)]";

  const icon =
    variant === "error"
      ? "fa-solid fa-triangle-exclamation"
      : variant === "success"
        ? "fa-solid fa-check"
        : "fa-solid fa-circle-dot";

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium ${styles}`}
    >
      <div className="flex items-start gap-2.5">
        <FaIcon icon={icon} className="mt-0.5 shrink-0" />
        <span>{message}</span>
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup notifikasi"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg opacity-80 transition-opacity hover:opacity-100"
        >
          <FaIcon icon="fa-solid fa-xmark" />
        </button>
      ) : null}
    </div>
  );
}

export function AdminLoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Memuat data CMS" className="space-y-3">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-24 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)] motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

export function AdminErrorCard({
  title,
  error,
  onRetry,
}: {
  title: string;
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="bento-tile p-6 sm:p-8">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-red-500/35 bg-red-500/10 text-red-400 [[data-theme=light]_&]:text-red-700">
            <FaIcon icon="fa-solid fa-triangle-exclamation" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text)]">{title}</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {getErrorMessage(error, "Terjadi gangguan koneksi ke server.")}
            </p>
          </div>
        </div>
        <button type="button" onClick={onRetry} className="tactile-btn tactile-btn-accent shrink-0">
          <FaIcon icon="fa-solid fa-rotate" />
          <span>Coba Lagi</span>
        </button>
      </div>
    </div>
  );
}

/** Accessible inline two-step confirmation button avoiding blocking window.confirm dialogs. */
export function DeleteConfirmButton({
  label = "Hapus",
  isPending = false,
  onConfirm,
}: {
  label?: string;
  isPending?: boolean;
  onConfirm: () => void;
}) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        disabled={isPending}
        className="tactile-btn border-red-500/30 text-red-400 hover:border-red-500 [[data-theme=light]_&]:text-red-700 disabled:opacity-60"
      >
        <FaIcon icon="fa-solid fa-trash" />
        <span>{label}</span>
      </button>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => {
          setConfirming(false);
          onConfirm();
        }}
        disabled={isPending}
        className="tactile-btn border-red-500/50 bg-red-600 text-white hover:border-red-400 hover:bg-red-700 disabled:opacity-60"
      >
        <FaIcon icon={isPending ? "fa-solid fa-spinner" : "fa-solid fa-check"} spin={isPending} />
        <span>Konfirmasi Hapus</span>
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        disabled={isPending}
        className="tactile-btn"
      >
        <span>Batal</span>
      </button>
    </div>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 text-xs font-medium text-red-400 [[data-theme=light]_&]:text-red-700">
      {message}
    </p>
  );
}
