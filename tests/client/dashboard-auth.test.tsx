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
import { AnalyticsChart } from "../../src/client/components/dashboard/AnalyticsChart";
import { DashboardLayout } from "../../src/client/components/dashboard/DashboardLayout";
import type { AnalyticsOverviewDto } from "../../src/client/lib/api";
import { authClient } from "../../src/client/lib/auth-client";
import { ThemeProvider } from "../../src/client/lib/theme";
import { createAppRouter } from "../../src/client/router";
import { ForgotPasswordPage } from "../../src/client/routes/ForgotPasswordPage";
import { LoginPage } from "../../src/client/routes/LoginPage";
import { ResetPasswordPage } from "../../src/client/routes/ResetPasswordPage";
import { AnalyticsOverviewPage } from "../../src/client/routes/dashboard/AnalyticsOverviewPage";

const ANALYTICS_7D: AnalyticsOverviewDto = {
  range: "7d",
  totalViews: 142,
  uniqueVisitors: 64,
  dailySeries: [
    { date: "2026-11-29", views: 10, uniqueVisitors: 6 },
    { date: "2026-11-30", views: 24, uniqueVisitors: 11 },
    { date: "2026-12-01", views: 48, uniqueVisitors: 22 },
    { date: "2026-12-02", views: 18, uniqueVisitors: 9 },
    { date: "2026-12-03", views: 16, uniqueVisitors: 7 },
    { date: "2026-12-04", views: 14, uniqueVisitors: 5 },
    { date: "2026-12-05", views: 12, uniqueVisitors: 4 },
  ],
  topPages: [
    { path: "/", resourceType: "home", resourceSlug: null, views: 78 },
    {
      path: "/projects/rajahemat-v2",
      resourceType: "project_detail",
      resourceSlug: "rajahemat-v2",
      views: 40,
    },
    {
      path: "/blog/merancang-parallax-60fps-react",
      resourceType: "blog_post",
      resourceSlug: "merancang-parallax-60fps-react",
      views: 24,
    },
  ],
  topReferrers: [
    { host: "github.com", views: 34 },
    { host: "linkedin.com", views: 19 },
  ],
  devices: {
    desktop: 92,
    mobile: 42,
    tablet: 8,
  },
  counts: {
    unreadMessages: 5,
    publishedPosts: 6,
    totalProjects: 5,
    totalComments: 12,
  },
};

const ANALYTICS_30D: AnalyticsOverviewDto = {
  ...ANALYTICS_7D,
  range: "30d",
  totalViews: 580,
  uniqueVisitors: 215,
  dailySeries: [
    { date: "2026-11-15", views: 35, uniqueVisitors: 14 },
    { date: "2026-11-25", views: 88, uniqueVisitors: 36 },
    { date: "2026-12-05", views: 62, uniqueVisitors: 28 },
  ],
};

const ADMIN_SESSION = {
  user: {
    id: "u1",
    name: "Muhamad Ariel Septiadi",
    email: "admin@ariel.web.id",
    emailVerified: true,
    image: null,
  },
  session: {
    id: "s1",
    userId: "u1",
    expiresAt: "2099-01-01T00:00:00.000Z",
  },
};

const DASHBOARD_PATHS = [
  "/dashboard",
  "/dashboard/profile",
  "/dashboard/projects",
  "/dashboard/blog",
  "/dashboard/comments",
  "/dashboard/skills",
  "/dashboard/experience",
  "/dashboard/certificates",
  "/dashboard/socials",
  "/dashboard/messages",
  "/dashboard/cv",
] as const;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function getRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input && typeof input === "object" && "url" in input && typeof input.url === "string") {
    return input.url;
  }
  return String(input);
}

function clearAuthSessionAtom() {
  const current = authClient.$store.atoms.session.get();
  authClient.$store.atoms.session.set({
    ...current,
    data: null,
    error: null,
    isPending: true,
    isRefetching: false,
  });
}

