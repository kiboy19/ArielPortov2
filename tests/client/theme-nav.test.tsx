// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import fs from "node:fs";
import path from "node:path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AtsCvModal } from "../../src/client/components/AtsCvModal";
import { Footer } from "../../src/client/components/Footer";
import { Navbar } from "../../src/client/components/Navbar";
import { ApiError, apiFetch, trackPageView, type CvDataDto } from "../../src/client/lib/api";
import { FaIcon } from "../../src/client/lib/icons";
import { ThemeProvider, useTheme } from "../../src/client/lib/theme";
import { createAppRouter } from "../../src/client/router";

function ThemeProbe() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button type="button" onClick={toggleTheme}>
      mode:{theme}
    </button>
  );
}

function renderWithTestShell(ui: React.ReactNode, initialPath = "/") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const rootRoute = createRootRoute({
    component: () => <>{ui}</>,
  });
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => null,
  });
  const projectsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/projects",
    component: () => null,
  });
  const blogRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/blog",
    component: () => null,
  });
  const dashboardRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/dashboard",
    component: () => null,
  });
  const routeTree = rootRoute.addChildren([indexRoute, projectsRoute, blogRoute, dashboardRoute]);
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  });

  return render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>
  );
}

describe("ThemeProvider (Dark default + Light toggle)", () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("defaults to dark mode and persists light mode toggle", () => {
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );
    const btn = screen.getByRole("button");
    expect(btn).toHaveTextContent("mode:dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");

    fireEvent.click(btn);
    expect(btn).toHaveTextContent("mode:light");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(localStorage.getItem("theme")).toBe("light");
  });

  it("restores saved light mode from localStorage", () => {
    localStorage.setItem("theme", "light");
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );
    expect(screen.getByRole("button")).toHaveTextContent("mode:light");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  });
});

describe("FaIcon Font Awesome 6 registry", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders SVG icons for brands, solid, regular, and safe fallback", () => {
    const { container } = render(
      <div>
        <FaIcon icon="fa-brands fa-github" data-testid="icon-github" />
        <FaIcon icon="fa-solid fa-sun" data-testid="icon-sun" />
        <FaIcon icon="fa-regular fa-comments" data-testid="icon-comments" />
        <FaIcon icon="fa-solid fa-non-existent-icon" data-testid="icon-fallback" />
      </div>
    );

    const svgs = container.querySelectorAll("svg");
    expect(svgs).toHaveLength(4);
    expect(container.querySelector('[data-testid="icon-github"]')?.tagName.toLowerCase()).toBe("svg");
    expect(container.querySelector('[data-testid="icon-sun"]')?.tagName.toLowerCase()).toBe("svg");
    expect(container.querySelector('[data-testid="icon-comments"]')?.tagName.toLowerCase()).toBe("svg");
    expect(container.querySelector('[data-testid="icon-fallback"]')?.tagName.toLowerCase()).toBe("svg");
  });
});

describe("Navbar & Footer", () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders Navbar links, theme toggle, and mobile drawer", async () => {
    renderWithTestShell(<Navbar />);

    await waitFor(() => {
      expect(screen.getByText("Ariel Septiadi")).toBeInTheDocument();
    });

    expect(screen.getAllByRole("link", { name: /project/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: /blog/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: /rekrut saya/i }).length).toBeGreaterThan(0);

    const themeBtn = screen.getByRole("button", { name: /mode terang|ganti tema/i });
    fireEvent.click(themeBtn);
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");

    const menuBtn = screen.getByRole("button", { name: /buka menu/i });
    expect(menuBtn).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(menuBtn);
    expect(menuBtn).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("navigation", { name: /menu mobile/i })).toBeInTheDocument();
  });

  it("exposes desktop CV control starting at tablet md breakpoint", async () => {
    const onOpenCv = vi.fn();
    renderWithTestShell(<Navbar onOpenCv={onOpenCv} />);

    const cvBtn = await screen.findByRole("button", { name: /cv ats/i });
    expect(cvBtn.className).toContain("md:inline-flex");
    expect(cvBtn.className).not.toContain("lg:inline-flex");

    cleanup();
    renderWithTestShell(<Navbar />);
    const downloadLink = await screen.findByRole("link", { name: /download cv/i });
    expect(downloadLink.className).toContain("md:inline-flex");
    expect(downloadLink.className).not.toContain("lg:inline-flex");
  });

  it("renders Footer with copyright, social icons, and admin dashboard link", async () => {
    renderWithTestShell(
      <Footer
        socials={[
          {
            id: 1,
            platform: "GitHub",
            url: "https://github.com/kiboy19",
            faIcon: "fa-brands fa-github",
            isActive: true,
            sortOrder: 1,
            createdAt: "",
          },
        ]}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/Muhamad Ariel Septiadi/i)).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", "https://github.com/kiboy19");
    expect(screen.getByRole("link", { name: /dashboard|admin/i })).toHaveAttribute("href", "/dashboard");
  });
});

