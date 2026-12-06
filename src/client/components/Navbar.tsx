import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { FaIcon } from "../lib/icons";
import { useTheme } from "../lib/theme";

export interface NavbarProps {
  shortName?: string;
  portraitUrl?: string | null;
  onOpenCv?: () => void;
}

const NAV_LINKS = [
  { label: "Beranda", to: "/" as const },
  { label: "Project", to: "/projects" as const },
  { label: "Blog", to: "/blog" as const },
] as const;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function Navbar({ shortName = "Ariel Septiadi", portraitUrl, onOpenCv }: NavbarProps) {
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [portraitFailed, setPortraitFailed] = useState(false);

  useEffect(() => {
    setPortraitFailed(false);
  }, [portraitUrl]);
  const location = useRouterState({
    select: (state) => ({
      pathname: state.location.pathname,
      hash: state.location.hash,
    }),
  });

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const isNavActive = (to: "/" | "/projects" | "/blog") => {
    if (to === "/") {
      return location.pathname === "/" && location.hash !== "contact";
    }
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  const themeLabel = theme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap";

  return (
    <div className="sticky top-3.5 z-40 mt-3.5 px-4 sm:px-5">
      <header className="nav-pill mx-auto flex h-[60px] max-w-[1160px] items-center justify-between gap-3 px-3.5 sm:px-4">
        <Link
          to="/"
          className="flex min-h-[44px] items-center gap-2.5 font-display text-base font-bold text-[var(--text)]"
        >
          {portraitUrl && !portraitFailed ? (
            <img
              src={portraitUrl}
              alt={shortName}
              onError={() => setPortraitFailed(true)}
              className="h-8 w-8 rounded-full border border-[var(--border)] object-cover object-top"
            />
          ) : (
            <span
              aria-hidden="true"
              className="grid h-8 w-8 place-items-center rounded-full bg-[var(--accent)] text-xs font-bold text-[var(--accent-ink)]"
            >
              {getInitials(shortName)}
            </span>
          )}
          <span className="truncate">{shortName}</span>
        </Link>

        <nav aria-label="Navigasi utama" className="hidden items-center text-sm md:flex md:gap-4 lg:gap-6">
          {NAV_LINKS.map((item) => {
            const active = isNavActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={
                  active
                    ? "font-semibold text-[var(--text)] transition-colors"
                    : "text-[var(--muted)] transition-colors hover:text-[var(--text)]"
                }
              >
                {item.label}
              </Link>
            );
          })}
          <Link
            to="/"
            hash="contact"
            className={
              location.pathname === "/" && location.hash === "contact"
                ? "font-semibold text-[var(--text)] transition-colors"
                : "text-[var(--muted)] transition-colors hover:text-[var(--text)]"
            }
          >
            Kontak
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={themeLabel}
            title={themeLabel}
            className="tactile-icon-btn"
          >
            <FaIcon icon={theme === "dark" ? "fa-solid fa-sun" : "fa-solid fa-moon"} />
          </button>

          {onOpenCv ? (
            <button
              type="button"
              onClick={onOpenCv}
              className="tactile-btn hidden whitespace-nowrap md:inline-flex md:px-3 lg:px-4"
            >
              <FaIcon icon="fa-solid fa-file-pdf" className="text-[var(--accent-text)]" />
              <span>CV ATS</span>
            </button>
          ) : (
            <a
              href="/api/cv/pdf"
              className="tactile-btn hidden whitespace-nowrap md:inline-flex md:px-3 lg:px-4"
            >
              <FaIcon icon="fa-solid fa-download" className="text-[var(--accent-text)]" />
              <span>Download CV</span>
            </a>
          )}

          <Link
            to="/"
            hash="contact"
            className="tactile-btn tactile-btn-accent hidden whitespace-nowrap sm:inline-flex md:px-3 lg:px-4"
          >
            <FaIcon icon="fa-solid fa-paper-plane" />
            <span>Rekrut Saya</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
            className="tactile-icon-btn md:hidden"
          >
            <FaIcon icon={mobileOpen ? "fa-solid fa-xmark" : "fa-solid fa-bars"} />
          </button>
        </div>
      </header>

      {mobileOpen ? (
        <nav
          id="mobile-nav-drawer"
          aria-label="Menu mobile"
          className="nav-pill mx-auto mt-2 flex max-w-[1160px] flex-col gap-1.5 p-3 shadow-xl md:hidden"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-xl px-3 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-2)]"
            >
              {item.label}
            </Link>
          ))}
          <Link
            to="/"
            hash="contact"
            onClick={() => setMobileOpen(false)}
            className="flex min-h-[44px] items-center rounded-xl px-3 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-2)]"
          >
            Kontak
          </Link>

          <div className="mt-1 grid grid-cols-1 gap-2 border-t border-[var(--border)] pt-2.5 sm:grid-cols-2">
            {onOpenCv ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenCv();
                }}
                className="tactile-btn w-full"
              >
                <FaIcon icon="fa-solid fa-file-pdf" className="text-[var(--accent-text)]" />
                <span>Preview CV ATS</span>
              </button>
            ) : (
              <a href="/api/cv/pdf" className="tactile-btn w-full">
                <FaIcon icon="fa-solid fa-download" className="text-[var(--accent-text)]" />
                <span>Download CV</span>
              </a>
            )}
            <Link
              to="/"
              hash="contact"
              onClick={() => setMobileOpen(false)}
              className="tactile-btn tactile-btn-accent w-full"
            >
              <FaIcon icon="fa-solid fa-paper-plane" />
              <span>Rekrut Saya</span>
            </Link>
          </div>
        </nav>
      ) : null}
    </div>
  );
}
