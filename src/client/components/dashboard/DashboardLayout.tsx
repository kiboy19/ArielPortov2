import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { authClient, settleSessionRefetch } from "../../lib/auth-client";
import { FaIcon } from "../../lib/icons";
import { useTheme } from "../../lib/theme";

export interface DashboardNavItem {
  label: string;
  to:
    | "/dashboard"
    | "/dashboard/profile"
    | "/dashboard/projects"
    | "/dashboard/blog"
    | "/dashboard/comments"
    | "/dashboard/skills"
    | "/dashboard/experience"
    | "/dashboard/certificates"
    | "/dashboard/socials"
    | "/dashboard/messages"
    | "/dashboard/cv";
  icon: string;
}

export const DASHBOARD_NAV_ITEMS: readonly DashboardNavItem[] = [
  { label: "Overview & Analytics", to: "/dashboard", icon: "fa-solid fa-gauge-high" },
  { label: "Profil & Introduce", to: "/dashboard/profile", icon: "fa-solid fa-user" },
  { label: "Project", to: "/dashboard/projects", icon: "fa-solid fa-folder-open" },
  { label: "Blog", to: "/dashboard/blog", icon: "fa-solid fa-book-open" },
  { label: "Komentar Tamu", to: "/dashboard/comments", icon: "fa-solid fa-comments" },
  { label: "Skill", to: "/dashboard/skills", icon: "fa-solid fa-code" },
  { label: "Pengalaman", to: "/dashboard/experience", icon: "fa-solid fa-briefcase" },
  { label: "Sertifikat", to: "/dashboard/certificates", icon: "fa-solid fa-certificate" },
  { label: "Sosial Media", to: "/dashboard/socials", icon: "fa-solid fa-share-nodes" },
  { label: "Pesan Kontak", to: "/dashboard/messages", icon: "fa-solid fa-inbox" },
  { label: "CV ATS", to: "/dashboard/cv", icon: "fa-solid fa-file-pdf" },
] as const;

function isNavItemActive(pathname: string, to: DashboardNavItem["to"]): boolean {
  if (to === "/dashboard") {
    return pathname === "/dashboard" || pathname === "/dashboard/";
  }
  return pathname === to || pathname.startsWith(`${to}/`);
}

/** Protected admin dashboard shell with sticky sidebar on desktop and slide-over drawer on mobile. */
export function DashboardLayout({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { data: session, isPending, refetch } = authClient.useSession();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!signingOut && !isPending && !session?.user) {
      void navigate({ to: "/login", replace: true });
    }
  }, [isPending, navigate, session, signingOut]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
    } finally {
      await settleSessionRefetch(refetch).catch(() => undefined);
      setSigningOut(false);
      await navigate({ to: "/login", replace: true });
    }
  }

  if (isPending) {
    return (
      <div
        role="status"
        aria-label="Memuat sesi dashboard"
        className="mx-auto flex min-h-screen max-w-[1400px] gap-6 p-5"
      >
        <div className="hidden w-64 shrink-0 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)] lg:block" />
        <div className="flex-1 space-y-4">
          <div className="h-16 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="h-28 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]"
              />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
        </div>
      </div>
    );
  }

  if (!session?.user) {
    return null;
  }

  const themeLabel = theme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap";
  const adminName = session.user.name || "Admin Portfolio";
  const adminEmail = session.user.email || "";

  return (
    <div className="flex min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {mobileOpen ? (
        <div
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/55 backdrop-blur-xs lg:hidden"
        />
      ) : null}

      <aside
        id="dashboard-sidebar"
        className={`fixed inset-y-0 left-0 z-50 flex w-72 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] transition-transform duration-200 lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-64 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between gap-2 border-b border-[var(--border)] px-4">
          <Link
            to="/dashboard"
            className="flex min-h-[44px] items-center gap-2.5 font-display text-base font-bold text-[var(--text)]"
          >
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-[var(--accent)] text-sm text-[var(--accent-ink)]">
              <FaIcon icon="fa-solid fa-shield-halved" />
            </span>
            <span>Portfolio CMS</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu dashboard"
            className="tactile-icon-btn lg:hidden"
          >
            <FaIcon icon="fa-solid fa-xmark" />
          </button>
        </div>

        <nav aria-label="Navigasi dashboard" className="flex-1 space-y-1 overflow-y-auto p-3">
          {DASHBOARD_NAV_ITEMS.map((item) => {
            const active = isNavItemActive(pathname, item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm"
                    : "text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
                }`}
              >
                <FaIcon
                  icon={item.icon}
                  className={`w-4 shrink-0 text-center ${
                    active ? "text-[var(--accent-ink)]" : "text-[var(--accent-text)]"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border)] p-3">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
            <p className="truncate text-sm font-semibold text-[var(--text)]">{adminName}</p>
            {adminEmail ? (
              <p className="mt-0.5 truncate font-mono text-xs text-[var(--muted)]">{adminEmail}</p>
            ) : null}
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)]/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-controls="dashboard-sidebar"
              aria-label={mobileOpen ? "Tutup menu dashboard" : "Buka menu dashboard"}
              className="tactile-icon-btn shrink-0 lg:hidden"
            >
              <FaIcon icon={mobileOpen ? "fa-solid fa-xmark" : "fa-solid fa-bars"} />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--text)]">Panel Administrasi</p>
              <p className="hidden truncate text-xs text-[var(--muted)] sm:block">
                {adminName} · {adminEmail}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={themeLabel}
              title={themeLabel}
              className="tactile-icon-btn"
            >
              <FaIcon icon={theme === "dark" ? "fa-solid fa-sun" : "fa-solid fa-moon"} />
            </button>

            <Link to="/" className="tactile-btn">
              <FaIcon icon="fa-solid fa-arrow-up-right-from-square" className="text-[var(--accent-text)]" />
              <span className="hidden sm:inline">Lihat Website</span>
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="tactile-btn disabled:cursor-not-allowed disabled:opacity-60"
            >
              <FaIcon
                icon={signingOut ? "fa-solid fa-spinner" : "fa-solid fa-right-from-bracket"}
                spin={signingOut}
              />
              <span>{signingOut ? "Keluar..." : "Keluar"}</span>
            </button>
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
