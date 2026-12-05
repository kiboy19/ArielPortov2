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
  validateOptionalUrl,
} from "../../components/dashboard/dashboard-shared";
import { isSafeMediaUrl } from "../../components/landing/bento-shared";
import { apiFetch, type CertificateDto } from "../../lib/api";
import { FaIcon } from "../../lib/icons";

interface CertificateFormValues {
  title: string;
  issuer: string;
  issueDate: string;
  credentialId: string;
  credentialUrl: string;
  imageUrl: string;
  showInCv: boolean;
  sortOrder: string;
}

type CertificateErrors = Partial<Record<"title" | "issuer" | "issueDate" | "credentialUrl", string>>;

const EMPTY_CERT_FORM: CertificateFormValues = {
  title: "",
  issuer: "",
  issueDate: "",
  credentialId: "",
  credentialUrl: "",
  imageUrl: "",
  showInCv: true,
  sortOrder: "0",
};

function certToForm(cert: CertificateDto): CertificateFormValues {
  return {
    title: cert.title,
    issuer: cert.issuer,
    issueDate: cert.issueDate,
    credentialId: cert.credentialId ?? "",
    credentialUrl: cert.credentialUrl ?? "",
    imageUrl: cert.imageUrl ?? "",
    showInCv: cert.showInCv,
    sortOrder: String(cert.sortOrder),
  };
}

function validateCertificate(values: CertificateFormValues): CertificateErrors {
  const errors: CertificateErrors = {};
  if (!values.title.trim()) errors.title = "Nama sertifikat wajib diisi.";
  if (!values.issuer.trim()) errors.issuer = "Penerbit wajib diisi.";
  if (!values.issueDate.trim()) errors.issueDate = "Tanggal terbit wajib diisi.";
  const urlErr = validateOptionalUrl(values.credentialUrl);
  if (urlErr) errors.credentialUrl = urlErr;
  return errors;
}

