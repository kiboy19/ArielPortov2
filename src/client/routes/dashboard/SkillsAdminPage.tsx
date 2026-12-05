import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImageUploadField } from "../../components/dashboard/ImageUploadField";
import {
  AdminBanner,
  AdminErrorCard,
  AdminLoadingSkeleton,
  AdminPageHeader,
  DASHBOARD_INPUT_CLASS,
  DeleteConfirmButton,
  FieldError,
  getErrorMessage,
  invalidateCmsCaches,
  parseSortOrder,
  useUnauthorizedRedirect,
} from "../../components/dashboard/dashboard-shared";
import { isSafeMediaUrl } from "../../components/landing/bento-shared";
import { apiFetch, type SkillDto } from "../../lib/api";
import { AVAILABLE_FA_ICONS, FaIcon } from "../../lib/icons";

interface SkillFormValues {
  name: string;
  type: "hard" | "soft";
  category: string;
  note: string;
  logoUrl: string;
  faIcon: string;
  showInCv: boolean;
  sortOrder: string;
}

const EMPTY_SKILL_FORM: SkillFormValues = {
  name: "",
  type: "hard",
  category: "General",
  note: "",
  logoUrl: "",
  faIcon: "fa-solid fa-code",
  showInCv: true,
  sortOrder: "0",
};

function skillToForm(skill: SkillDto): SkillFormValues {
  return {
    name: skill.name,
    type: skill.type,
    category: skill.category,
    note: skill.note ?? "",
    logoUrl: skill.logoUrl ?? "",
    faIcon: skill.faIcon ?? "",
    showInCv: skill.showInCv,
    sortOrder: String(skill.sortOrder),
  };
}

