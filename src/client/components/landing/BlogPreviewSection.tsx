import { Link } from "@tanstack/react-router";
import type { BlogPostDto } from "../../lib/api";
import { FaIcon } from "../../lib/icons";
import { formatIdDate, handleTilePointerMove } from "./bento-shared";

export interface BlogPreviewSectionProps {
  posts: BlogPostDto[];
}

export function BlogPreviewSection({ posts }: BlogPreviewSectionProps) {
  const latest = posts.slice(0, 3);

  return (
    <section id="blog" className="py-16">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-[clamp(1.85rem,3.6vw,2.85rem)] font-bold text-[var(--text)]">
            Blog Terbaru
          </h2>
          <p className="mt-2 max-w-[54ch] text-base text-[var(--muted)]">
            Catatan teknis seputar frontend engineering, arsitektur web, dan performa aplikasi.
          </p>
        </div>

        <Link to="/blog" className="tactile-btn">
          <FaIcon icon="fa-solid fa-magnifying-glass" className="text-[var(--accent-text)]" />
          <span>Semua Artikel</span>
        </Link>
      </div>

      {latest.length === 0 ? (
        <div className="bento-tile p-8 text-center text-sm text-[var(--muted)]">
          Belum ada artikel yang diterbitkan saat ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {latest.map((post) => {
            const formattedDate = formatIdDate(post.publishedAt ?? post.createdAt);
            const comments = post.commentCount ?? 0;

            return (
              <Link
                key={post.id}
                to="/blog/$slug"
                params={{ slug: post.slug }}
                onMouseMove={handleTilePointerMove}
                className="bento-tile group flex h-full flex-col justify-between gap-4 p-6 transition-transform duration-200 hover:-translate-y-1"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--accent-text)]">
                    {formattedDate ? <span>{formattedDate}</span> : null}
                    {formattedDate ? <span aria-hidden="true">•</span> : null}
                    <span className="inline-flex items-center gap-1.5">
                      <FaIcon icon="fa-regular fa-comments" />
                      <span>{comments} komentar</span>
                    </span>
                  </div>

                  <h3 className="mt-2.5 font-display text-lg font-bold leading-snug text-[var(--text)] transition-colors group-hover:text-[var(--accent-text)]">
                    {post.title}
                  </h3>

                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[var(--muted)]">
                    {post.excerpt}
                  </p>
                </div>

                {post.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {post.tags.slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-xs text-[var(--muted)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                ) : null}
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
