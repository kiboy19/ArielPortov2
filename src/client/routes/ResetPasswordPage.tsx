import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { AuthBanner, AuthShell, PasswordField, extractAuthError } from "../components/AuthShell";
import { authClient } from "../lib/auth-client";
import { FaIcon } from "../lib/icons";

/** Password reset completion page consuming ?token= from the recovery email URL. */
export function ResetPasswordPage() {
  const location = useRouterState({ select: (state) => state.location });
  const routerSearch = location.search as Record<string, unknown> | undefined;
  const routerToken =
    typeof routerSearch?.token === "string"
      ? routerSearch.token
      : new URLSearchParams(location.searchStr ?? "").get("token");
  const windowToken =
    typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("token") : null;
  const token = (routerToken || windowToken || "").trim();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (error) {
      alertRef.current?.focus();
    }
  }, [error]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (newPassword.length < 8) {
      setError("Password baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Konfirmasi password tidak cocok.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const result = await authClient.resetPassword({
        newPassword,
        token,
      });

      if (result?.error) {
        setError(
          extractAuthError(
            result.error,
            null,
            "Token reset tidak valid atau sudah kedaluwarsa. Minta tautan baru."
          )
        );
        return;
      }

      setCompleted(true);
    } catch (caught) {
      setError(
        extractAuthError(caught as never, caught, "Gagal mengatur ulang password. Silakan coba lagi.")
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      icon="fa-solid fa-shield-halved"
      title="Atur Ulang Password"
      subtitle="Tetapkan password baru untuk akun admin dashboard Anda."
      backTo={completed ? null : "/login"}
      backLabel="Kembali ke Login"
    >
      {!token ? (
        <div className="space-y-4">
          <AuthBanner
            variant="error"
            message="Token reset password tidak ditemukan pada tautan ini. Ajukan tautan pemulihan baru untuk melanjutkan."
          />
          <Link to="/forgot-password" className="tactile-btn tactile-btn-accent w-full">
            <FaIcon icon="fa-solid fa-key" />
            <span>Minta Tautan Baru</span>
          </Link>
        </div>
      ) : completed ? (
        <div className="space-y-5">
          <AuthBanner
            variant="success"
            message="Password berhasil diperbarui. Silakan masuk menggunakan password baru Anda."
          />
          <Link to="/login" className="tactile-btn tactile-btn-accent w-full">
            <FaIcon icon="fa-solid fa-lock" />
            <span>Masuk Sekarang</span>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {error ? <AuthBanner ref={alertRef} variant="error" message={error} /> : null}

          <PasswordField
            id="reset-new-password"
            label="Password Baru"
            value={newPassword}
            onChange={setNewPassword}
            autoComplete="new-password"
            disabled={submitting}
          />

          <PasswordField
            id="reset-confirm-password"
            label="Konfirmasi Password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
            placeholder="Ulangi password baru"
            disabled={submitting}
          />

          <button
            type="submit"
            disabled={submitting}
            className="tactile-btn tactile-btn-accent w-full disabled:cursor-not-allowed disabled:opacity-60"
          >
            <FaIcon icon={submitting ? "fa-solid fa-spinner" : "fa-solid fa-check"} spin={submitting} />
            <span>{submitting ? "Menyimpan..." : "Simpan Password Baru"}</span>
          </button>
        </form>
      )}
    </AuthShell>
  );
}
