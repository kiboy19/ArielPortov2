import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  AUTH_INPUT_CLASS,
  AuthBanner,
  AuthShell,
  PasswordField,
  extractAuthError,
} from "../components/AuthShell";
import { authClient, settleSessionRefetch } from "../lib/auth-client";
import { FaIcon } from "../lib/icons";

/** Single-owner Better Auth sign-in page for the portfolio CMS dashboard. */
export function LoginPage() {
  const navigate = useNavigate();
  const { data: session, isPending: sessionPending, refetch } = authClient.useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!submitting && !sessionPending && session?.user) {
      void navigate({ to: "/dashboard", replace: true });
    }
  }, [navigate, session, sessionPending, submitting]);

  useEffect(() => {
    if (error) {
      alertRef.current?.focus();
    }
  }, [error]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Email dan password wajib diisi.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const result = await authClient.signIn.email({
        email: trimmedEmail,
        password,
      });

      if (result?.error) {
        setError(extractAuthError(result.error, null, "Email atau password tidak valid."));
        return;
      }

      await settleSessionRefetch(refetch);
      await navigate({ to: "/dashboard", replace: true });
    } catch (caught) {
      setError(extractAuthError(null, caught, "Gagal masuk. Periksa koneksi lalu coba lagi."));
    } finally {
      setSubmitting(false);
    }
  }

  if (!sessionPending && session?.user) {
    return null;
  }

  return (
    <AuthShell
      icon="fa-solid fa-lock"
      title="Masuk ke Dashboard"
      subtitle="Akses panel admin untuk mengelola konten portofolio, blog, pesan, dan CV ATS."
      backTo="/"
      backLabel="Kembali ke Portofolio"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {error ? <AuthBanner ref={alertRef} variant="error" message={error} /> : null}

        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-[var(--text)]">
            Email
          </label>
          <input
            id="login-email"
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

        <PasswordField
          id="login-password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          placeholder="Masukkan password admin"
          disabled={submitting}
        />

        <div className="flex items-center justify-end">
          <Link
            to="/forgot-password"
            className="inline-flex min-h-[44px] items-center text-sm font-medium text-[var(--accent-text)] hover:underline"
          >
            Lupa password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="tactile-btn tactile-btn-accent w-full disabled:cursor-not-allowed disabled:opacity-60"
        >
          <FaIcon
            icon={submitting ? "fa-solid fa-spinner" : "fa-solid fa-shield-halved"}
            spin={submitting}
          />
          <span>{submitting ? "Memverifikasi..." : "Masuk ke Dashboard"}</span>
        </button>
      </form>
    </AuthShell>
  );
}
