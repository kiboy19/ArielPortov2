import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { MarkdownView } from "../components/MarkdownView";
import {
  CobaltMediaTile,
  PublicPageShell,
  RouteStatusCard,
  estimateReadingTime,
  formatIdDate,
  handleTilePointerMove,
  isSafeMediaUrl,
} from "../components/landing/bento-shared";
import { ApiError, apiFetch, type BlogCommentDto, type BlogDetailDto } from "../lib/api";
import { FaIcon } from "../lib/icons";
import { usePageSeo } from "../lib/seo";

export interface BlogDetailPageProps {
  slug: string;
  onOpenCv?: () => void;
}

interface CommentFormValues {
  guestName: string;
  guestEmail: string;
  content: string;
  website_hp: string;
}

type CommentFieldErrors = Partial<Record<"guestName" | "guestEmail" | "content", string>>;

const INITIAL_COMMENT_FORM: CommentFormValues = {
  guestName: "",
  guestEmail: "",
  content: "",
  website_hp: "",
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateCommentForm(values: CommentFormValues): CommentFieldErrors {
  const errors: CommentFieldErrors = {};
  const trimmedName = values.guestName.trim();
  const trimmedEmail = values.guestEmail.trim();
  const trimmedContent = values.content.trim();

  if (!trimmedName) {
    errors.guestName = "Nama wajib diisi.";
  } else if (trimmedName.length > 80) {
    errors.guestName = "Nama maksimal 80 karakter.";
  }

  if (trimmedEmail && !EMAIL_PATTERN.test(trimmedEmail)) {
    errors.guestEmail = "Format email tidak valid.";
  }

  if (!trimmedContent) {
    errors.content = "Komentar wajib diisi.";
  } else if (trimmedContent.length > 2000) {
    errors.content = "Komentar maksimal 2000 karakter.";
  }

  return errors;
}

function BlogDetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat artikel" className="space-y-6">
      <div className="h-11 w-40 animate-pulse rounded-xl bg-[var(--surface-2)] motion-reduce:animate-none" />
      <div className="bento-tile p-8">
        <div className="h-4 w-56 animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
        <div className="mt-4 h-10 w-4/5 animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
        <div className="mt-4 h-20 w-full animate-pulse rounded bg-[var(--surface-2)] motion-reduce:animate-none" />
      </div>
      <div className="bento-tile h-[320px] animate-pulse bg-[var(--surface-2)] motion-reduce:animate-none" />
    </div>
  );
}

