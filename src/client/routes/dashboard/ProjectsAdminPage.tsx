import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
  parseSortOrder,
  useUnauthorizedRedirect,
  validateOptionalSlug,
  validateOptionalUrl,
} from "../../components/dashboard/dashboard-shared";
import { isSafeMediaUrl } from "../../components/landing/bento-shared";
import { apiFetch, type ProjectDto } from "../../lib/api";
import { FaIcon } from "../../lib/icons";

interface ProjectFormValues {
  title: string;
  slug: string;
  category: string;
  year: string;
  summary: string;
  contentMd: string;
  stackText: string;
  coverImageUrl: string;
  gallery: string[];
  liveUrl: string;
  repoUrl: string;
  isFeatured: boolean;
  showInCv: boolean;
  sortOrder: string;
}

type ProjectErrors = Partial<
  Record<"title" | "slug" | "category" | "year" | "summary" | "liveUrl" | "repoUrl", string>
>;

const EMPTY_FORM: ProjectFormValues = {
  title: "",
  slug: "",
  category: "",
  year: String(new Date().getFullYear()),
  summary: "",
  contentMd: "",
  stackText: "",
  coverImageUrl: "",
  gallery: [],
  liveUrl: "",
  repoUrl: "",
  isFeatured: false,
  showInCv: true,
  sortOrder: "0",
};

function projectToForm(project: ProjectDto): ProjectFormValues {
  return {
    title: project.title,
    slug: project.slug,
    category: project.category,
    year: project.year,
    summary: project.summary,
    contentMd: project.contentMd,
    stackText: project.stack.join(", "),
    coverImageUrl: project.coverImageUrl ?? "",
    gallery: [...project.gallery],
    liveUrl: project.liveUrl ?? "",
    repoUrl: project.repoUrl ?? "",
    isFeatured: project.isFeatured,
    showInCv: project.showInCv,
    sortOrder: String(project.sortOrder),
  };
}

function buildProjectPayload(values: ProjectFormValues) {
  return {
    title: values.title.trim(),
    slug: values.slug.trim(),
    category: values.category.trim(),
    year: values.year.trim(),
    summary: values.summary.trim(),
    contentMd: values.contentMd.trim(),
    stack: parseCommaList(values.stackText),
    coverImageUrl: values.coverImageUrl.trim(),
    gallery: values.gallery,
    liveUrl: values.liveUrl.trim(),
    repoUrl: values.repoUrl.trim(),
    isFeatured: values.isFeatured,
    showInCv: values.showInCv,
    sortOrder: parseSortOrder(values.sortOrder),
  };
}

function validateProject(values: ProjectFormValues): ProjectErrors {
  const errors: ProjectErrors = {};
  if (!values.title.trim()) errors.title = "Judul project wajib diisi.";
  const slugErr = validateOptionalSlug(values.slug);
  if (slugErr) errors.slug = slugErr;
  if (!values.category.trim()) errors.category = "Kategori wajib diisi.";
  if (values.year.trim().length < 2) errors.year = "Tahun minimal 2 karakter.";
  if (!values.summary.trim()) errors.summary = "Ringkasan wajib diisi.";
  const liveErr = validateOptionalUrl(values.liveUrl);
  if (liveErr) errors.liveUrl = liveErr;
  const repoErr = validateOptionalUrl(values.repoUrl);
  if (repoErr) errors.repoUrl = repoErr;
  return errors;
}

