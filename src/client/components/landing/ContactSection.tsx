import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiFetch, ApiError } from "../../lib/api";
import { FaIcon } from "../../lib/icons";
import { handleTilePointerMove } from "./bento-shared";

export interface ContactSectionProps {
  email?: string | null;
  location?: string | null;
}

interface ContactFormValues {
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
  website_hp: string;
}

type FieldErrors = Partial<Record<keyof Omit<ContactFormValues, "website_hp">, string>>;

const INITIAL_VALUES: ContactFormValues = {
  senderName: "",
  senderEmail: "",
  subject: "",
  message: "",
  website_hp: "",
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateForm(values: ContactFormValues): FieldErrors {
  const errors: FieldErrors = {};
  if (!values.senderName.trim()) {
    errors.senderName = "Nama pengirim wajib diisi.";
  }
  const email = values.senderEmail.trim();
  if (!email) {
    errors.senderEmail = "Email wajib diisi.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.senderEmail = "Format email tidak valid.";
  }
  if (!values.subject.trim()) {
    errors.subject = "Subjek pesan wajib diisi.";
  }
  if (!values.message.trim()) {
    errors.message = "Pesan wajib diisi.";
  }
  return errors;
}

export function ContactSection({ email, location }: ContactSectionProps) {
  const [values, setValues] = useState<ContactFormValues>(INITIAL_VALUES);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [sentSuccess, setSentSuccess] = useState(false);

  const mutation = useMutation({
    mutationFn: (payload: ContactFormValues) =>
      apiFetch<{ message: { id: number; createdAt: string } }>("/api/contact", {
        method: "POST",
        body: JSON.stringify({
          senderName: payload.senderName.trim(),
          senderEmail: payload.senderEmail.trim(),
          subject: payload.subject.trim(),
          message: payload.message.trim(),
          website_hp: payload.website_hp,
        }),
      }),
    onSuccess: () => {
      setValues(INITIAL_VALUES);
      setFieldErrors({});
      setSentSuccess(true);
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSentSuccess(false);

    const errors = validateForm(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    mutation.mutate(values);
  };

  const updateField = (field: keyof ContactFormValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (field !== "website_hp" && fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (sentSuccess) setSentSuccess(false);
  };

  const serverError =
    mutation.error instanceof ApiError
      ? mutation.error.message
      : mutation.isError
        ? "Gagal mengirim pesan. Silakan coba lagi."
        : null;

  return (
    <section id="contact" className="pt-16 pb-20">
      <div
        onMouseMove={handleTilePointerMove}
        className="bento-tile grid grid-cols-1 items-center gap-8 p-6 sm:p-9 lg:grid-cols-[1fr_1.15fr]"
      >
        <div>
          <h2 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-bold text-[var(--text)]">
            Ajak saya bergabung di tim Anda.
          </h2>
          <p className="mt-3 max-w-[46ch] text-base leading-relaxed text-[var(--muted)]">
            Kirim detail lowongan, peluang kolaborasi, atau jadwal interview langsung lewat formulir
            ini.
          </p>

          <div className="mt-6 space-y-2 text-sm text-[var(--muted)]">
            {email ? (
              <div className="flex items-center gap-2.5">
                <FaIcon icon="fa-solid fa-envelope" className="text-[var(--accent-text)]" />
                <a href={`mailto:${email}`} className="hover:text-[var(--text)]">
                  {email}
                </a>
              </div>
            ) : null}
            {location ? (
              <div className="flex items-center gap-2.5">
                <FaIcon icon="fa-solid fa-location-dot" className="text-[var(--accent-text)]" />
                <span>{location}</span>
              </div>
            ) : null}
          </div>
        </div>

        <form noValidate onSubmit={handleSubmit} className="grid gap-3.5">
          {/* Honeypot field kept completely off-screen from real users */}
          <div aria-hidden="true" className="sr-only">
            <label htmlFor="contact-website-hp">Website</label>
            <input
              id="contact-website-hp"
              name="website_hp"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={values.website_hp}
              onChange={(e) => updateField("website_hp", e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="contact-name" className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
                Nama &amp; Perusahaan
              </label>
              <input
                id="contact-name"
                type="text"
                value={values.senderName}
                onChange={(e) => updateField("senderName", e.target.value)}
                aria-invalid={Boolean(fieldErrors.senderName)}
                aria-describedby={fieldErrors.senderName ? "contact-name-err" : undefined}
                placeholder="Contoh: Budi — PT Teknologi"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)]/70"
              />
              {fieldErrors.senderName ? (
                <p id="contact-name-err" className="mt-1 text-xs text-red-400 [[data-theme=light]_&]:text-red-700">
                  {fieldErrors.senderName}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="contact-email" className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
                Email
              </label>
              <input
                id="contact-email"
                type="email"
                value={values.senderEmail}
                onChange={(e) => updateField("senderEmail", e.target.value)}
                aria-invalid={Boolean(fieldErrors.senderEmail)}
                aria-describedby={fieldErrors.senderEmail ? "contact-email-err" : undefined}
                placeholder="nama@perusahaan.com"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)]/70"
              />
              {fieldErrors.senderEmail ? (
                <p id="contact-email-err" className="mt-1 text-xs text-red-400 [[data-theme=light]_&]:text-red-700">
                  {fieldErrors.senderEmail}
                </p>
              ) : null}
            </div>
          </div>

          <div>
            <label htmlFor="contact-subject" className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
              Subjek
            </label>
            <input
              id="contact-subject"
              type="text"
              value={values.subject}
              onChange={(e) => updateField("subject", e.target.value)}
              aria-invalid={Boolean(fieldErrors.subject)}
              aria-describedby={fieldErrors.subject ? "contact-subject-err" : undefined}
              placeholder="Undangan Interview / Kolaborasi Project"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)]/70"
            />
            {fieldErrors.subject ? (
              <p id="contact-subject-err" className="mt-1 text-xs text-red-400 [[data-theme=light]_&]:text-red-700">
                {fieldErrors.subject}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="contact-message" className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
              Pesan
            </label>
            <textarea
              id="contact-message"
              rows={4}
              value={values.message}
              onChange={(e) => updateField("message", e.target.value)}
              aria-invalid={Boolean(fieldErrors.message)}
              aria-describedby={fieldErrors.message ? "contact-message-err" : undefined}
              placeholder="Tuliskan kebutuhan tim atau jadwal diskusi..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)]/70"
            />
            {fieldErrors.message ? (
              <p id="contact-message-err" className="mt-1 text-xs text-red-400 [[data-theme=light]_&]:text-red-700">
                {fieldErrors.message}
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
              <span>Pesan berhasil dikirim! Terima kasih telah menghubungi saya.</span>
            </div>
          ) : null}

          <div>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="tactile-btn tactile-btn-accent disabled:cursor-not-allowed disabled:opacity-60"
            >
              <FaIcon
                icon={mutation.isPending ? "fa-solid fa-spinner" : "fa-solid fa-paper-plane"}
                spin={mutation.isPending}
              />
              <span>{mutation.isPending ? "Mengirim..." : "Kirim Pesan"}</span>
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
