import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AtsCvModal } from "../components/AtsCvModal";
import { Footer } from "../components/Footer";
import { Navbar } from "../components/Navbar";
import { BentoHero } from "../components/landing/BentoHero";
import { BlogPreviewSection } from "../components/landing/BlogPreviewSection";
import { CertificateGallery } from "../components/landing/CertificateGallery";
import { ContactSection } from "../components/landing/ContactSection";
import { ExperienceSection } from "../components/landing/ExperienceSection";
import { ProjectDeck } from "../components/landing/ProjectDeck";
import { SkillDock } from "../components/landing/SkillDock";
import { apiFetch, type PortfolioDataDto } from "../lib/api";
import { FaIcon } from "../lib/icons";
import { applyFavicon, usePageSeo } from "../lib/seo";

export interface HomePageProps {
  onOpenCv?: () => void;
}

function HomeSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat portofolio" className="grid grid-cols-12 gap-4 pt-6 pb-16">
      <div className="bento-tile col-span-12 min-h-[360px] p-7 lg:col-span-7">
        <div className="h-4 w-48 animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
        <div className="mt-5 h-10 w-5/6 animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
        <div className="mt-3 h-10 w-2/3 animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
        <div className="mt-5 h-4 w-3/4 animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
        <div className="mt-8 flex gap-3">
          <div className="h-11 w-40 animate-pulse rounded-xl bg-[var(--surface-2)] motion-reduce:animate-none" />
          <div className="h-11 w-32 animate-pulse rounded-xl bg-[var(--surface-2)] motion-reduce:animate-none" />
        </div>
      </div>
      <div className="bento-tile col-span-12 min-h-[360px] lg:col-span-5">
        <div className="h-full w-full animate-pulse bg-[var(--surface-2)] motion-reduce:animate-none" />
      </div>
      <div className="bento-tile col-span-12 min-h-[260px] p-6 lg:col-span-6">
        <div className="h-full w-full animate-pulse rounded-xl bg-[var(--surface-2)] motion-reduce:animate-none" />
      </div>
      <div className="bento-tile col-span-12 min-h-[260px] p-6 sm:col-span-6 lg:col-span-3">
        <div className="h-full w-full animate-pulse rounded-xl bg-[var(--surface-2)] motion-reduce:animate-none" />
      </div>
      <div className="bento-tile col-span-12 min-h-[260px] p-6 sm:col-span-6 lg:col-span-3">
        <div className="h-full w-full animate-pulse rounded-xl bg-[var(--surface-2)] motion-reduce:animate-none" />
      </div>
    </div>
  );
}

/** Public landing page rendering Tactile Bento OS Hero, Project Deck, Skill Dock, Experience, Certificates, Blog, and Contact. */
export function HomePage({ onOpenCv }: HomePageProps) {
  const [localCvOpen, setLocalCvOpen] = useState(false);
  const handleOpenCv = onOpenCv ?? (() => setLocalCvOpen(true));

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["portfolio"],
    queryFn: () => apiFetch<PortfolioDataDto>("/api/portfolio"),
  });

  useEffect(() => {
    if (!data || typeof window === "undefined") return;
    const rawHash = window.location.hash.replace(/^#/, "");
    if (!rawHash) return;
    const target = document.getElementById(rawHash);
    target?.scrollIntoView?.({ behavior: "smooth" });
  }, [data]);

  const profile = data?.profile ?? null;

  useEffect(() => {
    if (profile) {
      applyFavicon(profile.faviconUrl);
    }
  }, [profile]);

  const fullName = profile?.fullName || "Muhamad Ariel Septiadi";
  const shortName = profile?.shortName || "Ariel Septiadi";
  const headline = profile?.headline || "Front-End Developer & UI/UX Designer";
  const description =
    profile?.introText ||
    `Portfolio & CMS pribadi ${fullName} — ${headline} berbasis di Bandung.`;
  const siteUrl = profile?.websiteUrl || undefined;
  const activeSocialUrls = (data?.socials ?? [])
    .filter((s) => s.isActive && /^https?:\/\//i.test(s.url))
    .map((s) => s.url);

  usePageSeo({
    title: `${fullName} — ${headline}`,
    description,
    canonicalPath: "/",
    siteUrl,
    ogType: "website",
    ogImage: profile?.portraitUrl,
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Person",
          name: fullName,
          alternateName: shortName,
          jobTitle: headline,
          description,
          url: siteUrl || "https://ariel.web.id/",
          ...(activeSocialUrls.length > 0 ? { sameAs: activeSocialUrls } : {}),
        },
        {
          "@type": "WebSite",
          name: `${shortName} Portfolio`,
          url: siteUrl || "https://ariel.web.id/",
          inLanguage: "id-ID",
        },
      ],
    },
  });

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        shortName={profile?.shortName}
        portraitUrl={profile?.portraitUrl}
        onOpenCv={handleOpenCv}
      />

      <main id="main-content" className="mx-auto w-full max-w-[1200px] flex-1 px-5">
        {isLoading ? (
          <HomeSkeleton />
        ) : isError ? (
          <section className="py-12">
            <div className="bento-tile mx-auto max-w-xl p-8 text-center">
              <FaIcon
                icon="fa-solid fa-triangle-exclamation"
                className="text-3xl text-[var(--accent-text)]"
              />
              <h1 className="mt-3 font-display text-2xl font-bold text-[var(--text)]">
                Gagal memuat portofolio
              </h1>
              <p className="mt-2 text-sm text-[var(--muted)]">
                {error instanceof Error ? error.message : "Terjadi gangguan koneksi ke server."}
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="tactile-btn tactile-btn-accent mt-5"
              >
                <FaIcon icon="fa-solid fa-rotate" />
                <span>Coba Lagi</span>
              </button>
            </div>
          </section>
        ) : data ? (
          <>
            <BentoHero
              profile={data.profile}
              featuredProjects={data.featuredProjects}
              socials={data.socials}
              onOpenCv={handleOpenCv}
            />
            <ProjectDeck projects={data.featuredProjects} />
            <SkillDock skills={data.skills} />
            <ExperienceSection experiences={data.experiences} />
            <CertificateGallery certificates={data.certificates} />
            <BlogPreviewSection posts={data.latestPosts} />
            <ContactSection email={data.profile?.email} location={data.profile?.location} />
          </>
        ) : null}
      </main>

      <Footer
        fullName={profile?.fullName}
        headline={profile?.headline}
        socials={data?.socials}
      />

      {!onOpenCv ? <AtsCvModal open={localCvOpen} onClose={() => setLocalCvOpen(false)} /> : null}
    </div>
  );
}
