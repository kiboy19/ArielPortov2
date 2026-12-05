import { useMemo, useState, type FormEvent } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MarkdownView } from "../../components/MarkdownView";
import { ImageUploadField } from "../../components/dashboard/ImageUploadField";
import {
  AdminBanner,
  AdminErrorCard,
  AdminLoadingSkeleton,
  AdminPageHeader,
  DASHBOARD_INPUT_CLASS,
  DASHBOARD_TEXTAREA_CLASS,
  DeleteConfirmButton,
  FieldError,
  getErrorMessage,
  invalidateCmsCaches,
  parseCommaList,
  useUnauthorizedRedirect,
  validateOptionalSlug,
} from "../../components/dashboard/dashboard-shared";
import { formatIdDate, useDebouncedValue } from "../../components/landing/bento-shared";
import { apiFetch, type BlogPostDto } from "../../lib/api";
import { FaIcon } from "../../lib/icons";

type StatusFilter = "" | "published" | "draft";
type EditorMode = "split" | "editor" | "preview";

interface BlogFormValues {
  title: string;
  slug: string;
  excerpt: string;
  contentMd: string;
  coverImageUrl: string;
  tagsText: string;
  status: "draft" | "published";
}

type BlogErrors = Partial<Record<"title" | "slug" | "excerpt" | "contentMd", string>>;

const EMPTY_BLOG_FORM: BlogFormValues = {
  title: "",
  slug: "",
  excerpt: "",
  contentMd: "",
  coverImageUrl: "",
  tagsText: "",
  status: "draft",
};

function postToForm(post: BlogPostDto): BlogFormValues {
  return {
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    contentMd: post.contentMd,
    coverImageUrl: post.coverImageUrl ?? "",
    tagsText: post.tags.join(", "),
    status: post.status,
  };
}

function validateBlog(values: BlogFormValues): BlogErrors {
  const errors: BlogErrors = {};
  if (!values.title.trim()) errors.title = "Judul artikel wajib diisi.";
  const slugErr = validateOptionalSlug(values.slug);
  if (slugErr) errors.slug = slugErr;
  if (!values.excerpt.trim()) errors.excerpt = "Ringkasan artikel wajib diisi.";
  if (!values.contentMd.trim()) errors.contentMd = "Konten Markdown wajib diisi.";
  return errors;
}