function setupSessionFetch(
  handler: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
) {
  clearAuthSessionAtom();
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(handler);
  void authClient.$store.atoms.session.get().refetch();
  return fetchMock;
}

function renderWithAuthShell(ui: React.ReactNode, initialPath = "/login") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const rootRoute = createRootRoute({ component: () => <>{ui}</> });
  const homeRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => <div>Public Home</div>,
  });
  const loginRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/login",
    component: () => <div>Login Target</div>,
  });
  const forgotRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/forgot-password",
    component: () => <div>Forgot Target</div>,
  });
  const resetRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/reset-password",
    component: () => <div>Reset Target</div>,
  });
  const dashboardRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/dashboard",
    component: () => <div>Dashboard Target</div>,
  });
  const childRoutes = DASHBOARD_PATHS.filter((p) => p !== "/dashboard").map((p) =>
    createRoute({
      getParentRoute: () => rootRoute,
      path: p,
      component: () => <div>{p}</div>,
    })
  );

  const router = createRouter({
    routeTree: rootRoute.addChildren([
      homeRoute,
      loginRoute,
      forgotRoute,
      resetRoute,
      dashboardRoute,
      ...childRoutes,
    ]),
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  });

  return {
    router,
    ...render(
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ThemeProvider>
    ),
  };
}

describe("AnalyticsChart", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders empty state when dailySeries is empty or all zero", () => {
    const { rerender } = render(<AnalyticsChart dailySeries={[]} />);
    expect(screen.getByText("Belum ada data kunjungan pada rentang waktu ini.")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Grafik tren kunjungan harian" })).not.toBeInTheDocument();

    rerender(
      <AnalyticsChart
        dailySeries={[
          { date: "2026-12-04", views: 0, uniqueVisitors: 0 },
          { date: "2026-12-05", views: 0, uniqueVisitors: 0 },
        ]}
      />
    );
    expect(screen.getByText("Belum ada data kunjungan pada rentang waktu ini.")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Grafik tren kunjungan harian" })).not.toBeInTheDocument();
  });

  it("renders accessible SVG role=img, peak value, and interactive bar tooltip", () => {
    render(<AnalyticsChart dailySeries={ANALYTICS_7D.dailySeries} />);

    const chartSvg = screen.getByRole("img", { name: "Grafik tren kunjungan harian" });
    expect(chartSvg).toBeInTheDocument();
    expect(chartSvg).toHaveTextContent("48");

    const barTriggers = screen.getAllByRole("button", { name: /kunjungan/i });
    expect(barTriggers).toHaveLength(7);

    fireEvent.focus(barTriggers[2]);
    const tooltipStatus = screen.getByRole("status");
    expect(tooltipStatus).toHaveTextContent(/48 kunjungan/i);
    expect(tooltipStatus).toHaveTextContent(/22 pengunjung unik/i);
  });

  it("aligns SVG and interactive bar buttons inside an unpadded relative aspect-[720/250] wrapper using pure viewBox percentages", () => {
    render(<AnalyticsChart dailySeries={ANALYTICS_7D.dailySeries} />);

    const chartSvg = screen.getByRole("img", { name: "Grafik tren kunjungan harian" });
    expect(chartSvg).toHaveClass("block", "h-auto", "w-full");

    const wrapper = chartSvg.parentElement as HTMLElement;
    expect(wrapper).toHaveClass("relative", "aspect-[720/250]");
    expect(wrapper.className).not.toMatch(/\bp-\d/);

    const barTriggers = screen.getAllByRole("button", { name: /kunjungan/i });
    const slotWidth = 660 / 7;
    const expectedWidthPct = (slotWidth / 720) * 100;
    const expectedBar0LeftPct = (44 / 720) * 100;
    const expectedBar2LeftPct = ((44 + 2 * slotWidth) / 720) * 100;

    expect(parseFloat(barTriggers[0].style.left)).toBeCloseTo(expectedBar0LeftPct, 4);
    expect(parseFloat(barTriggers[0].style.width)).toBeCloseTo(expectedWidthPct, 4);
    expect(parseFloat(barTriggers[2].style.left)).toBeCloseTo(expectedBar2LeftPct, 4);
    expect(parseFloat(barTriggers[2].style.width)).toBeCloseTo(expectedWidthPct, 4);
  });
});

