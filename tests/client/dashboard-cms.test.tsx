// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ImageUploadField } from "../../src/client/components/dashboard/ImageUploadField";
import { RichTextEditor } from "../../src/client/components/dashboard/RichTextEditor";
import type {
  AdminCommentDto,
  BlogPostDto,
  CertificateDto,
  ContactMessageDto,
  CvDataDto,
  ExperienceDto,
  ProfileDto,
  ProjectDto,
  SkillDto,
  SocialLinkDto,
} from "../../src/client/lib/api";
import { authClient } from "../../src/client/lib/auth-client";
import { ThemeProvider } from "../../src/client/lib/theme";
import { createAppRouter } from "../../src/client/router";
import { BlogAdminPage } from "../../src/client/routes/dashboard/BlogAdminPage";
import { CertificatesAdminPage } from "../../src/client/routes/dashboard/CertificatesAdminPage";
import { CommentsAdminPage } from "../../src/client/routes/dashboard/CommentsAdminPage";
import { CvAdminPage } from "../../src/client/routes/dashboard/CvAdminPage";
import { ExperienceAdminPage } from "../../src/client/routes/dashboard/ExperienceAdminPage";
import { MessagesAdminPage } from "../../src/client/routes/dashboard/MessagesAdminPage";
import { ProfilePage } from "../../src/client/routes/dashboard/ProfilePage";
import { ProjectsAdminPage } from "../../src/client/routes/dashboard/ProjectsAdminPage";
import { SkillsAdminPage } from "../../src/client/routes/dashboard/SkillsAdminPage";
import { SocialsAdminPage } from "../../src/client/routes/dashboard/SocialsAdminPage";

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

const SAMPLE_PROFILE: ProfileDto = {
  id: 1,
  fullName: "Muhamad Ariel Septiadi",
  shortName: "Ariel Septiadi",
  headline: "Front-End Developer & UI/UX Designer",
  availabilityText: "Open for Full-Time",
  location: "Bandung, Indonesia",
  campus: "Teknik Informatika — Universitas Pasundan",
  email: "arielseptiadi3@gmail.com",
  phone: "+628123456789",
  websiteUrl: "https://ariel.web.id",
  introText: "Membangun antarmuka web modern dan cepat dengan React.",
  portraitUrl: "/uploads/seed/portrait-ariel.webp",
  updatedAt: "2026-12-01T00:00:00Z",
};

const SAMPLE_PROJECTS: ProjectDto[] = [
  {
    id: 1,
    title: "Rajahemat V2",
    slug: "rajahemat-v2",
    category: "Fullstack Web Platform",
    year: "2025",
    summary: "Platform SMM generasi kedua berbasis React dan Laravel.",
    contentMd: "## Arsitektur\n\nReact + Laravel.",
    stack: ["React JS", "Tailwind CSS"],
    coverImageUrl: "/uploads/seed/proj-rajahemat-v2.webp",
    gallery: ["/uploads/seed/proj-rajahemat-v2.webp"],
    liveUrl: "https://rajahemat.com",
    repoUrl: "https://github.com/kiboy19/rajahemat-v2",
    isFeatured: true,
    showInCv: true,
    sortOrder: 1,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  },
];

const SAMPLE_POSTS: BlogPostDto[] = [
  {
    id: 1,
    title: "Merancang Parallax 60fps di React",
    slug: "merancang-parallax-60fps-react",
    excerpt: "Strategi animasi GPU dengan GSAP.",
    contentMd: "## GSAP ScrollTrigger\n\nGunakan `transform`.",
    coverImageUrl: "/uploads/seed/blog-gsap.webp",
    tags: ["React", "GSAP"],
    status: "published",
    publishedAt: "2026-11-14T09:00:00Z",
    createdAt: "2026-11-14T09:00:00Z",
    updatedAt: "2026-11-14T09:00:00Z",
    commentCount: 1,
  },
  {
    id: 2,
    title: "Catatan Draft Arsitektur",
    slug: "catatan-draft-arsitektur",
    excerpt: "Draft internal sistem.",
    contentMd: "Isi draft.",
    coverImageUrl: null,
    tags: ["Architecture"],
    status: "draft",
    publishedAt: null,
    createdAt: "2026-12-01T09:00:00Z",
    updatedAt: "2026-12-01T09:00:00Z",
    commentCount: 0,
  },
];

const SAMPLE_COMMENTS: AdminCommentDto[] = [
  {
    id: 10,
    postId: 1,
    guestName: "Sari Wijaya",
    guestEmail: "sari@private.test",
    content: "Artikelnya sangat jelas!",
    status: "approved",
    createdAt: "2026-12-01T10:00:00Z",
    postTitle: "Merancang Parallax 60fps di React",
    postSlug: "merancang-parallax-60fps-react",
  },
];

const SAMPLE_SKILLS: SkillDto[] = [
  {
    id: 1,
    name: "React JS",
    type: "hard",
    category: "Frontend",
    note: null,
    logoUrl: "/uploads/seed/tech-reactjs.webp",
    faIcon: "fa-solid fa-code",
    showInCv: true,
    sortOrder: 1,
    createdAt: "2026-01-01T00:00:00Z",
  },
  {
    id: 2,
    name: "Komunikatif",
    type: "soft",
    category: "Soft Skill",
    note: "Menjembatani diskusi teknis dan produk.",
    logoUrl: null,
    faIcon: "fa-solid fa-comments",
    showInCv: true,
    sortOrder: 2,
    createdAt: "2026-01-01T00:00:00Z",
  },
];

const SAMPLE_EXPERIENCES: ExperienceDto[] = [
  {
    id: 1,
    category: "work",
    role: "Frontend Developer",
    organization: "PT. Naru Catur Indonesia",
    location: "Bandung",
    startDate: "Agu 2025",
    endDate: "Sep 2025",
    description: "Membangun UI skalabel dengan React dan TypeScript.",
    tags: ["React", "TypeScript"],
    showInCv: true,
    sortOrder: 1,
    createdAt: "2026-01-01T00:00:00Z",
  },
  {
    id: 2,
    category: "academic",
    role: "S1 Teknik Informatika",
    organization: "Universitas Pasundan",
    location: "Bandung",
    startDate: "2022",
    endDate: null,
    description: "Fokus rekayasa perangkat lunak.",
    tags: ["Software Engineering"],
    showInCv: true,
    sortOrder: 2,
    createdAt: "2026-01-01T00:00:00Z",
  },
];

