# Portfolio v2 (Muhamad Ariel Septiadi) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a full-stack personal portfolio, CMS admin dashboard, first-party visit analytics, blog with guest comments, and auto-generated ATS-friendly CV PDF for Muhamad Ariel Septiadi in the Tactile Bento OS (Blue Cobalt) visual system.

**Architecture:** Single TypeScript repository split into `src/client` (React 19, Vite, TanStack Router, TanStack Query, Tailwind CSS v4, Font Awesome 6 Free, GSAP + ScrollTrigger), `src/server` (Hono on Node.js serving Better Auth, REST APIs, local uploads, visit analytics, `@react-pdf/renderer` ATS CV PDF, and production static SPA files), and `src/shared` (Zod schemas & DTO types). Persisted in SQLite (`better-sqlite3`, WAL mode) via Drizzle ORM.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS v4, `@fortawesome/react-fontawesome`, GSAP 3 + `@gsap/react`, TanStack Router, TanStack Query, Hono, Better Auth, Drizzle ORM, `better-sqlite3`, `@react-pdf/renderer`, Zod, Vitest, Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-05-portfolio-v2-design.md`

## Global Constraints

- **Shell note (Windows PowerShell):** Use `npm.cmd` / `npx.cmd` (or `pnpm.cmd`) because PowerShell ExecutionPolicy blocks `.ps1` shims; Node.js version is `v24.20.0`.
- **Visual Tokens (Tactile Bento OS — Blue Cobalt):** Dark Mode default (`--bg: #09090B`, `--surface: #121216`, `--surface-2: #1A1A21`, `--border: rgba(255,255,255,0.10)`, `--text: #FAFAFA`, `--muted: #A1A1AA`, `--accent: #3B82F6`, `--accent-text: #60A5FA`, `--accent-ink: #FFFFFF`, `--spot: rgba(59,130,246,0.16)`); Light Mode (`--bg: #F3F4F6`, `--surface: #FFFFFF`, `--surface-2: #E9ECF1`, `--border: rgba(15,23,42,0.10)`, `--text: #0F172A`, `--muted: #52525B`, `--accent: #2563EB`, `--accent-text: #1D4ED8`, `--accent-ink: #FFFFFF`, `--spot: rgba(37,99,235,0.10)`).
- **Typography & Icons:** `Bricolage Grotesque` (headings), `Inter` (body/UI), `JetBrains Mono` (code blocks); **Font Awesome 6 Free** icons only (no emoji icons).
- **Motion & Accessibility:** Every GSAP/parallax/spotlight/dock animation must check `prefers-reduced-motion: reduce`; visible keyboard focus rings; 44×44px touch targets on mobile; inline `<script>` in `index.html` prevents initial theme FOUC.
- **Auth Policy:** Single-owner Better Auth (`emailAndPassword` + `sendResetPassword`); public signup MUST be blocked (`403`) once an admin user exists; every `/api/admin/*` route requires a valid session (`401`).
- **ATS CV Rule:** Generated via `@react-pdf/renderer` (single-column A4 Helvetica, selectable text); certificates MUST render as plain text only (zero images in the PDF); respects `showInCv` toggles.
- **Seed Assets Rule:** Self-hosted locally (`seed-assets/` → `uploads/seed/`, referenced as `/uploads/seed/...`); zero external `ariel.web.id` hotlinks or 404 legacy URLs.
- **Git Hygiene:** `.superpowers/`, `data/`, `uploads/*` (except `uploads/.gitkeep`), `.env`, `dist/`, `node_modules/` MUST be gitignored.

## Review Focus

1. **Public sign-up lockout bypass:** Once an admin exists, `POST /api/auth/sign-up/email` must return `403` and not create a second user. *(Pinned in Task 3)*
2. **Stored XSS & PII leak in blog/comments:** `<script>`/`onerror` payloads in blog Markdown or guest comments must be stripped/escaped, and `guestEmail` must never appear in public `GET /api/blog/:slug` responses. *(Pinned in Tasks 4 & 9)*
3. **Zero images & strict curation in ATS CV PDF:** `GET /api/cv/pdf` must emit `%PDF-` bytes with zero `/Subtype /Image` objects even when certificates have `imageUrl`, and exclude rows with `showInCv = false`. *(Pinned in Task 6)*
4. **Upload trust boundary:** `POST /api/admin/upload` must return `401` without auth, `413` above 5 MB, `400` for spoofed non-image magic bytes, and serve valid uploads with `X-Content-Type-Options: nosniff`. *(Pinned in Task 5)*
5. **Analytics bot & admin noise filtering:** `POST /api/analytics/track` must ignore bot User-Agents (`Googlebot`, `HeadlessChrome`) and `/dashboard*` or `/login*` paths. *(Pinned in Task 5)*

---

## File Map

- Config & Root: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `drizzle.config.ts`, `.env.example`, `.gitignore`, `index.html`, `uploads/.gitkeep`
- Shared (`src/shared/`): `schemas.ts`
- Server (`src/server/`):
  - `db/schema.ts`, `db/client.ts`, `db/seed.ts`
  - `auth/email.ts`, `auth/index.ts`, `middleware/auth.ts`, `middleware/rate-limit.ts`
  - `routes/public.ts`, `routes/admin.ts`, `routes/upload.ts`, `routes/analytics.ts`, `routes/cv.ts`
  - `pdf/AtsCvDocument.tsx`
  - `app.ts`, `index.ts`
- Client (`src/client/`):
  - `main.tsx`, `router.tsx`, `styles/tokens.css`
  - `lib/theme.ts`, `lib/api.ts`, `lib/auth-client.ts`, `lib/icons.ts`
  - `components/Navbar.tsx`, `components/Footer.tsx`, `components/AtsCvModal.tsx`, `components/MarkdownView.tsx`
  - `components/landing/`: `BentoHero.tsx`, `ProjectDeck.tsx`, `SkillDock.tsx`, `ExperienceSection.tsx`, `CertificateGallery.tsx`, `BlogPreviewSection.tsx`, `ContactSection.tsx`
  - `components/dashboard/`: `DashboardLayout.tsx`, `ImageUploadField.tsx`, `AnalyticsChart.tsx`
  - `routes/`: `HomePage.tsx`, `ProjectsPage.tsx`, `ProjectDetailPage.tsx`, `BlogPage.tsx`, `BlogDetailPage.tsx`, `LoginPage.tsx`, `ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`
  - `routes/dashboard/`: `AnalyticsOverviewPage.tsx`, `ProfilePage.tsx`, `ProjectsAdminPage.tsx`, `BlogAdminPage.tsx`, `CommentsAdminPage.tsx`, `SkillsAdminPage.tsx`, `ExperienceAdminPage.tsx`, `CertificatesAdminPage.tsx`, `SocialsAdminPage.tsx`, `MessagesAdminPage.tsx`, `CvAdminPage.tsx`
- Tests (`tests/`): `server/db.test.ts`, `server/seed.test.ts`, `server/auth.test.ts`, `server/content-api.test.ts`, `server/upload-analytics.test.ts`, `server/cv.test.ts`, `client/theme-nav.test.tsx`, `client/home.test.tsx`, `client/blog-projects.test.tsx`, `client/dashboard-auth.test.tsx`, `client/dashboard-cms.test.tsx`

---

### Task 1: Project Scaffold, Shared Zod Schemas & Drizzle SQLite Layer