/** CMS module (/dashboard/certificates) with landing image upload and text-only ATS CV reminder. */
export function CertificatesAdminPage() {
  const queryClient = useQueryClient();
  const [panelOpen, setPanelOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<CertificateFormValues>(EMPTY_CERT_FORM);
  const [errors, setErrors] = useState<CertificateErrors>({});
  const [feedback, setFeedback] = useState<{ variant: "success" | "error"; message: string } | null>(
    null
  );

  const certsQuery = useQuery({
    queryKey: ["admin", "certificates"],
    queryFn: () => apiFetch<{ certificates: CertificateDto[] }>("/api/admin/certificates"),
  });

  useUnauthorizedRedirect(certsQuery.error);

  const saveMutation = useMutation({
    mutationFn: (vars: { id: number | null; values: CertificateFormValues }) => {
      const payload = {
        title: vars.values.title.trim(),
        issuer: vars.values.issuer.trim(),
        issueDate: vars.values.issueDate.trim(),
        credentialId: vars.values.credentialId.trim(),
        credentialUrl: vars.values.credentialUrl.trim(),
        imageUrl: vars.values.imageUrl.trim(),
        showInCv: vars.values.showInCv,
        sortOrder: parseSortOrder(vars.values.sortOrder),
      };
      return vars.id === null
        ? apiFetch<{ certificate: CertificateDto }>("/api/admin/certificates", {
            method: "POST",
            body: JSON.stringify(payload),
          })
        : apiFetch<{ certificate: CertificateDto }>(`/api/admin/certificates/${vars.id}`, {
            method: "PUT",
            body: JSON.stringify(payload),
          });
    },
    onSuccess: async () => {
      setPanelOpen(false);
      setEditingId(null);
      setForm(EMPTY_CERT_FORM);
      setErrors({});
      setFeedback({
        variant: "success",
        message: editingId ? "Sertifikat berhasil diperbarui." : "Sertifikat berhasil ditambahkan.",
      });
      await invalidateCmsCaches(queryClient, [["admin", "certificates"]]);
    },
    onError: (err) => {
      setFeedback({ variant: "error", message: getErrorMessage(err, "Gagal menyimpan sertifikat.") });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch<{ ok: boolean }>(`/api/admin/certificates/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      setFeedback({ variant: "success", message: "Sertifikat berhasil dihapus." });
      await invalidateCmsCaches(queryClient, [["admin", "certificates"]]);
    },
    onError: (err) => {
      setFeedback({ variant: "error", message: getErrorMessage(err, "Gagal menghapus sertifikat.") });
    },
  });

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_CERT_FORM);
    setErrors({});
    setPanelOpen(true);
    setFeedback(null);
  }

  function openEdit(cert: CertificateDto) {
    setEditingId(cert.id);
    setForm(certToForm(cert));
    setErrors({});
    setPanelOpen(true);
    setFeedback(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    const nextErrors = validateCertificate(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    saveMutation.mutate({ id: editingId, values: form });
  }

  const certificates = certsQuery.data?.certificates ?? [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Kelola Sertifikat"
        description="Kelola sertifikat kompetensi untuk galeri landing page dan ringkasan CV ATS."
        action={
          <button type="button" onClick={openCreate} className="tactile-btn tactile-btn-accent">
            <FaIcon icon="fa-solid fa-plus" />
            <span>Tambah Sertifikat</span>
          </button>
        }
      />

      <AdminBanner
        variant="info"
        message="Gambar sertifikat tampil di halaman landing page; di CV ATS otomatis hanya tampil sebagai teks bersih tanpa gambar."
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
              {editingId ? "Edit Sertifikat" : "Tambah Sertifikat Baru"}
            </h2>
            <button type="button" onClick={() => setPanelOpen(false)} className="tactile-btn">
              <FaIcon icon="fa-solid fa-xmark" />
              <span>Tutup</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cert-title" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Nama Sertifikat
              </label>
              <input
                id="cert-title"
                type="text"
                value={form.title}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, title: e.target.value }));
                  setErrors((prev) => ({ ...prev, title: undefined }));
                }}
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? "cert-title-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="cert-title-err" message={errors.title} />
            </div>

            <div>
              <label htmlFor="cert-issuer" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Penerbit
              </label>
              <input
                id="cert-issuer"
                type="text"
                value={form.issuer}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, issuer: e.target.value }));
                  setErrors((prev) => ({ ...prev, issuer: undefined }));
                }}
                aria-invalid={Boolean(errors.issuer)}
                aria-describedby={errors.issuer ? "cert-issuer-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="cert-issuer-err" message={errors.issuer} />
            </div>

            <div>
              <label htmlFor="cert-date" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Tanggal Terbit
              </label>
              <input
                id="cert-date"
                type="text"
                value={form.issueDate}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, issueDate: e.target.value }));
                  setErrors((prev) => ({ ...prev, issueDate: undefined }));
                }}
                placeholder="Des 2023"
                aria-invalid={Boolean(errors.issueDate)}
                aria-describedby={errors.issueDate ? "cert-date-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="cert-date-err" message={errors.issueDate} />
            </div>

            <div>
              <label htmlFor="cert-cred-id" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                ID Kredensial (opsional)
              </label>
              <input
                id="cert-cred-id"
                type="text"
                value={form.credentialId}
                onChange={(e) => setForm((prev) => ({ ...prev, credentialId: e.target.value }))}
                className={DASHBOARD_INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="cert-cred-url" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                URL Verifikasi (opsional)
              </label>
              <input
                id="cert-cred-url"
                type="url"
                value={form.credentialUrl}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, credentialUrl: e.target.value }));
                  setErrors((prev) => ({ ...prev, credentialUrl: undefined }));
                }}
                placeholder="https://..."
                aria-invalid={Boolean(errors.credentialUrl)}
                aria-describedby={errors.credentialUrl ? "cert-cred-url-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="cert-cred-url-err" message={errors.credentialUrl} />
            </div>

            <div>
              <label htmlFor="cert-sort" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Urutan Tampil
              </label>
              <input
                id="cert-sort"
                type="number"
                min={0}
                max={9999}
                value={form.sortOrder}
                onChange={(e) => setForm((prev) => ({ ...prev, sortOrder: e.target.value }))}
                className={DASHBOARD_INPUT_CLASS}
              />
            </div>
          </div>

          <ImageUploadField
            id="cert-image"
            label="Gambar Sertifikat (khusus Landing Page)"
            value={form.imageUrl}
            onChange={(url) => setForm((prev) => ({ ...prev, imageUrl: url }))}
          />

          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm font-medium text-[var(--text)]">
            <input
              type="checkbox"
              checked={form.showInCv}
              onChange={(e) => setForm((prev) => ({ ...prev, showInCv: e.target.checked }))}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>Sertakan di CV ATS (sebagai teks)</span>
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
              <span>{saveMutation.isPending ? "Menyimpan..." : "Simpan Sertifikat"}</span>
            </button>
          </div>
        </form>
      ) : null}

      {certsQuery.isLoading ? (
        <AdminLoadingSkeleton />
      ) : certsQuery.isError ? (
        <AdminErrorCard
          title="Gagal memuat daftar sertifikat"
          error={certsQuery.error}
          onRetry={() => void certsQuery.refetch()}
        />
      ) : certificates.length === 0 ? (
        <div className="bento-tile p-8 text-center text-sm text-[var(--muted)]">
          Belum ada sertifikat yang ditambahkan.
        </div>
      ) : (
        <div className="space-y-3">
          {certificates.map((cert) => (
            <article
              key={cert.id}
              className="bento-tile flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
            >
              <div className="flex min-w-0 items-center gap-4">
                <div className="h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)]">
                  {isSafeMediaUrl(cert.imageUrl) ? (
                    <img src={cert.imageUrl} alt={cert.title} className="h-full w-full object-cover" />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-[var(--accent-text)]">
                      <FaIcon icon="fa-solid fa-certificate" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-[var(--text)]">{cert.title}</h2>
                    {cert.showInCv ? (
                      <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-400 [[data-theme=light]_&]:text-emerald-700">
                        Tampil di CV
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-[var(--muted)]">
                    {cert.issuer} · {cert.issueDate}
                    {cert.credentialId ? ` · ID: ${cert.credentialId}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button type="button" onClick={() => openEdit(cert)} className="tactile-btn">
                  <FaIcon icon="fa-solid fa-pen-to-square" />
                  <span>Edit</span>
                </button>
                <DeleteConfirmButton
                  isPending={deleteMutation.isPending}
                  onConfirm={() => deleteMutation.mutate(cert.id)}
                />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
