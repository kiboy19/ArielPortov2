import { forwardRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { handleTilePointerMove } from "./landing/bento-shared";
import { FaIcon } from "../lib/icons";
import { useTheme } from "../lib/theme";

export const AUTH_INPUT_CLASS =
  "w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] transition-colors focus:border-[var(--accent)] focus:outline-none disabled:opacity-60";

export interface AuthShellProps {
  icon: string;
  title: string;
  subtitle: string;
  backTo?: "/" | "/login" | null;
  backLabel?: string;
  children: ReactNode;
}

/** Extracts a user-facing error message from Better Auth responses or thrown errors. */
export function extractAuthError(
  resultError: { message?: string | null } | null | undefined,
  caught: unknown,
  fallback: string
): string {
  if (resultError && typeof resultError.message === "string" && resultError.message.trim()) {
    return resultError.message;
  }
  if (caught instanceof Error && caught.message.trim()) {
    return caught.message;
  }
  return fallback;
}

/** High-contrast status or error banner compatible with both Dark and Light themes. */
export const AuthBanner = forwardRef<
  HTMLDivElement,
  { variant: "error" | "success"; message: string }
>(function AuthBanner({ variant, message }, ref) {
  const isError = variant === "error";
  return (
    <div
      ref={ref}
      role={isError ? "alert" : "status"}
      tabIndex={isError ? -1 : undefined}
      className={
        isError
          ? "flex items-start gap-2.5 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-400 [[data-theme=light]_&]:text-red-700"
          : "flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-400 [[data-theme=light]_&]:text-emerald-700"
      }
    >
      <FaIcon
        icon={isError ? "fa-solid fa-triangle-exclamation" : "fa-solid fa-check"}
        className="mt-0.5 shrink-0"
      />
      <span>{message}</span>
    </div>
  );
});

/** Centered Tactile Bento authentication container with theme switch and navigation back link. */
export function AuthShell({
  icon,
  title,
  subtitle,
  backTo = "/",
  backLabel = "Kembali ke Portofolio",
  children,
}: AuthShellProps) {
  const { theme, toggleTheme } = useTheme();
  const themeLabel = theme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap";

  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-5 py-10"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        {backTo ? (
          <Link
            to={backTo}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-sm font-medium text-[var(--muted)] transition-colors hover:text-[var(--text)]"
          >
            <FaIcon icon="fa-solid fa-arrow-left" />
            <span>{backLabel}</span>
          </Link>
        ) : (
          <span />
        )}

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={themeLabel}
          title={themeLabel}
          className="tactile-icon-btn"
        >
          <FaIcon icon={theme === "dark" ? "fa-solid fa-sun" : "fa-solid fa-moon"} />
        </button>
      </div>

      <section className="bento-tile p-6 sm:p-8" onMouseMove={handleTilePointerMove}>
        <div className="relative z-10">
          <div className="grid h-11 w-11 place-items-center rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--accent-text)]">
            <FaIcon icon={icon} />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-[var(--text)]">{title}</h1>
          <p className="mt-1.5 text-sm text-[var(--muted)]">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </section>
    </main>
  );
}

export interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  placeholder?: string;
  disabled?: boolean;
}

/** Accessible password input with paste support and 44x44px visibility toggle. */
export function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  placeholder = "Minimal 8 karakter",
  disabled = false,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const toggleLabel = visible
    ? `Sembunyikan ${label.toLowerCase()}`
    : `Tampilkan ${label.toLowerCase()}`;

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-[var(--text)]">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`${AUTH_INPUT_CLASS} pr-12`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={toggleLabel}
          aria-pressed={visible}
          disabled={disabled}
          className="absolute top-1/2 right-0 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-xl text-[var(--muted)] transition-colors hover:text-[var(--text)]"
        >
          <FaIcon icon={visible ? "fa-solid fa-eye-slash" : "fa-solid fa-eye"} />
        </button>
      </div>
    </div>
  );
}