/** CMS module (/dashboard/blog) with search, status filter, and live Markdown editor/preview. */
export function BlogAdminPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("");
  const [panelOpen, setPanelOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<BlogFormValues>(EMPTY_BLOG_FORM);
  const [errors, setErrors] = useState<BlogErrors>({});
  const [editorMode, setEditorMode] = useState<EditorMode>("split");
  const [feedback, setFeedback] = useState<{ variant: "success" | "error"; message: string } | null>(
    null
  );

  const debouncedSearch = useDebouncedValue(search.trim(), 200);

  const queryPath = useMemo(() => {
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("q", debouncedSearch);
    if (statusFilter) params.set("status", statusFilter);
    const qs = params.toString();
    return qs ? `/api/admin/blog?${qs}` : "/api/admin/blog";
  }, [debouncedSearch, statusFilter]);

  const blogQuery = useQuery({
    queryKey: ["admin", "blog", { q: debouncedSearch, status: statusFilter }],
    queryFn: () => apiFetch<{ posts: BlogPostDto[] }>(queryPath),
    placeholderData: keepPreviousData,
  });

  useUnauthorizedRedirect(blogQuery.error);

  const saveMutation = useMutation({
    mutationFn: (vars: { id: number | null; values: BlogFormValues }) => {
      const payload = {
        title: vars.values.title.trim(),
        slug: vars.values.slug.trim(),
        excerpt: vars.values.excerpt.trim(),
        contentMd: vars.values.contentMd.trim(),
        coverImageUrl: vars.values.coverImageUrl.trim(),
        tags: parseCommaList(vars.values.tagsText),
        status: vars.values.status,
      };
      return vars.id === null
        ? apiFetch<{ post: BlogPostDto }>("/api/admin/blog", {
            method: "POST",
            body: JSON.stringify(payload),
          })
        : apiFetch<{ post: BlogPostDto }>(`/api/admin/blog/${vars.id}`, {
            method: "PUT",
            body: JSON.stringify(payload),
          });
    },
    onSuccess: async () => {
      setPanelOpen(false);
      setEditingId(null);
      setForm(EMPTY_BLOG_FORM);
      setErrors({});
      setFeedback({
        variant: "success",
        message: editingId ? "Artikel berhasil diperbarui." : "Artikel baru berhasil disimpan.",
      });
      await invalidateCmsCaches(queryClient, [["admin", "blog"]], [["blog"]]);
    },
    onError: (err) => {
      setFeedback({ variant: "error", message: getErrorMessage(err, "Gagal menyimpan artikel.") });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch<{ ok: boolean }>(`/api/admin/blog/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      setFeedback({ variant: "success", message: "Artikel berhasil dihapus." });
      await invalidateCmsCaches(queryClient, [["admin", "blog"]], [["blog"]]);
    },
    onError: (err) => {
      setFeedback({ variant: "error", message: getErrorMessage(err, "Gagal menghapus artikel.") });
    },
  });

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_BLOG_FORM);
    setErrors({});
    setEditorMode("split");
    setPanelOpen(true);
    setFeedback(null);
  }

  function openEdit(post: BlogPostDto) {
    setEditingId(post.id);
    setForm(postToForm(post));
    setErrors({});
    setEditorMode("split");
    setPanelOpen(true);
    setFeedback(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    const nextErrors = validateBlog(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    saveMutation.mutate({ id: editingId, values: form });
  }

  const posts = blogQuery.data?.posts ?? [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Kelola Blog"
        description="Tulis artikel Markdown dengan pratinjau langsung, kelola tag, dan atur status publikasi."
        action={
          <button type="button" onClick={openCreate} className="tactile-btn tactile-btn-accent">
            <FaIcon icon="fa-solid fa-plus" />
            <span>Tulis Artikel</span>
          </button>
        }
      />

      {feedback ? (
        <AdminBanner
          variant={feedback.variant}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      ) : null}

      {panelOpen ? (
        <form onSubmit={handleSubmit} noValidate className="bento-tile space-y-5 p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
            <h2 className="font-display text-xl font-bold text-[var(--text)]">
              {editingId ? "Edit Artikel" : "Tulis Artikel Baru"}
            </h2>
            <button type="button" onClick={() => setPanelOpen(false)} className="tactile-btn">
              <FaIcon icon="fa-solid fa-xmark" />
              <span>Tutup</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="blog-title" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Judul Artikel
              </label>
              <input
                id="blog-title"
                type="text"
                value={form.title}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, title: e.target.value }));
                  setErrors((prev) => ({ ...prev, title: undefined }));
                }}
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? "blog-title-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="blog-title-err" message={errors.title} />
            </div>

            <div>
              <label htmlFor="blog-slug" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Slug URL (opsional)
              </label>
              <input
                id="blog-slug"
                type="text"
                value={form.slug}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, slug: e.target.value }));
                  setErrors((prev) => ({ ...prev, slug: undefined }));
                }}
                placeholder="Otomatis dari judul jika dikosongkan"
                aria-invalid={Boolean(errors.slug)}
                aria-describedby={errors.slug ? "blog-slug-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="blog-slug-err" message={errors.slug} />
            </div>

            <div>
              <label htmlFor="blog-tags" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Tag (pisahkan koma)
              </label>
              <input
                id="blog-tags"
                type="text"
                value={form.tagsText}
                onChange={(e) => setForm((prev) => ({ ...prev, tagsText: e.target.value }))}
                placeholder="React, TypeScript, Auth"
                className={DASHBOARD_INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="blog-status" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Status Publikasi
              </label>
              <select
                id="blog-status"
                value={form.status}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, status: e.target.value as "draft" | "published" }))
                }
                className={DASHBOARD_INPUT_CLASS}
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="blog-excerpt" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
              Ringkasan (Excerpt)
            </label>
            <textarea
              id="blog-excerpt"
              rows={2}
              value={form.excerpt}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, excerpt: e.target.value }));
                setErrors((prev) => ({ ...prev, excerpt: undefined }));
              }}
              aria-invalid={Boolean(errors.excerpt)}
              aria-describedby={errors.excerpt ? "blog-excerpt-err" : undefined}
              className={DASHBOARD_TEXTAREA_CLASS}
            />
            <FieldError id="blog-excerpt-err" message={errors.excerpt} />
          </div>

          <ImageUploadField
            id="blog-cover"
            label="Cover Artikel"
            value={form.coverImageUrl}
            onChange={(url) => setForm((prev) => ({ ...prev, coverImageUrl: url }))}
          />

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="blog-content-md" className="text-sm font-medium text-[var(--text)]">
                Konten Markdown
              </label>
              <div
                role="group"
                aria-label="Mode tampilan editor Markdown"
                className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-1"
              >
                {(
                  [
                    { key: "split", label: "Split" },
                    { key: "editor", label: "Editor" },
                    { key: "preview", label: "Preview" },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.key}
                    type="button"
                    aria-pressed={editorMode === mode.key}
                    onClick={() => setEditorMode(mode.key)}
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                      editorMode === mode.key
                        ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "text-[var(--muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`grid gap-4 ${
                editorMode === "split" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"
              }`}
            >
              {editorMode !== "preview" ? (
                <div>
                  <textarea
                    id="blog-content-md"
                    rows={12}
                    value={form.contentMd}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, contentMd: e.target.value }));
                      setErrors((prev) => ({ ...prev, contentMd: undefined }));
                    }}
                    aria-invalid={Boolean(errors.contentMd)}
                    aria-describedby={errors.contentMd ? "blog-md-err" : undefined}
                    placeholder="## Subjudul Artikel&#10;&#10;Tulis isi artikel dalam Markdown..."
                    className={`${DASHBOARD_TEXTAREA_CLASS} min-h-[280px] font-mono text-xs leading-relaxed`}
                  />
                  <FieldError id="blog-md-err" message={errors.contentMd} />
                </div>
              ) : null}

              {editorMode !== "editor" ? (
                <section
                  aria-label="Pratinjau langsung Markdown"
                  className="min-h-[280px] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5"
                >
                  <p className="mb-3 border-b border-[var(--border)] pb-2 text-xs font-semibold text-[var(--muted)]">
                    Pratinjau Langsung
                  </p>
                  <MarkdownView content={form.contentMd || "_Pratinjau Markdown akan tampil di sini._"} />
                </section>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setPanelOpen(false)} className="tactile-btn">
              <span>Batal</span>
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="tactile-btn tactile-btn-accent disabled:opacity-60"
            >
              <FaIcon
                icon={saveMutation.isPending ? "fa-solid fa-spinner" : "fa-solid fa-check"}
                spin={saveMutation.isPending}
              />
              <span>{saveMutation.isPending ? "Menyimpan..." : "Simpan Artikel"}</span>
            </button>
          </div>
        </form>
      ) : null}

      <div className="bento-tile flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <label htmlFor="blog-admin-search" className="sr-only">
            Cari artikel
          </label>
          <FaIcon
            icon="fa-solid fa-magnifying-glass"
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-xs text-[var(--muted)]"
          />
          <input
            id="blog-admin-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul atau ringkasan..."
            className={`${DASHBOARD_INPUT_CLASS} pl-9`}
          />
        </div>

        <div role="group" aria-label="Filter status artikel" className="inline-flex flex-wrap gap-1.5">
          {(
            [
              { value: "", label: "Semua" },
              { value: "published", label: "Published" },
              { value: "draft", label: "Draft" },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(tab.value)}
                className={
                  active
                    ? "tactile-btn tactile-btn-accent text-xs"
                    : "tactile-btn text-xs"
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {blogQuery.isLoading ? (
        <AdminLoadingSkeleton />
      ) : blogQuery.isError ? (
        <AdminErrorCard
          title="Gagal memuat daftar artikel"
          error={blogQuery.error}
          onRetry={() => void blogQuery.refetch()}
        />
      ) : posts.length === 0 ? (
        <div className="bento-tile p-8 text-center text-sm text-[var(--muted)]">
          Belum ada artikel yang cocok dengan filter ini.
        </div>
      ) : (
        <div className="space-y-3">
          {posts.map((post) => (
            <article
              key={post.id}
              className="bento-tile flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-[var(--text)]">{post.title}</h2>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      post.status === "published"
                        ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-400 [[data-theme=light]_&]:text-emerald-700"
                        : "border-amber-500/35 bg-amber-500/10 text-amber-300 [[data-theme=light]_&]:text-amber-800"
                    }`}
                  >
                    {post.status === "published" ? "Published" : "Draft"}
                  </span>
                </div>
                <p className="text-xs text-[var(--muted)]">
                  <span className="font-mono">/blog/{post.slug}</span> ·{" "}
                  {formatIdDate(post.publishedAt ?? post.createdAt)} · {post.commentCount ?? 0} komentar
                </p>
                <p className="line-clamp-2 text-sm text-[var(--muted)]">{post.excerpt}</p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button type="button" onClick={() => openEdit(post)} className="tactile-btn">
                  <FaIcon icon="fa-solid fa-pen-to-square" />
                  <span>Edit</span>
                </button>
                <DeleteConfirmButton
                  isPending={deleteMutation.isPending}
                  onConfirm={() => deleteMutation.mutate(post.id)}
                />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
