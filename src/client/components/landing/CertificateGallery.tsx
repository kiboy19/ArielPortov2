import { useEffect, useRef, useState } from "react";
import type { CertificateDto } from "../../lib/api";
import { FaIcon } from "../../lib/icons";
import { CobaltMediaTile, isSafeMediaUrl, isSafeUrl } from "./bento-shared";

export interface CertificateGalleryProps {
  certificates: CertificateDto[];
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector =
    'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
  return Array.from(container.querySelectorAll<HTMLElement>(selector));
}

export function CertificateGallery({ certificates }: CertificateGalleryProps) {
  const [selected, setSelected] = useState<CertificateDto | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!selected) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setSelected(null);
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
  }, [selected]);

  const safeCredentialUrl = selected && isSafeUrl(selected.credentialUrl) ? selected.credentialUrl : null;

  return (
    <section id="certs" className="py-16">
      <div className="mb-8">
        <h2 className="font-display text-[clamp(1.85rem,3.6vw,2.85rem)] font-bold text-[var(--text)]">
          Sertifikat
        </h2>
        <p className="mt-2 max-w-[60ch] text-base text-[var(--muted)]">
          Klik kartu untuk pratinjau penuh — pada CV ATS sertifikat dirender murni sebagai teks bersih.
        </p>
      </div>

      {certificates.length === 0 ? (
        <div className="bento-tile p-8 text-center text-sm text-[var(--muted)]">
          Belum ada sertifikat yang ditambahkan.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {certificates.map((cert) => (
            <button
              key={cert.id}
              type="button"
              onClick={() => setSelected(cert)}
              className="group flex cursor-zoom-in flex-col overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface)] text-left transition duration-200 hover:-translate-y-1 hover:border-[var(--accent)]"
            >
              <div className="h-[185px] w-full overflow-hidden border-b border-[var(--border)] bg-[var(--surface-2)]">
                <CobaltMediaTile
                  src={cert.imageUrl}
                  alt={cert.title}
                  icon="fa-solid fa-certificate"
                  badge={cert.issueDate}
                  title={cert.issuer}
                  subtitle={cert.credentialId ? `ID: ${cert.credentialId}` : undefined}
                  imgClassName="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>

              <div className="flex flex-1 flex-col justify-between gap-2 p-4 sm:p-5">
                <div>
                  <h3 className="font-display text-base font-bold text-[var(--text)]">{cert.title}</h3>
                  <p className="mt-1 text-xs text-[var(--muted)] sm:text-sm">
                    {cert.issuer} • {cert.issueDate}
                  </p>
                </div>
                {cert.credentialId ? (
                  <p className="font-mono text-[11px] text-[var(--accent-text)]">ID: {cert.credentialId}</p>
                ) : null}
              </div>
            </button>
          ))}
        </div>
      )}

      {selected ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setSelected(null);
            }
          }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cert-lightbox-title"
            className="w-full max-w-[760px] rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 id="cert-lightbox-title" className="font-display text-lg font-bold text-[var(--text)]">
                {selected.title}
              </h3>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Tutup pratinjau sertifikat"
                className="tactile-btn shrink-0"
              >
                <FaIcon icon="fa-solid fa-xmark" />
                <span>Tutup</span>
              </button>
            </div>

            {isSafeMediaUrl(selected.imageUrl) ? (
              <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                <img
                  src={selected.imageUrl}
                  alt={selected.title}
                  className="max-h-[65vh] w-full object-contain"
                />
              </div>
            ) : (
              <CobaltMediaTile
                src={null}
                alt={selected.title}
                icon="fa-solid fa-certificate"
                badge={selected.issueDate}
                title={selected.issuer}
                subtitle={selected.credentialId ? `Credential ID: ${selected.credentialId}` : "Sertifikat Terverifikasi"}
                fallbackClassName="min-h-[220px] rounded-xl border border-[var(--border)] p-6"
              />
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-[var(--muted)]">
                {selected.issuer} • {selected.issueDate}
                {selected.credentialId ? ` • ID: ${selected.credentialId}` : ""}
              </p>

              {safeCredentialUrl ? (
                <a
                  href={safeCredentialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tactile-btn tactile-btn-accent"
                >
                  <FaIcon icon="fa-solid fa-arrow-up-right-from-square" />
                  <span>Verifikasi Kredensial</span>
                </a>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
