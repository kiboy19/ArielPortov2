# Design Specification — Personal Portfolio v2 (Muhamad Ariel Septiadi)

**Date:** 2026-12-05  
**Status:** Ready for User Approval (Builder Check Completed)  
**Target Owner:** Muhamad Ariel Septiadi — Front-End Developer & UI/UX Designer (Bandung, Indonesia)

---

## 1. Intent & Why

Build a modern, interactive, recruiter-ready personal portfolio and self-hosted CMS for **Muhamad Ariel Septiadi** (programming, web development, and frontend engineering).

- **Primary Goal:** Impress recruiters and hiring managers visiting the site so they want to interview and hire Ariel—both by showcasing frontend craft directly through the interface/animations and by making his projects, experience, skills, certificates, blog posts, and an always up-to-date **ATS-friendly CV PDF** effortlessly accessible.
- **Secondary Goal:** Provide a secure, single-owner admin dashboard (powered by **Better Auth**) to manage all portfolio content, moderate guest blog comments, read contact inquiries, curate which items appear in the auto-generated CV, and monitor first-party visit analytics.

### Goals, Non-Goals & Anti-Goals
- **Goals:**
  - Distinctive **Tactile Bento OS (Blue Cobalt)** aesthetic with **Dark Mode as default** and full **Light Mode** toggle.
  - Smooth, purposeful animations (GSAP + ScrollTrigger sticky stacking project deck, cursor spotlight Bento tiles, macOS-style magnifying skill dock, parallax depth) that strictly respect `prefers-reduced-motion: reduce`.
  - Complete CRUD CMS for Profile/Introduce, Blog Posts, Projects, Skills (Hard & Soft), Experiences (Work, Academic, Non-Academic), Certificates (with images), and Social Media links.
  - Dedicated public pages for `/projects`, `/projects/:slug`, `/blog` (with search), and `/blog/:slug` (with guest comments).
  - One-click **Auto-Generate ATS-Friendly CV PDF** directly downloadable from the landing page and previewable/curatable from the dashboard, rendering certificates as **plain text only (no images)**.
  - First-party visit analytics dashboard without third-party tracking cookies.
- **Non-Goals:**
  - Multi-user / multi-tenant portfolio platform (no public user registration).
  - Real-time chat, newsletter email campaigns, or social login (OAuth) unless added in a future phase.
  - Rich media CDN/cloud object storage dependency required for local/VPS launch (local filesystem uploads suffice for v1, with clean storage abstraction only where needed).
- **Anti-Goals (Failure Conditions):**
  - Generic "AI slop" UI with placeholder boxes, broken 404 images, or jarring/laggy animations on mobile.
  - An ATS CV PDF containing images, multi-column tables, or rasterized text that breaks ATS parsers, or an uncurated 5-page CV dump.
  - Unprotected admin mutations, open signup endpoints, stored XSS in blog Markdown or guest comments, or spam-flooded comment/contact forms.

---

## 2. Constraints

- **Required Stack (User Decided):**
  - Frontend: **React.js** + **Tailwind CSS** + **Font Awesome** icons.
  - Authentication: **Better Auth** (Login + Reset Password).
  - Visual Theme: **Tactile Bento OS** with **Blue Cobalt** accent, **Dark Mode default**, and **Light Mode** toggle.
  - ATS CV Rule: Public direct download on landing page + dashboard curation toggle (`showInCv`), and **certificates must render as text only (no images)** inside the CV PDF.
