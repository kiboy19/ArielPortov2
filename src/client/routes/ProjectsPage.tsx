import { useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  CobaltMediaTile,
  PublicPageShell,
  RouteStatusCard,
  handleTilePointerMove,
  isSafeUrl,
  mergeDistinctValues,
  useDebouncedValue,
} from "../components/landing/bento-shared";
import { apiFetch, type ProjectsListDto } from "../lib/api";
import { FaIcon } from "../lib/icons";
import { usePageSeo } from "../lib/seo";

export interface ProjectsPageProps {
  onOpenCv?: () => void;
}

function ProjectsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat daftar project" className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
      {[1, 2, 3].map((item) => (
        <div key={item} className="bento-tile overflow-hidden">
          <div className="h-[200px] animate-pulse bg-[var(--surface-2)] motion-reduce:animate-none" />
          <div className="space-y-3 p-6">
            <div className="h-3.5 w-32 animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
            <div className="h-6 w-3/4 animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
            <div className="h-12 w-full animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Public Projects Archive (/projects) with category pills and debounced search. */
export function ProjectsPage({ onOpenCv }: ProjectsPageProps) {
  usePageSeo({
    title: "Arsip Project — Ariel Septiadi",
    description:
      "Kumpulan aplikasi web, platform analitik, dan eksplorasi antarmuka yang dibangun dari nol hingga produksi.",
    canonicalPath: "/projects",
    ogType: "website",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Arsip Project — Ariel Septiadi",
      inLanguage: "id-ID",
    },
  });

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [knownCategories, setKnownCategories] = useState<string[]>([]);
  const debouncedSearch = useDebouncedValue(search.trim(), 250);

  const queryPath = useMemo(() => {
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("q", debouncedSearch);
    if (selectedCategory) params.set("category", selectedCategory);
    const qs = params.toString();
    return qs ? `/api/projects?${qs}` : "/api/projects";
  }, [debouncedSearch, selectedCategory]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["projects", { q: debouncedSearch, category: selectedCategory }],
    queryFn: () => apiFetch<ProjectsListDto>(queryPath),
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    const list = data?.projects;
    if (!Array.isArray(list)) return;
    setKnownCategories((prev) =>
      mergeDistinctValues(
        prev,
        list.map((item) => item.category)
      )
    );
  }, [data]);

  const filteredProjects = useMemo(() => {
    const rows = data?.projects ?? [];
    const q = search.trim().toLowerCase();
    const categoryLower = selectedCategory.toLowerCase();

    return rows.filter((item) => {
      if (categoryLower && item.category.toLowerCase() !== categoryLower) {
        return false;
      }
      if (!q) return true;
      return [
        item.title,
        item.summary,
        item.category,
        item.year,
        item.contentMd,
        ...item.stack,
      ].some((field) => (field ?? "").toLowerCase().includes(q));
    });
  }, [data, search, selectedCategory]);

  const hasActiveFilter = search.trim().length > 0 || selectedCategory.length > 0;
  const resetFilters = () => {
    setSearch("");
    setSelectedCategory("");
  };

  return (
    <PublicPageShell onOpenCv={onOpenCv}>
      <section className="bento-tile mb-8 p-6 sm:p-8" onMouseMove={handleTilePointerMove}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-2 text-xs font-bold tracking-wide text-[var(--accent-text)]">
              <FaIcon icon="fa-solid fa-folder-open" />
              <span>PORTOFOLIO KARYA</span>
            </span>
            <h1 className="mt-2 font-display text-[clamp(2rem,4vw,3rem)] font-bold text-[var(--text)]">
              Arsip Project
            </h1>
            <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-[var(--muted)] sm:text-base">
              Kumpulan aplikasi web, platform analitik, dan eksplorasi antarmuka yang dibangun dari nol hingga produksi.
            </p>
          </div>
          <Link to="/" className="tactile-btn shrink-0">
            <FaIcon icon="fa-solid fa-arrow-left" />
            <span>Beranda</span>
          </Link>
        </div>

        <div className="mt-6 flex flex-col gap-4">
          <div className="relative max-w-md">
            <label htmlFor="project-search" className="sr-only">
              Cari project
            </label>
            <FaIcon
              icon="fa-solid fa-magnifying-glass"
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm text-[var(--muted)]"
            />
            <input
              id="project-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari nama project, teknologi, atau tahun..."
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pr-11 pl-10 text-sm text-[var(--text)] placeholder:text-[var(--muted)]/75"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Hapus pencarian"
                className="absolute top-1/2 right-1.5 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
              >
                <FaIcon icon="fa-solid fa-xmark" />
              </button>
            ) : null}
          </div>

          {knownCategories.length > 0 ? (
            <div role="group" aria-label="Filter kategori project" className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={selectedCategory === ""}
                onClick={() => setSelectedCategory("")}
                className={
                  selectedCategory === ""
                    ? "tactile-btn tactile-btn-accent min-h-[44px] px-4 py-2 text-xs"
                    : "tactile-btn min-h-[44px] px-4 py-2 text-xs"
                }
              >
                Semua
              </button>
              {knownCategories.map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedCategory(active ? "" : category)}
                    className={
                      active
                        ? "tactile-btn tactile-btn-accent min-h-[44px] px-4 py-2 text-xs"
                        : "tactile-btn min-h-[44px] px-4 py-2 text-xs"
                    }
                  >
                    {category}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </section>

      {isLoading ? (
        <ProjectsSkeleton />
      ) : isError ? (
        <RouteStatusCard
          icon="fa-solid fa-triangle-exclamation"
          title="Gagal memuat daftar project"
          message={error instanceof Error ? error.message : "Terjadi gangguan koneksi ke server."}
          onRetry={() => void refetch()}
        />
      ) : filteredProjects.length === 0 ? (
        <section className="bento-tile p-10 text-center">
          <FaIcon icon="fa-solid fa-folder-open" className="text-3xl text-[var(--accent-text)]" />
          <h2 className="mt-3 font-display text-xl font-bold text-[var(--text)]">
            {hasActiveFilter
              ? "Tidak ada project yang cocok dengan filter saat ini"
              : "Belum ada project yang dipublikasikan"}
          </h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            {hasActiveFilter
              ? "Coba kata kunci teknologi lain atau kembalikan semua kategori."
              : "Tambahkan project melalui Dashboard CMS untuk menampilkannya di sini."}
          </p>
          {hasActiveFilter ? (
            <button type="button" onClick={resetFilters} className="tactile-btn tactile-btn-accent mt-5">
              <FaIcon icon="fa-solid fa-rotate" />
              <span>Reset Filter</span>
            </button>
          ) : null}
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredProjects.map((project) => {
            const safeLive = isSafeUrl(project.liveUrl) ? project.liveUrl : null;
            const safeRepo = isSafeUrl(project.repoUrl) ? project.repoUrl : null;
            const extraStack = project.stack.length > 5 ? project.stack.length - 5 : 0;

            return (
              <article
                key={project.id}
                onMouseMove={handleTilePointerMove}
                className="bento-tile flex h-full flex-col overflow-hidden"
              >
                <Link
                  to="/projects/$slug"
                  params={{ slug: project.slug }}
                  aria-label={`Buka detail ${project.title}`}
                  className="block h-[200px] overflow-hidden border-b border-[var(--border)] bg-[var(--surface-2)]"
                >
                  <CobaltMediaTile
                    src={project.coverImageUrl}
                    alt={project.title}
                    icon="fa-solid fa-layer-group"
                    badge={project.year}
                    title={project.category}
                    subtitle={project.stack.slice(0, 3).join(" • ")}
                    imgClassName="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                    fallbackClassName="h-full w-full p-5"
                  />
                </Link>

                <div className="flex flex-1 flex-col justify-between gap-5 p-6">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--accent-text)]">
                      <span>
                        {project.category} • {project.year}
                      </span>
                      {project.isFeatured ? (
                        <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-[11px]">
                          Unggulan
                        </span>
                      ) : null}
                    </div>

                    <h2 className="mt-2 font-display text-xl font-bold text-[var(--text)]">
                      <Link
                        to="/projects/$slug"
                        params={{ slug: project.slug }}
                        className="transition-colors hover:text-[var(--accent-text)]"
                      >
                        {project.title}
                      </Link>
                    </h2>

                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[var(--muted)]">
                      {project.summary}
                    </p>
                  </div>

                  <div>
                    {project.stack.length > 0 ? (
                      <div className="mb-4 flex flex-wrap gap-1.5">
                        {project.stack.slice(0, 5).map((tech) => (
                          <span
                            key={tech}
                            className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-xs text-[var(--muted)]"
                          >
                            {tech}
                          </span>
                        ))}
                        {extraStack > 0 ? (
                          <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-xs text-[var(--muted)]">
                            +{extraStack}
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    <div className="flex flex-wrap gap-2">
                      <Link
                        to="/projects/$slug"
                        params={{ slug: project.slug }}
                        className="tactile-btn tactile-btn-accent"
                      >
                        <FaIcon icon="fa-solid fa-arrow-right" />
                        <span>Detail Project</span>
                      </Link>
                      {safeLive ? (
                        <a
                          href={safeLive}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="tactile-btn"
                        >
                          <FaIcon icon="fa-solid fa-arrow-up-right-from-square" />
                          <span>Demo</span>
                        </a>
                      ) : null}
                      {safeRepo ? (
                        <a
                          href={safeRepo}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`GitHub ${project.title}`}
                          className="tactile-icon-btn"
                        >
                          <FaIcon icon="fa-brands fa-github" />
                        </a>
                      ) : null}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </PublicPageShell>
  );
}
