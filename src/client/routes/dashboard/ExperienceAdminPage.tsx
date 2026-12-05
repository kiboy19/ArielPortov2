import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
} from "../../components/dashboard/dashboard-shared";
import { apiFetch, type ExperienceDto } from "../../lib/api";
import { FaIcon } from "../../lib/icons";

type CategoryFilter = "all" | ExperienceDto["category"];

const CATEGORY_LABELS: Record<ExperienceDto["category"], string> = {
  work: "Pekerjaan",
  academic: "Akademik",
  nonacademic: "Non-Akademik",
};

interface ExperienceFormValues {
  category: ExperienceDto["category"];
  role: string;
  organization: string;
  location: string;
  startDate: string;
  endDate: string;
  description: string;
  tagsText: string;
  showInCv: boolean;
  sortOrder: string;
}

type ExperienceErrors = Partial<
  Record<"role" | "organization" | "startDate" | "description", string>
>;

const EMPTY_EXP_FORM: ExperienceFormValues = {
  category: "work",
  role: "",
  organization: "",
  location: "",
  startDate: "",
  endDate: "",
  description: "",
  tagsText: "",
  showInCv: true,
  sortOrder: "0",
};

function expToForm(exp: ExperienceDto): ExperienceFormValues {
  return {
    category: exp.category,
    role: exp.role,
    organization: exp.organization,
    location: exp.location ?? "",
    startDate: exp.startDate,
    endDate: exp.endDate ?? "",
    description: exp.description,
    tagsText: exp.tags.join(", "),
    showInCv: exp.showInCv,
    sortOrder: String(exp.sortOrder),
  };
}

function validateExperience(values: ExperienceFormValues): ExperienceErrors {
  const errors: ExperienceErrors = {};
  if (!values.role.trim()) errors.role = "Peran atau posisi wajib diisi.";
  if (!values.organization.trim()) errors.organization = "Nama organisasi wajib diisi.";
  if (!values.startDate.trim()) errors.startDate = "Tanggal mulai wajib diisi.";
  if (!values.description.trim()) errors.description = "Deskripsi pengalaman wajib diisi.";
  return errors;
}

