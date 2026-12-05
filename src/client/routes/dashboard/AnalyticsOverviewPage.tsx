import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { AnalyticsChart } from "../../components/dashboard/AnalyticsChart";
import { handleTilePointerMove } from "../../components/landing/bento-shared";
import {
  ApiError,
  apiFetch,
  type AnalyticsOverviewDto,
  type AnalyticsRange,
} from "../../lib/api";
import { FaIcon } from "../../lib/icons";

const RANGE_OPTIONS: ReadonlyArray<{ value: AnalyticsRange; label: string; title: string }> = [
  { value: "7d", label: "7 Hari", title: "7 hari terakhir" },
  { value: "30d", label: "30 Hari", title: "30 hari terakhir" },
  { value: "90d", label: "90 Hari", title: "90 hari terakhir" },
];

const RESOURCE_LABELS: Record<string, string> = {
  home: "Beranda",
  project_list: "Daftar Project",
  project_detail: "Detail Project",
  blog_list: "Daftar Blog",
  blog_post: "Artikel Blog",
};

/** Admin dashboard overview page displaying KPI metrics, daily visit chart, and traffic breakdowns. */
export function AnalyticsOverviewPage() {
  const navigate = useNavigate();
  const [range, setRange] = useState<AnalyticsRange>("7d");

  const analyticsQuery = useQuery({
    queryKey: ["admin", "analytics", range],
    queryFn: () => apiFetch<AnalyticsOverviewDto>(`/api/admin/analytics?range=${range}`),
  });

  useEffect(() => {
    if (analyticsQuery.error instanceof ApiError && analyticsQuery.error.status === 401) {
      void navigate({ to: "/login", replace: true });
    }
  }, [analyticsQuery.error, navigate]);

  const activeRangeMeta = RANGE_OPTIONS.find((item) => item.value === range) ?? RANGE_OPTIONS[0];
  const data = analyticsQuery.data;

  const kpiTiles = data
    ? [
        {
          label: "Total Kunjungan",
          value: data.totalViews.toLocaleString("id-ID"),
          hint: activeRangeMeta.title,
          icon: "fa-solid fa-eye",
          to: null as "/dashboard/messages" | "/dashboard/blog" | null,
        },
        {
          label: "Pengunjung Unik",
          value: data.uniqueVisitors.toLocaleString("id-ID"),
          hint: "Hash harian anonim",
          icon: "fa-solid fa-users",
          to: null as "/dashboard/messages" | "/dashboard/blog" | null,
        },
        {
          label: "Pesan Belum Dibaca",
          value: data.counts.unreadMessages.toLocaleString("id-ID"),
          hint: "Lihat pesan masuk",
          icon: "fa-solid fa-inbox",
          to: "/dashboard/messages" as const,
        },
        {
          label: "Artikel Terbit",
          value: data.counts.publishedPosts.toLocaleString("id-ID"),
          hint: `${data.counts.totalProjects} project · ${data.counts.totalComments} komentar`,
          icon: "fa-solid fa-book-open",
          to: "/dashboard/blog" as const,
        },
      ]
    : [];

  const maxReferrerViews = data?.topReferrers.length
    ? Math.max(...data.topReferrers.map((r) => r.views), 1)
    : 1;

  const deviceEntries = data
    ? [
        { key: "desktop", label: "Desktop", count: data.devices.desktop, icon: "fa-solid fa-desktop" },
        {
          key: "mobile",
          label: "Mobile",
          count: data.devices.mobile,
          icon: "fa-solid fa-mobile-screen-button",
        },
        {
          key: "tablet",
          label: "Tablet",
          count: data.devices.tablet,
          icon: "fa-solid fa-tablet-screen-button",
        },
      ]
    : [];

  const totalDeviceViews = deviceEntries.reduce((sum, entry) => sum + entry.count, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--text)] sm:text-3xl">
            Overview &amp; Analytics
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Ringkasan kunjungan portofolio, sumber trafik, perangkat pengunjung, dan aktivitas CMS.
          </p>
        </div>

        <div
          role="group"
          aria-label="Rentang waktu analitik"
          className="inline-flex rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1"
        >
          {RANGE_OPTIONS.map((option) => {
            const active = range === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => setRange(option.value)}
                className={`min-h-[44px] rounded-xl px-3.5 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {analyticsQuery.isLoading ? (
        <div role="status" aria-label="Memuat data analitik" className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="h-32 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]"
              />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
        </div>
      ) : analyticsQuery.isError ? (
        <div role="alert" className="bento-tile p-6 sm:p-8">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-red-500/35 bg-red-500/10 text-red-400 [[data-theme=light]_&]:text-red-700">
                <FaIcon icon="fa-solid fa-triangle-exclamation" />
              </span>
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--text)]">
                  Gagal memuat analitik kunjungan
                </h2>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {analyticsQuery.error instanceof Error
                    ? analyticsQuery.error.message
                    : "Terjadi kesalahan saat mengambil statistik server."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void analyticsQuery.refetch()}
              className="tactile-btn tactile-btn-accent shrink-0"
            >
              <FaIcon icon="fa-solid fa-rotate" />
              <span>Coba Lagi</span>
            </button>
          </div>
        </div>
      ) : data ? (
        <>
          <section aria-label="Ringkasan KPI" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {kpiTiles.map((tile) => (
              <article
                key={tile.label}
                onMouseMove={handleTilePointerMove}
                className="bento-tile p-5"
              >
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[var(--muted)]">{tile.label}</p>
                    <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[var(--text)]">
                      {tile.value}
                    </p>
                  </div>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--accent-text)]">
                    <FaIcon icon={tile.icon} />
                  </span>
                </div>
                <div className="relative z-10 mt-3 text-xs text-[var(--muted)]">
                  {tile.to ? (
                    <Link to={tile.to} className="font-medium text-[var(--accent-text)] hover:underline">
                      {tile.hint}
                    </Link>
                  ) : (
                    <span>{tile.hint}</span>
                  )}
                </div>
              </article>
            ))}
          </section>

          <section onMouseMove={handleTilePointerMove} className="bento-tile p-5 sm:p-6">
            <div className="relative z-10">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-[var(--text)]">
                    Tren Kunjungan Harian
                  </h2>
                  <p className="text-xs text-[var(--muted)]">
                    Statistik halaman publik ({activeRangeMeta.title})
                  </p>
                </div>
              </div>
              <AnalyticsChart dailySeries={data.dailySeries} />
            </div>
          </section>

          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <article onMouseMove={handleTilePointerMove} className="bento-tile p-5 sm:p-6">
              <div className="relative z-10">
                <h2 className="font-display text-lg font-bold text-[var(--text)]">
                  Halaman Terpopuler
                </h2>
                {data.topPages.length === 0 ? (
                  <p className="mt-4 text-sm text-[var(--muted)]">
                    Belum ada kunjungan halaman pada rentang waktu ini.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-2.5">
                    {data.topPages.map((page) => (
                      <li
                        key={`${page.path}-${page.resourceType}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-mono text-xs font-medium text-[var(--text)]">
                            {page.path}
                          </p>
                          <p className="text-xs text-[var(--muted)]">
                            {RESOURCE_LABELS[page.resourceType] ?? page.resourceType}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-[var(--accent-text)]">
                          {page.views.toLocaleString("id-ID")}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </article>

            <article onMouseMove={handleTilePointerMove} className="bento-tile p-5 sm:p-6">
              <div className="relative z-10">
                <h2 className="font-display text-lg font-bold text-[var(--text)]">Asal Trafik</h2>
                {data.topReferrers.length === 0 ? (
                  <p className="mt-4 text-sm text-[var(--muted)]">
                    Belum ada referrer eksternal yang tercatat.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {data.topReferrers.map((referrer) => {
                      const widthPct = Math.max(8, Math.round((referrer.views / maxReferrerViews) * 100));
                      return (
                        <li key={referrer.host} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-sm">
                            <span className="truncate font-medium text-[var(--text)]">
                              {referrer.host}
                            </span>
                            <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[var(--muted)]">
                              {referrer.views.toLocaleString("id-ID")} kunjungan
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-2)]">
                            <div
                              className="h-full rounded-full bg-[var(--accent)]"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </article>

            <article onMouseMove={handleTilePointerMove} className="bento-tile p-5 sm:p-6">
              <div className="relative z-10">
                <h2 className="font-display text-lg font-bold text-[var(--text)]">Perangkat</h2>
                <ul className="mt-4 space-y-3.5">
                  {deviceEntries.map((device) => {
                    const percent =
                      totalDeviceViews > 0 ? Math.round((device.count / totalDeviceViews) * 100) : 0;
                    return (
                      <li key={device.key} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span className="inline-flex items-center gap-2 font-medium text-[var(--text)]">
                            <FaIcon icon={device.icon} className="w-4 text-[var(--accent-text)]" />
                            <span>{device.label}</span>
                          </span>
                          <span className="font-mono text-xs font-semibold tabular-nums text-[var(--muted)]">
                            {device.count.toLocaleString("id-ID")} ({percent}%)
                          </span>
                        </div>
                        <div
                          role="progressbar"
                          aria-label={`Persentase ${device.label}`}
                          aria-valuenow={percent}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          className="h-2.5 overflow-hidden rounded-full bg-[var(--surface-2)]"
                        >
                          <div
                            className="h-full rounded-full bg-[linear-gradient(90deg,#2563eb,#60a5fa)] transition-all duration-300"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </article>
          </section>
        </>
      ) : null}
    </div>
  );
}