- **Repository State:** Fresh workspace (`e:\Project\portfoliov2`) with no existing production code.
- **Existing Assets & Self-Hosting *(Architect's Call)*:** Live inspection of `https://ariel.web.id` confirmed working assets (portrait `ariel2.webp`, 6 project screenshots, 6 certificate images, 16 tech logos) and identified older `/storage/uploads/*.webp` files that return HTTP 404. Because Portfolio v2 will replace `ariel.web.id`, **seeded media must be self-hosted locally** (downloaded once into committed `seed-assets/` and copied into `uploads/seed/` by `db:seed`, referenced via relative `/uploads/seed/...` URLs) rather than hotlinking `https://ariel.web.id/...` or external CDNs—preventing 404s on cutover. Broken legacy URLs must not be seeded.

---

## 3. Architecture Approaches Considered

Three concrete React + Tailwind + Font Awesome + Better Auth architectures were evaluated:

1. **Approach A — Next.js (App Router) Full-Stack + Drizzle ORM + PostgreSQL**
   - *How:* Single Next.js App Router codebase with SSR for landing/blog/project SEO, Better Auth in `/api/auth/[...all]`, Drizzle + Postgres, and `@react-pdf/renderer` in `/api/cv`.
   - *Trade-offs:* Best out-of-the-box SSR SEO and social link previews, but requires strict Server/Client component boundaries around GSAP DOM animations and requires an external Postgres instance.
2. **Approach B — React (Vite + TanStack Router & TanStack Query) + Hono API + Drizzle ORM + SQLite *(User Selected)***
   - *How:* Single TypeScript repository with `src/client` (React 19 + Vite + TanStack Router + TanStack Query + Tailwind CSS v4 + Font Awesome 6 + GSAP), `src/server` (Hono on Node.js serving Better Auth, REST API, local image uploads, analytics ingestion, `@react-pdf/renderer` ATS CV PDF endpoint, and in production the built SPA static assets), and `src/shared` (shared Zod validation schemas & TypeScript types). Database uses **SQLite (`better-sqlite3` in WAL mode) via Drizzle ORM**.
   - *Trade-offs:* Fast Vite dev loop, zero Server/Client boundary friction for GSAP animations, matches the owner's existing familiarity with Vite + TanStack Router/Query + Hono, and deploys trivially as a single Node.js process with zero external database dependency. Trade-off: SPA client-side rendering has weaker crawler/OpenGraph previews than SSR (mitigated slightly by Hono injecting basic OG `<meta>` tags for `/blog/:slug` and `/projects/:slug` if desired, left as a small progressive enhancement).
3. **Approach C — React Router v7 (Framework Mode) Full-Stack + Drizzle + PostgreSQL**
   - *How:* Vite-based SSR full-stack framework with Better Auth in route loaders/actions.
   - *Trade-offs:* Combines Vite and SSR, but production integration patterns and ecosystem maturity lag behind Approaches A and B.

**Selected Approach:** **Approach B (Vite + React + TanStack Router & Query + Hono + Better Auth + Drizzle ORM + SQLite)**.

---

## 4. Visual Design System (Tactile Bento OS — Blue Cobalt)

Reference prototype approved by user: `.superpowers/brainstorm/visual-concepts-v2/concept-5-tactile-bento.html`.

### Color Tokens
| Token | Dark Mode (Default) | Light Mode | Usage |
|---|---|---|---|
| `--bg` | `#09090B` | `#F3F4F6` | Page background |
| `--surface` | `#121216` | `#FFFFFF` | Bento tiles, cards, panels |
| `--surface-2` | `#1A1A21` | `#E9ECF1` | Secondary controls, icon tiles, tags |
| `--border` | `rgba(255,255,255,0.10)` | `rgba(15,23,42,0.10)` | Hairline borders |
| `--text` | `#FAFAFA` | `#0F172A` | Primary headings & body |
| `--muted` | `#A1A1AA` | `#52525B` | Secondary descriptions & metadata |
| `--accent` | `#3B82F6` | `#2563EB` | Primary buttons, active tabs, highlights |
| `--accent-text` | `#60A5FA` | `#1D4ED8` | Accent text/icons on surface (WCAG AA+ contrast) |
| `--accent-ink` | `#FFFFFF` | `#FFFFFF` | Text on `--accent` buttons |
| `--spot` | `rgba(59,130,246,0.16)` | `rgba(37,99,235,0.10)` | Pointer spotlight radial glow |

- **Theme Persistence:** Stored in `localStorage` (`theme`: `'dark' | 'light'`), defaulting to `'dark'` when unset. A tiny inline `<script>` in `index.html` sets `data-theme` before React mounts to eliminate theme flash (FOUC).

### Typography & Icons
- **Display / Headings:** `Bricolage Grotesque` (weights 500–800).
- **Body / UI:** `Inter` (weights 400–700).
- **Code Blocks (Blog):** `JetBrains Mono` (weights 400–500).
- **Icons:** **Font Awesome 6 Free** (`@fortawesome/react-fontawesome`, solid, regular, and brand packs). No emoji icons.

### Motion Choreography (GSAP 3 + ScrollTrigger + `@gsap/react`)
1. **Bento Hero Spotlight & Quick Project Switcher:** Pointer-tracked CSS variable spotlight (`--mx`, `--my`) on `.tile` surfaces without triggering React re-renders; interactive next/prev switcher cycling featured project screenshots inside the hero.
2. **Sticky Stacking Project Deck:** Featured projects on landing page use CSS `position: sticky` with GSAP ScrollTrigger scaling prior cards gently (`scale: 0.94`, `opacity: 0.65`) as subsequent cards scroll over them (gracefully stacks linearly on mobile `< 920px`).
3. **macOS-Style Magnifying Skill Dock:** Hard skill logo icons scale smoothly based on horizontal pointer distance with spring return on mouseleave (disabled on touch devices / reduced motion).
4. **Certificate Lightbox & Modal Transitions:** Smooth scale/fade lightbox when clicking certificate thumbnails.
5. **Accessibility Floor:** All GSAP/parallax/spotlight effects must check `window.matchMedia('(prefers-reduced-motion: reduce)')` and degrade cleanly to static layout; visible focus rings on all interactive elements; minimum 44×44px touch targets on mobile.

---

## 5. Information Architecture & Routes

### Public Routes
| Route | Purpose |
|---|---|
| `/` | Landing Page: Floating Pill Navbar (Dark/Light toggle + Rekrut CTA), Tactile Bento Hero (Introduce, Portrait, Quick Project Switcher, Auto ATS CV Download/Preview card, Social Media Dock), Sticky Stacking Featured Projects Deck (+ link to `/projects`), Magnifying Hard Skill Dock + Soft Skills Grid, Tabbed Experience (`Pekerjaan`, `Akademik`, `Non-Akademik`), Certificate Gallery with real images & lightbox zoom, Latest Blog Posts snippet (up to 3 published posts + link to `/blog`), Contact Form. |
| `/projects` | Dedicated Projects Archive: Search input + tech/category filter + responsive grid of all projects. |
| `/projects/:slug` | Dedicated Project Detail Page: Cover image, metadata (category, year, tech stack), live demo & repository links, rendered Markdown case study, optional image gallery, back-to-projects navigation. |
| `/blog` | Dedicated Blog Page: Search bar (matches title, excerpt, content, tags), tag/category filter pills, list of published posts with reading time & comment count. |
| `/blog/:slug` | Dedicated Blog Post Detail Page: Cover image, publish date, reading time, tags, sanitized Markdown content with syntax-highlighted code blocks, and **Guest Comments** section (list of approved comments + guest comment submission form). |

### Auth & Protected Dashboard Routes
| Route | Purpose |
|---|---|
| `/login` | Better Auth email + password login form + "Lupa password?" link. |
| `/forgot-password` | Request password reset link via Better Auth. |
| `/reset-password` | Set new password using token from reset email link. |
| `/dashboard` | Protected shell (redirects unauthenticated users to `/login`): Overview KPIs & **Visit Analytics** (total views, unique visitors, 30-day trend chart, top pages/posts/projects, referrers, device split, unread contact count, pending/recent comments). |
| `/dashboard/profile` | Manage owner Profile & Introduce text, headline, availability status, location, email, portrait image upload (feeds Landing Page & ATS CV). |
| `/dashboard/projects` | Full CRUD for Projects (cover & gallery upload, Markdown case study, stack tags, live/repo URLs, `featured` toggle, `showInCv` toggle, sort order). |
| `/dashboard/blog` | Full CRUD + Search for Blog Posts (Markdown editor + live preview, cover upload, tags, `draft`/`published` status). |
| `/dashboard/comments` | Guest comment moderation queue (view by post, approve/hide toggle, delete). |
| `/dashboard/skills` | Full CRUD for Hard Skills (with logo upload) and Soft Skills (with Font Awesome icon selector & short note), plus `showInCv` toggle. |
| `/dashboard/experience` | Full CRUD for Experiences categorized into `work`, `academic`, and `nonacademic`, plus `showInCv` toggle. |
| `/dashboard/certificates` | Full CRUD for Certificates (title, issuer, date, credential ID, verification URL, **certificate image upload**, `showInCv` toggle). |
| `/dashboard/socials` | Full CRUD for Social Media links (label, URL, Font Awesome icon class, active toggle, sort order). |
| `/dashboard/messages` | Contact form inbox (unread badge, read message detail, mark read/unread, delete). |
| `/dashboard/cv` | Live ATS CV preview showing exact items currently enabled (`showInCv = true`), quick toggles to curate items so CV stays 1–2 pages, and Download PDF button. |

---

## 6. Data Model (Drizzle ORM + SQLite)

*(Architect's Call: SQLite via `better-sqlite3` with WAL mode & foreign keys enabled; Better Auth manages its own `user`, `session`, `account`, `verification` tables via Drizzle adapter.)*

### Domain Tables
1. **`profile`** (single row, `id = 1`)
   - `fullName`, `shortName`, `headline`, `availabilityText`, `location`, `campus`, `email`, `phone`, `websiteUrl`, `introText` (powers both Landing Page Bento Hero and ATS CV Ringkasan Profesional), `portraitUrl` (single hero/avatar portrait, matching the approved Tactile Bento OS layout without unused second-portrait fields), `updatedAt`.
   - *(Architect's Call: Removed separate `aboutPortraitUrl`/`aboutText` so there are no unused CMS fields or unrequested landing sections; `introText` is the single source of truth for Hero and CV summary.)*
2. **`blog_posts`**
   - `id`, `title`, `slug` (unique), `excerpt`, `contentMd`, `coverImageUrl`, `tagsJson` (string array), `status` (`'draft' | 'published'`), `publishedAt`, `createdAt`, `updatedAt`.
3. **`blog_comments`**
   - `id`, `postId` (FK → `blog_posts.id` ON DELETE CASCADE), `guestName`, `guestEmail` (optional, never exposed publicly), `content`, `status` (`'approved' | 'hidden'`), `createdAt`.
   - *(Architect's Call: Default status `'approved'` with server-side honeypot + rate limiting so legitimate readers see their comment immediately, while admin can hide/delete any comment from `/dashboard/comments`. Alternatively configurable to `'pending'` if desired—currently `'approved'` with anti-spam is the simplest high-engagement default.)*
4. **`projects`**
   - `id`, `title`, `slug` (unique), `category`, `year`, `summary`, `contentMd`, `stackJson` (string array), `coverImageUrl`, `galleryJson` (string array), `liveUrl`, `repoUrl`, `isFeatured` (bool), `showInCv` (bool), `sortOrder`, `createdAt`, `updatedAt`.
5. **`skills`**
   - `id`, `name`, `type` (`'hard' | 'soft'`), `category` (e.g. `'Web Dev'`, `'Design & Video'`, `'Soft Skill'`), `note` (short text for soft skills), `logoUrl` (uploaded image for hard skills), `faIcon` (Font Awesome class for soft skills), `showInCv` (bool), `sortOrder`, `createdAt`.
6. **`experiences`**
   - `id`, `category` (`'work' | 'academic' | 'nonacademic'`), `role`, `organization`, `location`, `startDate`, `endDate` (nullable → displays `"Sekarang"`), `description`, `tagsJson`, `showInCv` (bool), `sortOrder`, `createdAt`.
   - *(Architect's Call on Education vs. Academic Course Projects: Formal university education—e.g. `S1 Teknik Informatika`, `Universitas Pasundan`, `2022 — Sekarang`—is stored as a `category = 'academic'` row with `showInCv = true`. Academic course projects that already exist in `projects` are seeded in `category = 'academic'` with `showInCv = false` by default so the landing page displays all academic history while the ATS CV `PENDIDIKAN & AKADEMIK` section stays concise without duplicating `PROJECT PILIHAN`.)*
7. **`certificates`**
   - `id`, `title`, `issuer`, `issueDate`, `credentialId`, `credentialUrl`, `imageUrl`, `showInCv` (bool), `sortOrder`, `createdAt`.
8. **`social_links`**
   - `id`, `platform`, `url`, `faIcon`, `isActive` (bool), `sortOrder`, `createdAt`.
9. **`contact_messages`**
   - `id`, `senderName`, `senderEmail`, `subject`, `message`, `isRead` (bool), `createdAt`.
10. **`page_views`** (First-Party Analytics)
    - `id`, `path`, `resourceType` (`'home' | 'blog_list' | 'blog_post' | 'project_list' | 'project_detail'`), `resourceSlug` (nullable), `visitorHash` (SHA-256 of IP + User-Agent + daily rotating server secret — no raw IP stored), `referrerHost`, `deviceType` (`'desktop' | 'mobile' | 'tablet'`), `createdAt`.

---

## 7. Key System Flows & Security Boundaries

### 7.1 Authentication (Better Auth — Single-Owner Admin)
- Configured with `emailAndPassword: { enabled: true, requireEmailVerification: false }` and `sendResetPassword` hook.
- **Public Registration Disabled:** Disable public `/api/auth/sign-up/email` (via Better Auth `disableSignUp` / middleware guard returning `403` once an admin user exists) so no external visitor can create an admin account.
- **Admin Seeding:** CLI seed script (`npm run db:seed`) creates the initial owner account from `ADMIN_EMAIL` / `ADMIN_PASSWORD` environment variables (idempotent) and seeds Ariel's verified initial data.
- **Password Reset Email:** Uses `SMTP_*` (Nodemailer) or `RESEND_API_KEY` when configured; in local development without email credentials, logs the reset URL clearly in the server console so the flow is fully testable locally.
- **Route Protection:** Every `/api/admin/*` route validates the Better Auth session via Hono middleware (`auth.api.getSession({ headers })`) and returns `401 Unauthorized` if missing.

### 7.2 Auto-Generate ATS-Friendly CV PDF (`/api/cv/pdf`)
- **Public Endpoint:** `GET /api/cv/pdf` returns `Content-Type: application/pdf` with `Content-Disposition: attachment; filename="CV-Muhamad-Ariel-Septiadi.pdf"` (or `inline` when `?preview=1`).
- **Data Assembly:** Queries `profile`, `skills` (`showInCv = true`), `experiences` (`showInCv = true`, grouped clearly into Work, Academic/Education, Organizational/Non-Academic), `projects` (`showInCv = true`), `certificates` (`showInCv = true`), and active `social_links`.
- **Strict ATS Format Rules:**
  - Rendered using **`@react-pdf/renderer`** directly on the Hono server (real vector text PDF, 100% copy-pasteable & ATS-parseable, zero headless browser dependency).
  - Clean single-column A4 page, standard Helvetica font, crisp section headings (`RINGKASAN PROFESIONAL`, `KEAHLIAN`, `PENGALAMAN KERJA`, `PENDIDIKAN & AKADEMIK`, `PROJECT PILIHAN`, `PENGALAMAN ORGANISASI`, `SERTIFIKAT`).
  - **Certificates render as text only** (`Title — Issuer (Date) • Credential ID`) — **never embed certificate images or profile photos** inside the ATS PDF.

### 7.3 Guest Comments & Contact Anti-Spam
- Both `POST /api/blog/:slug/comments` and `POST /api/contact` enforce:
  - Zod schema validation (length limits, valid email format where provided).
  - Hidden honeypot field (`website_hp`) — silently rejects bots if non-empty.
  - In-memory sliding-window rate limiter per IP (e.g., max 5 submissions / 10 minutes).
  - Markdown rendering on public pages sanitizes HTML strictly (no raw `<script>` / event-handler HTML injection).

### 7.4 First-Party Visit Analytics
- Client router fires a lightweight non-blocking `POST /api/analytics/track` (using `navigator.sendBeacon` or `fetch` with `keepalive: true`) on public route transitions only (never on `/dashboard*` or `/login*`).
- Server ignores known bot user agents (`bot|crawl|spider|headless`), hashes IP + UA + daily salt for privacy-preserving unique visitor counts, and aggregates queries for the dashboard (`/api/admin/analytics?range=7d|30d|90d`).

### 7.5 Image Uploads (`POST /api/admin/upload`)
- Authenticated admin-only multipart upload.
- Validates actual file MIME/magic bytes against allowlist (`image/webp`, `image/png`, `image/jpeg`), enforces max size **5 MB**, generates UUID filename, stores under `./uploads/` (configurable via `UPLOAD_DIR`), and serves statically at `/uploads/:filename` with `X-Content-Type-Options: nosniff` and long cache headers.

---

## 8. Project Structure (Single-Repo TypeScript)

*(Architect's Call: Single root `package.json` with clean `src/client`, `src/server`, `src/shared` boundaries — minimal tooling overhead, shared Zod schemas/types without monorepo link headaches.)*

```text
portfoliov2/
├── index.html                  # Theme anti-FOUC script + Google Fonts + Vite entry
├── package.json                # Unified scripts: dev, build, start, db:push, db:seed, test
├── vite.config.ts              # React + Tailwind v4 + proxy (/api, /uploads -> Hono)
├── drizzle.config.ts
├── uploads/                    # Local uploaded & seeded media (gitignored except .gitkeep)
├── seed-assets/                # Verified local copies of working ariel.web.id assets for db:seed
├── data/                       # SQLite DB file (gitignored)
└── src/
    ├── shared/                 # Zod schemas & shared DTO types
    ├── server/
    │   ├── index.ts            # Hono app entry (API + uploads + prod SPA static serving)
    │   ├── db/                 # Drizzle schema, SQLite client, seed script
    │   ├── auth/               # Better Auth setup, email sender, admin guard middleware
    │   ├── routes/             # public.ts, admin.ts, analytics.ts, upload.ts, cv.ts
    │   └── pdf/                # @react-pdf/renderer ATS CV document component
    └── client/
        ├── main.tsx            # TanStack Query + TanStack Router providers
        ├── styles/             # Tailwind v4 + Tactile Bento OS Blue Cobalt CSS tokens
        ├── lib/                # API client, Better Auth client, theme hook, FA icons
        ├── components/         # Public Bento/Deck/Dock/Lightbox + Dashboard reusable UI
        └── routes/             # Public pages + Auth pages + Protected /dashboard/* pages
```

---

## 9. Left to the Builder

The implementation planner/builder may decide these details without further consultation:
- Exact chart library for the dashboard analytics trend chart (e.g., lightweight SVG chart or `recharts`).
- Exact Markdown renderer + syntax highlighter packages (e.g., `react-markdown` + `rehype-sanitize` + `rehype-highlight` or `shiki`).
- Exact TanStack Router setup (code-based vs file-based route tree) and Drizzle migration workflow (`drizzle-kit push` / `generate`).
- Exact UI layout polish inside `/dashboard/*` CRUD tables and forms, provided they follow the same Blue Cobalt Dark/Light design tokens, Font Awesome icons, and accessibility standards.
- Adding `.superpowers/` to `.gitignore` before committing project code.
