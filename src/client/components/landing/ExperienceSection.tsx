import { useRef, useState, type KeyboardEvent } from "react";
import type { ExperienceDto } from "../../lib/api";
import { FaIcon } from "../../lib/icons";
import { handleTilePointerMove } from "./bento-shared";

export interface ExperienceSectionProps {
  experiences: ExperienceDto[];
}

const TABS: Array<{ key: ExperienceDto["category"]; label: string; icon: string }> = [
  { key: "work", label: "Pekerjaan", icon: "fa-solid fa-briefcase" },
  { key: "academic", label: "Akademik", icon: "fa-solid fa-graduation-cap" },
  { key: "nonacademic", label: "Non-Akademik", icon: "fa-solid fa-people-group" },
];

export function ExperienceSection({ experiences }: ExperienceSectionProps) {
  const [activeTab, setActiveTab] = useState<ExperienceDto["category"]>("work");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const filtered = experiences.filter((exp) => exp.category === activeTab);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % TABS.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = TABS.length - 1;

    if (nextIndex === null) return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].key);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <section id="exp" className="py-16">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-[clamp(1.85rem,3.6vw,2.85rem)] font-bold text-[var(--text)]">
            Pengalaman
          </h2>
          <p className="mt-2 max-w-[54ch] text-base text-[var(--muted)]">
            Rekam jejak profesional, proyek akademik, dan keterlibatan organisasi.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Kategori pengalaman"
          className="inline-flex flex-wrap gap-1 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-1"
        >
          {TABS.map((tab, index) => {
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`exp-tab-${tab.key}`}
                type="button"
                role="tab"
                tabIndex={selected ? 0 : -1}
                aria-selected={selected}
                aria-controls="exp-tabpanel"
                onClick={() => setActiveTab(tab.key)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-[10px] px-3.5 py-2 text-sm font-semibold transition-colors ${
                  selected
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                <FaIcon icon={tab.icon} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        id="exp-tabpanel"
        role="tabpanel"
        aria-labelledby={`exp-tab-${activeTab}`}
        className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
      >
        {filtered.length === 0 ? (
          <div className="bento-tile col-span-full p-8 text-center text-sm text-[var(--muted)]">
            Belum ada catatan pengalaman untuk kategori ini.
          </div>
        ) : (
          filtered.map((exp) => (
            <article
              key={exp.id}
              onMouseMove={handleTilePointerMove}
              className="bento-tile flex flex-col justify-between p-6"
            >
              <div>
                <div className="mb-1.5 text-xs font-bold text-[var(--accent-text)]">
                  {exp.startDate} — {exp.endDate?.trim() || "Sekarang"}
                </div>
                <h3 className="font-display text-lg font-bold text-[var(--text)]">{exp.role}</h3>
                <div className="mt-1 text-sm font-medium text-[var(--muted)]">
                  <span>{exp.organization}</span>
                  {exp.location ? <span> • {exp.location}</span> : null}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">{exp.description}</p>
              </div>

              {exp.tags.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {exp.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-xs text-[var(--muted)]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}
            </article>
          ))
        )}
      </div>
    </section>
  );
}
