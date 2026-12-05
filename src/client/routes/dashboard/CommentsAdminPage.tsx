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
import { apiFetch, type AdminCommentDto } from "../../lib/api";
import { FaIcon } from "../../lib/icons";

/** CMS module (/dashboard/comments) for moderating guest blog comments. */
export function CommentsAdminPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<"all" | "approved" | "hidden">("all");
  const [feedback, setFeedback] = useState<{ variant: "success" | "error"; message: string } | null>(
    null
  );

  const commentsQuery = useQuery({
    queryKey: ["admin", "comments"],
    queryFn: () => apiFetch<{ comments: AdminCommentDto[] }>("/api/admin/comments"),
  });

  useUnauthorizedRedirect(commentsQuery.error);

  const toggleStatusMutation = useMutation({
    mutationFn: (comment: AdminCommentDto) =>
      apiFetch<{ comment: AdminCommentDto }>(`/api/admin/comments/${comment.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: comment.status === "approved" ? "hidden" : "approved" }),
      }),
    onSuccess: async () => {
      await invalidateCmsCaches(queryClient, [["admin", "comments"]], [["blog"]]);
    },
    onError: (err) => {
      setFeedback({ variant: "error", message: getErrorMessage(err, "Gagal mengubah status komentar.") });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch<{ ok: boolean }>(`/api/admin/comments/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      setFeedback({ variant: "success", message: "Komentar berhasil dihapus." });
      await invalidateCmsCaches(queryClient, [["admin", "comments"]], [["blog"]]);
    },
    onError: (err) => {
      setFeedback({ variant: "error", message: getErrorMessage(err, "Gagal menghapus komentar.") });
    },
  });

  const comments = (commentsQuery.data?.comments ?? []).filter((c) =>
    statusFilter === "all" ? true : c.status === statusFilter
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Moderasi Komentar"
        description="Tinjau komentar pembaca, tampilkan atau sembunyikan sementara, dan hapus komentar spam."
        action={
          <div role="group" aria-label="Filter status komentar" className="inline-flex gap-1.5">
            {(
              [
                { value: "all", label: "Semua" },
                { value: "approved", label: "Tampil" },
                { value: "hidden", label: "Tersembunyi" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                aria-pressed={statusFilter === tab.value}
                onClick={() => setStatusFilter(tab.value)}
                className={
                  statusFilter === tab.value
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

      {commentsQuery.isLoading ? (
        <AdminLoadingSkeleton />
      ) : commentsQuery.isError ? (
        <AdminErrorCard
          title="Gagal memuat daftar komentar"
          error={commentsQuery.error}
          onRetry={() => void commentsQuery.refetch()}
        />
      ) : comments.length === 0 ? (
        <div className="bento-tile p-8 text-center text-sm text-[var(--muted)]">
          Belum ada komentar pada kategori ini.
        </div>
      ) : (
        <div className="space-y-3">
          {comments.map((comment) => {
            const isApproved = comment.status === "approved";
            return (
              <article
                key={comment.id}
                className="bento-tile flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="font-display text-base font-bold text-[var(--text)]">
                      {comment.guestName}
                    </strong>
                    {comment.guestEmail ? (
                      <span className="font-mono text-xs text-[var(--muted)]">
                        {comment.guestEmail}
                      </span>
                    ) : null}
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        isApproved
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-400 [[data-theme=light]_&]:text-emerald-700"
                          : "border-amber-500/35 bg-amber-500/10 text-amber-300 [[data-theme=light]_&]:text-amber-800"
                      }`}
                    >
                      {isApproved ? "Tampil" : "Disembunyikan"}
                    </span>
                  </div>

                  <p className="text-xs text-[var(--muted)]">
                    Artikel: <span className="font-semibold text-[var(--text)]">{comment.postTitle}</span>{" "}
                    (<span className="font-mono">/blog/{comment.postSlug}</span>) ·{" "}
                    {formatIdDate(comment.createdAt)}
                  </p>

                  <p className="whitespace-pre-line rounded-xl border border-[var(--border)] bg-[var(--bg)]/60 p-3 text-sm text-[var(--text)]">
                    {comment.content}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleStatusMutation.mutate(comment)}
                    disabled={toggleStatusMutation.isPending}
                    className="tactile-btn"
                  >
                    <FaIcon icon={isApproved ? "fa-solid fa-eye-slash" : "fa-solid fa-eye"} />
                    <span>{isApproved ? "Sembunyikan" : "Tampilkan"}</span>
                  </button>
                  <DeleteConfirmButton
                    isPending={deleteMutation.isPending}
                    onConfirm={() => deleteMutation.mutate(comment.id)}
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
