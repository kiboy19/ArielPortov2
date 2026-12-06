// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BentoHero } from "../../src/client/components/landing/BentoHero";
import { BlogPreviewSection } from "../../src/client/components/landing/BlogPreviewSection";
import { CertificateGallery } from "../../src/client/components/landing/CertificateGallery";
import { ContactSection } from "../../src/client/components/landing/ContactSection";
import { ExperienceSection } from "../../src/client/components/landing/ExperienceSection";
import { ProjectDeck } from "../../src/client/components/landing/ProjectDeck";
import { SkillDock } from "../../src/client/components/landing/SkillDock";
import type { PortfolioDataDto } from "../../src/client/lib/api";
import { ThemeProvider } from "../../src/client/lib/theme";
import { createAppRouter } from "../../src/client/router";
import { HomePage } from "../../src/client/routes/HomePage";

const SAMPLE_PORTFOLIO: PortfolioDataDto = {
  profile: {
    id: 1,
    fullName: "Muhamad Ariel Septiadi",
    shortName: "Ariel Septiadi",
    headline: "Front-End Developer & UI/UX Designer",
    availabilityText: "Open for Full-Time & Kolaborasi Frontend",
    location: "Bandung, Indonesia",
    campus: "Teknik Informatika — Universitas Pasundan",
    email: "arielseptiadi3@gmail.com",
    phone: "",
    websiteUrl: "https://ariel.web.id",
    introText: "Membangun antarmuka web modern, cepat, dan interaktif dengan React.",
    portraitUrl: "/uploads/seed/portrait-ariel.webp",
    updatedAt: "2026-11-01T00:00:00Z",
  },
  featuredProjects: [
    {
      id: 1,
      title: "Rajahemat V2",
      slug: "rajahemat-v2",
      category: "Fullstack Web Platform",
      year: "2025",
      summary: "Platform SMM generasi kedua berbasis React dan Laravel.",
      contentMd: "## Detail",
      stack: ["React JS", "Tailwind CSS", "TanStack Query"],
      coverImageUrl: "/uploads/seed/proj-rajahemat-v2.webp",
      gallery: [],
      liveUrl: "https://rajahemat.com",
      repoUrl: null,
      isFeatured: true,
      showInCv: true,
      sortOrder: 1,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
    {
      id: 2,
      title: "RajahematTracker Web",
      slug: "rajahemattracker-web",
      category: "Batch Analytics SaaS",
      year: "2026",
      summary: "Monitoring tayangan TikTok massal tanpa gambar cover.",
      contentMd: "## Detail",
      stack: ["React 19", "TanStack Router"],
      coverImageUrl: null,
      gallery: [],
      liveUrl: null,
      repoUrl: "https://github.com/kiboy19/rajahemattracker",
      isFeatured: true,
      showInCv: true,
      sortOrder: 2,
      createdAt: "2026-01-02T00:00:00Z",
      updatedAt: "2026-01-02T00:00:00Z",
    },
  ],
  skills: [
    {
      id: 1,
      name: "React JS",
      type: "hard",
      category: "Web Dev",
      note: null,
      logoUrl: "/uploads/seed/tech-reactjs.webp",
      faIcon: null,
      showInCv: true,
      sortOrder: 1,
      createdAt: "",
    },
    {
      id: 2,
      name: "TypeScript",
      type: "hard",
      category: "Web Dev",
      note: null,
      logoUrl: null,
      faIcon: "fa-solid fa-code",
      showInCv: true,
      sortOrder: 2,
      createdAt: "",
    },
    {
      id: 3,
      name: "Adaptif",
      type: "soft",
      category: "Soft Skill",
      note: "Cepat menyesuaikan stack & alur tim",
      logoUrl: null,
      faIcon: "fa-solid fa-arrows-spin",
      showInCv: true,
      sortOrder: 3,
      createdAt: "",
    },
  ],
  experiences: [
    {
      id: 1,
      category: "work",
      role: "Frontend Developer",
      organization: "PT. Naru Catur Indonesia",
      location: "Bandung",
      startDate: "Agu 2025",
      endDate: "Sep 2025",
      description: "Membangun UI skalabel dengan React JS & TypeScript.",
      tags: ["React JS", "TypeScript"],
      showInCv: true,
      sortOrder: 1,
      createdAt: "",
    },
    {
      id: 2,
      category: "academic",
      role: "S1 Teknik Informatika",
      organization: "Universitas Pasundan",
      location: "Bandung",
      startDate: "2022",
      endDate: null,
      description: "Studi sarjana fokus rekayasa perangkat lunak.",
      tags: ["Software Engineering"],
      showInCv: true,
      sortOrder: 2,
      createdAt: "",
    },
    {
      id: 3,
      category: "nonacademic",
      role: "Koordinator Hubungan Masyarakat",
      organization: "IT DAY & IT PHORIA 2025",
      location: "Bandung",
      startDate: "Feb 2025",
      endDate: "Mei 2025",
      description: "Memimpin strategi komunikasi eksternal.",
      tags: ["Leadership"],
      showInCv: true,
      sortOrder: 3,
      createdAt: "",
    },
  ],
  certificates: [
    {
      id: 1,
      title: "Koordinator Divisi Humas IT DAY 2025",
      issuer: "HMTIF Universitas Pasundan",
      issueDate: "Mei 2025",
      credentialId: null,
      credentialUrl: null,
      imageUrl: "/uploads/seed/cert-itday-2025.webp",
      showInCv: true,
      sortOrder: 1,
      createdAt: "",
    },
    {
      id: 2,
      title: "Belajar Dasar HTML",
      issuer: "CODEPOLITAN",
      issueDate: "Februari 2024",
      credentialId: "PXMDO67",
      credentialUrl: "https://www.codepolitan.com/c/PXMDO67",
      imageUrl: null,
      showInCv: true,
      sortOrder: 2,
      createdAt: "",
    },
  ],
  socials: [
    {
      id: 1,
      platform: "GitHub",
      url: "https://github.com/kiboy19",
      faIcon: "fa-brands fa-github",
      isActive: true,
      sortOrder: 1,
      createdAt: "",
    },
    {
      id: 2,
      platform: "Email",
      url: "mailto:arielseptiadi3@gmail.com",
      faIcon: "fa-solid fa-envelope",
      isActive: true,
      sortOrder: 2,
      createdAt: "",
    },
  ],
  latestPosts: [
    {
      id: 1,
      title: "Merancang Parallax 60fps di React",
      slug: "merancang-parallax-60fps-react",
      excerpt: "Strategi menggabungkan GSAP ScrollTrigger dan reduced-motion.",
      contentMd: "## Konten",
      coverImageUrl: null,
      tags: ["React", "GSAP"],
      status: "published",
      publishedAt: "2026-11-14T09:00:00Z",
      createdAt: "2026-11-14T09:00:00Z",
      updatedAt: "2026-11-14T09:00:00Z",
      commentCount: 3,
    },
    {
      id: 2,
      title: "Dari Dashboard CMS ke CV ATS-Friendly",
      slug: "dashboard-cms-ke-cv-ats-friendly",
      excerpt: "Satu sumber data untuk galeri web dan PDF ATS.",
      contentMd: "## Konten",
      coverImageUrl: null,
      tags: ["Architecture", "ATS CV"],
      status: "published",
      publishedAt: "2026-11-02T09:00:00Z",
      createdAt: "2026-11-02T09:00:00Z",
      updatedAt: "2026-11-02T09:00:00Z",
      commentCount: 1,
    },
  ],
};

function renderWithTestShell(ui: React.ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const rootRoute = createRootRoute({ component: () => <>{ui}</> });
  const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/", component: () => null });
  const projectsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/projects",
    component: () => null,
  });
  const projectDetailRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/projects/$slug",
    component: () => null,
  });
  const blogRoute = createRoute({ getParentRoute: () => rootRoute, path: "/blog", component: () => null });
  const blogDetailRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/blog/$slug",
    component: () => null,
  });
  const dashboardRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/dashboard",
    component: () => null,
  });

  const router = createRouter({
    routeTree: rootRoute.addChildren([
      indexRoute,
      projectsRoute,
      projectDetailRoute,
      blogRoute,
      blogDetailRoute,
      dashboardRoute,
    ]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });

  return render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>
  );
}