/** CMS module (/dashboard/experience) for work, academic, and non-academic experience items. */
export function ExperienceAdminPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const [panelOpen, setPanelOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<ExperienceFormValues>(EMPTY_EXP_FORM);
  const [errors, setErrors] = useState<ExperienceErrors>({});
  const [feedback, setFeedback] = useState<{ variant: "success" | "error"; message: string } | null>(
    null
  );

  const expQuery = useQuery({
    queryKey: ["admin", "experiences"],
    queryFn: () => apiFetch<{ experiences: ExperienceDto[] }>("/api/admin/experiences"),
  });

  useUnauthorizedRedirect(expQuery.error);

  const saveMutation = useMutation({
    mutationFn: (vars: { id: number | null; values: ExperienceFormValues }) => {
      const payload = {
        category: vars.values.category,
        role: vars.values.role.trim(),
        organization: vars.values.organization.trim(),
        location: vars.values.location.trim(),
        startDate: vars.values.startDate.trim(),
        endDate: vars.values.endDate.trim(),
        description: vars.values.description.trim(),
        tags: parseCommaList(vars.values.tagsText),
        showInCv: vars.values.showInCv,
        sortOrder: parseSortOrder(vars.values.sortOrder),
      };
      return vars.id === null
        ? apiFetch<{ experience: ExperienceDto }>("/api/admin/experiences", {
            method: "POST",
            body: JSON.stringify(payload),
          })
        : apiFetch<{ experience: ExperienceDto }>(`/api/admin/experiences/${vars.id}`, {
            method: "PUT",
            body: JSON.stringify(payload),
          });
    },
    onSuccess: async () => {
      setPanelOpen(false);
      setEditingId(null);
      setForm(EMPTY_EXP_FORM);
      setErrors({});
      setFeedback({
        variant: "success",
        message: editingId ? "Pengalaman berhasil diperbarui." : "Pengalaman berhasil ditambahkan.",
      });
      await invalidateCmsCaches(queryClient, [["admin", "experiences"]]);
    },
    onError: (err) => {
      setFeedback({ variant: "error", message: getErrorMessage(err, "Gagal menyimpan pengalaman.") });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch<{ ok: boolean }>(`/api/admin/experiences/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      setFeedback({ variant: "success", message: "Pengalaman berhasil dihapus." });
      await invalidateCmsCaches(queryClient, [["admin", "experiences"]]);
    },
    onError: (err) => {
      setFeedback({ variant: "error", message: getErrorMessage(err, "Gagal menghapus pengalaman.") });
    },
  });

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_EXP_FORM);
    setErrors({});
    setPanelOpen(true);
    setFeedback(null);
  }

  function openEdit(exp: ExperienceDto) {
    setEditingId(exp.id);
    setForm(expToForm(exp));
    setErrors({});
    setPanelOpen(true);
    setFeedback(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    const nextErrors = validateExperience(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    saveMutation.mutate({ id: editingId, values: form });
  }

  const items = (expQuery.data?.experiences ?? []).filter((e) =>
    filter === "all" ? true : e.category === filter
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Kelola Pengalaman"
        description="Catat riwayat pekerjaan, pendidikan akademik, dan keterlibatan organisasi."
        action={
          <button type="button" onClick={openCreate} className="tactile-btn tactile-btn-accent">
            <FaIcon icon="fa-solid fa-plus" />
            <span>Tambah Pengalaman</span>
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
              {editingId ? "Edit Pengalaman" : "Tambah Pengalaman Baru"}
            </h2>
            <button type="button" onClick={() => setPanelOpen(false)} className="tactile-btn">
              <FaIcon icon="fa-solid fa-xmark" />
              <span>Tutup</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="exp-category" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Kategori
              </label>
              <select
                id="exp-category"
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    category: e.target.value as ExperienceDto["category"],
                  }))
                }
                className={DASHBOARD_INPUT_CLASS}
              >
                <option value="work">Pekerjaan</option>
                <option value="academic">Akademik</option>
                <option value="nonacademic">Non-Akademik</option>
              </select>
            </div>

            <div>
              <label htmlFor="exp-role" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Peran / Posisi
              </label>
              <input
                id="exp-role"
                type="text"
                value={form.role}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, role: e.target.value }));
                  setErrors((prev) => ({ ...prev, role: undefined }));
                }}
                aria-invalid={Boolean(errors.role)}
                aria-describedby={errors.role ? "exp-role-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="exp-role-err" message={errors.role} />
            </div>

            <div>
              <label htmlFor="exp-org" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Organisasi / Institusi
              </label>
              <input
                id="exp-org"
                type="text"
                value={form.organization}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, organization: e.target.value }));
                  setErrors((prev) => ({ ...prev, organization: undefined }));
                }}
                aria-invalid={Boolean(errors.organization)}
                aria-describedby={errors.organization ? "exp-org-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="exp-org-err" message={errors.organization} />
            </div>

            <div>
              <label htmlFor="exp-location" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Lokasi (opsional)
              </label>
              <input
                id="exp-location"
                type="text"
                value={form.location}
                onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
                placeholder="Bandung / Remote"
                className={DASHBOARD_INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="exp-start" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Tanggal Mulai
              </label>
              <input
                id="exp-start"
                type="text"
                value={form.startDate}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, startDate: e.target.value }));
                  setErrors((prev) => ({ ...prev, startDate: undefined }));
                }}
                placeholder="Agu 2025"
                aria-invalid={Boolean(errors.startDate)}
                aria-describedby={errors.startDate ? "exp-start-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="exp-start-err" message={errors.startDate} />
            </div>

            <div>
              <label htmlFor="exp-end" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Tanggal Selesai (opsional)
              </label>
              <input
                id="exp-end"
                type="text"
                value={form.endDate}
                onChange={(e) => setForm((prev) => ({ ...prev, endDate: e.target.value }))}
                placeholder="Kosongkan jika masih berlangsung (Sekarang)"
                className={DASHBOARD_INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="exp-desc" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
              Deskripsi Kontribusi
            </label>
            <textarea
              id="exp-desc"
              rows={3}
              value={form.description}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, description: e.target.value }));
                setErrors((prev) => ({ ...prev, description: undefined }));
              }}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={errors.description ? "exp-desc-err" : undefined}
              className={DASHBOARD_TEXTAREA_CLASS}
            />
            <FieldError id="exp-desc-err" message={errors.description} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="exp-tags" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Tag / Fokus (pisahkan koma)
              </label>
              <input
                id="exp-tags"
                type="text"
                value={form.tagsText}
                onChange={(e) => setForm((prev) => ({ ...prev, tagsText: e.target.value }))}
                placeholder="React JS, TypeScript, UI"
                className={DASHBOARD_INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="exp-sort" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Urutan Tampil
              </label>
              <input
                id="exp-sort"
                type="number"
                min={0}
                max={9999}
                value={form.sortOrder}
                onChange={(e) => setForm((prev) => ({ ...prev, sortOrder: e.target.value }))}
                className={DASHBOARD_INPUT_CLASS}
              />
            </div>
          </div>

          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm font-medium text-[var(--text)]">
            <input
              type="checkbox"
              checked={form.showInCv}
              onChange={(e) => setForm((prev) => ({ ...prev, showInCv: e.target.checked }))}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>Sertakan di CV ATS</span>
          </label>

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
              <span>{saveMutation.isPending ? "Menyimpan..." : "Simpan Pengalaman"}</span>
            </button>
          </div>
        </form>
      ) : null}

      <div role="group" aria-label="Filter kategori pengalaman" className="inline-flex flex-wrap gap-1.5">
        {(
          [
            { value: "all", label: "Semua" },
            { value: "work", label: "Pekerjaan" },
            { value: "academic", label: "Akademik" },
            { value: "nonacademic", label: "Non-Akademik" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.value}
            type="button"
            aria-pressed={filter === tab.value}
            onClick={() => setFilter(tab.value)}
            className={
              filter === tab.value
                ? "tactile-btn tactile-btn-accent text-xs"
                : "tactile-btn text-xs"
            }
          >
            {tab.label}
          </button>
        ))}
      </div>

      {expQuery.isLoading ? (
        <AdminLoadingSkeleton />
      ) : expQuery.isError ? (
        <AdminErrorCard
          title="Gagal memuat daftar pengalaman"
          error={expQuery.error}
          onRetry={() => void expQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <div className="bento-tile p-8 text-center text-sm text-[var(--muted)]">
          Belum ada catatan pengalaman pada kategori ini.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((exp) => (
            <article
              key={exp.id}
              className="bento-tile flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-text)]">
                    {CATEGORY_LABELS[exp.category]}
                  </span>
                  <span className="text-xs font-semibold text-[var(--muted)]">
                    {exp.startDate} — {exp.endDate?.trim() || "Sekarang"}
                  </span>
                  {exp.showInCv ? (
                    <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-400 [[data-theme=light]_&]:text-emerald-700">
                      Tampil di CV
                    </span>
                  ) : null}
                </div>
                <h2 className="font-display text-lg font-bold text-[var(--text)]">
                  {exp.role} — {exp.organization}
                </h2>
                {exp.location ? (
                  <p className="text-xs text-[var(--muted)]">{exp.location}</p>
                ) : null}
                <p className="text-sm leading-relaxed text-[var(--muted)]">{exp.description}</p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button type="button" onClick={() => openEdit(exp)} className="tactile-btn">
                  <FaIcon icon="fa-solid fa-pen-to-square" />
                  <span>Edit</span>
                </button>
                <DeleteConfirmButton
                  isPending={deleteMutation.isPending}
                  onConfirm={() => deleteMutation.mutate(exp.id)}
                />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
