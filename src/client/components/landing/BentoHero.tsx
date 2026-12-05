import { useState } from "react";
import { Link } from "@tanstack/react-router";
import type { ProfileDto, ProjectDto, SocialLinkDto } from "../../lib/api";
import { FaIcon } from "../../lib/icons";
import { CobaltMediaTile, handleTilePointerMove, isSafeUrl } from "./bento-shared";

export interface BentoHeroProps {
  profile: ProfileDto | null;
  featuredProjects: ProjectDto[];
  socials: SocialLinkDto[];
  onOpenCv: () => void;
}

export function BentoHero({ profile, featuredProjects, socials, onOpenCv }: BentoHeroProps) {
  const [miniIndex, setMiniIndex] = useState(0);

  const projectCount = featuredProjects.length;
  const activeProject = projectCount > 0 ? featuredProjects[miniIndex % projectCount] : null;
  const activeSocials = socials.filter((s) => s.isActive && isSafeUrl(s.url)).slice(0, 6);

  const cycleProject = (delta: number) => {
    if (projectCount <= 1) return;
    setMiniIndex((prev) => (prev + delta + projectCount) % projectCount);
  };

  const availability = profile?.availabilityText || "Tersedia untuk Front-End Developer";
  const locationSuffix = profile?.location ? ` • ${profile.location}` : "";
  const fullName = profile?.fullName || "Muhamad Ariel Septiadi";
  const campus = profile?.campus || "Teknik Informatika — Universitas Pasundan";
  const locationPill = profile?.location?.split(",")[0]?.trim() || "Bandung";

  return (
    <section aria-label="Ringkasan profil dan aksi cepat" className="grid grid-cols-12 gap-4 pt-6 pb-16">
      {/* Main Intro Tile */}
      <div
        onMouseMove={handleTilePointerMove}
        className="bento-tile col-span-12 flex min-h-[360px] flex-col justify-between p-6 sm:p-7 lg:col-span-7"
      >
        <div>
          <span className="mb-3.5 inline-flex items-center gap-2 text-sm font-semibold text-[var(--accent-text)]">
            <FaIcon icon="fa-solid fa-circle-dot" className="animate-pulse motion-reduce:animate-none" />
            <span>
              {availability}
              {locationSuffix}
            </span>
          </span>

          <h1 className="font-display text-[clamp(2.1rem,4.3vw,3.5rem)] font-extrabold leading-[1.08] tracking-tight text-[var(--text)]">
            Antarmuka web yang terasa hidup, cepat, dan siap direkrut.
          </h1>

          <p className="mt-4 max-w-[54ch] text-base leading-relaxed text-[var(--muted)]">
            {profile?.introText ||
              "Merancang dan membangun antarmuka web modern, cepat, dan interaktif dengan React, TypeScript, dan Tailwind CSS."}
          </p>
        </div>

        <div className="mt-6 flex flex-wrap gap-2.5">
          <a href="#projects" className="tactile-btn tactile-btn-accent">
            <FaIcon icon="fa-solid fa-layer-group" />
            <span>Scroll Project Deck</span>
          </a>
          <Link to="/blog" className="tactile-btn">
            <FaIcon icon="fa-solid fa-book-open" />
            <span>Baca Blog</span>
          </Link>
        </div>
      </div>

      {/* Portrait Tile */}
      <div
        onMouseMove={handleTilePointerMove}
        className="bento-tile group relative col-span-12 min-h-[340px] p-0 lg:col-span-5 lg:min-h-[360px]"
      >
        <CobaltMediaTile
          src={profile?.portraitUrl}
          alt={fullName}
          icon="fa-solid fa-user"
          title={fullName}
          badge={profile?.headline || "Front-End & UI/UX"}
          subtitle={campus}
          loading="eager"
          imgClassName="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          fallbackClassName="min-h-[340px] lg:min-h-[360px] pb-24"
        />

        <div className="absolute inset-x-3.5 bottom-3.5 flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#09090b]/80 px-4 py-3 text-sm text-[#fafafa] backdrop-blur-md">
          <div className="min-w-0">
            <strong className="block truncate font-display text-sm font-bold">{fullName}</strong>
            <div className="truncate text-xs text-slate-300">{campus}</div>
          </div>
          <span className="shrink-0 rounded-full border border-[#60a5fa]/35 bg-[#3b82f6]/20 px-2.5 py-1 text-xs font-bold text-[#60a5fa]">
            {locationPill}
          </span>
        </div>
      </div>

      {/* Quick Preview Project Tile */}
      <div
        onMouseMove={handleTilePointerMove}
        className="bento-tile col-span-12 flex flex-col justify-between gap-3.5 p-6 lg:col-span-6"
      >
        <div className="flex items-center justify-between gap-2">
          <strong className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text)]">
            <FaIcon icon="fa-solid fa-wand-magic-sparkles" className="text-[var(--accent-text)]" />
            <span>Quick Preview Project</span>
          </strong>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => cycleProject(-1)}
              disabled={projectCount <= 1}
              aria-label="Project sebelumnya"
              className="tactile-icon-btn disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FaIcon icon="fa-solid fa-chevron-left" />
            </button>
            <button
              type="button"
              onClick={() => cycleProject(1)}
              disabled={projectCount <= 1}
              aria-label="Project berikutnya"
              className="tactile-icon-btn disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FaIcon icon="fa-solid fa-chevron-right" />
            </button>
          </div>
        </div>

        <div className="h-[180px] overflow-hidden rounded-[14px] border border-[var(--border)] bg-[var(--surface-2)]">
          {activeProject ? (
            <CobaltMediaTile
              src={activeProject.coverImageUrl}
              alt={activeProject.title}
              icon="fa-solid fa-layer-group"
              badge={activeProject.year}
              title={activeProject.category}
              subtitle={activeProject.stack.slice(0, 3).join(" • ")}
            />
          ) : (
            <div className="grid h-full place-items-center p-4 text-center text-sm text-[var(--muted)]">
              Belum ada project unggulan untuk ditampilkan.
            </div>
          )}
        </div>

        {activeProject ? (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <strong className="block truncate font-display text-base font-bold text-[var(--text)]">
                {activeProject.title}
              </strong>
              <div className="truncate text-xs text-[var(--muted)]">
                {activeProject.category} • {activeProject.year}
              </div>
            </div>
            <Link
              to="/projects/$slug"
              params={{ slug: activeProject.slug }}
              className="tactile-btn shrink-0"
            >
              <span>Detail</span>
              <FaIcon icon="fa-solid fa-arrow-right" />
            </Link>
          </div>
        ) : null}
      </div>

      {/* Auto ATS CV Tile */}
      <div
        onMouseMove={handleTilePointerMove}
        className="bento-tile col-span-12 flex flex-col justify-between gap-4 bg-[linear-gradient(155deg,var(--surface),color-mix(in_srgb,var(--accent)_14%,var(--surface)))] p-6 sm:col-span-6 lg:col-span-3"
      >
        <div>
          <FaIcon icon="fa-solid fa-file-pdf" className="text-3xl text-[var(--accent-text)]" />
          <h2 className="mt-3 font-display text-xl font-bold text-[var(--text)]">Auto ATS CV</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
            Sinkron langsung dari profil, skill, pengalaman, project &amp; teks sertifikat.
          </p>
        </div>

        <div className="grid gap-2">
          <button type="button" onClick={onOpenCv} className="tactile-btn tactile-btn-accent w-full">
            <FaIcon icon="fa-solid fa-eye" />
            <span>Preview CV</span>
          </button>
          <a
            href="/api/cv/pdf"
            download="CV-Muhamad-Ariel-Septiadi.pdf"
            className="tactile-btn w-full"
          >
            <FaIcon icon="fa-solid fa-download" className="text-[var(--accent-text)]" />
            <span>Unduh PDF</span>
          </a>
        </div>
      </div>

      {/* Social Media Dock Tile */}
      <div
        onMouseMove={handleTilePointerMove}
        className="bento-tile col-span-12 flex flex-col justify-between gap-4 p-6 sm:col-span-6 lg:col-span-3"
      >
        <div>
          <h2 className="font-display text-base font-bold text-[var(--text)]">Sosial Media</h2>
          {activeSocials.length > 0 ? (
            <div className="mt-3 grid grid-cols-3 gap-2">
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
                    className="grid min-h-[48px] place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)] transition hover:-translate-y-0.5 hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
                  >
                    <FaIcon icon={social.faIcon} />
                  </a>
                );
              })}
            </div>
          ) : (
            <p className="mt-3 text-xs text-[var(--muted)]">Belum ada tautan sosial aktif.</p>
          )}
        </div>

        {profile?.email ? (
          <a
            href={`mailto:${profile.email}`}
            className="inline-flex items-center gap-2 truncate text-xs text-[var(--muted)] transition-colors hover:text-[var(--accent-text)]"
          >
            <FaIcon icon="fa-solid fa-envelope" className="shrink-0 text-[var(--accent-text)]" />
            <span className="truncate">{profile.email}</span>
          </a>
        ) : null}
      </div>
    </section>
  );
}