**Files:**
- Create: `package.json`, `tsconfig.json`, `tsconfig.server.json`, `vite.config.ts`, `vitest.config.ts`, `drizzle.config.ts`, `.env.example`, `uploads/.gitkeep`
- Modify: `.gitignore`
- Create: `src/shared/schemas.ts`, `src/server/db/schema.ts`, `src/server/db/client.ts`
- Test: `tests/server/db.test.ts`

**Interfaces:**
- Produces:
  - `src/shared/schemas.ts`: Zod schemas & inferred types: `profileUpdateSchema`, `blogPostInputSchema`, `guestCommentInputSchema`, `projectInputSchema`, `skillInputSchema`, `experienceInputSchema`, `certificateInputSchema`, `socialLinkInputSchema`, `contactInputSchema`, `analyticsTrackSchema`.
  - `src/server/db/schema.ts`: Drizzle SQLite tables `user`, `session`, `account`, `verification` (Better Auth) + `profile`, `blogPosts`, `blogComments`, `projects`, `skills`, `experiences`, `certificates`, `socialLinks`, `contactMessages`, `pageViews`.
  - `src/server/db/client.ts`: `createDb(dbPath?: string): { db: AppDatabase; sqlite: BetterSqlite3Database }` (enables `WAL` and `foreign_keys = ON`, runs `CREATE TABLE IF NOT EXISTS` or Drizzle push helper for tests).

- [ ] **Step 1: Initialize project configs, `.gitignore`, and install dependencies**
  - Update `.gitignore` to ignore `node_modules/`, `dist/`, `data/`, `uploads/*` (with `!uploads/.gitkeep`), `.env`, `.superpowers/`.
  - Create `package.json` with scripts: `dev` (runs Vite + Hono via `tsx watch`), `build` (`vite build && tsc -p tsconfig.server.json`), `start`, `db:push`, `db:seed`, `typecheck`, `test` (`vitest run`).
  - Install dependencies using `npm.cmd install`: `react`, `react-dom`, `@tanstack/react-router`, `@tanstack/react-query`, `hono`, `@hono/node-server`, `better-auth`, `drizzle-orm`, `better-sqlite3`, `zod`, `@react-pdf/renderer`, `gsap`, `@gsap/react`, `@fortawesome/fontawesome-svg-core`, `@fortawesome/free-solid-svg-icons`, `@fortawesome/free-regular-svg-icons`, `@fortawesome/free-brands-svg-icons`, `@fortawesome/react-fontawesome`, `react-markdown`, `rehype-sanitize`, `rehype-highlight`, `nodemailer`; devDeps: `typescript`, `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`, `drizzle-kit`, `tsx`, `concurrently`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `@types/react`, `@types/react-dom`, `@types/better-sqlite3`, `@types/nodemailer`.
  - Configure `vite.config.ts` to proxy `/api` and `/uploads` to `http://127.0.0.1:3001`, and `vitest.config.ts` with `node` default + `jsdom` per-file `@vitest-environment jsdom`.

- [ ] **Step 2: Write the failing DB & schema test**

