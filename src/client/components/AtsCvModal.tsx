import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, type CvDataDto, type ExperienceDto } from "../lib/api";
import { FaIcon } from "../lib/icons";

export interface AtsCvModalProps {
  open: boolean;
  onClose: () => void;
}

function formatPeriod(startDate: string, endDate: string | null): string {
  return `${startDate} - ${endDate?.trim() || "Sekarang"}`;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector =
    'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
  return Array.from(container.querySelectorAll<HTMLElement>(selector));
}

function ExperienceTextSection({ title, items }: { title: string; items: ExperienceDto[] }) {
  if (items.length === 0) return null;
  return (
    <section className="mt-5">
      <h4 className="border-b border-slate-300 pb-1 font-sans text-xs font-bold tracking-wider text-slate-900 uppercase">
        {title}
      </h4>
      <div className="mt-2.5 grid gap-3">
        {items.map((exp) => (
          <div key={exp.id} className="text-sm text-slate-800">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <strong className="font-semibold text-slate-900">
                {exp.role} — {exp.organization}
                {exp.location ? ` (${exp.location})` : ""}
              </strong>
              <span className="text-xs text-slate-600">{formatPeriod(exp.startDate, exp.endDate)}</span>
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-slate-700">{exp.description}</p>
            {exp.tags.length > 0 ? (
              <p className="mt-1 text-xs text-slate-600">Fokus: {exp.tags.join(", ")}</p>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}

/** Accessible text-only ATS CV preview dialog wired to GET /api/cv/data and /api/cv/pdf. */
export function AtsCvModal({ open, onClose }: AtsCvModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["cv", "data"],
    queryFn: () => apiFetch<CvDataDto>("/api/cv/data"),
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusables = getFocusableElements(dialogRef.current);
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [open]);

  if (!open) return null;

  const profile = data?.profile;
  const contactParts = [
    profile?.location,
    profile?.campus,
    profile?.email,
    profile?.phone,
    profile?.websiteUrl,
  ]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part));

  const profileEmailLower = profile?.email?.trim().toLowerCase();
  const visibleSocials = (data?.socials ?? []).filter((social) => {
    if (!profileEmailLower) return true;
    return social.url.trim().toLowerCase() !== `mailto:${profileEmailLower}`;
  });

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ats-cv-modal-title"
        className="flex max-h-[90vh] w-full max-w-[780px] flex-col overflow-hidden rounded-[22px] border border-[var(--border)] bg-[var(--surface)] shadow-2xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
          <div>
            <h2 id="ats-cv-modal-title" className="font-display text-lg font-bold text-[var(--text)]">
              Preview CV ATS-Friendly
            </h2>
            <p className="text-xs text-[var(--muted)]">
              Satu kolom teks bersih tanpa gambar sertifikat agar mudah dibaca sistem ATS.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a href="/api/cv/pdf" download="CV-Muhamad-Ariel-Septiadi.pdf" className="tactile-btn tactile-btn-accent">
              <FaIcon icon="fa-solid fa-download" />
              <span>Download PDF</span>
            </a>
            <a
              href="/api/cv/pdf?preview=1"
              target="_blank"
              rel="noopener noreferrer"
              className="tactile-btn"
            >
              <FaIcon icon="fa-solid fa-arrow-up-right-from-square" />
              <span>Buka Tab PDF</span>
            </a>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Tutup preview CV"
              className="tactile-btn"
            >
              <FaIcon icon="fa-solid fa-xmark" />
              <span>Tutup</span>
            </button>
          </div>
        </div>

        <div className="overflow-y-auto bg-[var(--bg)]/60 p-4 sm:p-6">
          <div className="mx-auto max-w-[680px] rounded-xl bg-white p-6 text-slate-900 shadow-md sm:p-8">
            {isLoading ? (
              <div className="space-y-3 py-6 text-sm text-slate-600">
                <p className="flex items-center gap-2 font-medium text-slate-800">
                  <FaIcon icon="fa-solid fa-spinner" spin />
                  <span>Memuat data CV terkurasi...</span>
                </p>
                <div className="h-4 w-2/3 rounded bg-slate-200" />
                <div className="h-3 w-full rounded bg-slate-100" />
                <div className="h-3 w-5/6 rounded bg-slate-100" />
              </div>
            ) : isError ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                <p className="font-semibold">
                  Gagal memuat pratinjau CV: {error instanceof Error ? error.message : "Terjadi kesalahan"}
                </p>
                <button
                  type="button"
                  onClick={() => void refetch()}
                  className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800"
                >
                  <FaIcon icon="fa-solid fa-rotate" />
                  <span>Coba Lagi</span>
                </button>
              </div>
            ) : (
              <div>
                <header className="border-b border-slate-800 pb-3">
                  <h3 className="font-sans text-xl font-bold tracking-tight text-slate-950">
                    {profile?.fullName || "Curriculum Vitae"}
                  </h3>
                  {profile?.headline ? (
                    <p className="mt-0.5 font-sans text-sm font-semibold text-blue-700">{profile.headline}</p>
                  ) : null}
                  {contactParts.length > 0 ? (
                    <p className="mt-1.5 text-xs text-slate-700">{contactParts.join("  |  ")}</p>
                  ) : null}
                  {visibleSocials.length > 0 ? (
                    <p className="mt-1 text-xs text-slate-700">
                      {visibleSocials.map((social, index) => (
                        <span key={social.id}>
                          {index > 0 ? "  |  " : ""}
                          {social.platform}: {social.url.replace(/^mailto:/i, "")}
                        </span>
                      ))}
                    </p>
                  ) : null}
                </header>

                {profile?.introText ? (
                  <section className="mt-4">
                    <h4 className="border-b border-slate-300 pb-1 font-sans text-xs font-bold tracking-wider text-slate-900 uppercase">
                      Ringkasan Profesional
                    </h4>
                    <p className="mt-2 text-[13px] leading-relaxed text-slate-800">{profile.introText}</p>
                  </section>
                ) : null}

                {(data?.hardSkills.length || data?.softSkills.length) ? (
                  <section className="mt-5">
                    <h4 className="border-b border-slate-300 pb-1 font-sans text-xs font-bold tracking-wider text-slate-900 uppercase">
                      Keahlian
                    </h4>
                    <div className="mt-2 space-y-1 text-[13px] text-slate-800">
                      {data?.hardSkills.length ? (
                        <p>
                          <strong>Hard Skills:</strong> {data.hardSkills.map((skill) => skill.name).join(", ")}
                        </p>
                      ) : null}
                      {data?.softSkills.length ? (
                        <p>
                          <strong>Soft Skills:</strong> {data.softSkills.map((skill) => skill.name).join(", ")}
                        </p>
                      ) : null}
                    </div>
                  </section>
                ) : null}

                <ExperienceTextSection title="Pengalaman Kerja" items={data?.workExperiences ?? []} />
                <ExperienceTextSection
                  title="Pendidikan & Akademik"
                  items={data?.academicExperiences ?? []}
                />

                {data?.projects.length ? (
                  <section className="mt-5">
                    <h4 className="border-b border-slate-300 pb-1 font-sans text-xs font-bold tracking-wider text-slate-900 uppercase">
                      Project Pilihan
                    </h4>
                    <div className="mt-2.5 grid gap-3">
                      {data.projects.map((project) => {
                        const links = [project.liveUrl, project.repoUrl].filter((url): url is string =>
                          Boolean(url)
                        );
                        return (
                          <div key={project.id} className="text-sm text-slate-800">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <strong className="font-semibold text-slate-900">
                                {project.title} — {project.category}
                              </strong>
                              <span className="text-xs text-slate-600">{project.year}</span>
                            </div>
                            <p className="mt-1 text-[13px] leading-relaxed text-slate-700">{project.summary}</p>
                            {project.stack.length > 0 ? (
                              <p className="mt-1 text-xs text-slate-600">
                                Tech Stack: {project.stack.join(", ")}
                              </p>
                            ) : null}
                            {links.length > 0 ? (
                              <p className="mt-0.5 text-xs text-slate-600">Tautan: {links.join("  |  ")}</p>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ) : null}

                <ExperienceTextSection
                  title="Pengalaman Organisasi"
                  items={data?.nonAcademicExperiences ?? []}
                />

                {data?.certificates.length ? (
                  <section className="mt-5">
                    <h4 className="border-b border-slate-300 pb-1 font-sans text-xs font-bold tracking-wider text-slate-900 uppercase">
                      Sertifikat (Teks Saja Tanpa Gambar)
                    </h4>
                    <ul className="mt-2 space-y-1 text-[13px] text-slate-800">
                      {data.certificates.map((cert) => (
                        <li key={cert.id}>
                          <strong>{cert.title}</strong> — {cert.issuer} ({cert.issueDate})
                          {cert.credentialId ? ` • ${cert.credentialId}` : ""}
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
