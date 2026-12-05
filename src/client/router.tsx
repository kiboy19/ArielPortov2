import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  Outlet,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  useRouterState,
  type RouterHistory,
} from "@tanstack/react-router";
import { AtsCvModal } from "./components/AtsCvModal";
import { Footer } from "./components/Footer";
import { Navbar } from "./components/Navbar";
import { DashboardLayout } from "./components/dashboard/DashboardLayout";
import { trackPageView, type TrackPageViewPayload } from "./lib/api";
import { FaIcon } from "./lib/icons";
import { BlogDetailPage } from "./routes/BlogDetailPage";
import { BlogPage } from "./routes/BlogPage";
import { ForgotPasswordPage } from "./routes/ForgotPasswordPage";
import { HomePage } from "./routes/HomePage";
import { LoginPage } from "./routes/LoginPage";
import { ProjectDetailPage } from "./routes/ProjectDetailPage";
import { ProjectsPage } from "./routes/ProjectsPage";
import { ResetPasswordPage } from "./routes/ResetPasswordPage";
import { AnalyticsOverviewPage } from "./routes/dashboard/AnalyticsOverviewPage";
import { BlogAdminPage } from "./routes/dashboard/BlogAdminPage";
import { CertificatesAdminPage } from "./routes/dashboard/CertificatesAdminPage";
import { CommentsAdminPage } from "./routes/dashboard/CommentsAdminPage";
import { CvAdminPage } from "./routes/dashboard/CvAdminPage";
import { ExperienceAdminPage } from "./routes/dashboard/ExperienceAdminPage";
import { MessagesAdminPage } from "./routes/dashboard/MessagesAdminPage";
import { ProfilePage } from "./routes/dashboard/ProfilePage";
import { ProjectsAdminPage } from "./routes/dashboard/ProjectsAdminPage";
import { SkillsAdminPage } from "./routes/dashboard/SkillsAdminPage";
import { SocialsAdminPage } from "./routes/dashboard/SocialsAdminPage";

interface CvModalContextValue {
  openCv: () => void;
}

const CvModalContext = createContext<CvModalContextValue | null>(null);

export function resolveAnalyticsTarget(rawPathname: string): TrackPageViewPayload | null {
  const pathname = rawPathname === "/" ? "/" : rawPathname.replace(/\/+$/, "");

  if (pathname === "/") {
    return { path: "/", resourceType: "home", resourceSlug: null };
  }
  if (pathname === "/projects") {
    return { path: "/projects", resourceType: "project_list", resourceSlug: null };
  }
  if (pathname.startsWith("/projects/")) {
    const slug = pathname.slice("/projects/".length).trim();
    if (slug && !slug.includes("/")) {
      return { path: pathname, resourceType: "project_detail", resourceSlug: slug };
    }
  }
  if (pathname === "/blog") {
    return { path: "/blog", resourceType: "blog_list", resourceSlug: null };
  }
  if (pathname.startsWith("/blog/")) {
    const slug = pathname.slice("/blog/".length).trim();
    if (slug && !slug.includes("/")) {
      return { path: pathname, resourceType: "blog_post", resourceSlug: slug };
    }
  }
  return null;
}

function RootLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const lastTrackedPathRef = useRef<string | null>(null);
  const [cvOpen, setCvOpen] = useState(false);
  const openCv = useCallback(() => setCvOpen(true), []);
  const cvContextValue = useMemo(() => ({ openCv }), [openCv]);

  useEffect(() => {
    if (lastTrackedPathRef.current === pathname) return;
    lastTrackedPathRef.current = pathname;

    const target = resolveAnalyticsTarget(pathname);
    if (target) {
      trackPageView(target);
    }
  }, [pathname]);

  return (
    <CvModalContext.Provider value={cvContextValue}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-[var(--accent)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[var(--accent-ink)]"
      >
        Lewati ke konten utama
      </a>
      <Outlet />
      <AtsCvModal open={cvOpen} onClose={() => setCvOpen(false)} />
    </CvModalContext.Provider>
  );
}

function HomeRouteView() {
  const cvContext = useContext(CvModalContext);
  return <HomePage onOpenCv={cvContext?.openCv} />;
}

