import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImageUploadField } from "../../components/dashboard/ImageUploadField";
import {
  AdminBanner,
  AdminErrorCard,
  AdminLoadingSkeleton,
  AdminPageHeader,
  DASHBOARD_INPUT_CLASS,
  DASHBOARD_TEXTAREA_CLASS,
  FieldError,
  getErrorMessage,
  invalidateCmsCaches,
  useUnauthorizedRedirect,
} from "../../components/dashboard/dashboard-shared";
import { isSafeMediaUrl, isSafeUrl } from "../../components/landing/bento-shared";
import { apiFetch, type ProfileDto } from "../../lib/api";
import { FaIcon } from "../../lib/icons";
import { applyFavicon } from "../../lib/seo";

interface ProfileFormValues {
  fullName: string;
  shortName: string;
  headline: string;
  availabilityText: string;
  location: string;
  campus: string;
  email: string;
  phone: string;
  websiteUrl: string;
  introText: string;
  portraitUrl: string;
  faviconUrl: string;
}

type ProfileErrors = Partial<Record<keyof ProfileFormValues, string>>;

const EMPTY_PROFILE_FORM: ProfileFormValues = {
  fullName: "",
  shortName: "",
  headline: "",
  availabilityText: "",
  location: "",
  campus: "",
  email: "",
  phone: "",
  websiteUrl: "",
  introText: "",
  portraitUrl: "",
  faviconUrl: "",
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toFormValues(profile: ProfileDto | null): ProfileFormValues {
  if (!profile) return EMPTY_PROFILE_FORM;
  return {
    fullName: profile.fullName ?? "",
    shortName: profile.shortName ?? "",
    headline: profile.headline ?? "",
    availabilityText: profile.availabilityText ?? "",
    location: profile.location ?? "",
    campus: profile.campus ?? "",
    email: profile.email ?? "",
    phone: profile.phone ?? "",
    websiteUrl: profile.websiteUrl ?? "",
    introText: profile.introText ?? "",
    portraitUrl: profile.portraitUrl ?? "",
    faviconUrl: profile.faviconUrl ?? "",
  };
}

function validateProfile(values: ProfileFormValues): ProfileErrors {
  const errors: ProfileErrors = {};
  if (!values.fullName.trim()) errors.fullName = "Nama lengkap wajib diisi.";
  if (!values.shortName.trim()) errors.shortName = "Nama singkat wajib diisi.";
  if (!values.headline.trim()) errors.headline = "Headline wajib diisi.";
  if (!values.availabilityText.trim()) errors.availabilityText = "Status ketersediaan wajib diisi.";
  if (!values.location.trim()) errors.location = "Lokasi wajib diisi.";
  if (!values.campus.trim()) errors.campus = "Kampus/institusi wajib diisi.";
  if (!values.email.trim()) {
    errors.email = "Email wajib diisi.";
  } else if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = "Format email tidak valid.";
  }
  if (values.websiteUrl.trim() && !isSafeUrl(values.websiteUrl.trim())) {
    errors.websiteUrl = "URL website harus diawali http(s):// atau /.";
  }
  if (values.portraitUrl.trim() && !isSafeMediaUrl(values.portraitUrl.trim())) {
    errors.portraitUrl = "URL foto harus diawali http(s):// atau /.";
  }
  if (values.faviconUrl.trim() && !isSafeMediaUrl(values.faviconUrl.trim())) {
    errors.faviconUrl = "URL favicon harus diawali http(s):// atau /.";
  }
  if (!values.introText.trim()) errors.introText = "Teks pengenalan wajib diisi.";
  return errors;
}

