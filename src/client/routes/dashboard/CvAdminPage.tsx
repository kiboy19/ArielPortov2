import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AtsCvSheet } from "../../components/AtsCvSheet";
import {
  AdminBanner,
  AdminErrorCard,
  AdminLoadingSkeleton,
  AdminPageHeader,
  getErrorMessage,
  invalidateCmsCaches,
  useUnauthorizedRedirect,
} from "../../components/dashboard/dashboard-shared";
import {
  apiFetch,
  type CertificateDto,
  type CvDataDto,
  type ExperienceDto,
  type ProjectDto,
  type SkillDto,
} from "../../lib/api";
import { FaIcon } from "../../lib/icons";

type CuratableKind = "project" | "experience" | "certificate" | "skill";

type ToggleRequest =
  | { kind: "project"; item: ProjectDto }
  | { kind: "experience"; item: ExperienceDto }
  | { kind: "certificate"; item: CertificateDto }
  | { kind: "skill"; item: SkillDto };

function CurationGroup<T extends { id: number; showInCv: boolean }>({
  title,
  icon,
  items,
  pendingKey,
  getLabel,
  getMeta,
  onToggle,
}: {
  title: string;
  icon: string;
  items: T[];
  pendingKey: string | null;
  getLabel: (item: T) => string;
  getMeta: (item: T) => string;
  onToggle: (item: T) => void;
}) {
  return (
    <section className="bento-tile p-5">
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-[var(--text)]">
          <FaIcon icon={icon} className="text-[var(--accent-text)]" />
          <span>{title}</span>
        </h2>
        <span className="font-mono text-xs text-[var(--muted)]">
          {items.filter((i) => i.showInCv).length}/{items.length} terpilih
        </span>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-[var(--muted)]">Belum ada data pada kategori ini.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const label = getLabel(item);
            const busy = pendingKey === `${title}:${item.id}`;
            return (
              <li key={item.id}>
                <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/50 px-3 py-2 transition-colors hover:border-[var(--accent)]">
                  <div className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-[var(--text)]">
                      {label}
                    </span>
                    <span className="block truncate text-xs text-[var(--muted)]">{getMeta(item)}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={item.showInCv}
                    disabled={busy}
                    aria-label={`Sertakan ${label} di CV ATS`}
                    onChange={() => onToggle(item)}
                    className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                  />
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** CMS module (/dashboard/cv) for curating showInCv flags with a live zero-image ATS preview. */
export function CvAdminPage() {
  const queryClient = useQueryClient();
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const projectsQuery = useQuery({
    queryKey: ["admin", "projects"],
    queryFn: () => apiFetch<{ projects: ProjectDto[] }>("/api/admin/projects"),
  });
  const experiencesQuery = useQuery({
    queryKey: ["admin", "experiences"],
    queryFn: () => apiFetch<{ experiences: ExperienceDto[] }>("/api/admin/experiences"),
  });
  const certificatesQuery = useQuery({
    queryKey: ["admin", "certificates"],
    queryFn: () => apiFetch<{ certificates: CertificateDto[] }>("/api/admin/certificates"),
  });
  const skillsQuery = useQuery({
    queryKey: ["admin", "skills"],
    queryFn: () => apiFetch<{ skills: SkillDto[] }>("/api/admin/skills"),
  });
  const cvQuery = useQuery({
    queryKey: ["cv", "data"],
    queryFn: () => apiFetch<CvDataDto>("/api/cv/data"),
  });

  useUnauthorizedRedirect(
    projectsQuery.error ??
      experiencesQuery.error ??
      certificatesQuery.error ??
      skillsQuery.error ??
      cvQuery.error
  );

  const toggleMutation = useMutation({
    mutationFn: async (req: ToggleRequest) => {
      if (req.kind === "project") {
        const p = req.item;
        return apiFetch(`/api/admin/projects/${p.id}`, {
          method: "PUT",
          body: JSON.stringify({
            title: p.title,
            slug: p.slug,
            category: p.category,
            year: p.year,
            summary: p.summary,
            contentMd: p.contentMd,
            stack: p.stack,
            coverImageUrl: p.coverImageUrl ?? "",
            gallery: p.gallery,
            liveUrl: p.liveUrl ?? "",
            repoUrl: p.repoUrl ?? "",
            isFeatured: p.isFeatured,
            showInCv: !p.showInCv,
            sortOrder: p.sortOrder,
          }),
        });
      }
      if (req.kind === "experience") {
        const e = req.item;
        return apiFetch(`/api/admin/experiences/${e.id}`, {
          method: "PUT",
          body: JSON.stringify({
            category: e.category,
            role: e.role,
            organization: e.organization,
            location: e.location ?? "",
            startDate: e.startDate,
            endDate: e.endDate ?? "",
            description: e.description,
            tags: e.tags,
            showInCv: !e.showInCv,
            sortOrder: e.sortOrder,
          }),
        });
      }
      if (req.kind === "certificate") {
        const c = req.item;
        return apiFetch(`/api/admin/certificates/${c.id}`, {
          method: "PUT",
          body: JSON.stringify({
            title: c.title,
            issuer: c.issuer,
            issueDate: c.issueDate,
            credentialId: c.credentialId ?? "",
            credentialUrl: c.credentialUrl ?? "",
            imageUrl: c.imageUrl ?? "",
            showInCv: !c.showInCv,
            sortOrder: c.sortOrder,
          }),
        });
      }
      const s = req.item;
      return apiFetch(`/api/admin/skills/${s.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: s.name,
          type: s.type,
          category: s.category,
          note: s.note ?? "",
          logoUrl: s.logoUrl ?? "",
          faIcon: s.faIcon ?? "",
          showInCv: !s.showInCv,
          sortOrder: s.sortOrder,
        }),
      });
    },
    onSuccess: async (_data, req) => {
      setErrorBanner(null);
      const adminKeyMap: Record<CuratableKind, readonly unknown[]> = {
        project: ["admin", "projects"],
        experience: ["admin", "experiences"],
        certificate: ["admin", "certificates"],
        skill: ["admin", "skills"],
      };
      const extraPublic: Array<readonly unknown[]> =
        req.kind === "project" ? [["projects"]] : [];
      await invalidateCmsCaches(queryClient, [adminKeyMap[req.kind]], extraPublic);
    },
    onError: (err) => {
      setErrorBanner(getErrorMessage(err, "Gagal memperbarui kurasi CV."));
    },
    onSettled: () => {
      setPendingKey(null);
    },
  });

  const listsLoading =
    projectsQuery.isLoading ||
    experiencesQuery.isLoading ||
    certificatesQuery.isLoading ||
    skillsQuery.isLoading;

  const failedListQueries = [
    projectsQuery,
    experiencesQuery,
    certificatesQuery,
    skillsQuery,
  ].filter((q) => q.isError);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Kurasi CV ATS"
        description="Pilih item yang disertakan pada PDF CV satu kolom ATS-friendly. Pratinjau diperbarui otomatis tanpa gambar."
        action={
          <>
            <a
              href="/api/cv/pdf"
              download="CV-Muhamad-Ariel-Septiadi.pdf"
              className="tactile-btn tactile-btn-accent"
            >
              <FaIcon icon="fa-solid fa-download" />
              <span>Unduh PDF ATS</span>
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
          </>
        }
      />

      {errorBanner ? (
        <AdminBanner variant="error" message={errorBanner} onDismiss={() => setErrorBanner(null)} />
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[0.92fr_1.08fr]">
        <div className="space-y-4">
          {listsLoading ? (
            <AdminLoadingSkeleton rows={4} />
          ) : failedListQueries.length > 0 ? (
            <AdminErrorCard
              title="Gagal memuat daftar kurasi CV"
              error={failedListQueries[0]?.error}
              onRetry={() => {
                void Promise.all(failedListQueries.map((q) => q.refetch()));
              }}
            />
          ) : (
            <>
              <CurationGroup
                title="Project"
                icon="fa-solid fa-folder-open"
                items={projectsQuery.data?.projects ?? []}
                pendingKey={pendingKey}
                getLabel={(p) => p.title}
                getMeta={(p) => `${p.category} · ${p.year}`}
                onToggle={(item) => {
                  setPendingKey(`Project:${item.id}`);
                  toggleMutation.mutate({ kind: "project", item });
                }}
              />

              <CurationGroup
                title="Pengalaman"
                icon="fa-solid fa-briefcase"
                items={experiencesQuery.data?.experiences ?? []}
                pendingKey={pendingKey}
                getLabel={(e) => `${e.role} — ${e.organization}`}
                getMeta={(e) => `${e.startDate} - ${e.endDate?.trim() || "Sekarang"}`}
                onToggle={(item) => {
                  setPendingKey(`Pengalaman:${item.id}`);
                  toggleMutation.mutate({ kind: "experience", item });
                }}
              />

              <CurationGroup
                title="Sertifikat"
                icon="fa-solid fa-certificate"
                items={certificatesQuery.data?.certificates ?? []}
                pendingKey={pendingKey}
                getLabel={(c) => c.title}
                getMeta={(c) => `${c.issuer} · ${c.issueDate}`}
                onToggle={(item) => {
                  setPendingKey(`Sertifikat:${item.id}`);
                  toggleMutation.mutate({ kind: "certificate", item });
                }}
              />

              <CurationGroup
                title="Skill"
                icon="fa-solid fa-code"
                items={skillsQuery.data?.skills ?? []}
                pendingKey={pendingKey}
                getLabel={(s) => s.name}
                getMeta={(s) => `${s.type === "hard" ? "Hard Skill" : "Soft Skill"} · ${s.category}`}
                onToggle={(item) => {
                  setPendingKey(`Skill:${item.id}`);
                  toggleMutation.mutate({ kind: "skill", item });
                }}
              />
            </>
          )}
        </div>

        <section aria-label="Pratinjau langsung CV ATS" className="space-y-3">
          <div className="bento-tile p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--text)]">
                  Pratinjau Live ATS Text-Only
                </h2>
                <p className="text-xs text-[var(--muted)]">
                  Format satu kolom murni teks agar terbaca sempurna oleh sistem ATS.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void cvQuery.refetch()}
                className="tactile-btn text-xs"
              >
                <FaIcon icon="fa-solid fa-rotate" />
                <span>Muat Ulang</span>
              </button>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)]/60 p-3 sm:p-5">
              <AtsCvSheet
                data={cvQuery.data}
                isLoading={cvQuery.isLoading}
                isError={cvQuery.isError}
                error={cvQuery.error}
                onRetry={() => void cvQuery.refetch()}
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
