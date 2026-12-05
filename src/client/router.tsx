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

function DashboardModulePlaceholder({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <section className="bento-tile max-w-2xl p-6 sm:p-8">
      <div className="flex items-center gap-2.5 text-sm font-semibold text-[var(--accent-text)]">
        <FaIcon icon="fa-solid fa-layer-group" />
        <span>Modul CMS</span>
      </div>
      <h1 className="mt-3 font-display text-2xl font-bold text-[var(--text)]">{title}</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">{description}</p>
      <div className="mt-6">
        <Link to="/dashboard" className="tactile-btn">
          <FaIcon icon="fa-solid fa-arrow-left" />
          <span>Kembali ke Overview</span>
        </Link>
      </div>
    </section>
  );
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

function createDashboardChildRoute<const TPath extends string>(
  path: TPath,
  title: string,
  description: string
) {
  return createRoute({
    getParentRoute: () => dashboardRoute,
    path,
    component: () => <DashboardModulePlaceholder title={title} description={description} />,
  });
}

const dashboardProfileRoute = createDashboardChildRoute(
  "profile",
  "Kelola Profil",
  "Ubah biodata, teks pengenalan, status ketersediaan, dan foto profil."
);
const dashboardProjectsRoute = createDashboardChildRoute(
  "projects",
  "Kelola Project",
  "Tambah, edit, unggah gambar, dan atur tampil di CV ATS."
);
const dashboardBlogRoute = createDashboardChildRoute(
  "blog",
  "Kelola Blog",
  "Tulis artikel Markdown, kelola tag, dan publikasikan tulisan."
);
const dashboardCommentsRoute = createDashboardChildRoute(
  "comments",
  "Moderasi Komentar",
  "Tinjau, tampilkan, sembunyikan, atau hapus komentar tamu."
);
const dashboardSkillsRoute = createDashboardChildRoute(
  "skills",
  "Kelola Skill",
  "Atur Hard Skills dengan logo dan Soft Skills dengan ikon Font Awesome."
);
const dashboardExperienceRoute = createDashboardChildRoute(
  "experience",
  "Kelola Pengalaman",
  "Catat riwayat pekerjaan, akademik, dan non-akademik."
);
const dashboardCertificatesRoute = createDashboardChildRoute(
  "certificates",
  "Kelola Sertifikat",
  "Unggah foto sertifikat untuk galeri web dan teks ringkas untuk CV ATS."
);
const dashboardSocialsRoute = createDashboardChildRoute(
  "socials",
  "Kelola Sosial Media",
  "Atur tautan sosial media aktif dan ikon Font Awesome."
);
const dashboardMessagesRoute = createDashboardChildRoute(
  "messages",
  "Pesan Kontak",
  "Baca pesan dari rekruter dan tandai sudah dibaca."
);
const dashboardCvRoute = createDashboardChildRoute(
  "cv",
  "Kurasi CV ATS",
  "Pilih item yang disertakan pada PDF CV ATS-friendly."
);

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
