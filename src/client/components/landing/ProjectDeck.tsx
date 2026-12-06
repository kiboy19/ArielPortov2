import { useLayoutEffect, useRef } from "react";
import { useGSAP } from "@gsap/react";
import { Link } from "@tanstack/react-router";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { ProjectDto } from "../../lib/api";
import { FaIcon } from "../../lib/icons";
import { CobaltMediaTile, isSafeUrl, prefersReducedMotion } from "./bento-shared";

gsap.registerPlugin(useGSAP);

let scrollTriggerRegistered = false;

/** Registers ScrollTrigger strictly outside any gsap.context/useGSAP scope so internal delayedCalls never bind to a component ref. */
function ensureScrollTriggerRegistered(): void {
  if (scrollTriggerRegistered) return;
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
  gsap.registerPlugin(ScrollTrigger);
  scrollTriggerRegistered = true;
}

ensureScrollTriggerRegistered();

export interface ProjectDeckProps {
  projects: ProjectDto[];
}

export function ProjectDeck({ projects }: ProjectDeckProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const projectIds = projects.map((project) => project.id).join(",");

  useLayoutEffect(() => {
    ensureScrollTriggerRegistered();
  }, []);

  useGSAP(
    () => {
      if (projects.length <= 1) return;
      if (prefersReducedMotion()) return;
      if (!scrollTriggerRegistered) return;
      if (!sectionRef.current) return;

      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px)", () => {
        const cards = gsap.utils.toArray<HTMLElement>(".deck-card", sectionRef.current);
        cards.forEach((card, index) => {
          if (index === cards.length - 1) return;
          gsap.to(card, {
            scale: 0.94,
            opacity: 0.65,
            ease: "none",
            scrollTrigger: {
              trigger: cards[index + 1],
              start: "top 80%",
              end: "top 25%",
              scrub: true,
            },
          });
        });
      });

      return () => mm.revert();
    },
    { scope: sectionRef, dependencies: [projectIds] }
  );

  return (
    <section ref={sectionRef} id="projects" className="py-16">
      <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-[clamp(1.85rem,3.6vw,2.85rem)] font-bold text-[var(--text)]">
            Sticky Stacking <span className="text-[var(--accent-text)]">Project Deck</span>
          </h2>
          <p className="mt-2 max-w-[58ch] text-base text-[var(--muted)]">
            Scroll ke bawah untuk melihat tiap kartu project menumpuk mulus di atas kartu sebelumnya.
          </p>
        </div>

        <Link to="/projects" className="tactile-btn">
          <FaIcon icon="fa-solid fa-folder-open" className="text-[var(--accent-text)]" />
          <span>Semua Project</span>
        </Link>
      </div>

      {projects.length === 0 ? (
        <div className="bento-tile p-8 text-center text-sm text-[var(--muted)]">
          Belum ada project unggulan yang ditampilkan saat ini.
        </div>
      ) : (
        <div className="relative grid gap-8">
          {projects.map((project, index) => {
            const num = String(index + 1).padStart(2, "0");
            const safeLive = isSafeUrl(project.liveUrl) ? project.liveUrl : null;
            const safeRepo = isSafeUrl(project.repoUrl) ? project.repoUrl : null;

            return (
              <article
                key={project.id}
                style={{ top: `${88 + Math.min(index, 5) * 16}px` }}
                className="deck-card grid min-h-[390px] grid-cols-1 overflow-hidden rounded-[26px] border border-[var(--border)] bg-[var(--surface)] shadow-[0_24px_60px_-15px_rgba(15,23,42,0.28)] will-change-transform lg:sticky lg:grid-cols-[1.15fr_0.85fr]"
              >
                <div className="min-h-[220px] overflow-hidden border-b border-[var(--border)] bg-[var(--surface-2)] lg:min-h-[390px] lg:border-r lg:border-b-0">
                  <CobaltMediaTile
                    src={project.coverImageUrl}
                    alt={project.title}
                    icon="fa-solid fa-layer-group"
                    badge={`${num} • ${project.year}`}
                    title={project.category}
                    subtitle={project.stack.slice(0, 4).join(" • ")}
                    fallbackClassName="min-h-[240px] lg:min-h-[390px] p-7"
                  />
                </div>

                <div className="flex flex-col justify-between gap-6 p-6 sm:p-8">
                  <div>
                    <span className="text-xs font-bold tracking-wide text-[var(--accent-text)]">
                      {num} • {project.category} • {project.year}
                    </span>
                    <h3 className="mt-2 font-display text-[clamp(1.5rem,2.5vw,2.1rem)] font-bold text-[var(--text)]">
                      {project.title}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[var(--muted)] sm:text-[15px]">
                      {project.summary}
                    </p>
                  </div>

                  <div>
                    {project.stack.length > 0 ? (
                      <div className="mb-4 flex flex-wrap gap-1.5">
                        {project.stack.map((tech) => (
                          <span
                            key={tech}
                            className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1 text-xs font-medium text-[var(--muted)]"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <div className="flex flex-wrap gap-2.5">
                      <Link
                        to="/projects/$slug"
                        params={{ slug: project.slug }}
                        className="tactile-btn tactile-btn-accent"
                      >
                        <FaIcon icon="fa-solid fa-arrow-right" />
                        <span>Detail Project</span>
                      </Link>
                      {safeLive ? (
                        <a
                          href={safeLive}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="tactile-btn"
                        >
                          <FaIcon icon="fa-solid fa-arrow-up-right-from-square" />
                          <span>Demo Live</span>
                        </a>
                      ) : null}
                      {safeRepo ? (
                        <a
                          href={safeRepo}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="tactile-btn"
                        >
                          <FaIcon icon="fa-brands fa-github" />
                          <span>GitHub</span>
                        </a>
                      ) : null}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
