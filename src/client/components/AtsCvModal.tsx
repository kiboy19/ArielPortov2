import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, type CvDataDto } from "../lib/api";
import { FaIcon } from "../lib/icons";
import { AtsCvSheet } from "./AtsCvSheet";
import { getFocusableElements } from "./landing/bento-shared";

export interface AtsCvModalProps {
  open: boolean;
  onClose: () => void;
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
          <AtsCvSheet
            data={data}
            isLoading={isLoading}
            isError={isError}
            error={error}
            onRetry={() => void refetch()}
          />
        </div>
      </div>
    </div>
  );
}