/** CMS module (/dashboard/skills) for managing Hard Skills (logos) and Soft Skills (FA icons). */
export function SkillsAdminPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"all" | "hard" | "soft">("all");
  const [panelOpen, setPanelOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<SkillFormValues>(EMPTY_SKILL_FORM);
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [feedback, setFeedback] = useState<{ variant: "success" | "error"; message: string } | null>(
    null
  );

  const skillsQuery = useQuery({
    queryKey: ["admin", "skills"],
    queryFn: () => apiFetch<{ skills: SkillDto[] }>("/api/admin/skills"),
  });

  useUnauthorizedRedirect(skillsQuery.error);

  const saveMutation = useMutation({
    mutationFn: (vars: { id: number | null; values: SkillFormValues }) => {
      const payload = {
        name: vars.values.name.trim(),
        type: vars.values.type,
        category: vars.values.category.trim() || "General",
        note: vars.values.note.trim(),
        logoUrl: vars.values.logoUrl.trim(),
        faIcon: vars.values.faIcon.trim(),
        showInCv: vars.values.showInCv,
        sortOrder: parseSortOrder(vars.values.sortOrder),
      };
      return vars.id === null
        ? apiFetch<{ skill: SkillDto }>("/api/admin/skills", {
            method: "POST",
            body: JSON.stringify(payload),
          })
        : apiFetch<{ skill: SkillDto }>(`/api/admin/skills/${vars.id}`, {
            method: "PUT",
            body: JSON.stringify(payload),
          });
    },
    onSuccess: async () => {
      setPanelOpen(false);
      setEditingId(null);
      setForm(EMPTY_SKILL_FORM);
      setNameError(undefined);
      setFeedback({
        variant: "success",
        message: editingId ? "Skill berhasil diperbarui." : "Skill baru berhasil ditambahkan.",
      });
      await invalidateCmsCaches(queryClient, [["admin", "skills"]]);
    },
    onError: (err) => {
      setFeedback({ variant: "error", message: getErrorMessage(err, "Gagal menyimpan skill.") });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch<{ ok: boolean }>(`/api/admin/skills/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      setFeedback({ variant: "success", message: "Skill berhasil dihapus." });
      await invalidateCmsCaches(queryClient, [["admin", "skills"]]);
    },
    onError: (err) => {
      setFeedback({ variant: "error", message: getErrorMessage(err, "Gagal menghapus skill.") });
    },
  });

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_SKILL_FORM);
    setNameError(undefined);
    setPanelOpen(true);
    setFeedback(null);
  }

  function openEdit(skill: SkillDto) {
    setEditingId(skill.id);
    setForm(skillToForm(skill));
    setNameError(undefined);
    setPanelOpen(true);
    setFeedback(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    if (!form.name.trim()) {
      setNameError("Nama skill wajib diisi.");
      return;
    }
    saveMutation.mutate({ id: editingId, values: form });
  }

  const skills = (skillsQuery.data?.skills ?? []).filter((s) =>
    filter === "all" ? true : s.type === filter
  );
  const hasCustomIcon =
    Boolean(form.faIcon) && !AVAILABLE_FA_ICONS.some((opt) => opt.value === form.faIcon);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Kelola Skill"
        description="Atur Hard Skill beserta logo teknologi dan Soft Skill dengan ikon Font Awesome."
        action={
          <button type="button" onClick={openCreate} className="tactile-btn tactile-btn-accent">
            <FaIcon icon="fa-solid fa-plus" />
            <span>Tambah Skill</span>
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
              {editingId ? "Edit Skill" : "Tambah Skill Baru"}
            </h2>
            <button type="button" onClick={() => setPanelOpen(false)} className="tactile-btn">
              <FaIcon icon="fa-solid fa-xmark" />
              <span>Tutup</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="skill-name" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Nama Skill
              </label>
              <input
                id="skill-name"
                type="text"
                value={form.name}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, name: e.target.value }));
                  setNameError(undefined);
                }}
                aria-invalid={Boolean(nameError)}
                aria-describedby={nameError ? "skill-name-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="skill-name-err" message={nameError} />
            </div>

            <div>
              <label htmlFor="skill-type" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Tipe Skill
              </label>
              <select
                id="skill-type"
                value={form.type}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, type: e.target.value as "hard" | "soft" }))
                }
                className={DASHBOARD_INPUT_CLASS}
              >
                <option value="hard">Hard Skill</option>
                <option value="soft">Soft Skill</option>
              </select>
            </div>

            <div>
              <label htmlFor="skill-category" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Kategori
              </label>
              <input
                id="skill-category"
                type="text"
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                placeholder="Frontend, Backend, Soft Skill..."
                className={DASHBOARD_INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="skill-sort" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Urutan Tampil
              </label>
              <input
                id="skill-sort"
                type="number"
                min={0}
                max={9999}
                value={form.sortOrder}
                onChange={(e) => setForm((prev) => ({ ...prev, sortOrder: e.target.value }))}
                className={DASHBOARD_INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="skill-note" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
              Catatan (untuk Soft Skill / Keterangan)
            </label>
            <input
              id="skill-note"
              type="text"
              value={form.note}
              onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
              placeholder="Contoh: Kolaborasi lintas tim produk & engineering"
              className={DASHBOARD_INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ImageUploadField
              id="skill-logo"
              label="Logo Skill (untuk Hard Skill)"
              value={form.logoUrl}
              onChange={(url) => setForm((prev) => ({ ...prev, logoUrl: url }))}
            />

            <div className="space-y-2.5">
              <label htmlFor="skill-fa-icon" className="block text-sm font-medium text-[var(--text)]">
                Ikon Font Awesome (Soft Skill / Fallback)
              </label>
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-lg text-[var(--accent-text)]">
                  <FaIcon icon={form.faIcon || "fa-solid fa-code"} />
                </span>
                <select
                  id="skill-fa-icon"
                  value={form.faIcon}
                  onChange={(e) => setForm((prev) => ({ ...prev, faIcon: e.target.value }))}
                  className={DASHBOARD_INPUT_CLASS}
                >
                  <option value="">Tanpa ikon khusus</option>
                  {hasCustomIcon ? <option value={form.faIcon}>{form.faIcon}</option> : null}
                  {AVAILABLE_FA_ICONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label} ({opt.value})
                    </option>
                  ))}
                </select>
              </div>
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
              <span>{saveMutation.isPending ? "Menyimpan..." : "Simpan Skill"}</span>
            </button>
          </div>
        </form>
      ) : null}

      <div role="group" aria-label="Filter tipe skill" className="inline-flex flex-wrap gap-1.5">
        {(
          [
            { value: "all", label: "Semua" },
            { value: "hard", label: "Hard Skill" },
            { value: "soft", label: "Soft Skill" },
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

      {skillsQuery.isLoading ? (
        <AdminLoadingSkeleton />
      ) : skillsQuery.isError ? (
        <AdminErrorCard
          title="Gagal memuat daftar skill"
          error={skillsQuery.error}
          onRetry={() => void skillsQuery.refetch()}
        />
      ) : skills.length === 0 ? (
        <div className="bento-tile p-8 text-center text-sm text-[var(--muted)]">
          Belum ada skill pada kategori ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {skills.map((skill) => (
            <article
              key={skill.id}
              className="bento-tile flex items-center justify-between gap-4 p-4 sm:p-5"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)]">
                  {isSafeMediaUrl(skill.logoUrl) ? (
                    <img src={skill.logoUrl} alt={skill.name} className="h-7 w-7 object-contain" />
                  ) : (
                    <FaIcon
                      icon={skill.faIcon || "fa-solid fa-code"}
                      className="text-lg text-[var(--accent-text)]"
                    />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-base font-bold text-[var(--text)]">{skill.name}</h2>
                    <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-text)]">
                      {skill.type === "hard" ? "Hard" : "Soft"}
                    </span>
                    {skill.showInCv ? (
                      <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-400 [[data-theme=light]_&]:text-emerald-700">
                        CV
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-[var(--muted)]">{skill.category}</p>
                  {skill.note ? <p className="mt-1 line-clamp-1 text-xs text-[var(--muted)]">{skill.note}</p> : null}
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button type="button" onClick={() => openEdit(skill)} className="tactile-btn">
                  <FaIcon icon="fa-solid fa-pen-to-square" />
                  <span>Edit</span>
                </button>
                <DeleteConfirmButton
                  isPending={deleteMutation.isPending}
                  onConfirm={() => deleteMutation.mutate(skill.id)}
                />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
