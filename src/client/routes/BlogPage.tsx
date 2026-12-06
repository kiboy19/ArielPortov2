import { useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  CobaltMediaTile,
  PublicPageShell,
  RouteStatusCard,
  estimateReadingTime,
  formatIdDate,
  handleTilePointerMove,
  isSafeMediaUrl,
  mergeDistinctValues,
  useDebouncedValue,
} from "../components/landing/bento-shared";
import { apiFetch, type BlogListDto } from "../lib/api";
import { FaIcon } from "../lib/icons";
import { usePageSeo } from "../lib/seo";

export interface BlogPageProps {
  onOpenCv?: () => void;
}

function BlogSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat artikel blog" className="grid grid-cols-1 gap-5 md:grid-cols-2">
      {[1, 2, 3, 4].map((item) => (
        <div key={item} className="bento-tile space-y-3 p-6">
          <div className="h-3.5 w-44 animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
          <div className="h-6 w-4/5 animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
          <div className="h-14 w-full animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

/** Public Blog Index (/blog) with debounced query search, tag filtering, and empty search recovery. */
export function BlogPage({ onOpenCv }: BlogPageProps) {
  usePageSeo({
    title: "Blog & Catatan Teknis — Ariel Septiadi",
    description:
      "Pembahasan mendalam mengenai arsitektur frontend, animasi performa tinggi, autentikasi aman, dan praktik pengembangan web.",
    canonicalPath: "/blog",
    ogType: "website",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Blog",
      name: "Blog & Catatan Teknis — Ariel Septiadi",
      inLanguage: "id-ID",
    },
  });

  const [search, setSearch] = useState("");
  const [selectedTag, setSelectedTag] = useState("");
  const [knownTags, setKnownTags] = useState<string[]>([]);
  const debouncedSearch = useDebouncedValue(search.trim(), 250);

  const queryPath = useMemo(() => {
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("q", debouncedSearch);
    if (selectedTag) params.set("tag", selectedTag);
    const qs = params.toString();
    return qs ? `/api/blog?${qs}` : "/api/blog";
  }, [debouncedSearch, selectedTag]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["blog", { q: debouncedSearch, tag: selectedTag }],
    queryFn: () => apiFetch<BlogListDto>(queryPath),
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    const list = data?.posts;
    if (!Array.isArray(list)) return;
    setKnownTags((prev) => mergeDistinctValues(prev, list.flatMap((post) => post.tags)));
  }, [data]);

  const filteredPosts = useMemo(() => {
    const rows = data?.posts ?? [];
    const q = search.trim().toLowerCase();
    const tagLower = selectedTag.toLowerCase();

    return rows.filter((post) => {
      if (tagLower && !post.tags.some((t) => t.toLowerCase() === tagLower)) {
        return false;
      }
      if (!q) return true;
      return [post.title, post.excerpt, post.contentMd, ...post.tags].some((field) =>
        (field ?? "").toLowerCase().includes(q)
      );
    });
  }, [data, search, selectedTag]);

  const hasActiveFilter = search.trim().length > 0 || selectedTag.length > 0;
  const resetFilters = () => {
    setSearch("");
    setSelectedTag("");
  };

  return (
    <PublicPageShell onOpenCv={onOpenCv}>
      <section className="bento-tile mb-8 p-6 sm:p-8" onMouseMove={handleTilePointerMove}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-2 text-xs font-bold tracking-wide text-[var(--accent-text)]">
              <FaIcon icon="fa-solid fa-book-open" />
              <span>CATATAN REKAYASA</span>
            </span>
            <h1 className="mt-2 font-display text-[clamp(2rem,4vw,3rem)] font-bold text-[var(--text)]">
              Blog &amp; Catatan Teknis
            </h1>
            <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-[var(--muted)] sm:text-base">
              Pembahasan mendalam mengenai arsitektur frontend, animasi performa tinggi, autentikasi aman, dan praktik pengembangan web.
            </p>
          </div>
          <Link to="/" className="tactile-btn shrink-0">
            <FaIcon icon="fa-solid fa-arrow-left" />
            <span>Beranda</span>
          </Link>
        </div>

        <div className="mt-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[260px] flex-1 max-w-md">
              <label htmlFor="blog-search" className="sr-only">
                Cari artikel
              </label>
              <FaIcon
                icon="fa-solid fa-magnifying-glass"
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm text-[var(--muted)]"
              />
              <input
                id="blog-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari judul, topik, atau kata kunci..."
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

            {hasActiveFilter ? (
              <button type="button" onClick={resetFilters} className="tactile-btn">
                <FaIcon icon="fa-solid fa-rotate" />
                <span>Reset Filter</span>
              </button>
            ) : null}
          </div>

          {knownTags.length > 0 ? (
            <div role="group" aria-label="Filter topik artikel" className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={selectedTag === ""}
                onClick={() => setSelectedTag("")}
                className={
                  selectedTag === ""
                    ? "tactile-btn tactile-btn-accent min-h-[44px] px-4 py-2 text-xs"
                    : "tactile-btn min-h-[44px] px-4 py-2 text-xs"
                }
              >
                Semua Topik
              </button>
              {knownTags.map((tag) => {
                const active = selectedTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedTag(active ? "" : tag)}
                    className={
                      active
                        ? "tactile-btn tactile-btn-accent min-h-[44px] px-4 py-2 text-xs"
                        : "tactile-btn min-h-[44px] px-4 py-2 text-xs"
                    }
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </section>

      {isLoading ? (
        <BlogSkeleton />
      ) : isError ? (
        <RouteStatusCard
          icon="fa-solid fa-triangle-exclamation"
          title="Gagal memuat daftar artikel"
          message={error instanceof Error ? error.message : "Terjadi gangguan koneksi ke server."}
          onRetry={() => void refetch()}
        />
      ) : filteredPosts.length === 0 ? (
        <section className="bento-tile p-10 text-center">
          <FaIcon icon="fa-solid fa-magnifying-glass" className="text-3xl text-[var(--accent-text)]" />
          <h2 className="mt-3 font-display text-xl font-bold text-[var(--text)]">
            {hasActiveFilter
              ? "Tidak ada artikel yang cocok dengan pencarian Anda"
              : "Belum ada artikel yang diterbitkan"}
          </h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            {hasActiveFilter
              ? "Ubah kata kunci pencarian atau pilih ulang topik yang tersedia."
              : "Artikel baru akan tampil di halaman ini setelah diterbitkan."}
          </p>
          {hasActiveFilter ? (
            <button type="button" onClick={resetFilters} className="tactile-btn tactile-btn-accent mt-5">
              <FaIcon icon="fa-solid fa-rotate" />
              <span>Reset Pencarian</span>
            </button>
          ) : null}
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredPosts.map((post) => {
            const formattedDate = formatIdDate(post.publishedAt ?? post.createdAt);
            const readingMinutes = estimateReadingTime(post.contentMd || post.excerpt);
            const comments = post.commentCount ?? 0;
            const hasCover = isSafeMediaUrl(post.coverImageUrl);

            return (
              <article
                key={post.id}
                onMouseMove={handleTilePointerMove}
                className="bento-tile flex h-full flex-col overflow-hidden"
              >
                {hasCover ? (
                  <Link
                    to="/blog/$slug"
                    params={{ slug: post.slug }}
                    aria-label={`Baca ${post.title}`}
                    className="block h-[200px] overflow-hidden border-b border-[var(--border)] bg-[var(--surface-2)]"
                  >
                    <CobaltMediaTile
                      src={post.coverImageUrl}
                      alt={post.title}
                      icon="fa-solid fa-book-open"
                      title={post.title}
                      badge={formattedDate || undefined}
                      imgClassName="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                    />
                  </Link>
                ) : null}

                <Link
                  to="/blog/$slug"
                  params={{ slug: post.slug }}
                  className="group flex flex-1 flex-col justify-between gap-5 p-6"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-semibold text-[var(--accent-text)]">
                      {formattedDate ? (
                        <span className="inline-flex items-center gap-1.5">
                          <FaIcon icon="fa-regular fa-calendar" />
                          <span>{formattedDate}</span>
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1.5">
                        <FaIcon icon="fa-regular fa-clock" />
                        <span>{readingMinutes} menit baca</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <FaIcon icon="fa-regular fa-comments" />
                        <span>{comments} komentar</span>
                      </span>
                    </div>

                    <h2 className="mt-3 font-display text-xl font-bold leading-snug text-[var(--text)] transition-colors group-hover:text-[var(--accent-text)]">
                      {post.title}
                    </h2>

                    <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[var(--muted)]">
                      {post.excerpt}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {post.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {post.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-xs text-[var(--muted)]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span />
                    )}

                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)]">
                      <span>Baca Artikel</span>
                      <FaIcon icon="fa-solid fa-arrow-right" />
                    </span>
                  </div>
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </PublicPageShell>
  );
}
