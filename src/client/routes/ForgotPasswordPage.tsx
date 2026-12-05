import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  AUTH_INPUT_CLASS,
  AuthBanner,
  AuthShell,
  extractAuthError,
} from "../components/AuthShell";
import { authClient } from "../lib/auth-client";
import { FaIcon } from "../lib/icons";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Password reset request page calling Better Auth /api/auth/request-password-reset. */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (error) {
      alertRef.current?.focus();
    }
  }, [error]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedEmail = email.trim();
    if (!EMAIL_RE.test(trimmedEmail)) {
      setError("Masukkan alamat email admin yang valid.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const redirectTo =
        typeof window !== "undefined" ? `${window.location.origin}/reset-password` : "/reset-password";
      const legacyClient = authClient as unknown as {
        forgetPassword?: typeof authClient.requestPasswordReset;
      };
      const requestReset =
        typeof authClient.requestPasswordReset === "function"
          ? authClient.requestPasswordReset
          : legacyClient.forgetPassword;

      if (!requestReset) {
        throw new Error("Metode reset password tidak tersedia.");
      }

      const result = await requestReset({
        email: trimmedEmail,
        redirectTo,
      });

      if (result?.error) {
        setError(extractAuthError(result.error, null, "Gagal mengirim tautan reset password."));
        return;
      }

      setSubmitted(true);
    } catch (caught) {
      setError(extractAuthError(null, caught, "Terjadi kesalahan saat mengirim permintaan reset."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      icon="fa-solid fa-key"
      title="Lupa Password"
      subtitle="Masukkan email pemilik situs untuk menerima tautan pemulihan password."
      backTo={submitted ? null : "/login"}
      backLabel="Kembali ke Login"
    >
      {submitted ? (
        <div className="space-y-5">
          <AuthBanner
            variant="success"
            message="Jika email terdaftar, tautan reset password telah dikirim."
          />
          <Link to="/login" className="tactile-btn tactile-btn-accent w-full">
            <FaIcon icon="fa-solid fa-arrow-left" />
            <span>Kembali ke Login</span>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {error ? <AuthBanner ref={alertRef} variant="error" message={error} /> : null}

          <div>
            <label htmlFor="forgot-email" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
              Email Admin
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              disabled={submitting}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@ariel.web.id"
              className={AUTH_INPUT_CLASS}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="tactile-btn tactile-btn-accent w-full disabled:cursor-not-allowed disabled:opacity-60"
          >
            <FaIcon icon={submitting ? "fa-solid fa-spinner" : "fa-solid fa-envelope"} spin={submitting} />
            <span>{submitting ? "Mengirim..." : "Kirim Tautan Reset"}</span>
          </button>
        </form>
      )}
    </AuthShell>
  );
}