describe("Better Auth Pages (/login, /forgot-password, /reset-password)", () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    clearAuthSessionAtom();
    window.history.replaceState({}, "", "/");
  });

  afterEach(() => {
    cleanup();
    clearAuthSessionAtom();
    vi.restoreAllMocks();
  });

  it("LoginPage renders single-owner form without signup link, toggles password visibility, and posts /api/auth/sign-in/email", async () => {
    let signInAttempt = 0;
    const fetchMock = setupSessionFetch(async (input, init) => {
      const url = getRequestUrl(input);
      if (url.includes("/api/auth/get-session")) {
        return jsonResponse(null);
      }
      if (url.includes("/api/auth/sign-in/email") && init?.method === "POST") {
        signInAttempt += 1;
        if (signInAttempt === 1) {
          return jsonResponse(
            { code: "INVALID_EMAIL_OR_PASSWORD", message: "Email atau password salah." },
            401
          );
        }
        return jsonResponse({ user: ADMIN_SESSION.user, token: "tok_123" });
      }
      return jsonResponse({});
    });

    const { router } = renderWithAuthShell(<LoginPage />, "/login");

    expect(
      await screen.findByRole("heading", { level: 1, name: /masuk ke dashboard/i })
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /daftar|register|sign up/i })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /lupa password/i })).toHaveAttribute(
      "href",
      "/forgot-password"
    );
    expect(screen.getByRole("link", { name: /kembali ke portofolio/i })).toHaveAttribute("href", "/");

    const emailInput = screen.getByLabelText(/email/i);
    const passwordInput = screen.getByLabelText(/^password$/i);
    expect(passwordInput).toHaveAttribute("type", "password");

    fireEvent.click(screen.getByRole("button", { name: /tampilkan password/i }));
    expect(passwordInput).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByRole("button", { name: /sembunyikan password/i }));
    expect(passwordInput).toHaveAttribute("type", "password");

    fireEvent.change(emailInput, { target: { value: "admin@ariel.web.id" } });
    fireEvent.change(passwordInput, { target: { value: "WrongPass123" } });
    fireEvent.click(screen.getByRole("button", { name: /masuk ke dashboard/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Email atau password salah.");

    fireEvent.change(passwordInput, { target: { value: "CorrectPass123!" } });
    fireEvent.click(screen.getByRole("button", { name: /masuk ke dashboard/i }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/dashboard");
    });

    const signInCalls = fetchMock.mock.calls.filter(([req]) =>
      getRequestUrl(req).includes("/api/auth/sign-in/email")
    );
    expect(signInCalls).toHaveLength(2);
    expect(JSON.parse(String(signInCalls[1]?.[1]?.body))).toEqual({
      email: "admin@ariel.web.id",
      password: "CorrectPass123!",
    });
  });

  it("LoginPage redirects already-authenticated session to /dashboard", async () => {
    setupSessionFetch(async (input) => {
      if (getRequestUrl(input).includes("/api/auth/get-session")) {
        return jsonResponse(ADMIN_SESSION);
      }
      return jsonResponse({});
    });

    const { router } = renderWithAuthShell(<LoginPage />, "/login");

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/dashboard");
    });
  });

  it("ForgotPasswordPage submits /api/auth/request-password-reset with /reset-password redirectTo and shows confirmation", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = getRequestUrl(input);
      if (url.includes("/api/auth/request-password-reset") && init?.method === "POST") {
        return jsonResponse({
          status: true,
          message: "If this email exists in our system, check your email",
        });
      }
      return jsonResponse({});
    });

    renderWithAuthShell(<ForgotPasswordPage />, "/forgot-password");

    const emailInput = await screen.findByLabelText(/email admin/i);
    fireEvent.change(emailInput, { target: { value: "admin@ariel.web.id" } });
    fireEvent.click(screen.getByRole("button", { name: /kirim tautan reset/i }));

    expect(
      await screen.findByText("Jika email terdaftar, tautan reset password telah dikirim.")
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /kembali ke login/i })).toHaveAttribute("href", "/login");

    const resetCalls = fetchMock.mock.calls.filter(([req]) =>
      getRequestUrl(req).includes("/api/auth/request-password-reset")
    );
    expect(resetCalls).toHaveLength(1);
    expect(JSON.parse(String(resetCalls[0]?.[1]?.body))).toEqual({
      email: "admin@ariel.web.id",
      redirectTo: `${window.location.origin}/reset-password`,
    });
  });

  it("ResetPasswordPage shows missing-token guidance when ?token= is absent", async () => {
    renderWithAuthShell(<ResetPasswordPage />, "/reset-password");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/token reset password tidak ditemukan/i);
    expect(screen.getByRole("link", { name: /minta tautan baru/i })).toHaveAttribute(
      "href",
      "/forgot-password"
    );
  });

  it("ResetPasswordPage validates mismatched passwords and submits /api/auth/reset-password with token", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = getRequestUrl(input);
      if (url.includes("/api/auth/reset-password") && init?.method === "POST") {
        return jsonResponse({ status: true });
      }
      return jsonResponse({});
    });

    renderWithAuthShell(<ResetPasswordPage />, "/reset-password?token=reset-token-123");

    const newPassInput = await screen.findByLabelText(/^password baru$/i);
    const confirmInput = screen.getByLabelText(/^konfirmasi password$/i);
    const submitBtn = screen.getByRole("button", { name: /simpan password baru/i });

    fireEvent.change(newPassInput, { target: { value: "short" } });
    fireEvent.change(confirmInput, { target: { value: "short" } });
    fireEvent.click(submitBtn);
    expect(await screen.findByRole("alert")).toHaveTextContent(/minimal 8 karakter/i);
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(newPassInput, { target: { value: "NewSecurePass123!" } });
    fireEvent.change(confirmInput, { target: { value: "DifferentPass123!" } });
    fireEvent.click(submitBtn);
    expect(await screen.findByRole("alert")).toHaveTextContent(/konfirmasi password tidak cocok/i);
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(confirmInput, { target: { value: "NewSecurePass123!" } });
    fireEvent.click(submitBtn);

    expect(await screen.findByText(/password berhasil diperbarui/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /masuk sekarang/i })).toHaveAttribute("href", "/login");

    const resetCalls = fetchMock.mock.calls.filter(([req]) =>
      getRequestUrl(req).includes("/api/auth/reset-password")
    );
    expect(resetCalls).toHaveLength(1);
    expect(JSON.parse(String(resetCalls[0]?.[1]?.body))).toEqual({
      newPassword: "NewSecurePass123!",
      token: "reset-token-123",
    });
  });
});