/** Dedicated Blog Detail (/blog/:slug) with sanitized Markdown body and guest comment submission. */
export function BlogDetailPage({ slug, onOpenCv }: BlogDetailPageProps) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<CommentFormValues>(INITIAL_COMMENT_FORM);
  const [fieldErrors, setFieldErrors] = useState<CommentFieldErrors>({});
  const [sentSuccess, setSentSuccess] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["blog", "detail", slug],
    queryFn: () => apiFetch<BlogDetailDto>(`/api/blog/${encodeURIComponent(slug)}`),
    enabled: Boolean(slug),
  });

  const commentMutation = useMutation({
    mutationFn: (payload: CommentFormValues) =>
      apiFetch<{ comment: BlogCommentDto }>(`/api/blog/${encodeURIComponent(slug)}/comments`, {
        method: "POST",
        body: JSON.stringify({
          guestName: payload.guestName.trim(),
          guestEmail: payload.guestEmail.trim(),
          content: payload.content.trim(),
          website_hp: payload.website_hp,
        }),
      }),
    onSuccess: async () => {
      setValues(INITIAL_COMMENT_FORM);
      setFieldErrors({});
      setSentSuccess(true);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["blog", "detail", slug] }),
        queryClient.invalidateQueries({ queryKey: ["blog"] }),
        queryClient.invalidateQueries({ queryKey: ["portfolio"] }),
      ]);
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSentSuccess(false);

    const errors = validateCommentForm(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    commentMutation.mutate(values);
  };

  const updateField = (field: keyof CommentFormValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (field !== "website_hp" && fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (sentSuccess) setSentSuccess(false);
  };

  const isNotFound = error instanceof ApiError && error.status === 404;
  const serverError =
    commentMutation.error instanceof ApiError
      ? commentMutation.error.message
      : commentMutation.isError
        ? "Gagal mengirim komentar. Silakan coba lagi."
        : null;

  const post = data?.post ?? null;
  const comments = data?.comments ?? [];

  usePageSeo({
    title: isNotFound
      ? "Artikel Tidak Ditemukan — Ariel Septiadi"
      : post
        ? `${post.title} — Blog | Ariel Septiadi`
        : "Artikel Blog — Ariel Septiadi",
    description: isNotFound
      ? "Artikel yang Anda cari belum diterbitkan atau sudah dipindahkan."
      : post?.excerpt || "Catatan teknis dan artikel pengembangan web modern.",
    canonicalPath: `/blog/${slug}`,
    robots: isNotFound ? "noindex, nofollow" : "index, follow",
    ogType: post ? "article" : "website",
    ogImage: post?.coverImageUrl,
    jsonLd: post
      ? {
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: post.title,
          description: post.excerpt,
          inLanguage: "id-ID",
          ...(post.tags.length > 0 ? { keywords: post.tags.join(", ") } : {}),
          ...(post.publishedAt ? { datePublished: new Date(post.publishedAt).toISOString() } : {}),
        }
      : null,
  });

  return (
    <PublicPageShell onOpenCv={onOpenCv}>
      {isLoading ? (
        <BlogDetailSkeleton />
      ) : isNotFound ? (
        <RouteStatusCard
          icon="fa-solid fa-book-open"
          title="Artikel tidak ditemukan"
          message="Artikel yang Anda cari belum diterbitkan atau sudah dipindahkan."
          backTo="/blog"
          backLabel="Kembali ke Blog"
        />
      ) : isError || !post ? (
        <RouteStatusCard
          icon="fa-solid fa-triangle-exclamation"
          title="Gagal memuat artikel"
          message={error instanceof Error ? error.message : "Terjadi gangguan koneksi ke server."}
          backTo="/blog"
          backLabel="Kembali ke Blog"
          onRetry={() => void refetch()}
        />
      ) : (
        <article className="space-y-6">
          <div>
            <Link to="/blog" className="tactile-btn">
              <FaIcon icon="fa-solid fa-arrow-left" />
              <span>Kembali ke Blog</span>
            </Link>
          </div>

          <header className="bento-tile p-6 sm:p-8" onMouseMove={handleTilePointerMove}>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-[var(--accent-text)]">
              {formatIdDate(post.publishedAt ?? post.createdAt) ? (
                <span className="inline-flex items-center gap-1.5">
                  <FaIcon icon="fa-regular fa-calendar" />
                  <span>{formatIdDate(post.publishedAt ?? post.createdAt)}</span>
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5">
                <FaIcon icon="fa-regular fa-clock" />
                <span>{estimateReadingTime(post.contentMd || post.excerpt)} menit baca</span>
              </span>
              <a href="#comments" className="inline-flex items-center gap-1.5 hover:underline">
                <FaIcon icon="fa-regular fa-comments" />
                <span>{comments.length} komentar</span>
              </a>
            </div>

            <h1 className="mt-4 font-display text-[clamp(1.9rem,4vw,3rem)] font-bold text-[var(--text)]">
              {post.title}
            </h1>

            <p className="mt-3 max-w-[68ch] text-base leading-relaxed text-[var(--muted)] sm:text-lg">
              {post.excerpt}
            </p>

            {post.tags.length > 0 ? (
              <div className="mt-5 flex flex-wrap gap-2">
                {post.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1 text-xs font-medium text-[var(--text)]"
                  >
                    <FaIcon icon="fa-solid fa-tags" className="text-[10px] text-[var(--accent-text)]" />
                    <span>{tag}</span>
                  </span>
                ))}
              </div>
            ) : null}
          </header>

          {isSafeMediaUrl(post.coverImageUrl) ? (
            <div className="bento-tile overflow-hidden bg-[var(--surface-2)]">
              <div className="h-[240px] sm:h-[360px]">
                <CobaltMediaTile
                  src={post.coverImageUrl}
                  alt={post.title}
                  icon="fa-solid fa-book-open"
                  title={post.title}
                  loading="eager"
                  imgClassName="h-full w-full object-cover"
                  fallbackClassName="h-full w-full p-8"
                />
              </div>
            </div>
          ) : null}

          <section className="bento-tile p-6 sm:p-9" aria-label="Isi artikel">
            <div className="mx-auto max-w-[75ch]">
              <MarkdownView content={post.contentMd} />
            </div>
          </section>

          <section id="comments" className="bento-tile p-6 sm:p-8" aria-labelledby="comments-heading">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-4">
              <h2 id="comments-heading" className="font-display text-xl font-bold text-[var(--text)] sm:text-2xl">
                Diskusi &amp; Komentar ({comments.length})
              </h2>
              <span className="text-xs text-[var(--muted)]">
                Komentar tamu tampil langsung sebagai teks aman
              </span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="space-y-4">
                {comments.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-6 text-sm text-[var(--muted)]">
                    Belum ada komentar pada artikel ini. Jadilah yang pertama meninggalkan tanggapan.
                  </div>
                ) : (
                  comments.map((comment) => (
                    <article
                      key={comment.id}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="font-display text-sm font-bold text-[var(--text)]">
                          {comment.guestName}
                        </strong>
                        <span className="text-xs text-[var(--muted)]">
                          {formatIdDate(comment.createdAt)}
                        </span>
                      </div>
                      <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-[var(--text)]/90">
                        {comment.content}
                      </p>
                    </article>
                  ))
                )}
              </div>

              <form
                noValidate
                onSubmit={handleSubmit}
                className="h-fit space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--bg)]/50 p-5 sm:p-6"
              >
                <h3 className="font-display text-lg font-bold text-[var(--text)]">
                  Tulis Komentar
                </h3>

                {/* Honeypot field hidden from human visitors */}
                <div aria-hidden="true" className="sr-only">
                  <label htmlFor="comment-website-hp">Website</label>
                  <input
                    id="comment-website-hp"
                    name="website_hp"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={values.website_hp}
                    onChange={(event) => updateField("website_hp", event.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="comment-name" className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
                    Nama
                  </label>
                  <input
                    id="comment-name"
                    type="text"
                    required
                    value={values.guestName}
                    onChange={(event) => updateField("guestName", event.target.value)}
                    aria-invalid={Boolean(fieldErrors.guestName)}
                    aria-describedby={fieldErrors.guestName ? "comment-name-err" : undefined}
                    placeholder="Nama Anda"
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)]/70"
                  />
                  {fieldErrors.guestName ? (
                    <p
                      id="comment-name-err"
                      className="mt-1 text-xs text-red-400 [[data-theme=light]_&]:text-red-700"
                    >
                      {fieldErrors.guestName}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="comment-email" className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
                    Email (opsional, tidak ditampilkan publik)
                  </label>
                  <input
                    id="comment-email"
                    type="email"
                    value={values.guestEmail}
                    onChange={(event) => updateField("guestEmail", event.target.value)}
                    aria-invalid={Boolean(fieldErrors.guestEmail)}
                    aria-describedby={fieldErrors.guestEmail ? "comment-email-err" : undefined}
                    placeholder="nama@domain.com"
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)]/70"
                  />
                  {fieldErrors.guestEmail ? (
                    <p
                      id="comment-email-err"
                      className="mt-1 text-xs text-red-400 [[data-theme=light]_&]:text-red-700"
                    >
                      {fieldErrors.guestEmail}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="comment-content" className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
                    Komentar
                  </label>
                  <textarea
                    id="comment-content"
                    rows={4}
                    required
                    value={values.content}
                    onChange={(event) => updateField("content", event.target.value)}
                    aria-invalid={Boolean(fieldErrors.content)}
                    aria-describedby={fieldErrors.content ? "comment-content-err" : undefined}
                    placeholder="Bagikan tanggapan atau pertanyaan Anda..."
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)]/70"
                  />
                  {fieldErrors.content ? (
                    <p
                      id="comment-content-err"
                      className="mt-1 text-xs text-red-400 [[data-theme=light]_&]:text-red-700"
                    >
                      {fieldErrors.content}
                    </p>
                  ) : null}
                </div>

                {serverError ? (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-400 [[data-theme=light]_&]:text-red-700"
                  >
                    <FaIcon icon="fa-solid fa-triangle-exclamation" />
                    <span>{serverError}</span>
                  </div>
                ) : null}

                {sentSuccess ? (
                  <div
                    role="status"
                    className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-400 [[data-theme=light]_&]:text-emerald-700"
                  >
                    <FaIcon icon="fa-solid fa-check" />
                    <span>Komentar berhasil dikirim dan ditampilkan.</span>
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={commentMutation.isPending}
                  className="tactile-btn tactile-btn-accent w-full disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <FaIcon
                    icon={commentMutation.isPending ? "fa-solid fa-spinner" : "fa-solid fa-paper-plane"}
                    spin={commentMutation.isPending}
                  />
                  <span>{commentMutation.isPending ? "Mengirim..." : "Kirim Komentar"}</span>
                </button>
              </form>
            </div>
          </section>
        </article>
      )}
    </PublicPageShell>
  );
}