describe("Landing Page Components (Tactile Bento OS)", () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("BentoHero cycles quick project preview on next/prev click, triggers onOpenCv, and renders safe null fallback", async () => {
    const onOpenCv = vi.fn();
    renderWithTestShell(
      <BentoHero
        profile={SAMPLE_PORTFOLIO.profile}
        featuredProjects={SAMPLE_PORTFOLIO.featuredProjects}
        socials={SAMPLE_PORTFOLIO.socials}
        onOpenCv={onOpenCv}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Rajahemat V2")).toBeInTheDocument();
    });
    expect(screen.getByAltText("Rajahemat V2")).toHaveAttribute(
      "src",
      "/uploads/seed/proj-rajahemat-v2.webp"
    );

    fireEvent.click(screen.getByRole("button", { name: "Project berikutnya" }));
    expect(screen.getByText("RajahematTracker Web")).toBeInTheDocument();
    expect(screen.queryByAltText("RajahematTracker Web")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Project sebelumnya" }));
    expect(screen.getByText("Rajahemat V2")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /preview cv/i }));
    expect(onOpenCv).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: /unduh pdf/i })).toHaveAttribute("href", "/api/cv/pdf");
  });

  it("ProjectDeck renders featured projects with null cover fallback and detail links", async () => {
    renderWithTestShell(<ProjectDeck projects={SAMPLE_PORTFOLIO.featuredProjects} />);

    await waitFor(() => {
      expect(screen.getByText("Rajahemat V2")).toBeInTheDocument();
    });

    expect(screen.getByText("RajahematTracker Web")).toBeInTheDocument();
    expect(screen.getByAltText("Rajahemat V2")).toBeInTheDocument();
    expect(screen.queryByAltText("RajahematTracker Web")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /semua project/i })).toHaveAttribute("href", "/projects");

    const detailLinks = screen.getAllByRole("link", { name: /detail project/i });
    expect(detailLinks[0]).toHaveAttribute("href", "/projects/rajahemat-v2");
    expect(detailLinks[1]).toHaveAttribute("href", "/projects/rajahemattracker-web");
  });

  it("SkillDock renders hard skills with logo/fallback and soft skills grid", async () => {
    renderWithTestShell(<SkillDock skills={SAMPLE_PORTFOLIO.skills} />);

    await waitFor(() => {
      expect(screen.getByAltText("React JS")).toHaveAttribute("src", "/uploads/seed/tech-reactjs.webp");
    });
    expect(screen.getByRole("button", { name: "TypeScript" })).toBeInTheDocument();
    expect(screen.queryByAltText("TypeScript")).not.toBeInTheDocument();
    expect(screen.getByText("Adaptif")).toBeInTheDocument();
    expect(screen.getByText("Cepat menyesuaikan stack & alur tim")).toBeInTheDocument();
  });

  it("ExperienceSection switches between Pekerjaan, Akademik, and Non-Akademik tabs cleanly", async () => {
    renderWithTestShell(<ExperienceSection experiences={SAMPLE_PORTFOLIO.experiences} />);

    await waitFor(() => {
      expect(screen.getByText("Frontend Developer")).toBeInTheDocument();
    });
    expect(screen.queryByText("S1 Teknik Informatika")).not.toBeInTheDocument();

    const academicTab = screen.getByRole("tab", { name: "Akademik" });
    fireEvent.click(academicTab);
    expect(academicTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("S1 Teknik Informatika")).toBeInTheDocument();
    expect(screen.getByText(/2022\s*—\s*Sekarang/)).toBeInTheDocument();
    expect(screen.queryByText("Frontend Developer")).not.toBeInTheDocument();

    const nonAcademicTab = screen.getByRole("tab", { name: "Non-Akademik" });
    fireEvent.click(nonAcademicTab);
    expect(nonAcademicTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Koordinator Hubungan Masyarakat")).toBeInTheDocument();
  });

  it("CertificateGallery opens accessible lightbox dialog on click and closes on Escape or close button", async () => {
    renderWithTestShell(<CertificateGallery certificates={SAMPLE_PORTFOLIO.certificates} />);

    await waitFor(() => {
      expect(screen.getByText("Belajar Dasar HTML")).toBeInTheDocument();
    });

    expect(screen.getByAltText("Koordinator Divisi Humas IT DAY 2025")).toBeInTheDocument();
    expect(screen.queryByAltText("Belajar Dasar HTML")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Belajar Dasar HTML/i }));

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(within(dialog).getByText("Belajar Dasar HTML")).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: /verifikasi kredensial/i })).toHaveAttribute(
      "href",
      "https://www.codepolitan.com/c/PXMDO67"
    );

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Koordinator Divisi Humas IT DAY 2025/i }));
    const imageDialog = screen.getByRole("dialog");
    expect(within(imageDialog).getByAltText("Koordinator Divisi Humas IT DAY 2025")).toBeInTheDocument();

    fireEvent.click(within(imageDialog).getByRole("button", { name: /tutup/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("BlogPreviewSection renders latest posts with comment count, tags, and links", async () => {
    renderWithTestShell(<BlogPreviewSection posts={SAMPLE_PORTFOLIO.latestPosts} />);

    await waitFor(() => {
      expect(screen.getByText("Merancang Parallax 60fps di React")).toBeInTheDocument();
    });
    expect(screen.getByText(/3 komentar/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /semua artikel/i })).toHaveAttribute("href", "/blog");
    expect(screen.getByRole("link", { name: /Merancang Parallax 60fps di React/i })).toHaveAttribute(
      "href",
      "/blog/merancang-parallax-60fps-react"
    );
  });

  it("ContactSection validates inputs inline and submits payload with empty website_hp to POST /api/contact", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ message: { id: 10, createdAt: "2026-12-05T10:00:00Z" } }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      })
    );

    renderWithTestShell(<ContactSection email="arielseptiadi3@gmail.com" location="Bandung, Indonesia" />);

    const submitBtn = await screen.findByRole("button", { name: /kirim pesan/i });
    fireEvent.click(submitBtn);

    expect(await screen.findByText(/nama pengirim wajib diisi/i)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/nama/i), { target: { value: "Budi HR" } });
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: "budi@company.co.id" } });
    fireEvent.change(screen.getByLabelText(/subjek/i), { target: { value: "Undangan Interview Frontend" } });
    fireEvent.change(screen.getByLabelText(/pesan/i), {
      target: { value: "Halo Ariel, mari jadwalkan interview minggu ini." },
    });

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/contact",
        expect.objectContaining({
          method: "POST",
          credentials: "include",
        })
      );
    });

    const callInit = fetchMock.mock.calls[0]?.[1];
    expect(JSON.parse(String(callInit?.body))).toEqual({
      senderName: "Budi HR",
      senderEmail: "budi@company.co.id",
      subject: "Undangan Interview Frontend",
      message: "Halo Ariel, mari jadwalkan interview minggu ini.",
      website_hp: "",
    });

    expect(await screen.findByText(/pesan berhasil dikirim/i)).toBeInTheDocument();
  });

  it("HomePage integrates with / router, fetches /api/portfolio, and opens shared AtsCvModal", async () => {
    Object.defineProperty(navigator, "sendBeacon", { value: undefined, configurable: true });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url === "/api/portfolio") {
        return new Response(JSON.stringify(SAMPLE_PORTFOLIO), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url === "/api/cv/data") {
        return new Response(
          JSON.stringify({
            profile: SAMPLE_PORTFOLIO.profile,
            socials: SAMPLE_PORTFOLIO.socials,
            hardSkills: [],
            softSkills: [],
            workExperiences: [],
            academicExperiences: [],
            nonAcademicExperiences: [],
            projects: [],
            certificates: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(null, { status: 204 });
    });

    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/"] }));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ThemeProvider>
    );

    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      /antarmuka web yang terasa hidup/i
    );
    expect(screen.getByText("PT. Naru Catur Indonesia")).toBeInTheDocument();
    expect(screen.getByText("Belajar Dasar HTML")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /preview cv/i }));
    expect(await screen.findByRole("dialog")).toHaveTextContent(/Preview CV ATS-Friendly/i);
  });

  it("HomePage renders retryable error state when /api/portfolio fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "Database offline" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      })
    );

    renderWithTestShell(<HomePage />);

    expect(await screen.findByText(/gagal memuat portofolio/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /coba lagi/i })).toBeInTheDocument();
  });

  it("SkillDock magnifies hard skill tiles up to 1.5x on mousemove and resets on mouseleave when motion is enabled", async () => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    renderWithTestShell(<SkillDock skills={SAMPLE_PORTFOLIO.skills} />);

    const reactBtn = await screen.findByRole("button", { name: "React JS" });
    const dockContainer = reactBtn.parentElement as HTMLElement;

    vi.spyOn(reactBtn, "getBoundingClientRect").mockReturnValue({
      left: 100,
      top: 100,
      right: 154,
      bottom: 154,
      width: 54,
      height: 54,
      x: 100,
      y: 100,
      toJSON: () => ({}),
    });

    fireEvent.mouseMove(dockContainer, { clientX: 127, clientY: 127 });
    expect(reactBtn.style.transform).toMatch(/scale\(1\.50*\)/);

    fireEvent.mouseLeave(dockContainer);
    expect(reactBtn.style.transform).toBe("");
  });

  it("ContactSection surfaces API errors without clearing user input and CertificateGallery closes on backdrop click", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "Terlalu banyak permintaan" }), {
        status: 429,
        headers: { "Content-Type": "application/json" },
      })
    );

    renderWithTestShell(
      <>
        <CertificateGallery certificates={SAMPLE_PORTFOLIO.certificates} />
        <ContactSection email="arielseptiadi3@gmail.com" />
      </>
    );

    fireEvent.click(await screen.findByRole("button", { name: /Belajar Dasar HTML/i }));
    const dialog = screen.getByRole("dialog");
    const backdrop = dialog.parentElement as HTMLElement;
    fireEvent.click(backdrop);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/nama/i), { target: { value: "Sinta" } });
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: "sinta@corp.id" } });
    fireEvent.change(screen.getByLabelText(/subjek/i), { target: { value: "Hiring" } });
    fireEvent.change(screen.getByLabelText(/pesan/i), { target: { value: "Halo Ariel" } });
    fireEvent.click(screen.getByRole("button", { name: /kirim pesan/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Terlalu banyak permintaan");
    expect(screen.getByLabelText(/pesan/i)).toHaveValue("Halo Ariel");
  });

  it("SkillDock falls back to FaIcon when a hard-skill logo image fails to load", async () => {
    renderWithTestShell(<SkillDock skills={SAMPLE_PORTFOLIO.skills} />);

    const reactLogo = await screen.findByAltText("React JS");
    fireEvent.error(reactLogo);

    expect(screen.queryByAltText("React JS")).not.toBeInTheDocument();
    const reactBtn = screen.getByRole("button", { name: "React JS" });
    expect(reactBtn.querySelector("svg")).toBeInTheDocument();
  });

  it("ExperienceSection supports roving tabIndex and keyboard focus on ArrowLeft, ArrowRight, Home, and End", async () => {
    renderWithTestShell(<ExperienceSection experiences={SAMPLE_PORTFOLIO.experiences} />);

    const workTab = await screen.findByRole("tab", { name: "Pekerjaan" });
    const academicTab = screen.getByRole("tab", { name: "Akademik" });
    const nonAcademicTab = screen.getByRole("tab", { name: "Non-Akademik" });

    expect(workTab).toHaveAttribute("tabindex", "0");
    expect(academicTab).toHaveAttribute("tabindex", "-1");
    expect(nonAcademicTab).toHaveAttribute("tabindex", "-1");

    workTab.focus();
    fireEvent.keyDown(workTab, { key: "ArrowRight" });
    expect(academicTab).toHaveAttribute("aria-selected", "true");
    expect(academicTab).toHaveAttribute("tabindex", "0");
    expect(workTab).toHaveAttribute("tabindex", "-1");
    expect(document.activeElement).toBe(academicTab);

    fireEvent.keyDown(academicTab, { key: "End" });
    expect(nonAcademicTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(nonAcademicTab);

    fireEvent.keyDown(nonAcademicTab, { key: "ArrowLeft" });
    expect(academicTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(academicTab);

    fireEvent.keyDown(academicTab, { key: "Home" });
    expect(workTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(workTab);
  });

  it("ProjectDeck never logs GSAP 'Invalid scope' when desktop motion is enabled, empty, or refreshed", async () => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("min-width: 1024px"),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const gsapMod = await import("gsap");
      const { ScrollTrigger } = await import("gsap/ScrollTrigger");

      const emptyView = renderWithTestShell(<ProjectDeck projects={[]} />);
      expect(await screen.findByText(/belum ada project unggulan/i)).toBeInTheDocument();
      emptyView.unmount();

      const fullView = renderWithTestShell(<ProjectDeck projects={SAMPLE_PORTFOLIO.featuredProjects} />);
      expect(await screen.findByText("Rajahemat V2")).toBeInTheDocument();
      fullView.unmount();

      // Trigger ScrollTrigger's internal _resizeDelay (200ms delayedCall) after unmount
      window.dispatchEvent(new Event("resize"));
      await new Promise((r) => setTimeout(r, 260));
      gsapMod.default.ticker.tick();
      ScrollTrigger.refresh();

      const invalidScopeCalls = warnSpy.mock.calls.filter((args) =>
        args.some((arg) => String(arg).includes("Invalid scope"))
      );
      expect(invalidScopeCalls).toHaveLength(0);
    } finally {
      warnSpy.mockRestore();
    }
  });
});