/** CMS module (/dashboard/profile) for editing biodata, intro text, and portrait image. */
export function ProfilePage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ProfileFormValues>(EMPTY_PROFILE_FORM);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [feedback, setFeedback] = useState<{ variant: "success" | "error"; message: string } | null>(
    null
  );

  const profileQuery = useQuery({
    queryKey: ["admin", "profile"],
    queryFn: () => apiFetch<{ profile: ProfileDto | null }>("/api/admin/profile"),
  });

  useUnauthorizedRedirect(profileQuery.error);

  useEffect(() => {
    if (profileQuery.data) {
      setForm(toFormValues(profileQuery.data.profile));
      applyFavicon(profileQuery.data.profile?.faviconUrl);
    }
  }, [profileQuery.data]);

  const saveMutation = useMutation({
    mutationFn: (values: ProfileFormValues) =>
      apiFetch<{ profile: ProfileDto }>("/api/admin/profile", {
        method: "PUT",
        body: JSON.stringify({
          fullName: values.fullName.trim(),
          shortName: values.shortName.trim(),
          headline: values.headline.trim(),
          availabilityText: values.availabilityText.trim(),
          location: values.location.trim(),
          campus: values.campus.trim(),
          email: values.email.trim(),
          phone: values.phone.trim(),
          websiteUrl: values.websiteUrl.trim(),
          introText: values.introText.trim(),
          portraitUrl: values.portraitUrl.trim(),
          faviconUrl: values.faviconUrl.trim(),
        }),
      }),
    onSuccess: async (res) => {
      setForm(toFormValues(res.profile));
      setErrors({});
      applyFavicon(res.profile.faviconUrl, true);
      setFeedback({ variant: "success", message: "Profil berhasil disimpan." });
      await invalidateCmsCaches(queryClient, [["admin", "profile"]]);
    },
    onError: (err) => {
      setFeedback({
        variant: "error",
        message: getErrorMessage(err, "Gagal menyimpan profil."),
      });
    },
  });

  function updateField(field: keyof ProfileFormValues, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (feedback) setFeedback(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    const nextErrors = validateProfile(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    saveMutation.mutate(form);
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Kelola Profil"
        description="Perbarui identitas profesional, status ketersediaan, foto profil, dan teks pengenalan portofolio."
      />

      {profileQuery.isLoading ? (
        <AdminLoadingSkeleton rows={3} />
      ) : profileQuery.isError ? (
        <AdminErrorCard
          title="Gagal memuat data profil"
          error={profileQuery.error}
          onRetry={() => void profileQuery.refetch()}
        />
      ) : (
        <form onSubmit={handleSubmit} noValidate className="bento-tile space-y-6 p-6 sm:p-8">
          {feedback ? (
            <AdminBanner
              variant={feedback.variant}
              message={feedback.message}
              onDismiss={() => setFeedback(null)}
            />
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-fullname" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Nama Lengkap
              </label>
              <input
                id="profile-fullname"
                type="text"
                value={form.fullName}
                onChange={(e) => updateField("fullName", e.target.value)}
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={errors.fullName ? "profile-fullname-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="profile-fullname-err" message={errors.fullName} />
            </div>

            <div>
              <label htmlFor="profile-shortname" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Nama Singkat
              </label>
              <input
                id="profile-shortname"
                type="text"
                value={form.shortName}
                onChange={(e) => updateField("shortName", e.target.value)}
                aria-invalid={Boolean(errors.shortName)}
                aria-describedby={errors.shortName ? "profile-shortname-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="profile-shortname-err" message={errors.shortName} />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="profile-headline" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Headline Profesional
              </label>
              <input
                id="profile-headline"
                type="text"
                value={form.headline}
                onChange={(e) => updateField("headline", e.target.value)}
                aria-invalid={Boolean(errors.headline)}
                aria-describedby={errors.headline ? "profile-headline-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="profile-headline-err" message={errors.headline} />
            </div>

            <div>
              <label htmlFor="profile-availability" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Status Ketersediaan
              </label>
              <input
                id="profile-availability"
                type="text"
                value={form.availabilityText}
                onChange={(e) => updateField("availabilityText", e.target.value)}
                aria-invalid={Boolean(errors.availabilityText)}
                aria-describedby={errors.availabilityText ? "profile-availability-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="profile-availability-err" message={errors.availabilityText} />
            </div>

            <div>
              <label htmlFor="profile-location" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Lokasi
              </label>
              <input
                id="profile-location"
                type="text"
                value={form.location}
                onChange={(e) => updateField("location", e.target.value)}
                aria-invalid={Boolean(errors.location)}
                aria-describedby={errors.location ? "profile-location-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="profile-location-err" message={errors.location} />
            </div>

            <div>
              <label htmlFor="profile-campus" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Kampus / Institusi
              </label>
              <input
                id="profile-campus"
                type="text"
                value={form.campus}
                onChange={(e) => updateField("campus", e.target.value)}
                aria-invalid={Boolean(errors.campus)}
                aria-describedby={errors.campus ? "profile-campus-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="profile-campus-err" message={errors.campus} />
            </div>

            <div>
              <label htmlFor="profile-email" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Email Kontak
              </label>
              <input
                id="profile-email"
                type="email"
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "profile-email-err" : undefined}
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="profile-email-err" message={errors.email} />
            </div>

            <div>
              <label htmlFor="profile-phone" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Nomor Telepon (opsional)
              </label>
              <input
                id="profile-phone"
                type="text"
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                className={DASHBOARD_INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="profile-website" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
                Website URL (opsional)
              </label>
              <input
                id="profile-website"
                type="url"
                value={form.websiteUrl}
                onChange={(e) => updateField("websiteUrl", e.target.value)}
                aria-invalid={Boolean(errors.websiteUrl)}
                aria-describedby={errors.websiteUrl ? "profile-website-err" : undefined}
                placeholder="https://ariel.web.id"
                className={DASHBOARD_INPUT_CLASS}
              />
              <FieldError id="profile-website-err" message={errors.websiteUrl} />
            </div>
          </div>

          <div>
            <label htmlFor="profile-intro" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
              Teks Pengenalan (Sumber untuk Landing Hero &amp; Ringkasan CV ATS)
            </label>
            <textarea
              id="profile-intro"
              rows={4}
              value={form.introText}
              onChange={(e) => updateField("introText", e.target.value)}
              aria-invalid={Boolean(errors.introText)}
              aria-describedby={errors.introText ? "profile-intro-err" : undefined}
              className={DASHBOARD_TEXTAREA_CLASS}
            />
            <FieldError id="profile-intro-err" message={errors.introText} />
          </div>

          <ImageUploadField
            id="profile-portrait"
            label="Foto Profil"
            value={form.portraitUrl}
            onChange={(url) => updateField("portraitUrl", url)}
          />

          <div className="space-y-3">
            <ImageUploadField
              id="profile-favicon"
              label="Favicon Website"
              value={form.faviconUrl}
              onChange={(url) => updateField("faviconUrl", url)}
              allowIco
              hint="Format PNG, WebP, JPEG, atau ICO (rasio 1:1, mis. 64×64 atau 192×192 px). Kosongkan untuk memakai ikon default."
            />
            <FieldError id="profile-favicon-err" message={errors.faviconUrl} />

            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 px-3.5 py-2.5 text-xs text-[var(--muted)]">
              <span className="font-semibold text-[var(--text)]">Pratinjau Tab Browser:</span>
              <div className="inline-flex max-w-xs items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 shadow-sm">
                <img
                  src={isSafeMediaUrl(form.faviconUrl) ? form.faviconUrl : "/favicon.ico"}
                  alt="Pratinjau Favicon"
                  className="h-4 w-4 shrink-0 rounded-sm object-contain"
                />
                <span className="truncate font-medium text-[var(--text)]">
                  {form.shortName || "Ariel Septiadi"} — {form.headline || "Portfolio"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="tactile-btn tactile-btn-accent disabled:opacity-60"
            >
              <FaIcon
                icon={saveMutation.isPending ? "fa-solid fa-spinner" : "fa-solid fa-check"}
                spin={saveMutation.isPending}
              />
              <span>{saveMutation.isPending ? "Menyimpan..." : "Simpan Profil"}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
