import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { isSafeUrl } from "../../components/landing/bento-shared";
import { apiFetch, type SocialLinkDto } from "../../lib/api";
import { AVAILABLE_FA_ICONS, FaIcon } from "../../lib/icons";

interface SocialFormValues {
  platform: string;
  url: string;
  faIcon: string;
  isActive: boolean;
  sortOrder: string;
}

type SocialErrors = Partial<Record<"platform" | "url" | "faIcon", string>>;

const EMPTY_SOCIAL_FORM: SocialFormValues = {
  platform: "",
  url: "",
  faIcon: "fa-brands fa-github",
  isActive: true,
  sortOrder: "0",
};

function socialToForm(social: SocialLinkDto): SocialFormValues {
  return {
    platform: social.platform,
    url: social.url,
    faIcon: social.faIcon,
    isActive: social.isActive,
    sortOrder: String(social.sortOrder),
  };
}

function validateSocial(values: SocialFormValues): SocialErrors {
  const errors: SocialErrors = {};
  if (!values.platform.trim()) errors.platform = "Nama platform wajib diisi.";
  if (!values.url.trim()) {
    errors.url = "URL tautan wajib diisi.";
  } else if (!isSafeUrl(values.url.trim())) {
    errors.url = "URL harus diawali https://, http://, mailto:, tel:, atau /.";
  }
  if (!values.faIcon.trim()) errors.faIcon = "Ikon wajib dipilih.";
  return errors;
}

