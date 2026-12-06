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
import { MarkdownView } from "../../src/client/components/MarkdownView";
import type { BlogCommentDto, BlogPostDto, ProjectDto } from "../../src/client/lib/api";
import { ThemeProvider } from "../../src/client/lib/theme";
import { BlogDetailPage } from "../../src/client/routes/BlogDetailPage";
import { BlogPage } from "../../src/client/routes/BlogPage";
import { ProjectDetailPage } from "../../src/client/routes/ProjectDetailPage";
import { ProjectsPage } from "../../src/client/routes/ProjectsPage";
import { createAppRouter } from "../../src/client/router";

const SAMPLE_PROJECTS: ProjectDto[] = [
  {
    id: 1,
    title: "Rajahemat V2",
    slug: "rajahemat-v2",
    category: "Fullstack Web Platform",
    year: "2025",
    summary: "Platform SMM generasi kedua berbasis React dan Laravel 12.",
    contentMd: "## Arsitektur\n\nDibangun dengan **React** dan `Laravel 12`.\n\n```ts\nconst apiReady = true;\n```",
    stack: ["React JS", "Tailwind CSS", "Laravel 12"],
    coverImageUrl: "/uploads/seed/proj-rajahemat-v2.webp",
    gallery: ["/uploads/seed/proj-rajahemat-v2.webp", "/uploads/seed/proj-inidoc.webp"],
    liveUrl: "https://rajahemat.com",
    repoUrl: "https://github.com/kiboy19/rajahemat-v2",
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
    contentMd: "## Batch Queue\n\nPemrosesan 500 tautan sekaligus.",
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
];

const SAMPLE_POSTS: BlogPostDto[] = [
  {
    id: 1,
    title: "Merancang Parallax 60fps di React",
    slug: "merancang-parallax-60fps-react",
    excerpt: "Strategi menggabungkan GSAP ScrollTrigger dan reduced-motion.",
    contentMd:
      "## Pola GSAP Aman\n\nGunakan properti komposit GPU.\n\n```tsx\nconst scale = 0.94;\n```",
    coverImageUrl: "/uploads/seed/blog-gsap.webp",
    tags: ["React", "GSAP"],
    status: "published",
    publishedAt: "2026-11-14T09:00:00Z",
    createdAt: "2026-11-14T09:00:00Z",
    updatedAt: "2026-11-14T09:00:00Z",
    commentCount: 2,
  },
  {
    id: 2,
    title: "Implementasi Better Auth di SQLite",
    slug: "implementasi-better-auth-sqlite",
    excerpt: "Sesi aman HttpOnly cookie dan penguncian registrasi publik.",
    contentMd: "## Single Owner Lockout\n\nMenutup registrasi setelah admin aktif.",
    coverImageUrl: null,
    tags: ["Auth", "Security"],
    status: "published",
    publishedAt: "2026-10-19T09:00:00Z",
    createdAt: "2026-10-19T09:00:00Z",
    updatedAt: "2026-10-19T09:00:00Z",
    commentCount: 0,
  },
];

const SAMPLE_COMMENTS: BlogCommentDto[] = [
  {
    id: 10,
    postId: 1,
    guestName: "Sari Wijaya",
    content: "Penjelasan ScrollTrigger-nya sangat membantu!",
    createdAt: "2026-11-15T10:00:00Z",
  },
  {
    id: 11,
    postId: 1,
    guestName: "Doni",
    content: "Untested <script>alert('comment')</script> stays plain text.",
    createdAt: "2026-11-16T11:30:00Z",
  },
];

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderWithRouter(ui: React.ReactNode, initialPath = "/") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const rootRoute = createRootRoute({ component: () => <>{ui}</> });
  const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/", component: () => null });
  const projectsRoute = createRoute({ getParentRoute: () => rootRoute, path: "/projects", component: () => null });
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

describe("MarkdownView (Sanitized Markdown + Highlight)", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders headings, safe links, and syntax-highlighted fenced code blocks", () => {
    const md = [
      "## Arsitektur Aman",
      "",
      "Baca [dokumentasi](https://example.com/docs) untuk detail.",
      "",
      "```ts",
      "const count: number = 42;",
      "```",
    ].join("\n");

    const { container } = render(<MarkdownView content={md} />);

    expect(screen.getByRole("heading", { level: 2, name: "Arsitektur Aman" })).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "dokumentasi" });
    expect(link).toHaveAttribute("href", "https://example.com/docs");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");

    const codeEl = container.querySelector("pre code");
    expect(codeEl).toBeInTheDocument();
    expect(codeEl?.className).toContain("hljs");
    expect(codeEl?.className).toContain("language-ts");
    expect(codeEl?.querySelector("span[class*='hljs-']")).toBeInTheDocument();
  });

  it("strips script tags, inline event handlers, and javascript: links to prevent XSS", () => {
    const maliciousMd = [
      "## Judul Aman",
      "",
      "<script>window.__xssExecuted = true;</script>",
      "",
      '<img src="https://example.com/x.png" onerror="window.__xssExecuted = true" alt="evil" />',
      "",
      '<div onclick="window.__xssExecuted = true">Konten tersembunyi</div>',
      "",
      "[Klik berbahaya](javascript:alert(1))",
    ].join("\n");

    const { container } = render(<MarkdownView content={maliciousMd} />);

    expect(screen.getByRole("heading", { level: 2, name: "Judul Aman" })).toBeInTheDocument();
    expect(container.querySelector("script")).not.toBeInTheDocument();
    expect(container.querySelector("[onerror]")).not.toBeInTheDocument();
    expect(container.querySelector("[onclick]")).not.toBeInTheDocument();
    expect(container.querySelector('a[href^="javascript:"]')).not.toBeInTheDocument();
    expect((window as unknown as { __xssExecuted?: boolean }).__xssExecuted).toBeUndefined();
  });

  it("renders all TipTap rich HTML styles visibly on public views (headings, color, highlight, align, underline, strike, table, task list, blockquote, image, code)", () => {
    const richHtml = [
      "<h1>Judul Utama</h1>",
      '<h2 style="text-align: center">Subjudul Tengah</h2>',
      '<p style="text-align: right">Paragraf <strong>tebal</strong>, <em>miring</em>, <u>garis bawah</u>, <s>coret</s>, <code>inline</code>.</p>',
      '<p><span style="color: #3b82f6">Biru Cobalt</span> dan <mark data-color="#fef08a" style="background-color: #fef08a; color: inherit">Stabilo Kuning</mark></p>',
      '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Checklist selesai</p></div></li></ul>',
      "<blockquote><p>Kutipan desain penting</p></blockquote>",
      "<hr>",
      "<table><tbody><tr><th><p>Kolom</p></th><th><p>Nilai</p></th></tr><tr><td><p>Editor</p></td><td><p>TipTap</p></td></tr></tbody></table>",
      '<img src="/uploads/seed/proj-inidoc.webp" alt="Preview Inidoc">',
      '<p><a href="https://ariel.web.id">Portal Ariel</a></p>',
      '<pre><code class="language-ts">const ready: boolean = true;</code></pre>',
    ].join("");

    const { container } = render(<MarkdownView content={richHtml} />);

    expect(screen.getByRole("heading", { level: 1, name: "Judul Utama" })).toBeInTheDocument();
    const h2 = screen.getByRole("heading", { level: 2, name: "Subjudul Tengah" });
    expect(h2).toHaveStyle({ textAlign: "center" });

    const alignedP = container.querySelector("p[style*='text-align']");
    expect(alignedP).toHaveStyle({ textAlign: "right" });
    expect(container.querySelector("strong")).toHaveTextContent("tebal");
    expect(container.querySelector("em")).toHaveTextContent("miring");
    expect(container.querySelector("u")).toHaveTextContent("garis bawah");
    expect(container.querySelector("s")).toHaveTextContent("coret");

    const coloredSpan = screen.getByText("Biru Cobalt");
    expect(coloredSpan).toHaveStyle({ color: "#3b82f6" });

    const highlightMark = screen.getByText("Stabilo Kuning");
    expect(highlightMark.tagName).toBe("MARK");
    expect(highlightMark).toHaveStyle({ backgroundColor: "#fef08a" });

    const taskList = container.querySelector('ul[data-type="taskList"]');
    expect(taskList).toBeInTheDocument();
    const taskCheckbox = container.querySelector('input[type="checkbox"]') as HTMLInputElement | null;
    expect(taskCheckbox).toBeInTheDocument();
    expect(taskCheckbox?.checked).toBe(true);
    expect(taskCheckbox?.disabled).toBe(true);
    expect(screen.getByText("Checklist selesai")).toBeInTheDocument();

    expect(container.querySelector("blockquote")).toHaveTextContent("Kutipan desain penting");
    expect(container.querySelector("hr")).toBeInTheDocument();
    expect(container.querySelector(".markdown-table-wrap table")).toBeInTheDocument();
    expect(screen.getByText("TipTap")).toBeInTheDocument();

    const img = screen.getByAltText("Preview Inidoc");
    expect(img).toHaveAttribute("src", "/uploads/seed/proj-inidoc.webp");

    const link = screen.getByRole("link", { name: "Portal Ariel" });
    expect(link).toHaveAttribute("href", "https://ariel.web.id");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");

    const codeEl = container.querySelector("pre code");
    expect(codeEl?.className).toContain("hljs");
    expect(codeEl?.className).toContain("language-ts");
  });

  it("strips unsafe CSS properties, non-checkbox inputs, and javascript: image URLs while preserving safe colors", () => {
    const hostileRichHtml =
      '<p style="color: #3b82f6; position: fixed; background-image: url(javascript:alert(1)); z-index: 9999">Aman terkendali</p>' +
      '<input type="text" value="phishing" />' +
      '<img src="javascript:alert(1)" alt="bad-img" />';

    const { container } = render(<MarkdownView content={hostileRichHtml} />);

    const p = screen.getByText("Aman terkendali");
    expect(p).toHaveStyle({ color: "#3b82f6" });
    expect(p.getAttribute("style")).not.toContain("position");
    expect(p.getAttribute("style")).not.toContain("background-image");
    expect(p.getAttribute("style")).not.toContain("z-index");
    expect(container.querySelector('input[type="text"]')).not.toBeInTheDocument();
    expect(screen.queryByAltText("bad-img")).not.toBeInTheDocument();
  });
});