```ts
// tests/server/db.test.ts
import { describe, it, expect } from "vitest";
import { eq } from "drizzle-orm";
import { createDb } from "../../src/server/db/client";
import { blogPosts, blogComments } from "../../src/server/db/schema";
import { guestCommentInputSchema, skillInputSchema } from "../../src/shared/schemas";

describe("DB schema and shared Zod validators", () => {
  it("cascades blog_comments deletion when parent blog_post is deleted", () => {
    const { db, sqlite } = createDb(":memory:");
    const [post] = db.insert(blogPosts).values({
      title: "Test Post", slug: "test-post", excerpt: "Ex", contentMd: "# Hi", status: "published"
    }).returning().all();
    db.insert(blogComments).values({
      postId: post.id, guestName: "Budi", content: "Mantap!", status: "approved"
    }).run();
    db.delete(blogPosts).where(eq(blogPosts.id, post.id)).run();
    const remaining = db.select().from(blogComments).all();
    expect(remaining).toHaveLength(0);
    sqlite.close();
  });

  it("rejects invalid skill type and empty guest comment", () => {
    expect(skillInputSchema.safeParse({ name: "React", type: "unknown" }).success).toBe(false);
    expect(guestCommentInputSchema.safeParse({ guestName: "", content: "" }).success).toBe(false);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**
  - Run: `npx.cmd vitest run tests/server/db.test.ts`
  - Expected: FAIL with module-not-found for `client.ts` / `schemas.ts`.

- [ ] **Step 4: Implement `src/shared/schemas.ts`, `src/server/db/schema.ts`, and `src/server/db/client.ts`**
  - Define all Zod schemas with length bounds, optional URL checks, honeypot field (`website_hp`) on guest comment & contact schemas, and exact enums (`'draft' | 'published'`, `'hard' | 'soft'`, `'work' | 'academic' | 'nonacademic'`, `'approved' | 'hidden'`).
  - Define Drizzle SQLite schema matching Spec §6 + Better Auth core tables (`user`, `session`, `account`, `verification`).
  - Implement `createDb(dbPath)` setting `PRAGMA journal_mode = WAL;` (when file-backed) and `PRAGMA foreign_keys = ON;`, plus `initSchema(sqlite)` executing idempotent DDL so both `:memory:` tests and fresh local runs initialize cleanly.

- [ ] **Step 5: Run test and verify pass**
  - Run: `npx.cmd vitest run tests/server/db.test.ts`
  - Expected: PASS (2/2 tests).

- [ ] **Step 6: Commit**
  - `git add .gitignore package.json tsconfig.json vite.config.ts vitest.config.ts drizzle.config.ts .env.example uploads/.gitkeep src/shared/schemas.ts src/server/db/schema.ts src/server/db/client.ts tests/server/db.test.ts && git commit -m "feat: scaffold project, shared Zod schemas, and Drizzle SQLite layer"`

---

### Task 2: Self-Hosted Seed Assets & Idempotent Seed Script

**Files:**
- Create: `scripts/fetch-seed-assets.mjs` (one-time downloader pulling verified active `ariel.web.id` images into `seed-assets/`), `seed-assets/*`
- Create: `src/server/db/seed.ts`
- Test: `tests/server/seed.test.ts`

**Interfaces:**
- Consumes: `createDb`, `schema` from Task 1; Better Auth password hashing from Task 3 (or uses Better Auth's `hashPassword` helper directly via `better-auth/crypto`).
- Produces:
  - `seedDatabase(db: AppDatabase, opts: { adminEmail: string; adminPassword: string; uploadDir: string; seedAssetsDir: string }): Promise<{ seeded: boolean }>`
  - CLI entrypoint runnable via `npm.cmd run db:seed`.

- [ ] **Step 1: Fetch verified active assets from `https://ariel.web.id` into `seed-assets/`**
  - Run `scripts/fetch-seed-assets.mjs` to download the 29 verified working files (portrait `ariel2.webp`, 6 project screenshots, 6 certificate images, 16 tech logos) into `seed-assets/` with clean semantic filenames (e.g., `portrait-ariel.webp`, `proj-rajahemat-v2.webp`, `cert-alibaba-cloud.webp`, `tech-react.webp`). Verify zero HTTP 404s or 0-byte files.

- [ ] **Step 2: Write the failing seed idempotency test**

```ts
// tests/server/seed.test.ts
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createDb } from "../../src/server/db/client";
import { seedDatabase } from "../../src/server/db/seed";
import { profile, projects, skills, experiences, certificates, socialLinks, blogPosts, user } from "../../src/server/db/schema";

describe("seedDatabase", () => {
  it("seeds Ariel's self-hosted data idempotently with zero external hotlinks", async () => {
    const tmpUploads = fs.mkdtempSync(path.join(os.tmpdir(), "portfolio-seed-"));
    const { db, sqlite } = createDb(":memory:");
    const opts = {
      adminEmail: "arielseptiadi3@gmail.com",
      adminPassword: "ChangeMe123!",
      uploadDir: tmpUploads,
      seedAssetsDir: path.resolve("seed-assets"),
    };
    await seedDatabase(db, opts);
    await seedDatabase(db, opts); // second run must be idempotent

    expect(db.select().from(user).all()).toHaveLength(1);
    const [p] = db.select().from(profile).all();
    expect(p.fullName).toBe("Muhamad Ariel Septiadi");
    expect(p.portraitUrl).toMatch(/^\/uploads\/seed\//);

    const allProjects = db.select().from(projects).all();
    expect(allProjects).toHaveLength(6);
    expect(allProjects.every(pr => pr.coverImageUrl?.startsWith("/uploads/seed/"))).toBe(true);

    const allCerts = db.select().from(certificates).all();
    expect(allCerts).toHaveLength(6);
    expect(allCerts.every(c => c.imageUrl?.startsWith("/uploads/seed/"))).toBe(true);

    const academicExps = db.select().from(experiences).all().filter(e => e.category === "academic");
    expect(academicExps.some(e => e.showInCv === true && e.organization.includes("Universitas Pasundan"))).toBe(true);
    expect(academicExps.some(e => e.showInCv === false)).toBe(true);

    expect(db.select().from(skills).all().length).toBeGreaterThanOrEqual(20);
    expect(db.select().from(socialLinks).all()).toHaveLength(6);
    expect(db.select().from(blogPosts).all()).toHaveLength(3);
    expect(fs.existsSync(path.join(tmpUploads, "seed", "portrait-ariel.webp"))).toBe(true);

    sqlite.close();
    fs.rmSync(tmpUploads, { recursive: true, force: true });
  });
});
```

- [ ] **Step 3: Run test to verify it fails**
  - Run: `npx.cmd vitest run tests/server/seed.test.ts`
  - Expected: FAIL with module-not-found for `seed.ts`.

- [ ] **Step 4: Implement `src/server/db/seed.ts`**
  - Copy files from `seedAssetsDir` into `path.join(uploadDir, "seed")`.
  - Check if `profile` / `user` already exist before inserting; create admin user + credential account record compatible with Better Auth (`hashPassword` from `better-auth/crypto`).
  - Seed formal education (`S1 Teknik Informatika`, `Universitas Pasundan`, `2022`–`null`, `showInCv: true`) alongside academic course projects (`showInCv: false`), work experiences (`PT. Naru Catur Indonesia`, `Official Rajahemat SMM`, `Papuac HD`), non-academic experiences (HMTIF Unpas, LPM Unpas), 6 projects, 16 hard + 6 soft skills, 6 certificates, 6 socials, and 3 sample published frontend engineering blog posts.

- [ ] **Step 5: Run test to verify pass**
  - Run: `npx.cmd vitest run tests/server/seed.test.ts`
  - Expected: PASS.

- [ ] **Step 6: Commit**
  - `git add scripts/fetch-seed-assets.mjs seed-assets src/server/db/seed.ts tests/server/seed.test.ts && git commit -m "feat: add self-hosted seed assets and idempotent database seeder"`

---

### Task 3: Better Auth Integration, Single-Owner Lockout & Password Reset

**Files:**
- Create: `src/server/auth/email.ts`, `src/server/auth/index.ts`, `src/server/middleware/auth.ts`, `src/server/app.ts`
- Test: `tests/server/auth.test.ts`

**Interfaces:**
- Consumes: `AppDatabase`, `schema` from Task 1; `seedDatabase` in tests from Task 2.
- Produces:
  - `sendEmail(opts: { to: string; subject: string; text: string; html?: string }): Promise<void>` in `src/server/auth/email.ts` (injectable callback for tests).
  - `createAuth(db: AppDatabase, opts: { baseURL: string; secret: string; sendEmail?: EmailSender })` in `src/server/auth/index.ts`.
  - `requireAdmin(auth)` Hono middleware attaching `c.set("user", session.user)` or returning `401`.
  - `createApp(deps: { db: AppDatabase; sqlite?: BetterSqlite3Database; env: ServerEnv; sendEmail?: EmailSender })` in `src/server/app.ts`.

- [ ] **Step 1: Write the failing auth & signup-lockout test**

```ts
// tests/server/auth.test.ts
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createDb } from "../../src/server/db/client";
import { seedDatabase } from "../../src/server/db/seed";
import { createApp } from "../../src/server/app";

describe("Better Auth single-owner security & password reset", () => {
  it("blocks public signup (403), enforces admin auth (401), allows login and password reset", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "auth-test-"));
    const { db, sqlite } = createDb(":memory:");
    await seedDatabase(db, {
      adminEmail: "admin@ariel.web.id",
      adminPassword: "OldPassword123!",
      uploadDir: tmpDir,
      seedAssetsDir: path.resolve("seed-assets"),
    });

    const sentEmails: Array<{ to: string; text: string }> = [];
    const app = createApp({
      db,
      env: { baseURL: "http://localhost:3001", authSecret: "test-secret-at-least-32-chars-long!!", uploadDir: tmpDir },
      sendEmail: async (msg) => { sentEmails.push(msg); },
    });

    // Review Focus #1: Public sign-up MUST be rejected with 403
    const signupRes = await app.request("/api/auth/sign-up/email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "hacker@evil.com", password: "Password123!", name: "Hacker" }),
    });
    expect(signupRes.status).toBe(403);

    // Protected route rejects unauthenticated caller
    const unauthRes = await app.request("/api/admin/me");
    expect(unauthRes.status).toBe(401);

    // Login succeeds & returns session cookie
    const loginRes = await app.request("/api/auth/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "admin@ariel.web.id", password: "OldPassword123!" }),
    });
    expect(loginRes.status).toBe(200);
    const cookie = loginRes.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("better-auth");

    const meRes = await app.request("/api/admin/me", { headers: { cookie } });
    expect(meRes.status).toBe(200);

    // Forgot password triggers sendResetPassword email with reset URL/token
    const forgotRes = await app.request("/api/auth/request-password-reset", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "admin@ariel.web.id", redirectTo: "http://localhost:5173/reset-password" }),
    });
    expect(forgotRes.status).toBe(200);
    expect(sentEmails.length).toBe(1);
    const tokenMatch = sentEmails[0].text.match(/token=([^\s&]+)/);
    expect(tokenMatch?.[1]).toBeTruthy();

    // Reset password updates credentials
    const resetRes = await app.request("/api/auth/reset-password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ newPassword: "NewPassword456!", token: tokenMatch![1] }),
    });
    expect(resetRes.status).toBe(200);

    const newLoginRes = await app.request("/api/auth/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "admin@ariel.web.id", password: "NewPassword456!" }),
    });
    expect(newLoginRes.status).toBe(200);

    sqlite.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx.cmd vitest run tests/server/auth.test.ts`
  - Expected: FAIL with module-not-found for `app.ts`.

- [ ] **Step 3: Implement `email.ts`, `auth/index.ts`, `middleware/auth.ts`, and initial `app.ts`**
  - Configure Better Auth with `drizzleAdapter(db, { provider: "sqlite", schema })`, `emailAndPassword: { enabled: true, sendResetPassword }`, and `trustedOrigins`.
  - Add Hono guard blocking `/api/auth/sign-up/*` with `403` whenever `user` count > 0.
  - Mount `GET /api/admin/me` behind `requireAdmin(auth)`.
  - In `email.ts`, send via Nodemailer when `SMTP_HOST` is configured, via Resend REST API when `RESEND_API_KEY` is configured, or log clearly to console in local dev.

- [ ] **Step 4: Run test to verify pass**
  - Run: `npx.cmd vitest run tests/server/auth.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add src/server/auth src/server/middleware/auth.ts src/server/app.ts tests/server/auth.test.ts && git commit -m "feat: integrate Better Auth single-owner login and password reset"`

---

### Task 4: Public & Admin Content REST APIs, Blog Search, Guest Comments & Contact Anti-Spam

**Files:**
- Create: `src/server/middleware/rate-limit.ts`, `src/server/routes/public.ts`, `src/server/routes/admin.ts`
- Modify: `src/server/app.ts`
- Test: `tests/server/content-api.test.ts`

**Interfaces:**
- Consumes: `db`, `schema` (Task 1), `schemas.ts` (Task 1), `requireAdmin` (Task 3).
- Produces:
  - Public endpoints mounted in `app.ts`:
    - `GET /api/portfolio` (profile, featured projects, skills, experiences, certificates, active socials, latest 3 published blog posts)
    - `GET /api/projects` (optional `?q=&category=`), `GET /api/projects/:slug`
    - `GET /api/blog` (optional `?q=&tag=`, published only, includes approved comment counts)
    - `GET /api/blog/:slug` (published post + approved comments **excluding `guestEmail`**)
    - `POST /api/blog/:slug/comments` (Zod validated + honeypot + 5 req/10 min rate limit)
    - `POST /api/contact` (Zod validated + honeypot + 5 req/10 min rate limit)
  - Admin endpoints mounted at `/api/admin/*` (all behind `requireAdmin`):
    - `GET/PUT /api/admin/profile`
    - `GET/POST/PUT/DELETE` for `/projects`, `/blog`, `/skills`, `/experiences`, `/certificates`, `/socials`
    - `GET/PATCH/DELETE /api/admin/comments` (toggle `approved` / `hidden`, delete)
    - `GET/PATCH/DELETE /api/admin/messages` (mark read/unread, delete)

- [ ] **Step 1: Write the failing content API & anti-spam test**

```ts
// tests/server/content-api.test.ts
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createDb } from "../../src/server/db/client";
import { seedDatabase } from "../../src/server/db/seed";
import { createApp } from "../../src/server/app";

describe("Public & Admin Content API", () => {
  it("searches blog posts, handles guest comments without leaking guestEmail, blocks honeypot bots, and supports admin CRUD", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "content-test-"));
    const { db, sqlite } = createDb(":memory:");
    await seedDatabase(db, {
      adminEmail: "admin@ariel.web.id",
      adminPassword: "Password123!",
      uploadDir: tmpDir,
      seedAssetsDir: path.resolve("seed-assets"),
    });
    const app = createApp({
      db,
      env: { baseURL: "http://localhost:3001", authSecret: "test-secret-at-least-32-chars-long!!", uploadDir: tmpDir },
    });

    // Blog search matches seeded Better Auth post
    const searchRes = await app.request("/api/blog?q=Better%20Auth");
    expect(searchRes.status).toBe(200);
    const searchData = await searchRes.json();
    expect(searchData.posts.length).toBe(1);
    const slug = searchData.posts[0].slug;

    // Guest comment succeeds & Review Focus #2: guestEmail never exposed publicly
    const commentRes = await app.request(`/api/blog/${slug}/comments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ guestName: "Rina", guestEmail: "rina@secret.id", content: "Artikel bagus!", website_hp: "" }),
    });
    expect(commentRes.status).toBe(201);

    const detailRes = await app.request(`/api/blog/${slug}`);
    const detailData = await detailRes.json();
    expect(detailData.comments[0].guestName).toBe("Rina");
    expect(detailData.comments[0].guestEmail).toBeUndefined();

    // Honeypot rejects bot silently (400)
    const botRes = await app.request("/api/contact", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ senderName: "Bot", senderEmail: "bot@spam.com", subject: "Buy", message: "Spam", website_hp: "http://spam" }),
    });
    expect(botRes.status).toBe(400);

    // Admin login & create certificate
    const login = await app.request("/api/auth/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "admin@ariel.web.id", password: "Password123!" }),
    });
    const cookie = login.headers.get("set-cookie") ?? "";

    const createCert = await app.request("/api/admin/certificates", {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({
        title: "TypeScript Pro", issuer: "TotalTS", issueDate: "Desember 2026",
        credentialId: "TS-99", imageUrl: "/uploads/seed/cert-alibaba-cloud.webp", showInCv: true, sortOrder: 99
      }),
    });
    expect(createCert.status).toBe(201);

    sqlite.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx.cmd vitest run tests/server/content-api.test.ts`
  - Expected: FAIL with `404` on `/api/blog`.

- [ ] **Step 3: Implement `rate-limit.ts`, `routes/public.ts`, `routes/admin.ts`, and wire into `app.ts`**
  - Implement sliding-window IP rate limiter (configurable limit/window, max 5 per 10 min for public comments & contact).
  - Auto-generate URL-safe unique slugs on project/blog creation when omitted.
  - Project public comment rows explicitly (`id`, `guestName`, `content`, `createdAt`) so `guestEmail` is never serialized publicly.

- [ ] **Step 4: Run test to verify pass**
  - Run: `npx.cmd vitest run tests/server/content-api.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add src/server/middleware/rate-limit.ts src/server/routes/public.ts src/server/routes/admin.ts src/server/app.ts tests/server/content-api.test.ts && git commit -m "feat: add public and admin content APIs with blog search, guest comments, and anti-spam"`

---

### Task 5: Safe Image Uploads & First-Party Visit Analytics API

**Files:**
- Create: `src/server/routes/upload.ts`, `src/server/routes/analytics.ts`
- Modify: `src/server/app.ts`
- Test: `tests/server/upload-analytics.test.ts`

**Interfaces:**
- Consumes: `db`, `pageViews` (Task 1), `requireAdmin` (Task 3), `analyticsTrackSchema` (Task 1).
- Produces:
  - `POST /api/admin/upload` (admin-only multipart upload returning `{ url: "/uploads/<uuid>.<ext>" }`).
  - `GET /uploads/:subpath` (safe static media serving with `X-Content-Type-Options: nosniff` and path-traversal protection).
  - `POST /api/analytics/track` (public beacon endpoint returning `204` or `202`).
  - `GET /api/admin/analytics?range=7d|30d|90d` (returns `{ totalViews, uniqueVisitors, dailySeries, topPages, topReferrers, devices }`).

- [ ] **Step 1: Write the failing upload & analytics test**

```ts
// tests/server/upload-analytics.test.ts
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createDb } from "../../src/server/db/client";
import { seedDatabase } from "../../src/server/db/seed";
import { createApp } from "../../src/server/app";

const TINY_PNG = Uint8Array.from([
  0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0x00,0x00,0x00,0x0d,0x49,0x48,0x44,0x52,
  0x00,0x00,0x00,0x01,0x00,0x00,0x00,0x01,0x08,0x06,0x00,0x00,0x00,0x1f,0x15,0xc4,
  0x89,0x00,0x00,0x00,0x0a,0x49,0x44,0x41,0x54,0x78,0x9c,0x63,0x00,0x01,0x00,0x00,
  0x05,0x00,0x01,0x0d,0x0a,0x2d,0xb4,0x00,0x00,0x00,0x00,0x49,0x45,0x4e,0x44,0xae,0x42,0x60,0x82
]);

describe("Image Upload & First-Party Analytics", () => {
  it("validates upload magic bytes, size limit, auth, nosniff header, and filters bot/dashboard analytics", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "up-ana-"));
    const { db, sqlite } = createDb(":memory:");
    await seedDatabase(db, {
      adminEmail: "admin@ariel.web.id",
      adminPassword: "Password123!",
      uploadDir: tmpDir,
      seedAssetsDir: path.resolve("seed-assets"),
    });
    const app = createApp({
      db,
      env: { baseURL: "http://localhost:3001", authSecret: "test-secret-at-least-32-chars-long!!", uploadDir: tmpDir },
    });

    // Review Focus #4: Unauthenticated upload -> 401
    const unauthForm = new FormData();
    unauthForm.append("file", new File([TINY_PNG], "ok.png", { type: "image/png" }));
    expect((await app.request("/api/admin/upload", { method: "POST", body: unauthForm })).status).toBe(401);

    const login = await app.request("/api/auth/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "admin@ariel.web.id", password: "Password123!" }),
    });
    const cookie = login.headers.get("set-cookie") ?? "";

    // Spoofed magic bytes -> 400
    const badForm = new FormData();
    badForm.append("file", new File([new TextEncoder().encode("<script>evil()</script>")], "fake.png", { type: "image/png" }));
    expect((await app.request("/api/admin/upload", { method: "POST", headers: { cookie }, body: badForm })).status).toBe(400);

    // Oversized > 5MB -> 413
    const bigForm = new FormData();
    bigForm.append("file", new File([new Uint8Array(5 * 1024 * 1024 + 10)], "big.png", { type: "image/png" }));
    expect((await app.request("/api/admin/upload", { method: "POST", headers: { cookie }, body: bigForm })).status).toBe(413);

    // Valid PNG -> 201 and served with nosniff
    const okForm = new FormData();
    okForm.append("file", new File([TINY_PNG], "ok.png", { type: "image/png" }));
    const upRes = await app.request("/api/admin/upload", { method: "POST", headers: { cookie }, body: okForm });
    expect(upRes.status).toBe(201);
    const { url } = await upRes.json();
    const serveRes = await app.request(url);
    expect(serveRes.status).toBe(200);
    expect(serveRes.headers.get("x-content-type-options")).toBe("nosniff");

    // Review Focus #5: Analytics ignores bots and /dashboard paths
    await app.request("/api/analytics/track", {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "Googlebot/2.1" },
      body: JSON.stringify({ path: "/", resourceType: "home" }),
    });
    await app.request("/api/analytics/track", {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "Mozilla/5.0 Chrome/120" },
      body: JSON.stringify({ path: "/dashboard", resourceType: "home" }),
    });
    await app.request("/api/analytics/track", {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "Mozilla/5.0 Mobile Safari", "x-forwarded-for": "203.0.113.10" },
      body: JSON.stringify({ path: "/projects/rajahemat-v2", resourceType: "project_detail", resourceSlug: "rajahemat-v2", referrer: "https://linkedin.com/in/ariel" }),
    });

    const statsRes = await app.request("/api/admin/analytics?range=30d", { headers: { cookie } });
    expect(statsRes.status).toBe(200);
    const stats = await statsRes.json();
    expect(stats.totalViews).toBe(1);
    expect(stats.uniqueVisitors).toBe(1);
    expect(stats.topReferrers[0].host).toBe("linkedin.com");
    expect(stats.devices.mobile).toBe(1);

    sqlite.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx.cmd vitest run tests/server/upload-analytics.test.ts`
  - Expected: FAIL with `404`.

- [ ] **Step 3: Implement `upload.ts`, `analytics.ts`, and mount in `app.ts`**
  - Verify PNG (`89 50 4E 47`), JPEG (`FF D8 FF`), and WebP (`52 49 46 46 ... 57 45 42 50`) magic bytes; reject traversal (`..`) when serving `/uploads/*`.
  - Hash `IP + UA + YYYY-MM-DD + authSecret` with SHA-256 for `visitorHash`; skip bots matching `/bot|crawl|spider|headless|slurp/i` and paths starting with `/dashboard` or `/login` or `/forgot-password` or `/reset-password`.

- [ ] **Step 4: Run test to verify pass**
  - Run: `npx.cmd vitest run tests/server/upload-analytics.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add src/server/routes/upload.ts src/server/routes/analytics.ts src/server/app.ts tests/server/upload-analytics.test.ts && git commit -m "feat: add validated image upload endpoint and first-party visit analytics"`

---

### Task 6: Auto-Generate ATS-Friendly CV PDF (`@react-pdf/renderer`) & Production Server Entry

**Files:**
- Create: `src/server/pdf/AtsCvDocument.tsx`, `src/server/routes/cv.ts`, `src/server/index.ts`
- Modify: `src/server/app.ts`
- Test: `tests/server/cv.test.ts`

**Interfaces:**
- Consumes: `db`, `schema` (Task 1), `app.ts` (Task 3–5).
- Produces:
  - `assembleCvData(db: AppDatabase): CvPayload` in `src/server/routes/cv.ts`.
  - `GET /api/cv/data` (returns curated `CvPayload` JSON for dashboard & landing modal preview).
  - `GET /api/cv/pdf` (streams ATS-friendly single-column A4 PDF, `inline` when `?preview=1`, `attachment` otherwise).
  - `src/server/index.ts` (Node.js entry using `@hono/node-server`, serving `dist/client` + SPA fallback in production).

- [ ] **Step 1: Write the failing ATS CV PDF test**

```ts
// tests/server/cv.test.ts
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { createDb } from "../../src/server/db/client";
import { seedDatabase } from "../../src/server/db/seed";
import { createApp } from "../../src/server/app";
import { projects } from "../../src/server/db/schema";

describe("Auto-Generate ATS CV PDF", () => {
  it("generates a text-only ATS PDF with zero embedded images and respects showInCv toggles", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cv-test-"));
    const { db, sqlite } = createDb(":memory:");
    await seedDatabase(db, {
      adminEmail: "admin@ariel.web.id",
      adminPassword: "Password123!",
      uploadDir: tmpDir,
      seedAssetsDir: path.resolve("seed-assets"),
    });
    // Hide one project from CV to verify curation
    db.update(projects).set({ showInCv: false }).where(eq(projects.slug, "game-loot-defense")).run();

    const app = createApp({
      db,
      env: { baseURL: "http://localhost:3001", authSecret: "test-secret-at-least-32-chars-long!!", uploadDir: tmpDir },
    });

    const jsonRes = await app.request("/api/cv/data");
    expect(jsonRes.status).toBe(200);
    const cvData = await jsonRes.json();
    expect(cvData.projects.some((p: any) => p.slug === "game-loot-defense")).toBe(false);
    expect(cvData.certificates.length).toBeGreaterThan(0);

    // Review Focus #3: Valid PDF bytes with ZERO image streams
    const pdfRes = await app.request("/api/cv/pdf");
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get("content-type")).toContain("application/pdf");
    const buf = Buffer.from(await pdfRes.arrayBuffer());
    const raw = buf.toString("latin1");
    expect(raw.startsWith("%PDF-")).toBe(true);
    expect(raw).not.toContain("/Subtype /Image");

    sqlite.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx.cmd vitest run tests/server/cv.test.ts`
  - Expected: FAIL with `404`.

- [ ] **Step 3: Implement `AtsCvDocument.tsx`, `routes/cv.ts`, `index.ts`, and mount in `app.ts`**
  - Build `AtsCvDocument.tsx` using `@react-pdf/renderer` (`Document`, `Page`, `View`, `Text`, `StyleSheet` — explicitly NO `Image` import/usage anywhere!).
  - Render clean single-column A4 sections: Header (name, role, location, email, active social URLs), `RINGKASAN PROFESIONAL` (`profile.introText`), `KEAHLIAN` (Hard & Soft grouped lines), `PENGALAMAN KERJA`, `PENDIDIKAN & AKADEMIK`, `PROJECT PILIHAN`, `PENGALAMAN ORGANISASI`, and `SERTIFIKAT` (text-only `Title — Issuer (Date) • Credential ID`).
  - Render buffer via `renderToBuffer(<AtsCvDocument data={cvData} />)` in `GET /api/cv/pdf`.

- [ ] **Step 4: Run test to verify pass**
  - Run: `npx.cmd vitest run tests/server/cv.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add src/server/pdf/AtsCvDocument.tsx src/server/routes/cv.ts src/server/index.ts src/server/app.ts tests/server/cv.test.ts && git commit -m "feat: add @react-pdf/renderer ATS CV generator and server entry"`

---

### Task 7: Client Shell, Tactile Bento OS Blue Cobalt Tokens, Theme, Font Awesome & Router Setup

**Files:**
- Create: `index.html`, `src/client/styles/tokens.css`, `src/client/lib/theme.ts`, `src/client/lib/api.ts`, `src/client/lib/auth-client.ts`, `src/client/lib/icons.ts`, `src/client/components/Navbar.tsx`, `src/client/components/Footer.tsx`, `src/client/components/AtsCvModal.tsx`, `src/client/router.tsx`, `src/client/main.tsx`
- Test: `tests/client/theme-nav.test.tsx`

**Interfaces:**
- Consumes: `src/shared/schemas.ts` types, `/api/*` endpoints from Tasks 3–6.
- Produces:
  - `useTheme(): { theme: "dark" | "light"; toggleTheme: () => void }` in `src/client/lib/theme.ts`.
  - `apiFetch<T>(path, init?)` in `src/client/lib/api.ts`.
  - `authClient` (`createAuthClient` from `better-auth/react`) in `src/client/lib/auth-client.ts`.
  - `FaIcon` component mapping stored Font Awesome class names (e.g. `"fa-brands fa-github"`, `"fa-solid fa-envelope"`) cleanly to `@fortawesome/react-fontawesome` icons in `src/client/lib/icons.ts`.
  - `Navbar`, `Footer`, `AtsCvModal` reusable across all public pages.

- [ ] **Step 1: Write the failing theme & navbar test**

```tsx
// @vitest-environment jsdom
// tests/client/theme-nav.test.tsx
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeProvider, useTheme } from "../../src/client/lib/theme";

function ThemeProbe() {
  const { theme, toggleTheme } = useTheme();
  return <button onClick={toggleTheme}>mode:{theme}</button>;
}

describe("ThemeProvider (Dark default + Light toggle)", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
  });

  it("defaults to dark mode and persists light mode toggle", () => {
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>);
    const btn = screen.getByRole("button");
    expect(btn.textContent).toBe("mode:dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");

    fireEvent.click(btn);
    expect(btn.textContent).toBe("mode:light");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(localStorage.getItem("theme")).toBe("light");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx.cmd vitest run tests/client/theme-nav.test.tsx`
  - Expected: FAIL with module-not-found.

- [ ] **Step 3: Implement `index.html`, `tokens.css`, client libs, shared chrome, and TanStack Router shell**
  - Add inline `<script>` in `index.html` reading `localStorage.getItem("theme") || "dark"` and setting `document.documentElement.dataset.theme` synchronously before mount.
  - Load `Bricolage Grotesque`, `Inter`, and `JetBrains Mono` from Google Fonts.
  - Define exact Blue Cobalt Dark/Light CSS tokens in `tokens.css` plus Tailwind v4 `@import "tailwindcss"`.
  - Wire TanStack Router with public routes (`/`, `/projects`, `/projects/$slug`, `/blog`, `/blog/$slug`), auth routes (`/login`, `/forgot-password`, `/reset-password`), and `/dashboard/*` child routes; attach public pageview analytics beacon listener on route change.

- [ ] **Step 4: Run test to verify pass**
  - Run: `npx.cmd vitest run tests/client/theme-nav.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add index.html src/client/styles src/client/lib src/client/components/Navbar.tsx src/client/components/Footer.tsx src/client/components/AtsCvModal.tsx src/client/router.tsx src/client/main.tsx tests/client/theme-nav.test.tsx && git commit -m "feat: add Tactile Bento OS Blue Cobalt theme, Font Awesome registry, and router shell"`

---

### Task 8: Public Landing Page (`/`) — Tactile Bento Hero, Sticky Stacking Project Deck, Magnifying Skill Dock & Lightbox

**Files:**
- Create: `src/client/components/landing/BentoHero.tsx`, `src/client/components/landing/ProjectDeck.tsx`, `src/client/components/landing/SkillDock.tsx`, `src/client/components/landing/ExperienceSection.tsx`, `src/client/components/landing/CertificateGallery.tsx`, `src/client/components/landing/BlogPreviewSection.tsx`, `src/client/components/landing/ContactSection.tsx`, `src/client/routes/HomePage.tsx`
- Modify: `src/client/router.tsx`
- Test: `tests/client/home.test.tsx`

**Interfaces:**
- Consumes: `GET /api/portfolio`, `POST /api/contact`, `GET /api/cv/data`, `AtsCvModal`, `FaIcon`, `Navbar`, `Footer` (Tasks 4, 6, 7).
- Produces: Complete interactive `/` Landing Page faithfully matching the approved **Tactile Bento OS (Blue Cobalt)** prototype (`concept-5-tactile-bento.html`).

- [ ] **Step 1: Write the failing landing page interaction test**

```tsx
// @vitest-environment jsdom
// tests/client/home.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BentoHero } from "../../src/client/components/landing/BentoHero";
import { ExperienceSection } from "../../src/client/components/landing/ExperienceSection";
import { CertificateGallery } from "../../src/client/components/landing/CertificateGallery";

describe("Landing Page Tactile Bento OS interactions", () => {
  it("cycles hero quick project preview and triggers CV preview callback", () => {
    const onOpenCv = vi.fn();
    render(
      <BentoHero
        profile={{ fullName: "Muhamad Ariel Septiadi", headline: "Front-End Developer", availabilityText: "Open", location: "Bandung", campus: "Unpas", email: "a@b.c", introText: "Intro saya", portraitUrl: "/uploads/seed/portrait-ariel.webp" }}
        featuredProjects={[
          { id: 1, title: "Rajahemat V2", slug: "rajahemat-v2", category: "Web", year: "2025", coverImageUrl: "/a.webp" },
          { id: 2, title: "Inidoc", slug: "inidoc", category: "Health", year: "2024", coverImageUrl: "/b.webp" },
        ]}
        socials={[]}
        onOpenCv={onOpenCv}
      />
    );
    expect(screen.getByText("Rajahemat V2")).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/berikutnya/i));
    expect(screen.getByText("Inidoc")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /preview cv/i }));
    expect(onOpenCv).toHaveBeenCalledOnce();
  });

  it("switches experience tabs and opens certificate lightbox", () => {
    render(
      <>
        <ExperienceSection experiences={[
          { id: 1, category: "work", role: "Frontend Engineer", organization: "PT Naru", startDate: "Agu 2025", endDate: "Sep 2025", description: "React", tags: [] },
          { id: 2, category: "academic", role: "S1 Teknik Informatika", organization: "Unpas", startDate: "2022", endDate: null, description: "RPL", tags: [] },
        ]} />
        <CertificateGallery certificates={[
          { id: 1, title: "Alibaba Cloud Developer", issuer: "Alibaba Cloud", issueDate: "Jan 2025", credentialId: "ACCD", imageUrl: "/c.webp" }
        ]} />
      </>
    );
    expect(screen.getByText("Frontend Engineer")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /akademik/i }));
    expect(screen.getByText("S1 Teknik Informatika")).toBeTruthy();

    fireEvent.click(screen.getByText("Alibaba Cloud Developer"));
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx.cmd vitest run tests/client/home.test.tsx`
  - Expected: FAIL with module-not-found.

- [ ] **Step 3: Implement all landing page components & `HomePage.tsx`**
  - `BentoHero.tsx`: CSS-var pointer spotlight (`--mx`, `--my`) without React re-renders, portrait card, Quick Project Switcher, Auto ATS CV card (direct Download PDF link `/api/cv/pdf` + Preview modal button), Social Dock.
  - `ProjectDeck.tsx`: Sticky stacking cards with `useGSAP` + `ScrollTrigger` scale-down depth effect, gracefully disabled under `prefers-reduced-motion: reduce` and mobile `< 920px`.
  - `SkillDock.tsx`: macOS-style magnifying dock for Hard Skills (real logos) + Soft Skills tiles.
  - `ExperienceSection.tsx`, `CertificateGallery.tsx` (click-to-zoom accessible dialog with Escape key close), `BlogPreviewSection.tsx` (up to 3 published posts + link to `/blog`), `ContactSection.tsx` (hidden honeypot `website_hp`, inline validation & success/error feedback).

- [ ] **Step 4: Run test to verify pass**
  - Run: `npx.cmd vitest run tests/client/home.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add src/client/components/landing src/client/routes/HomePage.tsx src/client/router.tsx tests/client/home.test.tsx && git commit -m "feat: implement Tactile Bento OS landing page with GSAP deck, skill dock, and lightbox"`

---

### Task 9: Dedicated Projects (`/projects`, `/projects/:slug`) & Blog (`/blog`, `/blog/:slug`) Pages with Search & Guest Comments

**Files:**
- Create: `src/client/components/MarkdownView.tsx`, `src/client/routes/ProjectsPage.tsx`, `src/client/routes/ProjectDetailPage.tsx`, `src/client/routes/BlogPage.tsx`, `src/client/routes/BlogDetailPage.tsx`
- Modify: `src/client/router.tsx`
- Test: `tests/client/blog-projects.test.tsx`

**Interfaces:**
- Consumes: `GET /api/projects`, `GET /api/projects/:slug`, `GET /api/blog?q=&tag=`, `GET /api/blog/:slug`, `POST /api/blog/:slug/comments` (Task 4).
- Produces: Sanitized Markdown renderer (`MarkdownView`) + complete dedicated Projects and Blog archive & detail routes.

- [ ] **Step 1: Write the failing Markdown XSS sanitization & blog/comment test**

```tsx
// @vitest-environment jsdom
// tests/client/blog-projects.test.tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MarkdownView } from "../../src/client/components/MarkdownView";

describe("MarkdownView XSS protection", () => {
  it("renders headings/code safely and strips raw script tags and inline event handlers", () => {
    const { container } = render(
      <MarkdownView content={`# Judul Aman\n\n<script>window.__pwned=1</script>\n\n<img src="x" onerror="window.__pwned=2" />`} />
    );
    expect(screen.getByRole("heading", { name: "Judul Aman" })).toBeTruthy();
    expect(container.querySelector("script")).toBeNull();
    expect(container.innerHTML).not.toContain("onerror");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx.cmd vitest run tests/client/blog-projects.test.tsx`
  - Expected: FAIL with module-not-found.

- [ ] **Step 3: Implement `MarkdownView.tsx`, Projects pages, Blog pages, and wire into `router.tsx`**
  - `MarkdownView.tsx` uses `react-markdown` with `rehype-sanitize` and `rehype-highlight` (zero `dangerouslySetInnerHTML`).
  - `ProjectsPage.tsx`: search + category filter pills + project cards linking to `/projects/$slug`.
  - `ProjectDetailPage.tsx`: cover image, stack tags, live/repo buttons, `MarkdownView` case study, optional gallery lightbox.
  - `BlogPage.tsx`: real-time debounced search (`?q=`) + tag filter pills + post list linking to `/blog/$slug`.
  - `BlogDetailPage.tsx`: article metadata, cover image, `MarkdownView`, approved comments list, and guest comment form (name, optional email, message, hidden honeypot) using TanStack Query mutation to refresh comments cleanly.

- [ ] **Step 4: Run test to verify pass**
  - Run: `npx.cmd vitest run tests/client/blog-projects.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add src/client/components/MarkdownView.tsx src/client/routes/ProjectsPage.tsx src/client/routes/ProjectDetailPage.tsx src/client/routes/BlogPage.tsx src/client/routes/BlogDetailPage.tsx src/client/router.tsx tests/client/blog-projects.test.tsx && git commit -m "feat: add dedicated Projects and Blog pages with search, sanitized Markdown, and guest comments"`

---

### Task 10: Better Auth Pages (`/login`, `/forgot-password`, `/reset-password`) & Protected Dashboard Shell + Visit Analytics Overview

**Files:**
- Create: `src/client/routes/LoginPage.tsx`, `src/client/routes/ForgotPasswordPage.tsx`, `src/client/routes/ResetPasswordPage.tsx`, `src/client/components/dashboard/DashboardLayout.tsx`, `src/client/components/dashboard/AnalyticsChart.tsx`, `src/client/routes/dashboard/AnalyticsOverviewPage.tsx`
- Modify: `src/client/router.tsx`
- Test: `tests/client/dashboard-auth.test.tsx`

**Interfaces:**
- Consumes: `authClient` (Task 7), `GET /api/admin/analytics`, `GET /api/admin/me` (Tasks 3, 5).
- Produces: Auth pages + protected `DashboardLayout` shell (with sidebar nav for all 11 dashboard sections, Dark/Light toggle, sign-out button) + responsive Visit Analytics Overview.

- [ ] **Step 1: Write the failing auth guard & analytics chart test**

```tsx
// @vitest-environment jsdom
// tests/client/dashboard-auth.test.tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { AnalyticsChart } from "../../src/client/components/dashboard/AnalyticsChart";

describe("AnalyticsChart", () => {
  it("renders accessible SVG trend bars for daily visit series and empty state when no data", () => {
    const { rerender } = render(<AnalyticsChart series={[]} />);
    expect(screen.getByText(/belum ada data kunjungan/i)).toBeTruthy();

    rerender(<AnalyticsChart series={[{ date: "2026-12-04", views: 12 }, { date: "2026-12-05", views: 25 }]} />);
    expect(screen.getByRole("img", { name: /grafik tren kunjungan/i })).toBeTruthy();
    expect(screen.getByText("25")).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx.cmd vitest run tests/client/dashboard-auth.test.tsx`
  - Expected: FAIL with module-not-found.

- [ ] **Step 3: Implement Auth pages, `DashboardLayout.tsx`, `AnalyticsChart.tsx`, and `AnalyticsOverviewPage.tsx`**
  - `LoginPage.tsx`: calls `authClient.signIn.email`, shows clear inline errors, navigates to `/dashboard`.
  - `ForgotPasswordPage.tsx`: calls `authClient.requestPasswordReset` with `redirectTo: window.location.origin + "/reset-password"`.
  - `ResetPasswordPage.tsx`: reads `?token=` query param, validates matching new password, calls `authClient.resetPassword`.
  - `DashboardLayout.tsx`: checks session via `authClient.useSession()`; redirects unauthenticated users to `/login`; renders responsive sidebar with Font Awesome icons linking to Overview/Analytics, Profile, Projects, Blog, Comments, Skills, Experience, Certificates, Socials, Messages, and CV ATS.
  - `AnalyticsOverviewPage.tsx`: 7d / 30d / 90d range switcher, KPI cards (total views, unique visitors, unread messages, published posts), `AnalyticsChart`, top pages/posts/projects table, top referrers, and desktop/mobile/tablet breakdown.

- [ ] **Step 4: Run test to verify pass**
  - Run: `npx.cmd vitest run tests/client/dashboard-auth.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add src/client/routes/LoginPage.tsx src/client/routes/ForgotPasswordPage.tsx src/client/routes/ResetPasswordPage.tsx src/client/components/dashboard src/client/routes/dashboard/AnalyticsOverviewPage.tsx src/client/router.tsx tests/client/dashboard-auth.test.tsx && git commit -m "feat: add Better Auth pages, protected dashboard shell, and visit analytics overview"`

---

### Task 11: Admin CMS Modules (`/dashboard/*`), CV ATS Curation Page & End-to-End Verification

**Files:**
- Create: `src/client/components/dashboard/ImageUploadField.tsx`, `src/client/routes/dashboard/ProfilePage.tsx`, `src/client/routes/dashboard/ProjectsAdminPage.tsx`, `src/client/routes/dashboard/BlogAdminPage.tsx`, `src/client/routes/dashboard/CommentsAdminPage.tsx`, `src/client/routes/dashboard/SkillsAdminPage.tsx`, `src/client/routes/dashboard/ExperienceAdminPage.tsx`, `src/client/routes/dashboard/CertificatesAdminPage.tsx`, `src/client/routes/dashboard/SocialsAdminPage.tsx`, `src/client/routes/dashboard/MessagesAdminPage.tsx`, `src/client/routes/dashboard/CvAdminPage.tsx`
- Modify: `src/client/router.tsx`
- Test: `tests/client/dashboard-cms.test.tsx`

**Interfaces:**
- Consumes: All `/api/admin/*` endpoints, `POST /api/admin/upload`, `GET /api/cv/data`, `GET /api/cv/pdf`, `MarkdownView`, `DashboardLayout` (Tasks 4, 5, 6, 9, 10).
- Produces: Complete admin CMS for every requested portfolio entity + CV ATS curation/preview dashboard.

- [ ] **Step 1: Write the failing ImageUploadField & CV curation preview test**

```tsx
// @vitest-environment jsdom
// tests/client/dashboard-cms.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ImageUploadField } from "../../src/client/components/dashboard/ImageUploadField";

describe("ImageUploadField", () => {
  it("uploads a file via provided uploader callback and shows preview", async () => {
    const onChange = vi.fn();
    const uploader = vi.fn().mockResolvedValue("/uploads/new-cert.webp");
    render(<ImageUploadField label="Gambar Sertifikat" value="" onChange={onChange} uploader={uploader} />);
    const input = screen.getByLabelText("Gambar Sertifikat");
    fireEvent.change(input, { target: { files: [new File(["abc"], "cert.webp", { type: "image/webp" })] } });
    await waitFor(() => expect(onChange).toHaveBeenCalledWith("/uploads/new-cert.webp"));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx.cmd vitest run tests/client/dashboard-cms.test.tsx`
  - Expected: FAIL with module-not-found.

- [ ] **Step 3: Implement `ImageUploadField.tsx` and all 10 Dashboard CMS pages, wired into `router.tsx`**
  - `ProfilePage.tsx`: edit `fullName`, `shortName`, `headline`, `availabilityText`, `location`, `campus`, `email`, `phone`, `websiteUrl`, `introText`, and portrait via `ImageUploadField`.
  - `BlogAdminPage.tsx`: search/filter table + Markdown editor with side-by-side `MarkdownView` live preview + cover `ImageUploadField` + tags + `draft`/`published` toggle.
  - `CommentsAdminPage.tsx`: list comments grouped with post title, approve/hide toggle, delete.
  - `ProjectsAdminPage.tsx`: CRUD + cover & gallery `ImageUploadField` + Markdown case study + stack tags + `isFeatured` & `showInCv` toggles.
  - `SkillsAdminPage.tsx`: Hard (`logoUrl` upload) & Soft (`faIcon` picker + `note`) CRUD + `showInCv` toggle.
  - `ExperienceAdminPage.tsx`: `work` / `academic` / `nonacademic` CRUD + `showInCv` toggle.
  - `CertificatesAdminPage.tsx`: CRUD with certificate `ImageUploadField` + `showInCv` toggle + reminder note that CV ATS outputs text only.
  - `SocialsAdminPage.tsx`: CRUD with Font Awesome icon picker + active toggle.
  - `MessagesAdminPage.tsx`: Inbox list, unread badge, message viewer, mark read/unread, delete.
  - `CvAdminPage.tsx`: Live text-only ATS preview consuming `/api/cv/data`, quick `showInCv` toggle controls for projects/experiences/certificates/skills, and direct **Download PDF** + **Buka Tab PDF** buttons (`/api/cv/pdf`, `/api/cv/pdf?preview=1`).

- [ ] **Step 4: Run full test suite, typecheck, and production build**
  - Run: `npx.cmd vitest run`
  - Run: `npm.cmd run typecheck`
  - Run: `npm.cmd run build`
  - Expected: All server & client tests PASS, zero TypeScript errors, clean production Vite + server build.

- [ ] **Step 5: Live smoke verification (seed + server + browser check)**
  - Run `npm.cmd run db:seed`, start the production/dev server, and verify live routes (`/`, `/projects`, `/blog`, `/api/cv/pdf`, `/login`, `/dashboard`) in both Dark & Light modes with zero console errors or 404 images.

- [ ] **Step 6: Commit**
  - `git add src/client/components/dashboard/ImageUploadField.tsx src/client/routes/dashboard src/client/router.tsx tests/client/dashboard-cms.test.tsx && git commit -m "feat: complete admin CMS modules and CV ATS curation dashboard"`