function ProjectsRouteView() {
  const cvContext = useContext(CvModalContext);
  return <ProjectsPage onOpenCv={cvContext?.openCv} />;
}

function ProjectDetailRouteView() {
  const { slug } = projectDetailRoute.useParams();
  const cvContext = useContext(CvModalContext);
  return <ProjectDetailPage slug={slug} onOpenCv={cvContext?.openCv} />;
}

function BlogRouteView() {
  const cvContext = useContext(CvModalContext);
  return <BlogPage onOpenCv={cvContext?.openCv} />;
}

function BlogDetailRouteView() {
  const { slug } = blogDetailRoute.useParams();
  const cvContext = useContext(CvModalContext);
  return <BlogDetailPage slug={slug} onOpenCv={cvContext?.openCv} />;
}

function NotFoundView() {
  const cvContext = useContext(CvModalContext);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar onOpenCv={cvContext?.openCv} />
      <main
        id="main-content"
        className="mx-auto flex w-full max-w-[1200px] flex-1 items-center justify-center px-5 py-16"
      >
        <section className="bento-tile max-w-lg p-8 text-center">
          <h1 className="font-display text-3xl font-bold text-[var(--text)]">
            Halaman tidak ditemukan
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Tautan yang Anda buka tidak tersedia atau telah dipindahkan.
          </p>
          <div className="mt-6 flex justify-center">
            <Link to="/" className="tactile-btn tactile-btn-accent">
              <FaIcon icon="fa-solid fa-arrow-left" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

const rootRoute = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFoundView,
});

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: HomeRouteView,
});

const projectsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/projects",
  component: ProjectsRouteView,
});

const projectDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/projects/$slug",
  component: ProjectDetailRouteView,
});

const blogRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/blog",
  component: BlogRouteView,
});

const blogDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/blog/$slug",
  component: BlogDetailRouteView,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  component: LoginPage,
});

const forgotPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/forgot-password",
  component: ForgotPasswordPage,
});

const resetPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/reset-password",
  component: ResetPasswordPage,
});

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dashboard",
  component: () => (
    <DashboardLayout>
      <Outlet />
    </DashboardLayout>
  ),
});

const dashboardIndexRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "/",
  component: AnalyticsOverviewPage,
});

const dashboardProfileRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "profile",
  component: ProfilePage,
});
const dashboardProjectsRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "projects",
  component: ProjectsAdminPage,
});
const dashboardBlogRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "blog",
  component: BlogAdminPage,
});
const dashboardCommentsRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "comments",
  component: CommentsAdminPage,
});
const dashboardSkillsRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "skills",
  component: SkillsAdminPage,
});
const dashboardExperienceRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "experience",
  component: ExperienceAdminPage,
});
const dashboardCertificatesRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "certificates",
  component: CertificatesAdminPage,
});
const dashboardSocialsRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "socials",
  component: SocialsAdminPage,
});
const dashboardMessagesRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "messages",
  component: MessagesAdminPage,
});
const dashboardCvRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "cv",
  component: CvAdminPage,
});

export const routeTree = rootRoute.addChildren([
  homeRoute,
  projectsRoute,
  projectDetailRoute,
  blogRoute,
  blogDetailRoute,
  loginRoute,
  forgotPasswordRoute,
  resetPasswordRoute,
  dashboardRoute.addChildren([
    dashboardIndexRoute,
    dashboardProfileRoute,
    dashboardProjectsRoute,
    dashboardBlogRoute,
    dashboardCommentsRoute,
    dashboardSkillsRoute,
    dashboardExperienceRoute,
    dashboardCertificatesRoute,
    dashboardSocialsRoute,
    dashboardMessagesRoute,
    dashboardCvRoute,
  ]),
]);

/** Creates the application TanStack Router instance (supports memory history for tests). */
export function createAppRouter(history?: RouterHistory) {
  const resolvedHistory =
    history ?? (typeof window === "undefined" ? createMemoryHistory({ initialEntries: ["/"] }) : undefined);
  return createRouter({
    routeTree,
    history: resolvedHistory,
    defaultPreload: "intent",
  });
}

export const router = createAppRouter();

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