describe("DashboardLayout (Protected Shell & Navigation)", () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    clearAuthSessionAtom();
  });

  afterEach(() => {
    cleanup();
    clearAuthSessionAtom();
    vi.restoreAllMocks();
  });

  it("shows loading skeleton while session is pending and redirects unauthenticated user to /login", async () => {
    let resolveSession!: (response: Response) => void;
    const pendingSession = new Promise<Response>((resolve) => {
      resolveSession = resolve;
    });

    setupSessionFetch(async (input) => {
      if (getRequestUrl(input).includes("/api/auth/get-session")) {
        return pendingSession;
      }
      return jsonResponse(null);
    });

    const { router } = renderWithAuthShell(
      <DashboardLayout>
        <div>Konten Rahasia</div>
      </DashboardLayout>,
      "/dashboard"
    );

    expect(await screen.findByRole("status", { name: /memuat sesi/i })).toBeInTheDocument();
    expect(screen.queryByText("Konten Rahasia")).not.toBeInTheDocument();

    resolveSession(jsonResponse(null));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/login");
    });
  });

  it("renders all 11 sidebar links, admin info, theme toggle, website link, and signs out to /login", async () => {
    const fetchMock = setupSessionFetch(async (input, init) => {
      const url = getRequestUrl(input);
      if (url.includes("/api/auth/get-session")) {
        return jsonResponse(ADMIN_SESSION);
      }
      if (url.includes("/api/auth/sign-out") && init?.method === "POST") {
        return jsonResponse({ success: true });
      }
      return jsonResponse({});
    });

    const { router } = renderWithAuthShell(
      <DashboardLayout>
        <div data-testid="dash-child">Isi Dashboard</div>
      </DashboardLayout>,
      "/dashboard"
    );

    expect(await screen.findByTestId("dash-child")).toBeInTheDocument();
    expect(screen.getByText("Muhamad Ariel Septiadi")).toBeInTheDocument();
    expect(screen.getByText("admin@ariel.web.id")).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: /navigasi dashboard/i });
    const navLinks = within(nav).getAllByRole("link");
    expect(navLinks.map((el) => el.getAttribute("href"))).toEqual([...DASHBOARD_PATHS]);
    expect(within(nav).getByRole("link", { name: /overview & analytics/i })).toHaveAttribute(
      "aria-current",
      "page"
    );

    expect(screen.getByRole("link", { name: /lihat website/i })).toHaveAttribute("href", "/");

    const menuToggle = screen.getByRole("button", { name: /buka menu dashboard/i });
    expect(menuToggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(menuToggle);
    expect(menuToggle).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(menuToggle).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(screen.getByRole("button", { name: /keluar/i }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/login");
    });
    expect(
      fetchMock.mock.calls.some(([req]) => getRequestUrl(req).includes("/api/auth/sign-out"))
    ).toBe(true);
  });
});