/** CMS module (/dashboard/socials) for managing active social media links and FA icons. */
export function SocialsAdminPage() {
  const queryClient = useQueryClient();
  const [panelOpen, setPanelOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<SocialFormValues>(EMPTY_SOCIAL_FORM);
  const [errors, setErrors] = useState<SocialErrors>({});
  const [feedback, setFeedback] = useState<{ variant: "success" | "error"; message: string } | null>(
    null
  );

  const socialsQuery = useQuery({
    queryKey: ["admin", "socials"],
    queryFn: () => apiFetch<{ socials: SocialLinkDto[] }>("/api/admin/socials"),
  });

  useUnauthorizedRedirect(socialsQuery.error);

  const saveMutation = useMutation({
    mutationFn: (vars: { id: number | null; values: SocialFormValues }) => {
      const payload = {
        platform: vars.values.platform.trim(),
        url: vars.values.url.trim(),
        faIcon: vars.values.faIcon.trim(),
        isActive: vars.values.isActive,
        sortOrder: parseSortOrder(vars.values.sortOrder),
      };
      return vars.id === null
        ? apiFetch<{ social: SocialLinkDto }>("/api/admin/socials", {
            method: "POST",
            body: JSON.stringify(payload),
          })
        : apiFetch<{ social: SocialLinkDto }>(`/api/admin/socials/${vars.id}`, {
            method: "PUT",
            body: JSON.stringify(payload),
          });
    },
    onSuccess: async () => {
      setPanelOpen(false);
      setEditingId(null);
      setForm(EMPTY_SOCIAL_FORM);
      setErrors({});
      setFeedback({
        variant: "success",
        message: editingId ? "Tautan sosial media diperbarui." : "Tautan sosial media ditambahkan.",
      });
      await invalidateCmsCaches(queryClient, [["admin", "socials"]]);
    },
    onError: (err) => {
      setFeedback({
        variant: "error",
        message: getErrorMessage(err, "Gagal menyimpan tautan sosial media."),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch<{ ok: boolean }>(`/api/admin/socials/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      setFeedback({ variant: "success", message: "Tautan berhasil dihapus." });
      await invalidateCmsCaches(queryClient, [["admin", "socials"]]);
    },
    onError: (err) => {
      setFeedback({ variant: "error", message: getErrorMessage(err, "Gagal menghapus tautan.") });
    },
  });

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_SOCIAL_FORM);
    setErrors({});
    setPanelOpen(true);
    setFeedback(null);
  }

  function openEdit(social: SocialLinkDto) {
    setEditingId(social.id);
    setForm(socialToForm(social));
    setErrors({});
    setPanelOpen(true);
    setFeedback(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    const nextErrors = validateSocial(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    saveMutation.mutate({ id: editingId, values: form });
  }

  const socials = socialsQuery.data?.socials ?? [];
  const hasCustomIcon =
    Boolean(form.faIcon) && !AVAILABLE_FA_ICONS.some((opt) => opt.value === form.faIcon);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Kelola Sosial Media"
        description="Atur tautan profil eksternal (GitHub, LinkedIn, Email mailto:) beserta ikon Font Awesome."
        action={
          <button type="button" onClick={openCreate} className="tactile-btn tactile-btn-accent">
            <FaIcon icon="fa-solid fa-plus" />
            <span>Tambah Tautan</span>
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
              {editingId ? "Edit Tautan Sosial" : "Tambah Tautan Sosial Baru"}
            </h2>
            <button type="button" onClick={() => setPanelOpen(false)} className="tactile-btn">
              <FaIcon icon="fa-solid fa-xmark" />
              <span>Tutup</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="social-platform" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Platform
              </label>
              <input
                id="social-platform"
                type="text"
                value={form.platform}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, platform: e.target.value }));
                  setErrors((prev) => ({ ...prev, platform: undefined }));
                }}
                placeholder="GitHub / LinkedIn / Email"
                aria-invalid={Boolean(errors.platform)}
                aria-describedby={errors.platform ? "social-platform-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="social-platform-err" message={errors.platform} />
            </div>

            <div>
              <label htmlFor="social-url" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                URL Tautan (https:// atau mailto:)
              </label>
              <input
                id="social-url"
                type="text"
                value={form.url}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, url: e.target.value }));
                  setErrors((prev) => ({ ...prev, url: undefined }));
                }}
                placeholder="https://github.com/username atau mailto:nama@domain.com"
                aria-invalid={Boolean(errors.url)}
                aria-describedby={errors.url ? "social-url-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="social-url-err" message={errors.url} />
            </div>

            <div>
              <label htmlFor="social-icon" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Ikon Font Awesome
              </label>
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-lg text-[var(--accent-text)]">
                  <FaIcon icon={form.faIcon} />
                </span>
                <select
                  id="social-icon"
                  value={form.faIcon}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, faIcon: e.target.value }));
                    setErrors((prev) => ({ ...prev, faIcon: undefined }));
                  }}
                  aria-invalid={Boolean(errors.faIcon)}
                  aria-describedby={errors.faIcon ? "social-icon-err" : undefined}
                  className={DASHBOARD_INPUT_CLASS}
                >
                  {hasCustomIcon ? <option value={form.faIcon}>{form.faIcon}</option> : null}
                  {AVAILABLE_FA_ICONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label} ({opt.value})
                    </option>
                  ))}
                </select>
              </div>
              <FieldError id="social-icon-err" message={errors.faIcon} />
            </div>

            <div>
              <label htmlFor="social-sort" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Urutan Tampil
              </label>
              <input
                id="social-sort"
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
              checked={form.isActive}
              onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>Aktif (tampil di Hero, Footer, dan CV ATS)</span>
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
              <span>{saveMutation.isPending ? "Menyimpan..." : "Simpan Tautan"}</span>
            </button>
          </div>
        </form>
      ) : null}

      {socialsQuery.isLoading ? (
        <AdminLoadingSkeleton />
      ) : socialsQuery.isError ? (
        <AdminErrorCard
          title="Gagal memuat tautan sosial media"
          error={socialsQuery.error}
          onRetry={() => void socialsQuery.refetch()}
        />
      ) : socials.length === 0 ? (
        <div className="bento-tile p-8 text-center text-sm text-[var(--muted)]">
          Belum ada tautan sosial media.
        </div>
      ) : (
        <div className="space-y-3">
          {socials.map((social) => (
            <article
              key={social.id}
              className="bento-tile flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-lg text-[var(--accent-text)]">
                  <FaIcon icon={social.faIcon} />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-base font-bold text-[var(--text)]">
                      {social.platform}
                    </h2>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        social.isActive
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-400 [[data-theme=light]_&]:text-emerald-700"
                          : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)]"
                      }`}
                    >
                      {social.isActive ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>
                  <p className="truncate font-mono text-xs text-[var(--muted)]">{social.url}</p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button type="button" onClick={() => openEdit(social)} className="tactile-btn">
                  <FaIcon icon="fa-solid fa-pen-to-square" />
                  <span>Edit</span>
                </button>
                <DeleteConfirmButton
                  isPending={deleteMutation.isPending}
                  onConfirm={() => deleteMutation.mutate(social.id)}
                />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