describe("AtsCvModal", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("fetches /api/cv/data and renders text-only ATS preview with PDF actions", async () => {
    const sampleCv: CvDataDto = {
      profile: {
        id: 1,
        fullName: "Muhamad Ariel Septiadi",
        shortName: "Ariel Septiadi",
        headline: "Front-End Developer & UI/UX Designer",
        availabilityText: "Open for Full-Time",
        location: "Bandung, Indonesia",
        campus: "Universitas Pasundan",
        email: "arielseptiadi3@gmail.com",
        phone: "",
        websiteUrl: "https://ariel.web.id",
        introText: "Membangun antarmuka web modern dan cepat.",
        portraitUrl: "/uploads/seed/portrait-ariel.webp",
        updatedAt: "",
      },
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
      ],
      hardSkills: [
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
      ],
      softSkills: [
        {
          id: 2,
          name: "Adaptif",
          type: "soft",
          category: "Soft Skill",
          note: "Cepat menyesuaikan stack",
          logoUrl: null,
          faIcon: "fa-solid fa-arrows-spin",
          showInCv: true,
          sortOrder: 2,
          createdAt: "",
        },
      ],
      workExperiences: [],
      academicExperiences: [],
      nonAcademicExperiences: [],
      projects: [],
      certificates: [
        {
          id: 1,
          title: "Alibaba Cloud Developer",
          issuer: "Alibaba Cloud",
          issueDate: "Januari 2025",
          credentialId: "ACCD-123",
          credentialUrl: null,
          imageUrl: "/uploads/seed/cert-alibaba-cloud.webp",
          showInCv: true,
          sortOrder: 1,
          createdAt: "",
        },
      ],
    };

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(sampleCv), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const onClose = vi.fn();
    renderWithTestShell(<AtsCvModal open={true} onClose={onClose} />);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Muhamad Ariel Septiadi/i)).toBeInTheDocument();
      expect(screen.getByText(/Alibaba Cloud Developer/i)).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/cv/data",
      expect.objectContaining({ credentials: "include" })
    );
    expect(dialog.querySelectorAll("img")).toHaveLength(0);
    expect(screen.getByRole("link", { name: /download pdf/i })).toHaveAttribute("href", "/api/cv/pdf");
    expect(screen.getByRole("link", { name: /buka tab pdf/i })).toHaveAttribute("href", "/api/cv/pdf?preview=1");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does not steal focus on parent rerender with new onClose and invokes latest onClose on Escape", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          profile: null,
          socials: [],
          hardSkills: [],
          softSkills: [],
          workExperiences: [],
          academicExperiences: [],
          nonAcademicExperiences: [],
          projects: [],
          certificates: [],
        } satisfies CvDataDto),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }
      )
    );

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const firstOnClose = vi.fn();
    const secondOnClose = vi.fn();

    const { rerender } = render(
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AtsCvModal open={true} onClose={firstOnClose} />
        </QueryClientProvider>
      </ThemeProvider>
    );

    const downloadLink = await screen.findByRole("link", { name: /download pdf/i });
    downloadLink.focus();
    expect(document.activeElement).toBe(downloadLink);

    rerender(
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AtsCvModal open={true} onClose={secondOnClose} />
        </QueryClientProvider>
      </ThemeProvider>
    );

    expect(document.activeElement).toBe(downloadLink);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(firstOnClose).not.toHaveBeenCalled();
    expect(secondOnClose).toHaveBeenCalledTimes(1);
  });
});

describe("apiFetch, analytics tracking, index.html & router", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("apiFetch sends credentials and throws ApiError with server message", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      })
    );

    await expect(apiFetch("/api/admin/me")).rejects.toMatchObject({
      name: "ApiError",
      status: 401,
      message: "Unauthorized",
    });
    expect(new ApiError("x", 400).status).toBe(400);
  });

  it("trackPageView sends public views and skips dashboard and auth routes", () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 204 }));
    Object.defineProperty(navigator, "sendBeacon", {
      value: undefined,
      configurable: true,
    });

    trackPageView({ path: "/dashboard/cv", resourceType: "home" });
    trackPageView({ path: "/login", resourceType: "home" });
    expect(fetchMock).not.toHaveBeenCalled();

    trackPageView({ path: "/projects/rajahemat-v2", resourceType: "project_detail", resourceSlug: "rajahemat-v2" });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/analytics/track",
      expect.objectContaining({
        method: "POST",
        keepalive: true,
      })
    );
  });

  it("contains anti-FOUC script and typography links in index.html", () => {
    const html = fs.readFileSync(path.resolve("index.html"), "utf8");
    expect(html).toContain("localStorage.getItem('theme') || 'dark'");
    expect(html).toContain("Bricolage+Grotesque");
    expect(html).toContain("JetBrains+Mono");
  });

  it("renders public and dashboard routes via createAppRouter and tracks public visits only", async () => {
    window.scrollTo = vi.fn();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/api/auth/get-session")) {
        return new Response(
          JSON.stringify({
            user: { id: "u1", name: "Muhamad Ariel Septiadi", email: "admin@ariel.web.id" },
            session: { id: "s1" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.startsWith("/api/projects")) {
        return new Response(JSON.stringify({ projects: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(null, { status: 204 });
    });
    Object.defineProperty(navigator, "sendBeacon", {
      value: undefined,
      configurable: true,
    });

    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/projects"] }));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Arsip Project/i);
    });
    const analyticsCalls = fetchMock.mock.calls.filter(([url]) => url === "/api/analytics/track");
    expect(analyticsCalls).toHaveLength(1);
    expect(analyticsCalls[0]?.[1]).toEqual(expect.objectContaining({ method: "POST" }));

    fetchMock.mockClear();
    await router.navigate({ to: "/dashboard/cv" });
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Kurasi CV ATS/i);
    });
    const dashboardAnalyticsCalls = fetchMock.mock.calls.filter(
      ([url]) => url === "/api/analytics/track"
    );
    expect(dashboardAnalyticsCalls).toHaveLength(0);
  });
});