describe("ProjectsPage & ProjectDetailPage", () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("ProjectsPage renders project cards with null fallback and filters by category and search", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const parsed = new URL(url, "http://localhost");
      const q = parsed.searchParams.get("q")?.toLowerCase() ?? "";
      const category = parsed.searchParams.get("category")?.toLowerCase() ?? "";

      const filtered = SAMPLE_PROJECTS.filter((p) => {
        if (category && p.category.toLowerCase() !== category) return false;
        if (!q) return true;
        return [p.title, p.summary, p.category, p.year, ...p.stack].some((v) =>
          v.toLowerCase().includes(q)
        );
      });

      return jsonResponse({ projects: filtered });
    });

    renderWithRouter(<ProjectsPage />, "/projects");

    expect(await screen.findByText("Rajahemat V2")).toBeInTheDocument();
    expect(screen.getByText("RajahematTracker Web")).toBeInTheDocument();
    expect(screen.getByAltText("Rajahemat V2")).toHaveAttribute(
      "src",
      "/uploads/seed/proj-rajahemat-v2.webp"
    );
    expect(screen.queryByAltText("RajahematTracker Web")).not.toBeInTheDocument();

    const detailLinks = screen.getAllByRole("link", { name: /detail project/i });
    expect(detailLinks[0]).toHaveAttribute("href", "/projects/rajahemat-v2");

    // Category filter keeps all pills visible and narrows project list
    fireEvent.click(screen.getByRole("button", { name: "Batch Analytics SaaS" }));
    await waitFor(() => {
      expect(screen.queryByText("Rajahemat V2")).not.toBeInTheDocument();
    });
    expect(screen.getByText("RajahematTracker Web")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fullstack Web Platform" })).toBeInTheDocument();

    // Reset to all and search for missing keyword -> empty state
    fireEvent.click(screen.getByRole("button", { name: "Semua" }));
    const searchInput = screen.getByRole("searchbox", { name: /cari project/i });
    fireEvent.change(searchInput, { target: { value: "tidak-ada-sama-sekali" } });

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([calledUrl]) =>
          String(calledUrl).includes("q=tidak-ada-sama-sekali")
        )
      ).toBe(true);
    });
    expect(await screen.findByText(/tidak ada project yang cocok/i)).toBeInTheDocument();
  });

  it("ProjectDetailPage renders case study, gallery lightbox, and 404 state", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.endsWith("/api/projects/rajahemat-v2")) {
        return jsonResponse({ project: SAMPLE_PROJECTS[0] });
      }
      return jsonResponse({ error: "Project not found" }, 404);
    });

    renderWithRouter(<ProjectDetailPage slug="rajahemat-v2" />, "/projects/rajahemat-v2");

    expect(await screen.findByRole("heading", { level: 1, name: "Rajahemat V2" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Arsitektur" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /kembali ke arsip project/i })).toHaveAttribute(
      "href",
      "/projects"
    );

    const galleryButtons = screen.getAllByRole("button", { name: /pratinjau galeri/i });
    expect(galleryButtons).toHaveLength(2);
    galleryButtons[0].focus();
    fireEvent.click(galleryButtons[0]);

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveTextContent("Gambar 1 dari 2");

    const nextButton = within(dialog).getByRole("button", { name: /berikutnya/i });
    nextButton.focus();
    expect(document.activeElement).toBe(nextButton);
    fireEvent.click(nextButton);
    expect(dialog).toHaveTextContent("Gambar 2 dari 2");
    expect(document.activeElement).toBe(nextButton);

    fireEvent.keyDown(document, { key: "ArrowLeft" });
    expect(dialog).toHaveTextContent("Gambar 1 dari 2");
    expect(document.activeElement).toBe(nextButton);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(galleryButtons[0]);

    cleanup();
    renderWithRouter(<ProjectDetailPage slug="missing-slug" />, "/projects/missing-slug");
    expect(await screen.findByText(/project tidak ditemukan/i)).toBeInTheDocument();
  });
});

