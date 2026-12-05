import { useId, useState } from "react";
import type { AnalyticsDailyPointDto } from "../../lib/api";
import { FaIcon } from "../../lib/icons";

export interface AnalyticsChartProps {
  dailySeries?: AnalyticsDailyPointDto[];
  series?: AnalyticsDailyPointDto[];
}

function formatShortDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(parsed);
}

/** Accessible SVG bar chart visualizing daily portfolio views with interactive tooltip. */
export function AnalyticsChart({ dailySeries, series }: AnalyticsChartProps) {
  const points = dailySeries ?? series ?? [];
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const gradientId = useId().replace(/:/g, "");

  const hasNonZeroViews = points.some((point) => point.views > 0);
  if (points.length === 0 || !hasNonZeroViews) {
    return (
      <div className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-2)]/50 p-6 text-center">
        <span className="grid h-11 w-11 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--accent-text)]">
          <FaIcon icon="fa-solid fa-chart-line" />
        </span>
        <p className="mt-3 text-sm font-medium text-[var(--muted)]">
          Belum ada data kunjungan pada rentang waktu ini.
        </p>
      </div>
    );
  }

  const maxViews = Math.max(...points.map((point) => point.views), 1);
  const midViews = Math.round(maxViews / 2);

  const svgWidth = 720;
  const svgHeight = 250;
  const padLeft = 44;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 34;
  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;
  const slotWidth = plotWidth / points.length;
  const barWidth = Math.max(4, Math.min(34, slotWidth * 0.62));

  const xTickIndices = Array.from(
    new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])
  ).filter((idx) => idx >= 0 && idx < points.length);

  const activePoint = activeIndex !== null ? points[activeIndex] ?? null : null;

  return (
    <div className="space-y-3">
      <div className="flex min-h-[36px] flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-[var(--muted)]">
          Puncak harian:{" "}
          <strong className="font-mono font-semibold text-[var(--text)]">
            {maxViews.toLocaleString("id-ID")} kunjungan
          </strong>
        </span>

        {activePoint ? (
          <div
            role="status"
            className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--surface-2)] px-3 py-1.5 text-xs text-[var(--text)]"
          >
            <span className="font-semibold text-[var(--accent-text)]">
              {formatShortDate(activePoint.date)}
            </span>
            <span className="font-mono">{activePoint.views} kunjungan</span>
            {typeof activePoint.uniqueVisitors === "number" ? (
              <span className="text-[var(--muted)]">
                ({activePoint.uniqueVisitors} pengunjung unik)
              </span>
            ) : null}
          </div>
        ) : (
          <span className="text-[var(--muted)]">Arahkan kursor atau fokus ke batang grafik untuk detail</span>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/40 p-3">
        <div className="relative aspect-[720/250] w-full">
          <svg
            role="img"
            aria-label="Grafik tren kunjungan harian"
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="block h-auto w-full select-none"
          >
            <title>Grafik tren kunjungan harian</title>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#60a5fa" />
                <stop offset="100%" stopColor="#2563eb" />
              </linearGradient>
            </defs>

            {[
              { value: maxViews, y: padTop },
              { value: midViews, y: padTop + plotHeight / 2 },
              { value: 0, y: padTop + plotHeight },
            ].map((tick, idx) => (
              <g key={`${tick.value}-${idx}`}>
                <line
                  x1={padLeft}
                  y1={tick.y}
                  x2={svgWidth - padRight}
                  y2={tick.y}
                  stroke="var(--border)"
                  strokeDasharray={idx === 2 ? undefined : "4 4"}
                />
                <text
                  x={padLeft - 8}
                  y={tick.y + 4}
                  textAnchor="end"
                  fill="var(--muted)"
                  fontSize="11"
                  fontFamily="var(--font-mono)"
                >
                  {tick.value}
                </text>
              </g>
            ))}

            {points.map((point, index) => {
              const barHeight = point.views > 0 ? Math.max(4, (point.views / maxViews) * plotHeight) : 0;
              const x = padLeft + index * slotWidth + (slotWidth - barWidth) / 2;
              const y = padTop + plotHeight - barHeight;
              const isActive = activeIndex === index;

              return (
                <rect
                  key={point.date}
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx={Math.min(6, barWidth / 2)}
                  fill={isActive ? "var(--accent-text)" : `url(#${gradientId})`}
                  opacity={activeIndex !== null && !isActive ? 0.55 : 1}
                />
              );
            })}

            {xTickIndices.map((idx) => {
              const x = padLeft + idx * slotWidth + slotWidth / 2;
              const anchor = idx === 0 ? "start" : idx === points.length - 1 ? "end" : "middle";
              return (
                <text
                  key={`tick-${points[idx].date}`}
                  x={idx === 0 ? padLeft : idx === points.length - 1 ? svgWidth - padRight : x}
                  y={svgHeight - 10}
                  textAnchor={anchor}
                  fill="var(--muted)"
                  fontSize="11"
                  fontFamily="var(--font-mono)"
                >
                  {formatShortDate(points[idx].date)}
                </text>
              );
            })}
          </svg>

          {/* Keyboard & hover interactive slots mapped 1:1 to SVG viewBox percentages */}
          {points.map((point, index) => {
            const slotX = padLeft + index * slotWidth;
            const dateLabel = formatShortDate(point.date);
            const buttonLabel =
              typeof point.uniqueVisitors === "number"
                ? `${dateLabel}: ${point.views} kunjungan, ${point.uniqueVisitors} pengunjung unik`
                : `${dateLabel}: ${point.views} kunjungan`;

            return (
              <button
                key={point.date}
                type="button"
                aria-label={buttonLabel}
                style={{
                  left: `${(slotX / svgWidth) * 100}%`,
                  width: `${(slotWidth / svgWidth) * 100}%`,
                  top: `${(padTop / svgHeight) * 100}%`,
                  height: `${(plotHeight / svgHeight) * 100}%`,
                }}
                onMouseEnter={() => setActiveIndex(index)}
                onFocus={() => setActiveIndex(index)}
                onMouseLeave={() => setActiveIndex((prev) => (prev === index ? null : prev))}
                onBlur={() => setActiveIndex((prev) => (prev === index ? null : prev))}
                className="absolute rounded-md bg-transparent transition-colors hover:bg-[var(--accent)]/10 focus-visible:bg-[var(--accent)]/15"
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
