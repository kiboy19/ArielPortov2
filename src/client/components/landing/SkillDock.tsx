import { useRef, useState, type MouseEvent } from "react";
import type { SkillDto } from "../../lib/api";
import { FaIcon } from "../../lib/icons";
import { handleTilePointerMove, isSafeMediaUrl, prefersReducedMotion } from "./bento-shared";

export interface SkillDockProps {
  skills: SkillDto[];
}

function isCoarsePointer(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(pointer: coarse)").matches;
}

export function SkillDock({ skills }: SkillDockProps) {
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [activeSkillId, setActiveSkillId] = useState<number | null>(null);
  const [failedLogos, setFailedLogos] = useState<Set<string>>(() => new Set());

  const hardSkills = skills.filter((s) => s.type === "hard");
  const softSkills = skills.filter((s) => s.type === "soft");
  const activeSkill = hardSkills.find((s) => s.id === activeSkillId) ?? null;

  const handleDockMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion() || isCoarsePointer()) return;
    itemRefs.current.forEach((el) => {
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const dist = Math.abs(event.clientX - centerX);
      const scale = Math.max(1, 1.5 - dist / 140);
      const translateY = -(scale - 1) * 16;
      el.style.transform = `scale(${scale.toFixed(3)}) translateY(${translateY.toFixed(2)}px)`;
      el.style.zIndex = scale > 1.05 ? String(Math.round(scale * 10)) : "1";
    });
  };

  const handleDockMouseLeave = () => {
    itemRefs.current.forEach((el) => {
      if (!el) return;
      el.style.transform = "";
      el.style.zIndex = "";
    });
  };

  return (
    <section id="skills" className="py-16">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-[clamp(1.85rem,3.6vw,2.85rem)] font-bold text-[var(--text)]">
            Interactive <span className="text-[var(--accent-text)]">Skill Dock</span>
          </h2>
          <p className="mt-2 max-w-[58ch] text-base text-[var(--muted)]">
            Geser kursor melintasi ikon teknologi untuk efek magnifikasi elastis ala macOS.
          </p>
        </div>
        {activeSkill ? (
          <div className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-text)]">
            {activeSkill.name} • {activeSkill.category}
          </div>
        ) : null}
      </div>

      {hardSkills.length > 0 ? (
        <div
          onMouseMove={handleDockMouseMove}
          onMouseLeave={handleDockMouseLeave}
          className="flex min-h-[112px] flex-wrap items-end justify-center gap-3 rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          {hardSkills.map((skill, idx) => {
            const logoKey = `${skill.id}:${skill.logoUrl ?? ""}`;
            return (
              <button
                key={skill.id}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                type="button"
                aria-label={skill.name}
                onClick={() => setActiveSkillId(skill.id)}
                onFocus={() => setActiveSkillId(skill.id)}
                className="group relative grid h-[54px] w-[54px] origin-bottom place-items-center rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] transition-[transform,border-color] duration-150 ease-out hover:border-[var(--accent)] focus-visible:border-[var(--accent)]"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[var(--text)] px-2 py-0.5 text-[11px] font-semibold text-[var(--bg)] opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
                >
                  {skill.name}
                </span>
                {isSafeMediaUrl(skill.logoUrl) && !failedLogos.has(logoKey) ? (
                  <img
                    src={skill.logoUrl}
                    alt={skill.name}
                    loading="lazy"
                    onError={() =>
                      setFailedLogos((prev) => {
                        if (prev.has(logoKey)) return prev;
                        const next = new Set(prev);
                        next.add(logoKey);
                        return next;
                      })
                    }
                    className="pointer-events-none h-[30px] w-[30px] object-contain"
                  />
                ) : (
                  <FaIcon
                    icon={skill.faIcon || "fa-solid fa-code"}
                    className="text-lg text-[var(--accent-text)]"
                  />
                )}
              </button>
            );
          })}
        </div>
      ) : null}

      {softSkills.length > 0 ? (
        <div className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3.5">
          {softSkills.map((skill) => (
            <div
              key={skill.id}
              onMouseMove={handleTilePointerMove}
              className="bento-tile p-4 sm:p-5"
            >
              <FaIcon
                icon={skill.faIcon || "fa-solid fa-star"}
                className="mb-2 text-base text-[var(--accent-text)]"
              />
              <strong className="block text-sm font-bold text-[var(--text)]">{skill.name}</strong>
              {skill.note ? <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">{skill.note}</p> : null}
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