describe("AnalyticsOverviewPage & Full Router Wiring", () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    clearAuthSessionAtom();
  });

  afterEach(() => {
    cleanup();
    clearAuthSessionAtom();
    vi.restoreAllMocks();
  });

  it("renders 4 KPI cards, breakdowns, and switches range 7d -> 30d", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = getRequestUrl(input);
      if (url.includes("range=30d")) {
        return jsonResponse(ANALYTICS_30D);
      }
      return jsonResponse(ANALYTICS_7D);
    });

    renderWithAuthShell(<AnalyticsOverviewPage />, "/dashboard");

    expect(await screen.findByText("142")).toBeInTheDocument();
    expect(screen.getByText("64")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("6")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Grafik tren kunjungan harian" })).toBeInTheDocument();
    expect(screen.getByText("/projects/rajahemat-v2")).toBeInTheDocument();
    expect(screen.getByText("github.com")).toBeInTheDocument();
    expect(screen.getByText(/Desktop/i)).toBeInTheDocument();
    expect(screen.getByText(/65%/)).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/analytics?range=7d",
      expect.objectContaining({ credentials: "include" })
    );

    const btn30d = screen.getByRole("button", { name: "30 Hari" });
    fireEvent.click(btn30d);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/analytics?range=30d",
        expect.objectContaining({ credentials: "include" })
      );
    });

    expect(await screen.findByText("580")).toBeInTheDocument();
    expect(screen.getByText("215")).toBeInTheDocument();
    expect(btn30d).toHaveAttribute("aria-pressed", "true");
  });

  it("AnalyticsOverviewPage renders retryable error banner when analytics request fails", async () => {
    let attempts = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      attempts += 1;
      if (attempts === 1) {
        return jsonResponse({ error: "Server analitik sedang sibuk" }, 500);
      }
      return jsonResponse(ANALYTICS_7D);
    });

    renderWithAuthShell(<AnalyticsOverviewPage />, "/dashboard");

    expect(await screen.findByRole("alert")).toHaveTextContent("Server analitik sedang sibuk");
    fireEvent.click(screen.getByRole("button", { name: /coba lagi/i }));
    expect(await screen.findByText("142")).toBeInTheDocument();
  });

  it("wires /login, /forgot-password, /reset-password, and /dashboard in createAppRouter without public Navbar", async () => {
    Object.defineProperty(navigator, "sendBeacon", { value: undefined, configurable: true });
    setupSessionFetch(async (input) => {
      const url = getRequestUrl(input);
      if (url.includes("/api/auth/get-session")) {
        return jsonResponse(ADMIN_SESSION);
      }
      if (url.startsWith("/api/admin/analytics")) {
        return jsonResponse(ANALYTICS_7D);
      }
      return new Response(null, { status: 204 });
    });

    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/dashboard"] }));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ThemeProvider>
    );

    expect(
      await screen.findByRole("heading", { level: 1, name: /overview & analytics/i })
    ).toBeInTheDocument();
    expect(await screen.findByText("142")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Navigasi utama" })).not.toBeInTheDocument();

    await router.navigate({ to: "/forgot-password" });
    expect(await screen.findByRole("heading", { level: 1, name: /lupa password/i })).toBeInTheDocument();

    await router.navigate({ to: "/reset-password" });
    expect(
      await screen.findByRole("heading", { level: 1, name: /atur ulang password/i })
    ).toBeInTheDocument();
  });

  it("awaits session refetch before navigating on sign-in and sign-out so /login and /dashboard never bounce", async () => {
    Object.defineProperty(navigator, "sendBeacon", { value: undefined, configurable: true });
    let sessionActive = false;
    let getSessionCount = 0;

    setupSessionFetch(async (input, init) => {
      const url = getRequestUrl(input);
      if (url.includes("/api/auth/get-session")) {
        getSessionCount += 1;
        if (getSessionCount > 1) {
          // Exceed Better Auth's 10ms $sessionSignal delay to prove navigation awaits settled refetch.
          await new Promise((resolve) => setTimeout(resolve, 25));
        }
        return jsonResponse(sessionActive ? ADMIN_SESSION : null);
      }
      if (url.includes("/api/auth/sign-in/email") && init?.method === "POST") {
        sessionActive = true;
        return jsonResponse({ user: ADMIN_SESSION.user, token: "tok_123" });
      }
      if (url.includes("/api/auth/sign-out") && init?.method === "POST") {
        sessionActive = false;
        return jsonResponse({ success: true });
      }
      if (url.startsWith("/api/admin/analytics")) {
        return jsonResponse(ANALYTICS_7D);
      }
      return new Response(null, { status: 204 });
    });

    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/login"] }));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const pathTransitions: string[] = [];
    const unsubscribe = router.history.subscribe(() => {
      pathTransitions.push(router.history.location.pathname);
    });

    try {
      render(
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <RouterProvider router={router} />
          </QueryClientProvider>
        </ThemeProvider>
      );

      expect(
        await screen.findByRole("heading", { level: 1, name: /masuk ke dashboard/i })
      ).toBeInTheDocument();

      pathTransitions.length = 0;
      fireEvent.change(screen.getByLabelText(/email/i), { target: { value: "admin@ariel.web.id" } });
      fireEvent.change(screen.getByLabelText(/^password$/i), {
        target: { value: "CorrectPass123!" },
      });
      fireEvent.click(screen.getByRole("button", { name: /masuk ke dashboard/i }));

      expect(
        await screen.findByRole("heading", { level: 1, name: /overview & analytics/i })
      ).toBeInTheDocument();
      // Must transition directly to /dashboard with zero /dashboard -> /login -> /dashboard bounce.
      expect(pathTransitions).toEqual(["/dashboard"]);

      pathTransitions.length = 0;
      fireEvent.click(screen.getByRole("button", { name: /keluar/i }));

      expect(
        await screen.findByRole("heading", { level: 1, name: /masuk ke dashboard/i })
      ).toBeInTheDocument();
      // Must transition directly to /login with zero /login -> /dashboard -> /login bounce.
      expect(pathTransitions).toEqual(["/login"]);
    } finally {
      unsubscribe();
    }
  });
});
