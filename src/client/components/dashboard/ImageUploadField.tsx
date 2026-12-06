import { useId, useState, type ChangeEvent } from "react";
import { apiFetch } from "../../lib/api";
import { FaIcon } from "../../lib/icons";
import { isSafeMediaUrl } from "../landing/bento-shared";
import { getErrorMessage } from "./dashboard-shared";

export interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  uploader?: (file: File) => Promise<string>;
  hint?: string;
  id?: string;
  allowIco?: boolean;
}

const MAX_CLIENT_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const ALLOWED_ICO_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/x-icon",
  "image/vnd.microsoft.icon",
]);

async function defaultImageUploader(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await apiFetch<{ url: string }>("/api/admin/upload", {
    method: "POST",
    body: formData,
  });
  return res.url;
}

/** Accessible image file uploader with multipart POST /api/admin/upload, inline error, preview, and clear action. */
export function ImageUploadField({
  label,
  value,
  onChange,
  uploader = defaultImageUploader,
  hint = "Format PNG, JPEG, atau WebP (maks. 5 MB).",
  id,
  allowIco = false,
}: ImageUploadFieldProps) {
  const generatedId = useId();
  const inputId = id ?? `upload-${generatedId}`;
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasValidPreview = isSafeMediaUrl(value);
  const allowedMimes = allowIco ? ALLOWED_ICO_MIMES : ALLOWED_MIME_TYPES;
  const acceptAttr = allowIco
    ? "image/png,image/jpeg,image/webp,image/x-icon,.ico"
    : "image/png,image/jpeg,image/webp";

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const isIcoByName = allowIco && file.name.toLowerCase().endsWith(".ico");
    if (file.type && !allowedMimes.has(file.type) && !isIcoByName) {
      setError(
        allowIco
          ? "Format ikon harus PNG, JPEG, WebP, atau ICO."
          : "Format gambar harus PNG, JPEG, atau WebP."
      );
      return;
    }

    if (file.size > MAX_CLIENT_BYTES) {
      setError("Ukuran gambar melebihi batas 5 MB.");
      return;
    }

    setError(null);
    setUploading(true);
    try {
      const uploadedUrl = await uploader(file);
      onChange(uploadedUrl);
    } catch (caught) {
      setError(getErrorMessage(caught, "Gagal mengunggah gambar."));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2.5">
      <label htmlFor={inputId} className="block text-sm font-medium text-[var(--text)]">
        {label}
      </label>

      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-3.5 sm:flex-row sm:items-center">
        {hasValidPreview ? (
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg)]">
            <img src={value} alt={label} className="h-full w-full object-cover" />
          </div>
        ) : (
          <div
            aria-hidden="true"
            className="grid h-20 w-20 shrink-0 place-items-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg)] text-[var(--muted)]"
          >
            <FaIcon icon="fa-solid fa-upload" />
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              id={inputId}
              type="file"
              accept={acceptAttr}
              disabled={uploading}
              aria-busy={uploading}
              onChange={(event) => void handleFileChange(event)}
              className="block max-w-full text-xs text-[var(--muted)] file:mr-3 file:min-h-[44px] file:cursor-pointer file:rounded-xl file:border file:border-[var(--border)] file:bg-[var(--surface)] file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-[var(--text)] hover:file:border-[var(--accent)] disabled:opacity-60"
            />

            {value ? (
              <button
                type="button"
                disabled={uploading}
                onClick={() => {
                  setError(null);
                  onChange("");
                }}
                className="tactile-btn text-xs"
              >
                <FaIcon icon="fa-solid fa-trash" />
                <span>Hapus gambar</span>
              </button>
            ) : null}
          </div>

          {uploading ? (
            <p role="status" className="inline-flex items-center gap-2 text-xs font-medium text-[var(--accent-text)]">
              <FaIcon icon="fa-solid fa-spinner" spin />
              <span>Mengunggah gambar...</span>
            </p>
          ) : value ? (
            <p className="truncate font-mono text-xs text-[var(--muted)]">{value}</p>
          ) : hint ? (
            <p className="text-xs text-[var(--muted)]">{hint}</p>
          ) : null}
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="flex items-center gap-2 text-xs font-medium text-red-400 [[data-theme=light]_&]:text-red-700"
        >
          <FaIcon icon="fa-solid fa-triangle-exclamation" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