const SAMPLE_CERTIFICATES: CertificateDto[] = [
  {
    id: 1,
    title: "Belajar Dasar HTML",
    issuer: "Codepolitan",
    issueDate: "Des 2023",
    credentialId: "PXMDO67",
    credentialUrl: "https://www.codepolitan.com/c/PXMDO67",
    imageUrl: "/uploads/seed/cert-html.webp",
    showInCv: true,
    sortOrder: 1,
    createdAt: "2026-01-01T00:00:00Z",
  },
];

const SAMPLE_SOCIALS: SocialLinkDto[] = [
  {
    id: 1,
    platform: "GitHub",
    url: "https://github.com/kiboy19",
    faIcon: "fa-brands fa-github",
    isActive: true,
    sortOrder: 1,
    createdAt: "2026-01-01T00:00:00Z",
  },
];

const SAMPLE_MESSAGES: ContactMessageDto[] = [
  {
    id: 1,
    senderName: "Budi HR",
    senderEmail: "budi@corp.id",
    subject: "Undangan Interview Frontend",
    message: "Halo Ariel, kami ingin menjadwalkan interview.",
    isRead: false,
    createdAt: "2026-12-04T09:30:00Z",
  },
];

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

function renderWithQueryAndRouter(ui: React.ReactNode, initialPath = "/dashboard") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const rootRoute = createRootRoute({ component: () => <>{ui}</> });
  const router = createRouter({
    routeTree: rootRoute,
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  });

  return {
    queryClient,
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

describe("ImageUploadField", () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("calls custom uploader on file select, invokes onChange with URL, and clears on Hapus gambar", async () => {
    const uploadedUrl = "/uploads/custom-avatar.webp";
    const uploader = vi.fn(async (_file: File) => uploadedUrl);
    const onChange = vi.fn();

    const { rerender } = render(
      <ImageUploadField label="Foto Profil" value="" onChange={onChange} uploader={uploader} />
    );

    const fileInput = screen.getByLabelText("Foto Profil") as HTMLInputElement;
    expect(fileInput).toHaveAttribute("accept", "image/png,image/jpeg,image/webp");

    const file = new File(["pngbytes"], "avatar.png", { type: "image/png" });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(uploader).toHaveBeenCalledWith(file);
      expect(onChange).toHaveBeenCalledWith(uploadedUrl);
    });

    rerender(
      <ImageUploadField
        label="Foto Profil"
        value={uploadedUrl}
        onChange={onChange}
        uploader={uploader}
      />
    );

    const previewImg = screen.getByAltText("Foto Profil");
    expect(previewImg).toHaveAttribute("src", uploadedUrl);

    fireEvent.click(screen.getByRole("button", { name: /hapus gambar/i }));
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("posts FormData to POST /api/admin/upload by default and surfaces upload error inline", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ url: "/uploads/uploaded-cover.png" }, 201))
      .mockResolvedValueOnce(jsonResponse({ error: "File exceeds 5 MB limit" }, 413));

    const onChange = vi.fn();
    render(<ImageUploadField label="Cover Project" value="" onChange={onChange} />);

    const fileInput = screen.getByLabelText("Cover Project") as HTMLInputElement;
    const validFile = new File(["img"], "cover.png", { type: "image/png" });
    fireEvent.change(fileInput, { target: { files: [validFile] } });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/upload",
        expect.objectContaining({ method: "POST", credentials: "include" })
      );
      expect(onChange).toHaveBeenCalledWith("/uploads/uploaded-cover.png");
    });

    const bodySent = fetchMock.mock.calls[0]?.[1]?.body;
    expect(bodySent).toBeInstanceOf(FormData);
    expect((bodySent as FormData).get("file")).toBe(validFile);

    const anotherFile = new File(["img"], "second.png", { type: "image/png" });
    fireEvent.change(fileInput, { target: { files: [anotherFile] } });
    expect(await screen.findByRole("alert")).toHaveTextContent("File exceeds 5 MB limit");
  });
});

describe("RichTextEditor (TipTap WYSIWYG + Public Parity Preview)", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders rich formatting toolbar, loads legacy Markdown cleanly, inserts styled elements, and previews identically via MarkdownView", async () => {
    let htmlValue = "## Pendahuluan\n\nParagraf **awal** dalam Markdown.";
    const onChange = vi.fn((next: string) => {
      htmlValue = next;
    });

    const { rerender } = render(
      <RichTextEditor label="Konten Artikel" value={htmlValue} onChange={onChange} />
    );

    const toolbar = screen.getByRole("toolbar", { name: /toolbar gaya konten artikel/i });
    expect(within(toolbar).getByRole("button", { name: "Tebal (Bold)" })).toBeInTheDocument();
    expect(within(toolbar).getByRole("button", { name: "Miring (Italic)" })).toBeInTheDocument();
    expect(within(toolbar).getByRole("button", { name: "Garis Bawah (Underline)" })).toBeInTheDocument();
    expect(within(toolbar).getByRole("button", { name: "Warna Teks & Stabilo" })).toBeInTheDocument();
    expect(within(toolbar).getByRole("button", { name: "Rata Tengah" })).toBeInTheDocument();
    expect(within(toolbar).getByRole("button", { name: "Checklist (Task List)" })).toBeInTheDocument();
    expect(within(toolbar).getByRole("button", { name: "Sisipkan Tabel (3×3)" })).toBeInTheDocument();
    expect(within(toolbar).getByRole("button", { name: "Sisipkan Gambar" })).toBeInTheDocument();

    const textbox = screen.getByRole("textbox", { name: /konten artikel/i });
    expect(textbox).toHaveTextContent("Pendahuluan");

    // Insert a 3x3 table via toolbar -> emits HTML containing <table>
    fireEvent.click(within(toolbar).getByRole("button", { name: "Sisipkan Tabel (3×3)" }));
    await waitFor(() => {
      expect(onChange).toHaveBeenCalled();
      expect(htmlValue).toContain("<table");
    });

    // Switch to Pratinjau Publik and verify rendered public DOM includes heading + table
    rerender(<RichTextEditor label="Konten Artikel" value={htmlValue} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /pratinjau publik/i }));
    expect(screen.getByRole("heading", { level: 2, name: "Pendahuluan" })).toBeInTheDocument();
    expect(document.querySelector(".markdown-table-wrap table")).toBeInTheDocument();
  });
});