/** CMS module (/dashboard/projects) for managing portfolio projects, media, and CV inclusion. */
export function ProjectsAdminPage() {
  const queryClient = useQueryClient();
  const [panelOpen, setPanelOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<ProjectFormValues>(EMPTY_FORM);
  const [errors, setErrors] = useState<ProjectErrors>({});
  const [previewMd, setPreviewMd] = useState(false);
  const [feedback, setFeedback] = useState<{ variant: "success" | "error"; message: string } | null>(
    null
  );

  const projectsQuery = useQuery({
    queryKey: ["admin", "projects"],
    queryFn: () => apiFetch<{ projects: ProjectDto[] }>("/api/admin/projects"),
  });

  useUnauthorizedRedirect(projectsQuery.error);

  const saveMutation = useMutation({
    mutationFn: (vars: { id: number | null; payload: ReturnType<typeof buildProjectPayload> }) =>
      vars.id === null
        ? apiFetch<{ project: ProjectDto }>("/api/admin/projects", {
            method: "POST",
            body: JSON.stringify(vars.payload),
          })
        : apiFetch<{ project: ProjectDto }>(`/api/admin/projects/${vars.id}`, {
            method: "PUT",
            body: JSON.stringify(vars.payload),
          }),
    onSuccess: async () => {
      setPanelOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      setErrors({});
      setFeedback({
        variant: "success",
        message: editingId ? "Project berhasil diperbarui." : "Project baru berhasil ditambahkan.",
      });
      await invalidateCmsCaches(queryClient, [["admin", "projects"]], [["projects"]]);
    },
    onError: (err) => {
      setFeedback({ variant: "error", message: getErrorMessage(err, "Gagal menyimpan project.") });
    },
  });

  const toggleCvMutation = useMutation({
    mutationFn: (project: ProjectDto) =>
      apiFetch<{ project: ProjectDto }>(`/api/admin/projects/${project.id}`, {
        method: "PUT",
        body: JSON.stringify({
          title: project.title,
          slug: project.slug,
          category: project.category,
          year: project.year,
          summary: project.summary,
          contentMd: project.contentMd,
          stack: project.stack,
          coverImageUrl: project.coverImageUrl ?? "",
          gallery: project.gallery,
          liveUrl: project.liveUrl ?? "",
          repoUrl: project.repoUrl ?? "",
          isFeatured: project.isFeatured,
          showInCv: !project.showInCv,
          sortOrder: project.sortOrder,
        }),
      }),
    onSuccess: async () => {
      await invalidateCmsCaches(queryClient, [["admin", "projects"]], [["projects"]]);
    },
    onError: (err) => {
      setFeedback({ variant: "error", message: getErrorMessage(err, "Gagal mengubah status CV.") });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch<{ ok: boolean }>(`/api/admin/projects/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      setFeedback({ variant: "success", message: "Project berhasil dihapus." });
      await invalidateCmsCaches(queryClient, [["admin", "projects"]], [["projects"]]);
    },
    onError: (err) => {
      setFeedback({ variant: "error", message: getErrorMessage(err, "Gagal menghapus project.") });
    },
  });

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setPreviewMd(false);
    setPanelOpen(true);
    setFeedback(null);
  }

  function openEdit(project: ProjectDto) {
    setEditingId(project.id);
    setForm(projectToForm(project));
    setErrors({});
    setPreviewMd(false);
    setPanelOpen(true);
    setFeedback(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    const nextErrors = validateProject(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    saveMutation.mutate({ id: editingId, payload: buildProjectPayload(form) });
  }

  const projects = projectsQuery.data?.projects ?? [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Kelola Project"
        description="Tambah, edit studi kasus Markdown, unggah gambar galeri, dan kurasi tampilan CV ATS."
        action={
          <button type="button" onClick={openCreate} className="tactile-btn tactile-btn-accent">
            <FaIcon icon="fa-solid fa-plus" />
            <span>Tambah Project</span>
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
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
            <h2 className="font-display text-xl font-bold text-[var(--text)]">
              {editingId ? "Edit Project" : "Tambah Project Baru"}
            </h2>
            <button type="button" onClick={() => setPanelOpen(false)} className="tactile-btn">
              <FaIcon icon="fa-solid fa-xmark" />
              <span>Tutup</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="proj-title" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Judul Project
              </label>
              <input
                id="proj-title"
                type="text"
                value={form.title}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, title: e.target.value }));
                  setErrors((prev) => ({ ...prev, title: undefined }));
                }}
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? "proj-title-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="proj-title-err" message={errors.title} />
            </div>

            <div>
              <label htmlFor="proj-slug" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Slug URL (opsional)
              </label>
              <input
                id="proj-slug"
                type="text"
                value={form.slug}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, slug: e.target.value }));
                  setErrors((prev) => ({ ...prev, slug: undefined }));
                }}
                placeholder="Otomatis dari judul jika dikosongkan"
                aria-invalid={Boolean(errors.slug)}
                aria-describedby={errors.slug ? "proj-slug-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="proj-slug-err" message={errors.slug} />
            </div>

            <div>
              <label htmlFor="proj-category" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Kategori
              </label>
              <input
                id="proj-category"
                type="text"
                value={form.category}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, category: e.target.value }));
                  setErrors((prev) => ({ ...prev, category: undefined }));
                }}
                aria-invalid={Boolean(errors.category)}
                aria-describedby={errors.category ? "proj-category-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="proj-category-err" message={errors.category} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="proj-year" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                  Tahun
                </label>
                <input
                  id="proj-year"
                  type="text"
                  value={form.year}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, year: e.target.value }));
                    setErrors((prev) => ({ ...prev, year: undefined }));
                  }}
                  aria-invalid={Boolean(errors.year)}
                  aria-describedby={errors.year ? "proj-year-err" : undefined}
                  className={DASHBOARD_INPUT_CLASS}
                />
                <FieldError id="proj-year-err" message={errors.year} />
              </div>

              <div>
                <label htmlFor="proj-sort" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                  Urutan
                </label>
                <input
                  id="proj-sort"
                  type="number"
                  min={0}
                  max={9999}
                  value={form.sortOrder}
                  onChange={(e) => setForm((prev) => ({ ...prev, sortOrder: e.target.value }))}
                  className={DASHBOARD_INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="proj-summary" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
              Ringkasan Singkat
            </label>
            <textarea
              id="proj-summary"
              rows={2}
              value={form.summary}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, summary: e.target.value }));
                setErrors((prev) => ({ ...prev, summary: undefined }));
              }}
              aria-invalid={Boolean(errors.summary)}
              aria-describedby={errors.summary ? "proj-summary-err" : undefined}
              className={DASHBOARD_TEXTAREA_CLASS}
            />
            <FieldError id="proj-summary-err" message={errors.summary} />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="proj-md" className="text-sm font-medium text-[var(--text)]">
                Studi Kasus Markdown
              </label>
              <button
                type="button"
                aria-pressed={previewMd}
                onClick={() => setPreviewMd((prev) => !prev)}
                className="tactile-btn text-xs"
              >
                <FaIcon icon={previewMd ? "fa-solid fa-pen-to-square" : "fa-solid fa-eye"} />
                <span>{previewMd ? "Edit Markdown" : "Pratinjau Markdown"}</span>
              </button>
            </div>

            {previewMd ? (
              <div className="min-h-[160px] rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
                <MarkdownView content={form.contentMd || "_Belum ada konten Markdown._"} />
              </div>
            ) : (
              <textarea
                id="proj-md"
                rows={6}
                value={form.contentMd}
                onChange={(e) => setForm((prev) => ({ ...prev, contentMd: e.target.value }))}
                placeholder="## Tantangan & Solusi..."
                className={`${DASHBOARD_TEXTAREA_CLASS} font-mono text-xs`}
              />
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="proj-stack" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Tech Stack (pisahkan koma)
              </label>
              <input
                id="proj-stack"
                type="text"
                value={form.stackText}
                onChange={(e) => setForm((prev) => ({ ...prev, stackText: e.target.value }))}
                placeholder="React, TypeScript, Tailwind"
                className={DASHBOARD_INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="proj-live" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                URL Demo Live (opsional)
              </label>
              <input
                id="proj-live"
                type="url"
                value={form.liveUrl}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, liveUrl: e.target.value }));
                  setErrors((prev) => ({ ...prev, liveUrl: undefined }));
                }}
                placeholder="https://demo.example.com"
                aria-invalid={Boolean(errors.liveUrl)}
                aria-describedby={errors.liveUrl ? "proj-live-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="proj-live-err" message={errors.liveUrl} />
            </div>

            <div>
              <label htmlFor="proj-repo" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                URL Repositori (opsional)
              </label>
              <input
                id="proj-repo"
                type="url"
                value={form.repoUrl}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, repoUrl: e.target.value }));
                  setErrors((prev) => ({ ...prev, repoUrl: undefined }));
                }}
                placeholder="https://github.com/..."
                aria-invalid={Boolean(errors.repoUrl)}
                aria-describedby={errors.repoUrl ? "proj-repo-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="proj-repo-err" message={errors.repoUrl} />
            </div>
          </div>

          <ImageUploadField
            id="proj-cover"
            label="Gambar Cover Project"
            value={form.coverImageUrl}
            onChange={(url) => setForm((prev) => ({ ...prev, coverImageUrl: url }))}
          />

          <div className="space-y-3">
            <ImageUploadField
              id="proj-gallery-add"
              label="Tambah Gambar Galeri"
              value=""
              hint="Unggah tangkapan layar tambahan untuk galeri detail project."
              onChange={(url) => {
                if (url) {
                  setForm((prev) => ({ ...prev, gallery: [...prev.gallery, url] }));
                }
              }}
            />

            {form.gallery.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {form.gallery.map((imgUrl, idx) => (
                  <div
                    key={`${imgUrl}-${idx}`}
                    className="relative overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)]"
                  >
                    <img
                      src={imgUrl}
                      alt={`Galeri ${idx + 1}`}
                      className="h-24 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          gallery: prev.gallery.filter((_, i) => i !== idx),
                        }))
                      }
                      aria-label={`Hapus gambar galeri ${idx + 1}`}
                      className="absolute top-1.5 right-1.5 grid h-8 w-8 place-items-center rounded-lg bg-black/75 text-white hover:bg-red-600"
                    >
                      <FaIcon icon="fa-solid fa-xmark" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-6">
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm font-medium text-[var(--text)]">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => setForm((prev) => ({ ...prev, isFeatured: e.target.checked }))}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>Tampilkan di Landing Unggulan</span>
            </label>

            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm font-medium text-[var(--text)]">
              <input
                type="checkbox"
                checked={form.showInCv}
                onChange={(e) => setForm((prev) => ({ ...prev, showInCv: e.target.checked }))}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>Tampilkan di CV ATS</span>
            </label>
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
              <span>{saveMutation.isPending ? "Menyimpan..." : "Simpan Project"}</span>
            </button>
          </div>
        </form>
      ) : null}

      {projectsQuery.isLoading ? (
        <AdminLoadingSkeleton />
      ) : projectsQuery.isError ? (
        <AdminErrorCard
          title="Gagal memuat daftar project"
          error={projectsQuery.error}
          onRetry={() => void projectsQuery.refetch()}
        />
      ) : projects.length === 0 ? (
        <div className="bento-tile p-8 text-center text-sm text-[var(--muted)]">
          Belum ada project. Klik <strong>Tambah Project</strong> untuk memulai.
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map((project) => (
            <article
              key={project.id}
              className="bento-tile flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
            >
              <div className="flex min-w-0 items-start gap-4">
                <div className="h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)]">
                  {isSafeMediaUrl(project.coverImageUrl) ? (
                    <img
                      src={project.coverImageUrl}
                      alt={project.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-[var(--accent-text)]">
                      <FaIcon icon="fa-solid fa-layer-group" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-[var(--text)]">{project.title}</h2>
                    {project.isFeatured ? (
                      <span className="rounded-full border border-[var(--accent)]/40 bg-[var(--accent)]/15 px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-text)]">
                        Unggulan
                      </span>
                    ) : null}
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        project.showInCv
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-400 [[data-theme=light]_&]:text-emerald-700"
                          : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)]"
                      }`}
                    >
                      {project.showInCv ? "Tampil di CV" : "Non-CV"}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--muted)]">
                    {project.category} · {project.year} ·{" "}
                    <span className="font-mono">/{project.slug}</span>
                  </p>
                  <p className="line-clamp-2 text-sm text-[var(--muted)]">{project.summary}</p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleCvMutation.mutate(project)}
                  disabled={toggleCvMutation.isPending}
                  aria-label={
                    project.showInCv
                      ? `Nonaktifkan CV untuk ${project.title}`
                      : `Aktifkan CV untuk ${project.title}`
                  }
                  className="tactile-btn text-xs"
                >
                  <FaIcon icon="fa-solid fa-file-pdf" className="text-[var(--accent-text)]" />
                  <span>{project.showInCv ? "Sembunyikan dari CV" : "Tampilkan di CV"}</span>
                </button>
                <button type="button" onClick={() => openEdit(project)} className="tactile-btn">
                  <FaIcon icon="fa-solid fa-pen-to-square" />
                  <span>Edit</span>
                </button>
                <DeleteConfirmButton
                  isPending={deleteMutation.isPending}
                  onConfirm={() => deleteMutation.mutate(project.id)}
                />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
