import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { MarkdownView } from "../components/MarkdownView";
import {
  CobaltMediaTile,
  PublicPageShell,
  RouteStatusCard,
  getFocusableElements,
  handleTilePointerMove,
  isSafeMediaUrl,
  isSafeUrl,
} from "../components/landing/bento-shared";
import { ApiError, apiFetch, type ProjectDetailDto } from "../lib/api";
import { FaIcon } from "../lib/icons";
import { usePageSeo } from "../lib/seo";

export interface ProjectDetailPageProps {
  slug: string;
  onOpenCv?: () => void;
}

function ProjectDetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat detail project" className="space-y-6">
      <div className="h-11 w-48 animate-pulse rounded-xl bg-[var(--surface-2)] motion-reduce:animate-none" />
      <div className="bento-tile p-8">
        <div className="h-4 w-40 animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
        <div className="mt-4 h-10 w-2/3 animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
        <div className="mt-4 h-16 w-full animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
      </div>
      <div className="bento-tile h-[320px] animate-pulse bg-[var(--surface-2)] motion-reduce:animate-none" />
    </div>
  );
}

/** Dedicated Project Detail (/projects/:slug) with sanitized Markdown case study and accessible gallery lightbox. */
export function ProjectDetailPage({ slug, onOpenCv }: ProjectDetailPageProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["projects", "detail", slug],
    queryFn: () => apiFetch<ProjectDetailDto>(`/api/projects/${encodeURIComponent(slug)}`),
    enabled: Boolean(slug),
  });

  const project = data?.project ?? null;
  const galleryItems = useMemo(
    () => (project ? project.gallery.filter(isSafeMediaUrl) : []),
    [project]
  );

  const isNotFound = error instanceof ApiError && error.status === 404;

  usePageSeo({
    title: isNotFound
      ? "Project Tidak Ditemukan — Ariel Septiadi"
      : project
        ? `${project.title} — Project | Ariel Septiadi`
        : "Detail Project — Ariel Septiadi",
    description: isNotFound
      ? "Project yang Anda cari tidak tersedia atau telah dihapus."
      : project?.summary || "Studi kasus dan dokumentasi teknis proyek pilihan.",
    canonicalPath: `/projects/${slug}`,
    robots: isNotFound ? "noindex, nofollow" : "index, follow",
    ogType: project ? "article" : "website",
    ogImage: project?.coverImageUrl,
    jsonLd: project
      ? {
          "@context": "https://schema.org",
          "@type": "CreativeWork",
          name: project.title,
          description: project.summary,
          dateCreated: project.year,
          ...(project.stack.length > 0 ? { keywords: project.stack.join(", ") } : {}),
        }
      : null,
  });

  const activeGallerySrc =
    lightboxIndex !== null && galleryItems[lightboxIndex] ? galleryItems[lightboxIndex] : null;
  const isLightboxOpen = activeGallerySrc !== null;

  useEffect(() => {
    setLightboxIndex(null);
  }, [slug]);

  useEffect(() => {
    if (!isLightboxOpen) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [isLightboxOpen]);

  useEffect(() => {
    if (!isLightboxOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setLightboxIndex(null);
        return;
      }

      if (event.key === "ArrowRight" && galleryItems.length > 1) {
        event.preventDefault();
        setLightboxIndex((prev) => (prev === null ? 0 : (prev + 1) % galleryItems.length));
        return;
      }

      if (event.key === "ArrowLeft" && galleryItems.length > 1) {
        event.preventDefault();
        setLightboxIndex((prev) =>
          prev === null ? 0 : (prev - 1 + galleryItems.length) % galleryItems.length
        );
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusables = getFocusableElements(dialogRef.current);
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isLightboxOpen, galleryItems.length]);

  return (
    <PublicPageShell onOpenCv={onOpenCv}>
      {isLoading ? (
        <ProjectDetailSkeleton />
      ) : isNotFound ? (
        <RouteStatusCard
          icon="fa-solid fa-folder-open"
          title="Project tidak ditemukan"
          message="Project yang Anda cari tidak tersedia atau telah dihapus."
          backTo="/projects"
          backLabel="Kembali ke Arsip Project"
        />
      ) : isError || !project ? (
        <RouteStatusCard
          icon="fa-solid fa-triangle-exclamation"
          title="Gagal memuat detail project"
          message={error instanceof Error ? error.message : "Terjadi gangguan koneksi ke server."}
          backTo="/projects"
          backLabel="Kembali ke Arsip Project"
          onRetry={() => void refetch()}
        />
      ) : (
        <article className="space-y-6">
          <div>
            <Link to="/projects" className="tactile-btn">
              <FaIcon icon="fa-solid fa-arrow-left" />
              <span>Kembali ke Arsip Project</span>
            </Link>
          </div>

          <header className="bento-tile p-6 sm:p-8" onMouseMove={handleTilePointerMove}>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--accent-text)]">
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1">
                {project.category}
              </span>
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1">
                {project.year}
              </span>
              {project.isFeatured ? (
                <span className="rounded-full border border-[var(--accent)]/40 bg-[var(--accent)]/15 px-3 py-1">
                  Unggulan
                </span>
              ) : null}
            </div>

            <h1 className="mt-4 font-display text-[clamp(2rem,4vw,3.1rem)] font-bold text-[var(--text)]">
              {project.title}
            </h1>

            <p className="mt-3 max-w-[68ch] text-base leading-relaxed text-[var(--muted)] sm:text-lg">
              {project.summary}
            </p>

            {project.stack.length > 0 ? (
              <div className="mt-5 flex flex-wrap gap-2">
                {project.stack.map((tech) => (
                  <span
                    key={tech}
                    className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1 text-xs font-medium text-[var(--text)]"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            ) : null}

            {isSafeUrl(project.liveUrl) || isSafeUrl(project.repoUrl) ? (
              <div className="mt-6 flex flex-wrap gap-3">
                {isSafeUrl(project.liveUrl) ? (
                  <a
                    href={project.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tactile-btn tactile-btn-accent"
                  >
                    <FaIcon icon="fa-solid fa-arrow-up-right-from-square" />
                    <span>Buka Demo Live</span>
                  </a>
                ) : null}
                {isSafeUrl(project.repoUrl) ? (
                  <a
                    href={project.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tactile-btn"
                  >
                    <FaIcon icon="fa-brands fa-github" />
                    <span>Lihat Repositori</span>
                  </a>
                ) : null}
              </div>
            ) : null}
          </header>

          <div className="bento-tile overflow-hidden bg-[var(--surface-2)]">
            <div className="h-[240px] sm:h-[360px] lg:h-[430px]">
              <CobaltMediaTile
                src={project.coverImageUrl}
                alt={project.title}
                icon="fa-solid fa-layer-group"
                badge={`${project.category} • ${project.year}`}
                title={project.title}
                subtitle={project.stack.slice(0, 4).join(" • ")}
                loading="eager"
                imgClassName="h-full w-full object-cover"
                fallbackClassName="h-full w-full p-8"
              />
            </div>
          </div>

          <section className="bento-tile p-6 sm:p-8" aria-label="Studi kasus project">
            <div className="mx-auto max-w-[75ch]">
              <MarkdownView content={project.contentMd.trim() || project.summary} />
            </div>
          </section>

          {galleryItems.length > 0 ? (
            <section className="bento-tile p-6 sm:p-8">
              <h2 className="font-display text-xl font-bold text-[var(--text)] sm:text-2xl">
                Galeri Tampilan
              </h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Klik gambar untuk memperbesar pratinjau.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {galleryItems.map((imgUrl, index) => (
                  <button
                    key={`${imgUrl}-${index}`}
                    type="button"
                    onClick={() => setLightboxIndex(index)}
                    aria-label={`Pratinjau galeri ${project.title} ${index + 1}`}
                    className="group h-[190px] cursor-zoom-in overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] text-left transition-colors hover:border-[var(--accent)]"
                  >
                    <CobaltMediaTile
                      src={imgUrl}
                      alt={`${project.title} galeri ${index + 1}`}
                      icon="fa-solid fa-layer-group"
                      badge={`#${index + 1}`}
                      title={project.title}
                      imgClassName="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {activeGallerySrc && lightboxIndex !== null ? (
            <div
              className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur-sm"
              onClick={(event) => {
                if (event.target === event.currentTarget) {
                  setLightboxIndex(null);
                }
              }}
            >
              <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="project-gallery-lightbox-title"
                className="w-full max-w-[840px] rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl"
              >
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h3
                    id="project-gallery-lightbox-title"
                    className="font-display text-lg font-bold text-[var(--text)]"
                  >
                    {project.title} — Gambar {lightboxIndex + 1} dari {galleryItems.length}
                  </h3>
                  <button
                    ref={closeButtonRef}
                    type="button"
                    onClick={() => setLightboxIndex(null)}
                    aria-label="Tutup pratinjau galeri"
                    className="tactile-btn shrink-0"
                  >
                    <FaIcon icon="fa-solid fa-xmark" />
                    <span>Tutup</span>
                  </button>
                </div>

                <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                  <CobaltMediaTile
                    src={activeGallerySrc}
                    alt={`${project.title} galeri ${lightboxIndex + 1}`}
                    icon="fa-solid fa-layer-group"
                    title={project.title}
                    loading="eager"
                    imgClassName="max-h-[68vh] w-full object-contain"
                    fallbackClassName="min-h-[240px] p-6"
                  />
                </div>

                {galleryItems.length > 1 ? (
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxIndex(
                          (lightboxIndex - 1 + galleryItems.length) % galleryItems.length
                        )
                      }
                      className="tactile-btn"
                    >
                      <FaIcon icon="fa-solid fa-chevron-left" />
                      <span>Sebelumnya</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLightboxIndex((lightboxIndex + 1) % galleryItems.length)}
                      className="tactile-btn"
                    >
                      <span>Berikutnya</span>
                      <FaIcon icon="fa-solid fa-chevron-right" />
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </article>
      )}
    </PublicPageShell>
  );
}