describe("Admin CMS Modules", () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    clearAuthSessionAtom();
  });

  afterEach(() => {
    cleanup();
    clearAuthSessionAtom();
    vi.restoreAllMocks();
  });

  it("ProfilePage fetches profile, updates via PUT /api/admin/profile, and invalidates public/CV caches", async () => {
    let storedProfile = { ...SAMPLE_PROFILE };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = getRequestUrl(input);
      if (url.endsWith("/api/admin/profile") && init?.method === "PUT") {
        const body = JSON.parse(String(init.body)) as Partial<ProfileDto>;
        storedProfile = { ...storedProfile, ...body };
        return jsonResponse({ profile: storedProfile });
      }
      if (url.endsWith("/api/admin/profile")) {
        return jsonResponse({ profile: storedProfile });
      }
      return jsonResponse({});
    });

    const { queryClient } = renderWithQueryAndRouter(<ProfilePage />, "/dashboard/profile");
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    expect(await screen.findByDisplayValue("Muhamad Ariel Septiadi")).toBeInTheDocument();
    expect(screen.getByText(/Landing Hero & Ringkasan CV ATS/i)).toBeInTheDocument();

    // Dynamic favicon field accepts ICO + updates <link rel="icon"> after save
    const faviconInput = screen.getByLabelText(/favicon website/i) as HTMLInputElement;
    expect(faviconInput).toHaveAttribute(
      "accept",
      "image/png,image/jpeg,image/webp,image/x-icon,.ico"
    );

    fireEvent.change(screen.getByLabelText(/headline/i), {
      target: { value: "Senior Front-End Engineer" },
    });
    fireEvent.click(screen.getByRole("button", { name: /simpan profil/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/profile",
        expect.objectContaining({ method: "PUT", credentials: "include" })
      );
    });

    expect(await screen.findByRole("status")).toHaveTextContent(/profil berhasil disimpan/i);
    expect(document.head.querySelector('link[rel="icon"]')).toBeInTheDocument();
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["portfolio"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["cv"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["cv-data"] });
  });

  it("ProjectsAdminPage lists projects, toggles showInCv, and creates a new project with stack & markdown", async () => {
    const projectStore = [...SAMPLE_PROJECTS];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = getRequestUrl(input);
      if (url.endsWith("/api/admin/projects") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        const created: ProjectDto = {
          id: 99,
          title: String(body.title),
          slug: String(body.slug || "proyek-baru"),
          category: String(body.category),
          year: String(body.year),
          summary: String(body.summary),
          contentMd: String(body.contentMd ?? ""),
          stack: Array.isArray(body.stack) ? (body.stack as string[]) : [],
          coverImageUrl: (body.coverImageUrl as string) || null,
          gallery: Array.isArray(body.gallery) ? (body.gallery as string[]) : [],
          liveUrl: (body.liveUrl as string) || null,
          repoUrl: (body.repoUrl as string) || null,
          isFeatured: Boolean(body.isFeatured),
          showInCv: Boolean(body.showInCv),
          sortOrder: Number(body.sortOrder ?? 0),
          createdAt: "2026-12-05T00:00:00Z",
          updatedAt: "2026-12-05T00:00:00Z",
        };
        projectStore.push(created);
        return jsonResponse({ project: created }, 201);
      }
      if (url.includes("/api/admin/projects/1") && init?.method === "PUT") {
        const body = JSON.parse(String(init.body)) as Partial<ProjectDto>;
        projectStore[0] = { ...projectStore[0], ...body };
        return jsonResponse({ project: projectStore[0] });
      }
      if (url.endsWith("/api/admin/projects")) {
        return jsonResponse({ projects: projectStore });
      }
      return jsonResponse({});
    });

    const { queryClient } = renderWithQueryAndRouter(<ProjectsAdminPage />, "/dashboard/projects");
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    expect(await screen.findByText("Rajahemat V2")).toBeInTheDocument();

    // Quick showInCv toggle
    const cvToggle = screen.getByRole("button", { name: /nonaktifkan cv untuk rajahemat v2/i });
    fireEvent.click(cvToggle);

    await waitFor(() => {
      const putCall = fetchMock.mock.calls.find(
        ([u, init]) => getRequestUrl(u).includes("/api/admin/projects/1") && init?.method === "PUT"
      );
      expect(putCall).toBeDefined();
      expect(JSON.parse(String(putCall?.[1]?.body))).toMatchObject({ showInCv: false });
    });

    // Open create form
    fireEvent.click(screen.getByRole("button", { name: /tambah project/i }));
    fireEvent.change(screen.getByLabelText(/judul project/i), { target: { value: "Inidoc Portal" } });
    fireEvent.change(screen.getByLabelText(/kategori/i), { target: { value: "SaaS Platform" } });
    fireEvent.change(screen.getByLabelText(/tahun/i), { target: { value: "2026" } });
    fireEvent.change(screen.getByLabelText(/ringkasan/i), {
      target: { value: "Portal manajemen dokumen digital." },
    });
    fireEvent.change(screen.getByLabelText(/tech stack/i), {
      target: { value: "React 19, TypeScript, Hono" },
    });

    // Use rich text editor toolbar to insert a table and verify public preview
    expect(screen.getByRole("textbox", { name: /studi kasus project/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sisipkan Tabel (3×3)" }));
    fireEvent.click(screen.getByRole("button", { name: /pratinjau publik/i }));
    expect(document.querySelector(".markdown-table-wrap table")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /simpan project/i }));

    await waitFor(() => {
      const postCall = fetchMock.mock.calls.find(
        ([u, init]) => getRequestUrl(u).endsWith("/api/admin/projects") && init?.method === "POST"
      );
      expect(postCall).toBeDefined();
      const parsed = JSON.parse(String(postCall?.[1]?.body)) as Record<string, unknown>;
      expect(parsed).toMatchObject({
        title: "Inidoc Portal",
        category: "SaaS Platform",
        year: "2026",
        stack: ["React 19", "TypeScript", "Hono"],
      });
      expect(String(parsed.contentMd)).toContain("<table");
    });

    expect(await screen.findByText("Inidoc Portal")).toBeInTheDocument();
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["projects"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["portfolio"] });
  });

  it("BlogAdminPage renders Markdown live preview and creates a blog post via POST /api/admin/blog", async () => {
    const postStore = [...SAMPLE_POSTS];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = getRequestUrl(input);
      if (url.endsWith("/api/admin/blog") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        const created: BlogPostDto = {
          id: 77,
          title: String(body.title),
          slug: String(body.slug || "panduan-tactile-bento"),
          excerpt: String(body.excerpt),
          contentMd: String(body.contentMd),
          coverImageUrl: (body.coverImageUrl as string) || null,
          tags: Array.isArray(body.tags) ? (body.tags as string[]) : [],
          status: (body.status as "draft" | "published") ?? "draft",
          publishedAt: body.status === "published" ? "2026-12-05T12:00:00Z" : null,
          createdAt: "2026-12-05T12:00:00Z",
          updatedAt: "2026-12-05T12:00:00Z",
          commentCount: 0,
        };
        postStore.unshift(created);
        return jsonResponse({ post: created }, 201);
      }
      if (url.includes("/api/admin/blog")) {
        const parsed = new URL(url, "http://localhost");
        const statusFilter = parsed.searchParams.get("status") ?? "";
        const q = parsed.searchParams.get("q")?.toLowerCase() ?? "";
        const filtered = postStore.filter((p) => {
          if (statusFilter && p.status !== statusFilter) return false;
          if (!q) return true;
          return p.title.toLowerCase().includes(q) || p.excerpt.toLowerCase().includes(q);
        });
        return jsonResponse({ posts: filtered });
      }
      return jsonResponse({});
    });

    const { queryClient } = renderWithQueryAndRouter(<BlogAdminPage />, "/dashboard/blog");
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    expect(await screen.findByText("Merancang Parallax 60fps di React")).toBeInTheDocument();
    expect(screen.getByText("Catatan Draft Arsitektur")).toBeInTheDocument();

    // Filter to Draft
    fireEvent.click(screen.getByRole("button", { name: /^draft$/i }));
    await waitFor(() => {
      expect(screen.queryByText("Merancang Parallax 60fps di React")).not.toBeInTheDocument();
    });
    expect(await screen.findByText("Catatan Draft Arsitektur")).toBeInTheDocument();

    // Back to Semua and open editor
    fireEvent.click(screen.getByRole("button", { name: /^semua$/i }));
    fireEvent.click(screen.getByRole("button", { name: /tulis artikel/i }));

    fireEvent.change(screen.getByLabelText(/judul artikel/i), {
      target: { value: "Panduan Tactile Bento OS" },
    });
    fireEvent.change(screen.getByLabelText(/ringkasan \(excerpt\)/i), {
      target: { value: "Membangun UI adaptif dark dan light." },
    });
    fireEvent.change(screen.getByLabelText(/tag/i), {
      target: { value: "UI, Design System" },
    });
    fireEvent.change(screen.getByLabelText(/status publikasi/i), {
      target: { value: "published" },
    });

    expect(screen.getByRole("textbox", { name: /konten artikel/i })).toBeInTheDocument();

    // Insert inline image via rich text toolbar URL popover & verify in Pratinjau Publik
    fireEvent.click(screen.getByRole("button", { name: "Sisipkan Gambar" }));
    fireEvent.change(screen.getByLabelText(/teks alt gambar/i), {
      target: { value: "Diagram Bento OS" },
    });
    fireEvent.change(screen.getByLabelText(/url gambar/i), {
      target: { value: "/uploads/seed/blog-gsap.webp" },
    });
    fireEvent.click(screen.getByRole("button", { name: /sisipkan url/i }));

    fireEvent.click(screen.getByRole("button", { name: /pratinjau publik/i }));
    expect(screen.getByAltText("Diagram Bento OS")).toHaveAttribute(
      "src",
      "/uploads/seed/blog-gsap.webp"
    );

    fireEvent.click(screen.getByRole("button", { name: /simpan artikel/i }));

    await waitFor(() => {
      const postCall = fetchMock.mock.calls.find(
        ([u, init]) => getRequestUrl(u).endsWith("/api/admin/blog") && init?.method === "POST"
      );
      expect(postCall).toBeDefined();
      const parsed = JSON.parse(String(postCall?.[1]?.body)) as Record<string, unknown>;
      expect(parsed).toMatchObject({
        title: "Panduan Tactile Bento OS",
        excerpt: "Membangun UI adaptif dark dan light.",
        tags: ["UI", "Design System"],
        status: "published",
      });
      expect(String(parsed.contentMd)).toContain("/uploads/seed/blog-gsap.webp");
    });

    expect(await screen.findByText("Panduan Tactile Bento OS")).toBeInTheDocument();
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["blog"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["portfolio"] });
  });

  it("CommentsAdminPage displays guest email, toggles approved/hidden via PATCH, and deletes comment", async () => {
    let comments = [...SAMPLE_COMMENTS];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = getRequestUrl(input);
      if (url.endsWith("/api/admin/comments/10") && init?.method === "PATCH") {
        const body = JSON.parse(String(init.body)) as { status: "approved" | "hidden" };
        comments = comments.map((c) => (c.id === 10 ? { ...c, status: body.status } : c));
        return jsonResponse({ comment: comments[0] });
      }
      if (url.endsWith("/api/admin/comments/10") && init?.method === "DELETE") {
        comments = [];
        return jsonResponse({ ok: true, id: 10 });
      }
      if (url.endsWith("/api/admin/comments")) {
        return jsonResponse({ comments });
      }
      return jsonResponse({});
    });

    renderWithQueryAndRouter(<CommentsAdminPage />, "/dashboard/comments");

    expect(await screen.findByText("Sari Wijaya")).toBeInTheDocument();
    expect(screen.getByText("sari@private.test")).toBeInTheDocument();
    expect(screen.getByText("Merancang Parallax 60fps di React")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /sembunyikan/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/comments/10",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ status: "hidden" }),
        })
      );
    });
    expect(await screen.findByRole("button", { name: /tampilkan/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^hapus$/i }));
    fireEvent.click(screen.getByRole("button", { name: /konfirmasi hapus/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/comments/10",
        expect.objectContaining({ method: "DELETE" })
      );
    });
    expect(screen.queryByText("Sari Wijaya")).not.toBeInTheDocument();
  });

  it("SkillsAdminPage filters Hard/Soft skills and creates a soft skill with FA icon", async () => {
    const skillStore = [...SAMPLE_SKILLS];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = getRequestUrl(input);
      if (url.endsWith("/api/admin/skills") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        const created: SkillDto = {
          id: 50,
          name: String(body.name),
          type: body.type as "hard" | "soft",
          category: String(body.category ?? "General"),
          note: (body.note as string) || null,
          logoUrl: (body.logoUrl as string) || null,
          faIcon: (body.faIcon as string) || null,
          showInCv: Boolean(body.showInCv),
          sortOrder: Number(body.sortOrder ?? 0),
          createdAt: "2026-12-05T00:00:00Z",
        };
        skillStore.push(created);
        return jsonResponse({ skill: created }, 201);
      }
      if (url.endsWith("/api/admin/skills")) {
        return jsonResponse({ skills: skillStore });
      }
      return jsonResponse({});
    });

    renderWithQueryAndRouter(<SkillsAdminPage />, "/dashboard/skills");

    expect(await screen.findByText("React JS")).toBeInTheDocument();
    expect(screen.getByText("Komunikatif")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /hard skill/i }));
    expect(screen.getByText("React JS")).toBeInTheDocument();
    expect(screen.queryByText("Komunikatif")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^semua$/i }));
    fireEvent.click(screen.getByRole("button", { name: /tambah skill/i }));

    fireEvent.change(screen.getByLabelText(/nama skill/i), { target: { value: "Problem Solving" } });
    fireEvent.change(screen.getByLabelText(/^tipe skill$/i), { target: { value: "soft" } });
    fireEvent.change(screen.getByLabelText(/ikon font awesome/i), {
      target: { value: "fa-solid fa-lightbulb" },
    });
    fireEvent.change(screen.getByLabelText(/catatan/i), {
      target: { value: "Analisis akar masalah secara terstruktur." },
    });

    fireEvent.click(screen.getByRole("button", { name: /simpan skill/i }));

    await waitFor(() => {
      const postCall = fetchMock.mock.calls.find(
        ([u, init]) => getRequestUrl(u).endsWith("/api/admin/skills") && init?.method === "POST"
      );
      expect(postCall).toBeDefined();
      expect(JSON.parse(String(postCall?.[1]?.body))).toMatchObject({
        name: "Problem Solving",
        type: "soft",
        faIcon: "fa-solid fa-lightbulb",
      });
    });

    expect(await screen.findByText("Problem Solving")).toBeInTheDocument();
  });

  it("ExperienceAdminPage filters categories and creates an experience with empty endDate -> Sekarang", async () => {
    const expStore = [...SAMPLE_EXPERIENCES];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = getRequestUrl(input);
      if (url.endsWith("/api/admin/experiences") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        const created: ExperienceDto = {
          id: 80,
          category: body.category as ExperienceDto["category"],
          role: String(body.role),
          organization: String(body.organization),
          location: (body.location as string) || null,
          startDate: String(body.startDate),
          endDate: (body.endDate as string) || null,
          description: String(body.description),
          tags: Array.isArray(body.tags) ? (body.tags as string[]) : [],
          showInCv: Boolean(body.showInCv),
          sortOrder: Number(body.sortOrder ?? 0),
          createdAt: "2026-12-05T00:00:00Z",
        };
        expStore.push(created);
        return jsonResponse({ experience: created }, 201);
      }
      if (url.endsWith("/api/admin/experiences")) {
        return jsonResponse({ experiences: expStore });
      }
      return jsonResponse({});
    });

    renderWithQueryAndRouter(<ExperienceAdminPage />, "/dashboard/experience");

    expect(await screen.findByText(/Frontend Developer/i)).toBeInTheDocument();
    expect(screen.getByText(/2022\s*[—-]\s*Sekarang/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^pekerjaan$/i }));
    expect(screen.queryByText(/S1 Teknik Informatika/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^semua$/i }));
    fireEvent.click(screen.getByRole("button", { name: /tambah pengalaman/i }));

    fireEvent.change(screen.getByLabelText(/peran \/ posisi/i), {
      target: { value: "Lead UI Engineer" },
    });
    fireEvent.change(screen.getByLabelText(/organisasi \/ institusi/i), {
      target: { value: "Tech Studio" },
    });
    fireEvent.change(screen.getByLabelText(/tanggal mulai/i), { target: { value: "Jan 2026" } });
    fireEvent.change(screen.getByLabelText(/deskripsi/i), {
      target: { value: "Memimpin desain sistem antarmuka." },
    });
    fireEvent.click(screen.getByRole("button", { name: /simpan pengalaman/i }));

    await waitFor(() => {
      const postCall = fetchMock.mock.calls.find(
        ([u, init]) =>
          getRequestUrl(u).endsWith("/api/admin/experiences") && init?.method === "POST"
      );
      expect(postCall).toBeDefined();
      expect(JSON.parse(String(postCall?.[1]?.body))).toMatchObject({
        role: "Lead UI Engineer",
        endDate: "",
      });
    });

    expect(await screen.findByText(/Lead UI Engineer/i)).toBeInTheDocument();
    expect(screen.getByText(/Jan 2026\s*[—-]\s*Sekarang/)).toBeInTheDocument();
  });

  it("CertificatesAdminPage shows the text-only ATS reminder and creates a certificate", async () => {
    const certStore = [...SAMPLE_CERTIFICATES];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = getRequestUrl(input);
      if (url.endsWith("/api/admin/certificates") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        const created: CertificateDto = {
          id: 42,
          title: String(body.title),
          issuer: String(body.issuer),
          issueDate: String(body.issueDate),
          credentialId: (body.credentialId as string) || null,
          credentialUrl: (body.credentialUrl as string) || null,
          imageUrl: (body.imageUrl as string) || null,
          showInCv: Boolean(body.showInCv),
          sortOrder: Number(body.sortOrder ?? 0),
          createdAt: "2026-12-05T00:00:00Z",
        };
        certStore.push(created);
        return jsonResponse({ certificate: created }, 201);
      }
      if (url.endsWith("/api/admin/certificates")) {
        return jsonResponse({ certificates: certStore });
      }
      return jsonResponse({});
    });

    renderWithQueryAndRouter(<CertificatesAdminPage />, "/dashboard/certificates");

    expect(
      await screen.findByText(
        /Gambar sertifikat tampil di halaman landing page; di CV ATS otomatis hanya tampil sebagai teks bersih tanpa gambar\./i
      )
    ).toBeInTheDocument();
    expect(await screen.findByText("Belajar Dasar HTML")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /tambah sertifikat/i }));
    fireEvent.change(screen.getByLabelText(/nama sertifikat/i), {
      target: { value: "React Specialist" },
    });
    fireEvent.change(screen.getByLabelText(/penerbit/i), { target: { value: "Dicoding" } });
    fireEvent.change(screen.getByLabelText(/tanggal terbit/i), { target: { value: "Nov 2025" } });
    fireEvent.change(screen.getByLabelText(/id kredensial/i), { target: { value: "DIC-99" } });

    fireEvent.click(screen.getByRole("button", { name: /simpan sertifikat/i }));

    await waitFor(() => {
      const postCall = fetchMock.mock.calls.find(
        ([u, init]) =>
          getRequestUrl(u).endsWith("/api/admin/certificates") && init?.method === "POST"
      );
      expect(postCall).toBeDefined();
      expect(JSON.parse(String(postCall?.[1]?.body))).toMatchObject({
        title: "React Specialist",
        issuer: "Dicoding",
        issueDate: "Nov 2025",
        credentialId: "DIC-99",
      });
    });

    expect(await screen.findByText("React Specialist")).toBeInTheDocument();
  });

  it("SocialsAdminPage creates a mailto social link using AVAILABLE_FA_ICONS picker", async () => {
    const socialStore = [...SAMPLE_SOCIALS];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = getRequestUrl(input);
      if (url.endsWith("/api/admin/socials") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        const created: SocialLinkDto = {
          id: 12,
          platform: String(body.platform),
          url: String(body.url),
          faIcon: String(body.faIcon),
          isActive: Boolean(body.isActive),
          sortOrder: Number(body.sortOrder ?? 0),
          createdAt: "2026-12-05T00:00:00Z",
        };
        socialStore.push(created);
        return jsonResponse({ social: created }, 201);
      }
      if (url.endsWith("/api/admin/socials")) {
        return jsonResponse({ socials: socialStore });
      }
      return jsonResponse({});
    });

    renderWithQueryAndRouter(<SocialsAdminPage />, "/dashboard/socials");
    expect(await screen.findByText("GitHub")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /tambah tautan/i }));
    fireEvent.change(screen.getByLabelText(/platform/i), { target: { value: "Email" } });
    fireEvent.change(screen.getByLabelText(/url tautan/i), {
      target: { value: "mailto:ariel@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/ikon font awesome/i), {
      target: { value: "fa-solid fa-envelope" },
    });
    fireEvent.click(screen.getByRole("button", { name: /simpan tautan/i }));

    await waitFor(() => {
      const postCall = fetchMock.mock.calls.find(
        ([u, init]) => getRequestUrl(u).endsWith("/api/admin/socials") && init?.method === "POST"
      );
      expect(postCall).toBeDefined();
      expect(JSON.parse(String(postCall?.[1]?.body))).toMatchObject({
        platform: "Email",
        url: "mailto:ariel@example.com",
        faIcon: "fa-solid fa-envelope",
      });
    });

    expect(await screen.findByText("mailto:ariel@example.com")).toBeInTheDocument();
  });

  it("MessagesAdminPage displays unread badge, mailto reply link, and toggles read status", async () => {
    let messageStore = [...SAMPLE_MESSAGES];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = getRequestUrl(input);
      if (url.endsWith("/api/admin/messages/1") && init?.method === "PATCH") {
        const body = JSON.parse(String(init.body)) as { isRead: boolean };
        messageStore = messageStore.map((m) => (m.id === 1 ? { ...m, isRead: body.isRead } : m));
        return jsonResponse({ message: messageStore[0] });
      }
      if (url.endsWith("/api/admin/messages")) {
        return jsonResponse({ messages: messageStore });
      }
      return jsonResponse({});
    });

    renderWithQueryAndRouter(<MessagesAdminPage />, "/dashboard/messages");

    const msgHeading = await screen.findByText("Undangan Interview Frontend");
    expect(msgHeading).toBeInTheDocument();
    const msgCard = msgHeading.closest("article") as HTMLElement;
    expect(within(msgCard).getByText("Belum Dibaca")).toBeInTheDocument();
    const replyLink = screen.getByRole("link", { name: /balas email/i });
    expect(replyLink).toHaveAttribute(
      "href",
      "mailto:budi@corp.id?subject=Re%3A%20Undangan%20Interview%20Frontend"
    );

    fireEvent.click(screen.getByRole("button", { name: /tandai dibaca/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/messages/1",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ isRead: true }),
        })
      );
    });
    expect(await screen.findByRole("button", { name: /tandai belum dibaca/i })).toBeInTheDocument();
  });

  it("CvAdminPage renders live ATS preview with zero img inside sheet and refreshes CV on showInCv toggle", async () => {
    const projectStore = [...SAMPLE_PROJECTS];
    const skillStore = [...SAMPLE_SKILLS];
    const expStore = [...SAMPLE_EXPERIENCES];
    const certStore = [...SAMPLE_CERTIFICATES];

    const buildCvPayload = (): CvDataDto => ({
      profile: SAMPLE_PROFILE,
      socials: SAMPLE_SOCIALS,
      hardSkills: skillStore.filter((s) => s.type === "hard" && s.showInCv),
      softSkills: skillStore.filter((s) => s.type === "soft" && s.showInCv),
      workExperiences: expStore.filter((e) => e.category === "work" && e.showInCv),
      academicExperiences: expStore.filter((e) => e.category === "academic" && e.showInCv),
      nonAcademicExperiences: expStore.filter((e) => e.category === "nonacademic" && e.showInCv),
      projects: projectStore.filter((p) => p.showInCv),
      certificates: certStore.filter((c) => c.showInCv),
    });

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = getRequestUrl(input);
      if (url.endsWith("/api/admin/projects/1") && init?.method === "PUT") {
        const body = JSON.parse(String(init.body)) as Partial<ProjectDto>;
        projectStore[0] = { ...projectStore[0], ...body };
        return jsonResponse({ project: projectStore[0] });
      }
      if (url.endsWith("/api/admin/projects")) return jsonResponse({ projects: projectStore });
      if (url.endsWith("/api/admin/experiences")) return jsonResponse({ experiences: expStore });
      if (url.endsWith("/api/admin/certificates")) return jsonResponse({ certificates: certStore });
      if (url.endsWith("/api/admin/skills")) return jsonResponse({ skills: skillStore });
      if (url.endsWith("/api/cv/data")) return jsonResponse(buildCvPayload());
      return jsonResponse({});
    });

    renderWithQueryAndRouter(<CvAdminPage />, "/dashboard/cv");

    const atsSheet = await screen.findByTestId("ats-cv-sheet");
    expect(await within(atsSheet).findByText("Muhamad Ariel Septiadi")).toBeInTheDocument();
    expect(within(atsSheet).getByText(/Rajahemat V2/)).toBeInTheDocument();
    expect(within(atsSheet).getByText(/Belajar Dasar HTML/)).toBeInTheDocument();
    expect(atsSheet.querySelectorAll("img")).toHaveLength(0);

    expect(screen.getByRole("link", { name: /unduh pdf ats/i })).toHaveAttribute("href", "/api/cv/pdf");
    expect(screen.getByRole("link", { name: /buka tab pdf/i })).toHaveAttribute(
      "href",
      "/api/cv/pdf?preview=1"
    );

    const projectToggle = screen.getByRole("checkbox", { name: /rajahemat v2/i });
    expect(projectToggle).toBeChecked();
    fireEvent.click(projectToggle);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/projects/1",
        expect.objectContaining({ method: "PUT" })
      );
      expect(within(atsSheet).queryByText(/Rajahemat V2/)).not.toBeInTheDocument();
    });
  });

  it("validates optional slug and URLs inline on ProjectsAdminPage, BlogAdminPage, and CertificatesAdminPage before submit", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = getRequestUrl(input);
      if (url.endsWith("/api/admin/projects")) return jsonResponse({ projects: [] });
      if (url.includes("/api/admin/blog")) return jsonResponse({ posts: [] });
      if (url.endsWith("/api/admin/certificates")) return jsonResponse({ certificates: [] });
      return jsonResponse({});
    });

    // 1) ProjectsAdminPage: invalid slug, liveUrl, repoUrl
    renderWithQueryAndRouter(<ProjectsAdminPage />, "/dashboard/projects");
    fireEvent.click(await screen.findByRole("button", { name: /tambah project/i }));
    fireEvent.change(screen.getByLabelText(/judul project/i), { target: { value: "Proj" } });
    fireEvent.change(screen.getByLabelText(/kategori/i), { target: { value: "Web" } });
    fireEvent.change(screen.getByLabelText(/tahun/i), { target: { value: "2026" } });
    fireEvent.change(screen.getByLabelText(/ringkasan/i), { target: { value: "Ringkasan." } });
    fireEvent.change(screen.getByLabelText(/slug url/i), { target: { value: "Invalid Slug!" } });
    fireEvent.change(screen.getByLabelText(/url demo live/i), {
      target: { value: "javascript:alert(1)" },
    });
    fireEvent.change(screen.getByLabelText(/url repositori/i), {
      target: { value: "not-a-valid-url" },
    });
    fireEvent.click(screen.getByRole("button", { name: /simpan project/i }));

    expect(screen.getByLabelText(/slug url/i)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(/url demo live/i)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(/url repositori/i)).toHaveAttribute("aria-invalid", "true");
    expect(
      fetchMock.mock.calls.some(([u, init]) => getRequestUrl(u).endsWith("/api/admin/projects") && init?.method === "POST")
    ).toBe(false);

    cleanup();

    // 2) BlogAdminPage: invalid slug
    renderWithQueryAndRouter(<BlogAdminPage />, "/dashboard/blog");
    fireEvent.click(await screen.findByRole("button", { name: /tulis artikel/i }));
    fireEvent.change(screen.getByLabelText(/judul artikel/i), { target: { value: "Judul" } });
    fireEvent.change(screen.getByLabelText(/ringkasan \(excerpt\)/i), {
      target: { value: "Excerpt." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Garis Pemisah" }));
    fireEvent.change(screen.getByLabelText(/slug url/i), { target: { value: "Bad_Slug" } });
    fireEvent.click(screen.getByRole("button", { name: /simpan artikel/i }));

    expect(screen.getByLabelText(/slug url/i)).toHaveAttribute("aria-invalid", "true");
    expect(
      fetchMock.mock.calls.some(([u, init]) => getRequestUrl(u).includes("/api/admin/blog") && init?.method === "POST")
    ).toBe(false);

    cleanup();

    // 3) CertificatesAdminPage: invalid credentialUrl
    renderWithQueryAndRouter(<CertificatesAdminPage />, "/dashboard/certificates");
    fireEvent.click(await screen.findByRole("button", { name: /tambah sertifikat/i }));
    fireEvent.change(screen.getByLabelText(/nama sertifikat/i), { target: { value: "Cert" } });
    fireEvent.change(screen.getByLabelText(/penerbit/i), { target: { value: "Dicoding" } });
    fireEvent.change(screen.getByLabelText(/tanggal terbit/i), { target: { value: "2026" } });
    fireEvent.change(screen.getByLabelText(/url verifikasi/i), {
      target: { value: "javascript:void(0)" },
    });
    fireEvent.click(screen.getByRole("button", { name: /simpan sertifikat/i }));

    expect(screen.getByLabelText(/url verifikasi/i)).toHaveAttribute("aria-invalid", "true");
    expect(
      fetchMock.mock.calls.some(
        ([u, init]) => getRequestUrl(u).endsWith("/api/admin/certificates") && init?.method === "POST"
      )
    ).toBe(false);
  });

  it("CvAdminPage renders retryable error card when curation list queries fail instead of silent empty fallback", async () => {
    let projectsAttempts = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = getRequestUrl(input);
      if (url.endsWith("/api/admin/projects")) {
        projectsAttempts += 1;
        if (projectsAttempts === 1) {
          return jsonResponse({ error: "Gagal mengambil daftar project" }, 500);
        }
        return jsonResponse({ projects: SAMPLE_PROJECTS });
      }
      if (url.endsWith("/api/admin/experiences")) return jsonResponse({ experiences: SAMPLE_EXPERIENCES });
      if (url.endsWith("/api/admin/certificates")) return jsonResponse({ certificates: SAMPLE_CERTIFICATES });
      if (url.endsWith("/api/admin/skills")) return jsonResponse({ skills: SAMPLE_SKILLS });
      if (url.endsWith("/api/cv/data")) {
        return jsonResponse({
          profile: SAMPLE_PROFILE,
          socials: SAMPLE_SOCIALS,
          hardSkills: [],
          softSkills: [],
          workExperiences: [],
          academicExperiences: [],
          nonAcademicExperiences: [],
          projects: SAMPLE_PROJECTS,
          certificates: SAMPLE_CERTIFICATES,
        });
      }
      return jsonResponse({});
    });

    renderWithQueryAndRouter(<CvAdminPage />, "/dashboard/cv");

    const errorAlert = await screen.findByRole("alert");
    expect(errorAlert).toHaveTextContent(/gagal mengambil daftar project/i);
    expect(screen.queryByText("Belum ada data pada kategori ini.")).not.toBeInTheDocument();

    fireEvent.click(within(errorAlert).getByRole("button", { name: /coba lagi/i }));
    expect(await screen.findByRole("checkbox", { name: /rajahemat v2/i })).toBeInTheDocument();
  });

  it("wires all 10 /dashboard/* routes in createAppRouter with zero Modul CMS placeholders", async () => {
    Object.defineProperty(navigator, "sendBeacon", { value: undefined, configurable: true });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = getRequestUrl(input);
      if (url.includes("/api/auth/get-session")) return jsonResponse(ADMIN_SESSION);
      if (url.endsWith("/api/admin/profile")) return jsonResponse({ profile: SAMPLE_PROFILE });
      if (url.endsWith("/api/admin/projects")) return jsonResponse({ projects: SAMPLE_PROJECTS });
      if (url.includes("/api/admin/blog")) return jsonResponse({ posts: SAMPLE_POSTS });
      if (url.endsWith("/api/admin/comments")) return jsonResponse({ comments: SAMPLE_COMMENTS });
      if (url.endsWith("/api/admin/skills")) return jsonResponse({ skills: SAMPLE_SKILLS });
      if (url.endsWith("/api/admin/experiences")) return jsonResponse({ experiences: SAMPLE_EXPERIENCES });
      if (url.endsWith("/api/admin/certificates")) return jsonResponse({ certificates: SAMPLE_CERTIFICATES });
      if (url.endsWith("/api/admin/socials")) return jsonResponse({ socials: SAMPLE_SOCIALS });
      if (url.endsWith("/api/admin/messages")) return jsonResponse({ messages: SAMPLE_MESSAGES });
      if (url.endsWith("/api/cv/data")) {
        return jsonResponse({
          profile: SAMPLE_PROFILE,
          socials: SAMPLE_SOCIALS,
          hardSkills: [],
          softSkills: [],
          workExperiences: [],
          academicExperiences: [],
          nonAcademicExperiences: [],
          projects: [],
          certificates: [],
        });
      }
      return jsonResponse({});
    });

    clearAuthSessionAtom();
    void authClient.$store.atoms.session.get().refetch();

    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/dashboard/profile"] }));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ThemeProvider>
    );

    const routeExpectations: Array<{ path: string; heading: RegExp }> = [
      { path: "/dashboard/profile", heading: /kelola profil/i },
      { path: "/dashboard/projects", heading: /kelola project/i },
      { path: "/dashboard/blog", heading: /kelola blog/i },
      { path: "/dashboard/comments", heading: /moderasi komentar/i },
      { path: "/dashboard/skills", heading: /kelola skill/i },
      { path: "/dashboard/experience", heading: /kelola pengalaman/i },
      { path: "/dashboard/certificates", heading: /kelola sertifikat/i },
      { path: "/dashboard/socials", heading: /kelola sosial media/i },
      { path: "/dashboard/messages", heading: /pesan kontak/i },
      { path: "/dashboard/cv", heading: /kurasi cv ats/i },
    ];

    for (const entry of routeExpectations) {
      await router.navigate({ to: entry.path });
      expect(
        await screen.findByRole("heading", { level: 1, name: entry.heading })
      ).toBeInTheDocument();
      expect(screen.queryByText(/modul cms/i)).not.toBeInTheDocument();
    }
  });
});
