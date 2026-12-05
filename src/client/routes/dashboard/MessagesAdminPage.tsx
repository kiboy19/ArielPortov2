import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AdminBanner,
  AdminErrorCard,
  AdminLoadingSkeleton,
  AdminPageHeader,
  DeleteConfirmButton,
  getErrorMessage,
  invalidateCmsCaches,
  useUnauthorizedRedirect,
} from "../../components/dashboard/dashboard-shared";
import { formatIdDate } from "../../components/landing/bento-shared";
import { apiFetch, type ContactMessageDto } from "../../lib/api";
import { FaIcon } from "../../lib/icons";

/** CMS module (/dashboard/messages) for reading, marking read, replying, and deleting contact messages. */
export function MessagesAdminPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");
  const [feedback, setFeedback] = useState<{ variant: "success" | "error"; message: string } | null>(
    null
  );

  const messagesQuery = useQuery({
    queryKey: ["admin", "messages"],
    queryFn: () => apiFetch<{ messages: ContactMessageDto[] }>("/api/admin/messages"),
  });

  useUnauthorizedRedirect(messagesQuery.error);

  const toggleReadMutation = useMutation({
    mutationFn: (msg: ContactMessageDto) =>
      apiFetch<{ message: ContactMessageDto }>(`/api/admin/messages/${msg.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isRead: !msg.isRead }),
      }),
    onSuccess: async () => {
      await invalidateCmsCaches(queryClient, [["admin", "messages"]]);
    },
    onError: (err) => {
      setFeedback({ variant: "error", message: getErrorMessage(err, "Gagal mengubah status pesan.") });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch<{ ok: boolean }>(`/api/admin/messages/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      setFeedback({ variant: "success", message: "Pesan berhasil dihapus." });
      await invalidateCmsCaches(queryClient, [["admin", "messages"]]);
    },
    onError: (err) => {
      setFeedback({ variant: "error", message: getErrorMessage(err, "Gagal menghapus pesan.") });
    },
  });

  const allMessages = messagesQuery.data?.messages ?? [];
  const unreadCount = allMessages.filter((m) => !m.isRead).length;
  const messages = allMessages.filter((m) => {
    if (filter === "unread") return !m.isRead;
    if (filter === "read") return m.isRead;
    return true;
  });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Pesan Kontak"
        description={`Kotak masuk rekruter dan kolaborasi (${unreadCount} pesan belum dibaca).`}
        action={
          <div role="group" aria-label="Filter status pesan" className="inline-flex gap-1.5">
            {(
              [
                { value: "all", label: "Semua" },
                { value: "unread", label: "Belum Dibaca" },
                { value: "read", label: "Sudah Dibaca" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                aria-pressed={filter === tab.value}
                onClick={() => setFilter(tab.value)}
                className={
                  filter === tab.value
                    ? "tactile-btn tactile-btn-accent text-xs"
                    : "tactile-btn text-xs"
                }
              >
                {tab.label}
              </button>
            ))}
          </div>
        }
      />

      {feedback ? (
        <AdminBanner
          variant={feedback.variant}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      ) : null}

      {messagesQuery.isLoading ? (
        <AdminLoadingSkeleton />
      ) : messagesQuery.isError ? (
        <AdminErrorCard
          title="Gagal memuat kotak pesan"
          error={messagesQuery.error}
          onRetry={() => void messagesQuery.refetch()}
        />
      ) : messages.length === 0 ? (
        <div className="bento-tile p-8 text-center text-sm text-[var(--muted)]">
          Tidak ada pesan pada kategori ini.
        </div>
      ) : (
        <div className="space-y-3">
          {messages.map((msg) => (
            <article
              key={msg.id}
              className={`bento-tile space-y-3 p-5 ${
                !msg.isRead ? "border-[var(--accent)]/55" : ""
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!msg.isRead ? (
                      <span className="rounded-full border border-[var(--accent)]/40 bg-[var(--accent)]/15 px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-text)]">
                        Belum Dibaca
                      </span>
                    ) : (
                      <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-xs font-semibold text-[var(--muted)]">
                        Dibaca
                      </span>
                    )}
                    <h2 className="font-display text-lg font-bold text-[var(--text)]">{msg.subject}</h2>
                  </div>

                  <p className="text-xs text-[var(--muted)]">
                    <strong className="text-[var(--text)]">{msg.senderName}</strong> ·{" "}
                    <span className="font-mono">{msg.senderEmail}</span> ·{" "}
                    {formatIdDate(msg.createdAt)}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleReadMutation.mutate(msg)}
                    disabled={toggleReadMutation.isPending}
                    className="tactile-btn"
                  >
                    <FaIcon icon={msg.isRead ? "fa-solid fa-envelope" : "fa-solid fa-check"} />
                    <span>{msg.isRead ? "Tandai Belum Dibaca" : "Tandai Dibaca"}</span>
                  </button>

                  <a
                    href={`mailto:${msg.senderEmail}?subject=${encodeURIComponent(`Re: ${msg.subject}`)}`}
                    className="tactile-btn tactile-btn-accent"
                  >
                    <FaIcon icon="fa-solid fa-paper-plane" />
                    <span>Balas Email</span>
                  </a>

                  <DeleteConfirmButton
                    isPending={deleteMutation.isPending}
                    onConfirm={() => deleteMutation.mutate(msg.id)}
                  />
                </div>
              </div>

              <p className="whitespace-pre-line rounded-xl border border-[var(--border)] bg-[var(--bg)]/60 p-3.5 text-sm leading-relaxed text-[var(--text)]">
                {msg.message}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