describe("BlogPage & BlogDetailPage", () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("BlogPage queries GET /api/blog on debounced search, filters by tag, and shows empty state", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const parsed = new URL(url, "http://localhost");
      const q = parsed.searchParams.get("q")?.toLowerCase() ?? "";
      const tag = parsed.searchParams.get("tag")?.toLowerCase() ?? "";

      const filtered = SAMPLE_POSTS.filter((post) => {
        if (tag && !post.tags.some((t) => t.toLowerCase() === tag)) return false;
        if (!q) return true;
        return [post.title, post.excerpt, post.contentMd, ...post.tags].some((v) =>
          v.toLowerCase().includes(q)
        );
      });

      return jsonResponse({ posts: filtered });
    });

    renderWithRouter(<BlogPage />, "/blog");

    expect(await screen.findByText("Merancang Parallax 60fps di React")).toBeInTheDocument();
    expect(screen.getByText("Implementasi Better Auth di SQLite")).toBeInTheDocument();
    expect(screen.getByText(/2 komentar/i)).toBeInTheDocument();
    expect(screen.getAllByText(/menit baca/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByAltText("Merancang Parallax 60fps di React")).toHaveAttribute(
      "src",
      "/uploads/seed/blog-gsap.webp"
    );

    // Tag filter pill queries ?tag=GSAP and retains other tag pills
    fireEvent.click(screen.getByRole("button", { name: "GSAP" }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([calledUrl]) => String(calledUrl).includes("tag=GSAP"))
      ).toBe(true);
      expect(screen.queryByText("Implementasi Better Auth di SQLite")).not.toBeInTheDocument();
    });
    expect(screen.getByText("Merancang Parallax 60fps di React")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Security" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Semua Topik" }));
    expect(await screen.findByText("Implementasi Better Auth di SQLite")).toBeInTheDocument();

    const searchInput = screen.getByRole("searchbox", { name: /cari artikel/i });
    fireEvent.change(searchInput, { target: { value: "Better Auth" } });

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([calledUrl]) => String(calledUrl).includes("q=Better+Auth"))
      ).toBe(true);
    });
    expect(await screen.findByText("Implementasi Better Auth di SQLite")).toBeInTheDocument();
    expect(screen.queryByText("Merancang Parallax 60fps di React")).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "zzzz-not-found" } });
    expect(await screen.findByText(/tidak ada artikel yang cocok/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /reset pencarian/i }));
    expect(await screen.findByText("Merancang Parallax 60fps di React")).toBeInTheDocument();
  });

  it("BlogDetailPage lists approved comments without email, validates form, and posts guest comment", async () => {
    const commentsStore = [...SAMPLE_COMMENTS];

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.endsWith("/api/blog/merancang-parallax-60fps-react/comments") && init?.method === "POST") {
        const payload = JSON.parse(String(init.body)) as {
          guestName: string;
          guestEmail?: string;
          content: string;
          website_hp: string;
        };
        const created: BlogCommentDto = {
          id: 99,
          postId: 1,
          guestName: payload.guestName,
          content: payload.content,
          createdAt: "2026-12-05T12:00:00Z",
        };
        commentsStore.unshift(created);
        return jsonResponse({ comment: created }, 201);
      }

      if (url.endsWith("/api/blog/merancang-parallax-60fps-react")) {
        return jsonResponse({
          post: { ...SAMPLE_POSTS[0], commentCount: commentsStore.length },
          comments: commentsStore,
        });
      }

      return jsonResponse({ error: "Post not found" }, 404);
    });

    renderWithRouter(
      <BlogDetailPage slug="merancang-parallax-60fps-react" />,
      "/blog/merancang-parallax-60fps-react"
    );

    expect(
      await screen.findByRole("heading", { level: 1, name: "Merancang Parallax 60fps di React" })
    ).toBeInTheDocument();
    expect(screen.getByText("Sari Wijaya")).toBeInTheDocument();
    expect(screen.getByText("Penjelasan ScrollTrigger-nya sangat membantu!")).toBeInTheDocument();
    expect(screen.getByText(/stays plain text/i)).toBeInTheDocument();
    expect(document.body.querySelector("script")).not.toBeInTheDocument();

    // Validation blocks empty submit
    const submitBtn = screen.getByRole("button", { name: /kirim komentar/i });
    fireEvent.click(submitBtn);
    expect(await screen.findByText(/nama wajib diisi/i)).toBeInTheDocument();

    // Verify privacy label and submit valid comment
    fireEvent.change(screen.getByLabelText(/^nama/i), { target: { value: "Rina Putri" } });
    fireEvent.change(
      screen.getByLabelText(/Email \(opsional, tidak ditampilkan publik\)/i),
      { target: { value: "rina@private.test" } }
    );
    fireEvent.change(screen.getByLabelText(/^komentar/i), {
      target: { value: "Sangat informatif untuk optimasi React!" },
    });

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/blog/merancang-parallax-60fps-react/comments",
        expect.objectContaining({ method: "POST", credentials: "include" })
      );
    });

    expect(await screen.findByRole("status")).toHaveTextContent(/komentar berhasil dikirim/i);
    expect(await screen.findByText("Rina Putri")).toBeInTheDocument();
    expect(screen.getByText("Sangat informatif untuk optimasi React!")).toBeInTheDocument();
    expect(screen.queryByText("rina@private.test")).not.toBeInTheDocument();
  });

  it("BlogDetailPage displays rate-limit alert without clearing user comment input", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.endsWith("/comments") && init?.method === "POST") {
        return jsonResponse({ error: "Terlalu banyak permintaan komentar" }, 429);
      }
      return jsonResponse({
        post: SAMPLE_POSTS[1],
        comments: [],
      });
    });

    renderWithRouter(
      <BlogDetailPage slug="implementasi-better-auth-sqlite" />,
      "/blog/implementasi-better-auth-sqlite"
    );

    await screen.findByRole("heading", { level: 1, name: "Implementasi Better Auth di SQLite" });

    fireEvent.change(screen.getByLabelText(/^nama/i), { target: { value: "Budi" } });
    fireEvent.change(screen.getByLabelText(/^komentar/i), { target: { value: "Pertanyaan penting" } });
    fireEvent.click(screen.getByRole("button", { name: /kirim komentar/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Terlalu banyak permintaan komentar");
    expect(screen.getByLabelText(/^komentar/i)).toHaveValue("Pertanyaan penting");
  });

  it("BlogDetailPage shows 404 state for missing posts and wires cleanly through createAppRouter", async () => {
    Object.defineProperty(navigator, "sendBeacon", { value: undefined, configurable: true });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.startsWith("/api/blog/tidak-ada")) {
        return jsonResponse({ error: "Post not found" }, 404);
      }
      if (url.startsWith("/api/blog")) {
        return jsonResponse({ posts: SAMPLE_POSTS });
      }
      return new Response(null, { status: 204 });
    });

    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/blog/tidak-ada"] }));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ThemeProvider>
    );

    expect(await screen.findByText(/artikel tidak ditemukan/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /kembali ke blog/i })).toHaveAttribute("href", "/blog");

    await router.navigate({ to: "/blog" });
    expect(await screen.findByRole("heading", { level: 1, name: /blog & catatan teknis/i })).toBeInTheDocument();
    expect(await screen.findByText("Merancang Parallax 60fps di React")).toBeInTheDocument();
  });

  it("PublicPageShell renders profile portrait avatar in Navbar on Projects and Blog pages", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url === "/api/portfolio") {
        return jsonResponse({
          profile: {
            id: 1,
            fullName: "Muhamad Ariel Septiadi",
            shortName: "Ariel Septiadi",
            headline: "Front-End Developer & UI/UX Designer",
            availabilityText: "Open",
            location: "Bandung",
            campus: "Unpas",
            email: "ariel@example.com",
            phone: "",
            websiteUrl: "https://ariel.web.id",
            introText: "Intro",
            portraitUrl: "/uploads/seed/portrait-ariel.webp",
            updatedAt: "2026-01-01T00:00:00Z",
          },
          featuredProjects: [],
          skills: [],
          experiences: [],
          certificates: [],
          socials: [
            { id: 1, platform: "GitHub", url: "https://github.com/kiboy19", faIcon: "fa-brands fa-github", isActive: true, sortOrder: 1, createdAt: "" },
          ],
          latestPosts: [],
        });
      }
      if (url.startsWith("/api/projects")) return jsonResponse({ projects: SAMPLE_PROJECTS });
      if (url.startsWith("/api/blog")) return jsonResponse({ posts: SAMPLE_POSTS });
      return new Response(null, { status: 204 });
    });

    const projectsView = renderWithRouter(<ProjectsPage />, "/projects");
    const headerAvatar = await screen.findByAltText("Ariel Septiadi");
    expect(headerAvatar).toHaveAttribute("src", "/uploads/seed/portrait-ariel.webp");
    expect(screen.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", "https://github.com/kiboy19");
    projectsView.unmount();

    renderWithRouter(<BlogPage />, "/blog");
    const blogHeaderAvatar = await screen.findByAltText("Ariel Septiadi");
    expect(blogHeaderAvatar).toHaveAttribute("src", "/uploads/seed/portrait-ariel.webp");
  });
});
