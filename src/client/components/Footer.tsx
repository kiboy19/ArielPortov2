import { Link } from "@tanstack/react-router";
import type { SocialLinkDto } from "../lib/api";
import { FaIcon } from "../lib/icons";

export interface FooterProps {
  fullName?: string;
  headline?: string;
  socials?: SocialLinkDto[];
}

function isSafeExternalUrl(raw: string): boolean {
  if (raw.startsWith("/") && !raw.startsWith("//")) return true;
  try {
    const parsed = new URL(raw);
    return ["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol);
  } catch {
    return false;
  }
}

export function Footer({
  fullName = "Muhamad Ariel Septiadi",
  headline = "Front-End Developer & UI/UX Designer",
  socials = [],
}: FooterProps) {
  const year = new Date().getFullYear();
  const activeSocials = socials.filter((item) => item.isActive && isSafeExternalUrl(item.url));

  return (
    <footer className="mt-12 border-t border-[var(--border)] bg-[var(--surface)]/50">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-5 py-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-display text-base font-bold text-[var(--text)]">
            &copy; {year} {fullName}
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">{headline}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeSocials.map((social) => {
            const isWeb = social.url.startsWith("http://") || social.url.startsWith("https://");
            return (
              <a
                key={social.id}
                href={social.url}
                aria-label={social.platform}
                title={social.platform}
                target={isWeb ? "_blank" : undefined}
                rel={isWeb ? "noopener noreferrer" : undefined}
                className="tactile-icon-btn"
              >
                <FaIcon icon={social.faIcon} />
              </a>
            );
          })}

          <Link
            to="/dashboard"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-sm font-medium text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text)]"
          >
            <FaIcon icon="fa-solid fa-shield-halved" className="text-[var(--accent-text)]" />
            <span>Dashboard Admin</span>
          </Link>
        </div>
      </div>
    </footer>
  );
}
