# Portfolio v2 — Tactile Bento OS & Personal CMS

Aplikasi **Portfolio & Personal CMS Full-Stack** milik **Muhamad Ariel Septiadi** (`https://ariel.web.id`) yang mengusung estetika **Tactile Bento OS (Blue Cobalt)** dengan dukungan **Dark Mode (default)** dan **Light Mode**, dilengkapi **Dashboard CMS 11 Modul**, **Rich Text Editor (TipTap v3)**, **First-Party Visit Analytics**, **Auto ATS CV PDF Generator**, **Dynamic Favicon**, serta **Server-Side SEO Injection**.

---

## Daftar Isi

1. [Fitur Utama](#1-fitur-utama)
2. [Tech Stack](#2-tech-stack)
3. [Struktur Direktori](#3-struktur-direktori)
4. [Rute Aplikasi & Endpoint API](#4-rute-aplikasi--endpoint-api)
5. [Prasyarat & Instalasi Lokal (Development)](#5-prasyarat--instalasi-lokal-development)
6. [Konfigurasi Environment Variables (`.env`)](#6-konfigurasi-environment-variables-env)
7. [Daftar NPM Scripts](#7-daftar-npm-scripts)
8. [Panduan Deploy ke VPS Server Ubuntu (22.04 / 24.04 LTS)](#8-panduan-deploy-ke-vps-server-ubuntu-2204--2404-lts)
9. [Panduan Deploy ke cPanel Shared Hosting (Node.js App)](#9-panduan-deploy-ke-cpanel-shared-hosting-nodejs-app)
10. [Testing & Verifikasi](#10-testing--verifikasi)
11. [Troubleshooting Umum](#11-troubleshooting-umum)

---

## 1. Fitur Utama

### Halaman Publik
- **Tactile Bento OS Landing Page (`/`)**: Bento Hero dengan quick-preview project interaktif, **Project Deck** berbasis GSAP `ScrollTrigger` (ramah `prefers-reduced-motion`), **Skill Dock** (Hard & Soft Skills), **Experience Timeline** (Work, Academic, Non-Academic), **Certificate Gallery**, **Blog Preview**, dan **Formulir Kontak**.
- **Arsip & Detail Project (`/projects`, `/projects/:slug`)**: Pencarian real-time, filter kategori, studi kasus rich-text, tech stack, tautan demo/repo, dan galeri gambar dengan lightbox aksesibel (keyboard `Esc` / panah).
- **Blog & Komentar Tamu (`/blog`, `/blog/:slug`)**: Pencarian ter-debounce, filter tag, estimasi waktu baca, rendering konten rich-text/Markdown dengan syntax highlighting, dan komentar tamu tervalidasi dengan **honeypot anti-spam** serta **rate limiter** (5 request / 10 menit).
- **Dark & Light Mode Adaptif**: Default Dark Mode (`#09090B` / Blue Cobalt `#3B82F6`) dengan toggle instan ke Light Mode (`#F3F4F6` / `#2563EB`) tanpa FOUC (disimpan di `localStorage`).

### Dashboard CMS Terproteksi (`/dashboard/*`)
- **Single-Owner Authentication (Better Auth)**: Login email/password dengan cookie `HttpOnly`, lupa/reset password via SMTP atau Resend, dan **Single-Owner Signup Lockout berlapis** (diblokir di middleware Hono maupun `databaseHooks` Better Auth dengan `403` begitu akun admin aktif).
- **11 Modul CMS Terintegrasi**:
  1. **Analitik Kunjungan (`/dashboard`)**: KPI total kunjungan, pengunjung unik (IP di-hash dengan salt harian), grafik tren 7/30/90 hari, halaman terpopuler, referrer, dan distribusi perangkat.
  2. **Profil & Dynamic Favicon (`/dashboard/profile`)**: Kelola biodata, foto profil, dan **Favicon Website** (`.ico`, `.png`, `.webp`, `.jpg`) lengkap dengan pratinjau tab browser langsung.
  3. **Kelola Project (`/dashboard/projects`)**: CRUD studi kasus, galeri, tech stack, unggulan, dan toggle tampil di CV ATS.
  4. **Kelola Blog (`/dashboard/blog`)**: CRUD artikel draft/published, tag, cover, dan editor WYSIWYG.
  5. **Moderasi Komentar (`/dashboard/comments`)**: Lihat email tamu (privat untuk admin), approve/sembunyikan, atau hapus komentar.
  6. **Kelola Skills (`/dashboard/skills`)**: Hard skill (logo/ikon) & soft skill, dengan kontrol tampil di CV.
  7. **Kelola Pengalaman (`/dashboard/experience`)**: Pengalaman kerja, akademik, dan organisasi/non-akademik.
  8. **Kelola Sertifikat (`/dashboard/certificates`)**: Galeri sertifikat publik + metadata teks otomatis untuk CV ATS.
  9. **Media Sosial (`/dashboard/socials`)**: Tautan sosial & kontak (`http(s)`, `mailto:`, `tel:`) dengan pemilih ikon Font Awesome 6 Free.
  10. **Pesan Masuk (`/dashboard/messages`)**: Inbox pesan dari formulir kontak, status belum dibaca, dan tautan balas cepat.
  11. **Kurasi & Export CV ATS (`/dashboard/cv`)**: Pratinjau live dan unduh PDF **ATS-Friendly murni berbasis teks** (`GET /api/cv/pdf`) — sertifikat dirender sebagai daftar teks terstruktur tanpa gambar agar 100% terbaca parser ATS.

### Rich Text Editor (TipTap v3) dengan 100% Public Parity
- Tersedia di **Kelola Project** dan **Kelola Blog** dengan toolbar lengkap: Undo/Redo, Paragraf, Heading (`H1`–`H3`), Bold, Italic, Underline, Strikethrough, Inline Code, Clear Formatting, **Warna Teks & Stabilo/Highlight** (preset + color picker), Perataan Teks (Kiri/Tengah/Kanan/Justify), Bullet/Ordered/Checklist (`TaskList`), Blockquote, Code Block, Horizontal Rule, Link, **Upload/URL Gambar Inline**, dan **Tabel 3×3** dengan kontrol baris/kolom.
- Tab **Editor | Pratinjau Publik** memakai komponen `<MarkdownView />` dan CSS `.markdown-prose` yang identik dengan halaman publik, kompatibel mundur dengan Markdown lama, serta disanitasi ketat (`rehype-raw` → filter whitelist CSS aman → `rehype-sanitize` → `rehype-highlight`) untuk mencegah XSS dan CSS injection.

### SEO Best Practice & Performa
- **Server-Side HTML `<head>` Injection**: Setiap rute publik langsung menerima `<title>`, `<meta name="description">`, `<link rel="canonical">`, **Open Graph (`og:*`)**, **Twitter Card**, `<link rel="icon">`, dan **JSON-LD Schema.org** (`Person` + `WebSite`, `CollectionPage`, `CreativeWork`, `Blog`, `BlogPosting`) dari server sehingga preview tautan di WhatsApp, LinkedIn, X, Discord, dan Googlebot akurat tanpa bergantung pada JS.
- **Dynamic `/robots.txt`, `/sitemap.xml`, & `/favicon.ico`**: Otomatis mengikuti data terbaru di SQLite (draft blog tidak pernah masuk sitemap).
- **Noindex & HTTP 404 Proper**: Halaman private (`/dashboard/*`, `/login`, `/forgot-password`, `/reset-password`) bertanda `noindex, nofollow`; rute tak dikenal atau draft mengembalikan HTTP **404** asli (bukan *Soft 404*).
- **Dashboard Code-Splitting**: Seluruh modul `/dashboard/*` dan editor TipTap di-lazy-load (`React.lazy` + `Suspense`) sehingga bundle JS pengunjung publik jauh lebih ringan (~35% lebih kecil).

---

## 2. Tech Stack

| Lapisan | Teknologi |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, TanStack Router, TanStack Query |
| **Animasi & Ikon** | GSAP + `@gsap/react` (`ScrollTrigger`), Font Awesome Free (`@fortawesome/*`) |
| **Rich Text & Markdown** | TipTap v3 (`@tiptap/*`), `marked`, `react-markdown`, `rehype-raw`, `rehype-sanitize`, `rehype-highlight` |
| **Backend** | Hono (`@hono/node-server`), Node.js ESM (`>= 20.12`), Zod v4 |
| **Database & ORM** | SQLite (`better-sqlite3`, mode WAL + Foreign Keys), Drizzle ORM & Drizzle Kit |
| **Autentikasi & Email** | Better Auth (`@better-auth/drizzle-adapter`), Nodemailer (SMTP) / Resend REST API |
| **CV PDF Generator** | `@react-pdf/renderer` (server-side text-only ATS PDF) |
| **Testing** | Vitest 5, Testing Library (`@testing-library/react`, `jsdom`) |

---

## 3. Struktur Direktori

```text
portfoliov2/
├── index.html                        # Entry HTML SPA + anti-FOUC theme script & favicon links
├── vite.config.ts                    # Konfigurasi Vite + dev proxy (/api, /uploads, /robots.txt, /sitemap.xml, /favicon.ico)
├── drizzle.config.ts                 # Konfigurasi Drizzle Kit (SQLite)
├── tsconfig.json                     # TypeScript config client + tests
├── tsconfig.server.json              # TypeScript build config server -> dist/
├── .env.example                      # Template environment variables
├── seed-assets/                      # Aset gambar bawaan untuk proses db:seed
├── data/                             # Lokasi default file SQLite (portfolio.db) — gitignored
├── uploads/                          # Lokasi default hasil upload gambar & favicon — gitignored
├── src/
│   ├── shared/
│   │   └── schemas.ts                # Validasi Zod bersama (client & server)
│   ├── server/
│   │   ├── index.ts                  # Entry server Node.js + attachSpaRoutes (static + SEO HTML injection)
│   │   ├── app.ts                    # Factory aplikasi Hono (CORS, Better Auth, semua route)
│   │   ├── auth/
│   │   │   ├── index.ts              # Konfigurasi Better Auth + single-owner lockout hook
│   │   │   └── email.ts              # Pengirim email SMTP (Nodemailer) / Resend / dev console
│   │   ├── db/
│   │   │   ├── schema.ts             # Definisi tabel Drizzle ORM (Auth + Portfolio + Analytics)
│   │   │   ├── client.ts             # Inisialisasi SQLite WAL + initSchema + auto-migration kolom baru
│   │   │   └── seed.ts               # Seed idempoten akun admin & konten awal portofolio
│   │   ├── middleware/
│   │   │   ├── auth.ts               # Guard sesi admin & blokir signup publik (403)
│   │   │   └── rate-limit.ts         # Sliding-window rate limiter (komentar & kontak)
│   │   ├── pdf/
│   │   │   └── AtsCvDocument.tsx     # Dokumen PDF ATS berbasis teks murni
│   │   └── routes/
│   │       ├── public.ts             # Public portfolio, projects, blog, comments, contact API
│   │       ├── admin.ts              # Authenticated CRUD seluruh modul CMS
│   │       ├── upload.ts             # Upload gambar aman (magic-bytes PNG/JPEG/WebP/ICO) & serving /uploads
│   │       ├── analytics.ts          # Tracking kunjungan first-party & agregasi dashboard
│   │       ├── cv.ts                 # GET /api/cv/data & GET /api/cv/pdf
│   │       └── seo.ts                # /robots.txt, /sitemap.xml, /favicon.ico, & HTML meta injector
│   └── client/
│       ├── main.tsx & App.tsx        # Bootstrap React + QueryClient + ThemeProvider + Router
│       ├── router.tsx                # TanStack Router (rute publik + lazy-loaded dashboard/auth)
│       ├── lib/                      # api.ts, auth-client.ts, icons.tsx, rich-text.ts, seo.ts, theme.tsx
│       ├── styles/                   # tokens.css (Dark/Light tokens + .markdown-prose + TipTap styles)
│       ├── components/               # Navbar, Footer, MarkdownView, AtsCvModal, landing/*, dashboard/*
│       └── routes/                   # Halaman publik & 11 halaman dashboard/*
└── tests/
    ├── server/                       # Unit & integration test DB, Auth, API, Upload, Analytics, CV, SEO/Favicon
    └── client/                       # Test UI landing, blog/projects, auth, CMS, RichTextEditor, tema/navigasi
```

---

## 4. Rute Aplikasi & Endpoint API

### Rute Halaman Frontend
- **Publik (Terindeks SEO)**: `/`, `/projects`, `/projects/:slug`, `/blog`, `/blog/:slug`
- **Autentikasi (`noindex`)**: `/login`, `/forgot-password`, `/reset-password`
- **Dashboard Admin (`noindex`, wajib sesi)**: `/dashboard`, `/dashboard/profile`, `/dashboard/projects`, `/dashboard/blog`, `/dashboard/comments`, `/dashboard/skills`, `/dashboard/experience`, `/dashboard/certificates`, `/dashboard/socials`, `/dashboard/messages`, `/dashboard/cv`

### Endpoint Backend Utama
- **SEO & Media**: `GET /robots.txt`, `GET /sitemap.xml`, `GET /favicon.ico`, `GET /uploads/*`
- **Public API**: `GET /api/portfolio`, `GET /api/projects`, `GET /api/projects/:slug`, `GET /api/blog`, `GET /api/blog/:slug`, `POST /api/blog/:slug/comments`, `POST /api/contact`, `POST /api/analytics/track`, `GET /api/cv/data`, `GET /api/cv/pdf` (`?preview=1` untuk inline preview)
- **Auth API**: `/api/auth/*` (sign-in, sign-out, session, request-password-reset, reset-password; endpoint sign-up diblokir `403` setelah admin tersedia)
- **Admin API (`/api/admin/*`)**: `GET /api/admin/me`, `GET/PUT /api/admin/profile`, CRUD `/api/admin/{projects,blog,skills,experiences,certificates,socials}`, `GET/PATCH/DELETE /api/admin/{comments,messages}`, `POST /api/admin/upload`, `GET /api/admin/analytics/overview`

---

## 5. Prasyarat & Instalasi Lokal (Development)

### Prasyarat
- **Node.js `>= 20.12`** (disarankan **Node.js 22 LTS** atau **24 LTS**, karena server menggunakan `process.loadEnvFile` bawaan Node.js dan native addon `better-sqlite3`).
- **npm `>= 10`**.
- Di Linux/macOS/Windows untuk build native `better-sqlite3` (jika prebuild tidak tersedia): Python 3 & C/C++ build tools.

### Langkah Menjalankan Secara Lokal

```bash
# 1. Clone repositori
git clone <url-repositori-anda> portfoliov2
cd portfoliov2

# 2. Instal dependensi
npm install

# 3. Salin file konfigurasi environment
cp .env.example .env
# (Di Windows PowerShell: Copy-Item .env.example .env)
```

Edit file `.env`, minimal isi `BETTER_AUTH_SECRET` (string acak 32+ karakter), `ADMIN_EMAIL`, dan `ADMIN_PASSWORD`.

```bash
# 4. Seed database SQLite awal & akun admin (aman dijalankan berulang / idempoten)
npm run db:seed

# 5. Jalankan server development (API di :3001 & Vite web di :5173)
npm run dev
```

Buka di browser:
- Website Publik: `http://localhost:5173`
- Login Dashboard: `http://localhost:5173/login`

> **Catatan Windows PowerShell**: Jika muncul error *ExecutionPolicy* saat menjalankan `npm` atau `npx`, gunakan `npm.cmd` dan `npx.cmd` (mis. `npm.cmd run dev`).

---

## 6. Konfigurasi Environment Variables (`.env`)

| Variabel | Wajib | Default | Keterangan |
|---|---|---|---|
| `NODE_ENV` | Produksi | `development` | Set ke `production` saat deploy agar proteksi secret & mode produksi aktif. |
| `PORT` | Tidak | `3001` | Port HTTP server Hono Node.js. |
| `DATABASE_URL` | Tidak | `./data/portfolio.db` | Path file database SQLite. Folder induk dibuat otomatis. |
| `UPLOAD_DIR` | Tidak | `./uploads` | Direktori penyimpanan gambar & favicon yang diunggah dari dashboard. |
| `BETTER_AUTH_SECRET` | **Wajib (Prod)** | *(dev fallback)* | Kunci kriptografi sesi Better Auth (minimal 32 karakter acak). Wajib diisi di produksi. |
| `BETTER_AUTH_URL` | **Wajib (Prod)** | `http://localhost:3001` | URL origin publik backend/aplikasi, mis. `https://ariel.web.id`. |
| `CLIENT_URL` | Disarankan | `http://localhost:5173` | URL origin frontend untuk CORS & fallback origin SEO (`https://ariel.web.id` di produksi). |
| `ADMIN_EMAIL` | Saat `db:seed` | `arielseptiadi3@gmail.com` | Email akun pemilik tunggal yang dibuat saat `npm run db:seed`. |
| `ADMIN_PASSWORD` | Saat `db:seed` | `ChangeMe123!` | Password awal akun admin saat seeding (segera ganti dengan password kuat!). |
| `SMTP_HOST` | Opsional | — | Host server SMTP (mis. `smtp.gmail.com` atau SMTP hosting) untuk reset password & notifikasi kontak. |
| `SMTP_PORT` | Opsional | `587` | Port SMTP (`465` otomatis menggunakan TLS/SSL `secure: true`, `587` STARTTLS). |
| `SMTP_USER` | Opsional | — | Username/email autentikasi SMTP. |
| `SMTP_PASS` | Opsional | — | Password / App Password SMTP. |
| `SMTP_FROM` | Opsional | `SMTP_USER` | Alamat pengirim email, mis. `"Ariel Portfolio <noreply@ariel.web.id>"`. |
| `RESEND_API_KEY` | Opsional | — | Alternatif email via Resend API jika `SMTP_HOST` tidak diisi. Jika keduanya kosong, email dicetak ke console log (dev). |

---

## 7. Daftar NPM Scripts

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan API Hono (`--watch`, port `3001`) dan Vite dev server (port `5173`) secara paralel. |
| `npm run build` | Build frontend produksi ke `dist/client/` (Vite) dan kompilasi TypeScript backend ke `dist/server/` + `dist/shared/`. |
| `npm run start` | Menjalankan server produksi tunggal (`node dist/server/index.js`) yang melayani API, `/uploads`, SEO routes, dan SPA `dist/client/`. |
| `npm run db:seed` | Membuat tabel SQLite (jika belum ada), menyalin `seed-assets/`, dan mengisi akun admin + data portofolio awal secara idempoten. |
| `npm run db:push` | Sinkronisasi skema Drizzle ke database via `drizzle-kit push`. |
| `npm run typecheck` | Memeriksa tipe TypeScript client (`tsconfig.json`) dan server (`tsconfig.server.json`). |
| `npm test` | Menjalankan seluruh suite automated test Vitest (`vitest run`). |

---

## 8. Panduan Deploy ke VPS Server Ubuntu (22.04 / 24.04 LTS)

Arsitektur produksi sangat sederhana dan ringan karena **satu proses Node.js (`dist/server/index.js`)** sudah melayani REST API, Better Auth, SQLite, static SPA `dist/client/`, `/uploads/*`, `/robots.txt`, `/sitemap.xml`, dan `/favicon.ico` di belakang **Nginx Reverse Proxy + SSL Let's Encrypt**.

### Langkah 1 — Siapkan Server & Dependensi Sistem

Login ke VPS via SSH (`ssh user@ip-vps`), lalu instal dependensi build untuk `better-sqlite3`, **Node.js 22 LTS**, **PM2**, **Nginx**, dan **Certbot**:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git build-essential python3 sqlite3 nginx certbot python3-certbot-nginx

# Instal Node.js 22 LTS (NodeSource)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# Verifikasi versi Node.js (>= 20.12) dan npm
node -v
npm -v

# Instal PM2 secara global untuk process manager
sudo npm install -g pm2
```

### Langkah 2 — Clone, Konfigurasi `.env`, Build, & Seed

```bash
# Buat direktori aplikasi
sudo mkdir -p /var/www/portfolio
sudo chown -R $USER:$USER /var/www/portfolio
cd /var/www/portfolio

# Clone repositori
git clone <url-repositori-anda> .

# Instal dependensi
npm ci

# Buat file .env produksi
cp .env.example .env
nano .env
```

Isi `.env` produksi (ganti `ariel.web.id` dengan domain Anda; buat secret acak dengan `openssl rand -hex 32`):

```env
NODE_ENV=production
PORT=3001
DATABASE_URL=/var/www/portfolio/data/portfolio.db
UPLOAD_DIR=/var/www/portfolio/uploads

BETTER_AUTH_SECRET=<hasil-openssl-rand-hex-32>
BETTER_AUTH_URL=https://ariel.web.id
CLIENT_URL=https://ariel.web.id

ADMIN_EMAIL=admin@ariel.web.id
ADMIN_PASSWORD=<password-admin-kuat>

# Konfigurasi email produksi (isi SMTP atau RESEND_API_KEY)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=email-anda@gmail.com
SMTP_PASS=<app-password>
SMTP_FROM="Portfolio Admin <noreply@ariel.web.id>"
```

Amankan izin file `.env`, lalu build dan seed database awal:

```bash
chmod 600 .env

# Build frontend (dist/client) & backend (dist/server)
npm run build

# Seed database awal & akun admin (aman dijalankan sekali; akan dilewati jika sudah ada data)
npm run db:seed
```

### Langkah 3 — Jalankan dengan PM2 (Auto-Restart & Auto-Start saat Reboot)

Buat file `ecosystem.config.cjs` di `/var/www/portfolio`:

```js
module.exports = {
  apps: [
    {
      name: "portfolio-v2",
      script: "dist/server/index.js",
      cwd: "/var/www/portfolio",
      instances: 1, // Wajib 1 instance karena SQLite single-writer + in-memory rate limiter
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
```

Jalankan & aktifkan startup otomatis:

```bash
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
# Jalankan perintah `sudo env PATH=...` yang ditampilkan oleh pm2 startup

# Verifikasi server aktif dan SPA terpasang
pm2 logs portfolio-v2 --lines 20
curl -I http://127.0.0.1:3001/robots.txt
```

> Pastikan log menampilkan: `[server] Listening on http://localhost:3001 (spa=enabled)`.

### Langkah 4 — Konfigurasi Nginx Reverse Proxy

Buat konfigurasi virtual host Nginx:

```bash
sudo nano /etc/nginx/sites-available/portfolio
```

Tempel konfigurasi berikut (ganti `ariel.web.id` sesuai domain Anda):

```nginx
server {
    listen 80;
    server_name ariel.web.id www.ariel.web.id;

    # Izinkan upload gambar & favicon hingga 5 MB (+ overhead multipart)
    client_max_body_size 10M;

    # Kompresi Gzip untuk HTML/JS/CSS/JSON/XML
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml image/svg+xml;
    gzip_min_length 1024;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 60s;
    }
}
```

Aktifkan site, uji konfigurasi, dan reload Nginx:

```bash
sudo ln -s /etc/nginx/sites-available/portfolio /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### Langkah 5 — Aktifkan Firewall (UFW) & SSL HTTPS (Let's Encrypt)

Pastikan DNS A Record domain sudah mengarah ke IP VPS, lalu jalankan:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable

# Terbitkan & pasang sertifikat SSL gratis otomatis
sudo certbot --nginx -d ariel.web.id -d www.ariel.web.id --redirect
```

Uji auto-renewal SSL: `sudo certbot renew --dry-run`.

### Langkah 6 — Verifikasi, Update & Backup di VPS

- **Verifikasi Pasca-Deploy**:
  - Cek `https://ariel.web.id/robots.txt`, `https://ariel.web.id/sitemap.xml`, dan `https://ariel.web.id/favicon.ico`.
  - Login di `https://ariel.web.id/login`, buka **Kelola Profil**, pastikan kolom **Website URL** terisi `https://ariel.web.id`, dan unggah **Favicon Website** sesuai keinginan.
- **Cara Update Kode**:
  ```bash
  cd /var/www/portfolio
  git pull origin master
  npm ci
  npm run build
  pm2 restart portfolio-v2
  ```
- **Backup Berkala (SQLite WAL-Safe + Uploads)**:
  Jangan menyalin `portfolio.db` mentah saat server aktif tanpa `.backup` karena SQLite memakai mode WAL. Gunakan perintah aman berikut (bisa dipasang di `crontab`):
  ```bash
  mkdir -p /var/backups/portfolio
  sqlite3 /var/www/portfolio/data/portfolio.db ".backup '/var/backups/portfolio/portfolio-$(date +%F).db'"
  tar -czf /var/backups/portfolio/uploads-$(date +%F).tar.gz -C /var/www/portfolio uploads
  ```

---

## 9. Panduan Deploy ke cPanel Shared Hosting (Node.js App)

> **Prasyarat Penting Shared Hosting**:
> 1. Paket cPanel Anda **wajib** memiliki menu **Setup Node.js App** (CloudLinux Phusion Passenger) dengan dukungan **Node.js 20 atau 22** (minimal `>= 20.12`). Shared hosting PHP-only tanpa Node.js tidak dapat menjalankan backend Hono & SQLite.
> 2. Pastikan cPanel menyediakan akses **Terminal** atau **SSH** (sangat dibutuhkan untuk menjalankan seed awal dan verifikasi native module `better-sqlite3`).

### Langkah 1 — Build Project di Komputer Lokal

Shared hosting sering memiliki batas RAM/CPU rendah sehingga proses `vite build` mudah kehabisan memori. Sebaiknya lakukan build di komputer lokal terlebih dahulu:

```bash
npm install
npm run build
```

Pastikan folder `dist/client/` dan `dist/server/` sudah terbentuk.

### Langkah 2 — Buat Entry Point Khusus Phusion Passenger (`cpanel-entry.cjs`)

Pada cPanel (Phusion Passenger), aplikasi dijalankan melalui `node-loader.js` berbasis CommonJS sehingga `process.argv[1]` bukan `dist/server/index.js`. Buat file **`cpanel-entry.cjs`** di root direktori aplikasi dengan isi berikut:

```js
// cpanel-entry.cjs — Entry point Phusion Passenger untuk cPanel Node.js Selector
const fs = require("node:fs");
const path = require("node:path");

async function boot() {
  const rootDir = __dirname;
  const envPath = path.join(rootDir, ".env");
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envPath);
  }

  const [{ serve }, { createApp }, { createDb }, { attachSpaRoutes }] = await Promise.all([
    import("@hono/node-server"),
    import("./dist/server/app.js"),
    import("./dist/server/db/client.js"),
    import("./dist/server/index.js"),
  ]);

  const nodeEnv = process.env.NODE_ENV || "production";
  const parsedPort = Number(process.env.PORT);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3001;
  const authSecret = process.env.BETTER_AUTH_SECRET;
  if (!authSecret) {
    throw new Error("BETTER_AUTH_SECRET wajib diisi di Environment Variables cPanel atau file .env");
  }

  const baseURL = process.env.BETTER_AUTH_URL || `http://localhost:${port}`;
  const clientURL = process.env.CLIENT_URL || baseURL;
  const uploadDir = path.resolve(rootDir, process.env.UPLOAD_DIR || "./uploads");
  const dbPath = path.resolve(rootDir, process.env.DATABASE_URL || "./data/portfolio.db");

  const { db, sqlite } = createDb(dbPath);
  const app = createApp({
    db,
    sqlite,
    env: { baseURL, authSecret, uploadDir, clientURL, nodeEnv },
  });

  attachSpaRoutes(app, {
    clientDir: path.join(rootDir, "dist", "client"),
    nodeEnv,
    db,
    siteOrigin: clientURL,
  });

  serve({ fetch: app.fetch, port }, (info) => {
    console.info(`[cpanel] Portfolio v2 running on port ${info.port}`);
  });
}

boot().catch((err) => {
  console.error("[cpanel] Failed to start server:", err);
  process.exit(1);
});
```

### Langkah 3 — Upload File ke cPanel

Buat folder aplikasi di luar `public_html`, misalnya `/home/<username>/portfolio-app` (menggunakan **File Manager** atau SFTP). Upload **hanya** file/folder berikut (jangan upload `node_modules/` dari Windows karena `better-sqlite3` adalah binary native Linux):

- `dist/` (hasil `npm run build`: `dist/client`, `dist/server`, `dist/shared`)
- `seed-assets/`
- `cpanel-entry.cjs`
- `package.json`
- `package-lock.json`
- `.env` (dengan konfigurasi produksi; lihat contoh di bawah)

Contoh isi `.env` di `/home/<username>/portfolio-app/.env`:

```env
NODE_ENV=production
DATABASE_URL=./data/portfolio.db
UPLOAD_DIR=./uploads

BETTER_AUTH_SECRET=<string-acak-minimal-32-karakter>
BETTER_AUTH_URL=https://domain-anda.com
CLIENT_URL=https://domain-anda.com

ADMIN_EMAIL=admin@domain-anda.com
ADMIN_PASSWORD=<password-admin-kuat>

SMTP_HOST=mail.domain-anda.com
SMTP_PORT=465
SMTP_USER=noreply@domain-anda.com
SMTP_PASS=<password-email-cpanel>
SMTP_FROM="Portfolio Admin <noreply@domain-anda.com>"
```

### Langkah 4 — Konfigurasi di Menu **Setup Node.js App** cPanel

1. Buka cPanel → **Software** → **Setup Node.js App** → klik **Create Application**.
2. Isi pengaturan berikut:
   - **Node.js version**: pilih **22.x** (atau minimal **20.12+**).
   - **Application mode**: `Production`
   - **Application root**: `portfolio-app`
   - **Application URL**: pilih domain Anda (biarkan path kosong agar berjalan di root `/`).
   - **Application startup file**: `cpanel-entry.cjs`
   - **Environment variables** (opsional jika sudah memakai `.env`, atau tambahkan `NODE_ENV=production` dan `BETTER_AUTH_SECRET` di sini).
3. Klik **Create**, lalu klik tombol **Stop App** sementara.
4. Klik tombol **Run NPM Install** pada halaman aplikasi tersebut agar cPanel memasang `node_modules` khusus Linux (termasuk prebuild/compile `better-sqlite3`).

### Langkah 5 — Jalankan Database Seed Awal via Terminal cPanel

1. Salin perintah aktivasi virtual environment Node.js yang ditampilkan di bagian atas halaman **Setup Node.js App**, contoh:
   ```bash
   source /home/<username>/nodevenv/portfolio-app/22/bin/activate && cd /home/<username>/portfolio-app
   ```
2. Buka menu **Terminal** di cPanel (atau login via SSH), tempel perintah di atas, lalu jalankan seed memakai file hasil kompilasi (tidak perlu `tsx`):
   ```bash
   node dist/server/db/seed.js
   ```
   Pastikan folder `data/portfolio.db` dan `uploads/seed/` berhasil dibuat.

### Langkah 6 — Start Aplikasi & Aktifkan SSL (AutoSSL)

1. Kembali ke **Setup Node.js App** → klik **Start App** (atau **Restart**).
2. Buka **SSL/TLS Status** di cPanel dan pastikan **AutoSSL** aktif untuk domain Anda agar HTTPS berjalan penuh (cookie sesi Better Auth dan canonical SEO membutuhkan HTTPS di produksi).
3. Uji dengan membuka:
   - `https://domain-anda.com`
   - `https://domain-anda.com/login`
   - `https://domain-anda.com/robots.txt`, `/sitemap.xml`, dan `/favicon.ico`

### Catatan Khusus Shared Hosting cPanel
- **Batas Upload & `.htaccess`**: Passenger otomatis menulis blok konfigurasi di `public_html/.htaccess`. Jangan hapus blok `DO NOT REMOVE. CLOUDLINUX PASSENGER CONFIGURATION` tersebut.
- **Native Module `better-sqlite3`**: Jika `Run NPM Install` gagal membangun `better-sqlite3` karena server shared hosting membatasi compiler C++ (`g++`), pastikan Anda memilih versi Node.js LTS (20 atau 22) yang memiliki prebuilt binary `better-sqlite3` di `prebuild-install`. Jika tetap diblokir provider, gunakan **VPS Ubuntu** (Bagian 8).
- **Backup**: Unduh berkala folder `/home/<username>/portfolio-app/data/` dan `uploads/` melalui cPanel Backup Wizard atau File Manager (sebaiknya Stop App sesaat sebelum mengunduh `portfolio.db` agar file WAL bersih).

---

## 10. Testing & Verifikasi

Project ini dilengkapi **12 file test (104 automated tests)** yang mencakup unit & integration test server (DB, Auth lockout, CRUD API, upload magic-bytes, rate limiter, analytics, ATS CV PDF text-only, SEO & dynamic favicon) serta client (Landing Bento OS, GSAP, Blog/Projects, RichTextEditor + public parity + XSS filter, dan seluruh modul Dashboard CMS).

```bash
# Jalankan semua test
npm test

# Periksa TypeScript client & server
npm run typecheck

# Build produksi lengkap
npm run build
```

---

## 11. Troubleshooting Umum

- **Error `connect ECONNREFUSED 127.0.0.1:3001` saat `npm run dev`**:
  Pastikan tidak ada proses lama di port `3001` dan file `.env` valid. Server backend otomatis berjalan bersama Vite melalui `npm run dev`.
- **Login berhasil tapi kembali ke `/login` di produksi**:
  Pastikan `BETTER_AUTH_URL` dan `CLIENT_URL` di `.env` persis sama dengan URL domain HTTPS (tanpa trailing slash), dan Nginx mengirim header `X-Forwarded-Proto $scheme`.
- **Error `413 Request Entity Too Large` saat upload gambar/favicon**:
  Tambahkan `client_max_body_size 10M;` pada konfigurasi Nginx Anda (batas aplikasi adalah 5 MB per gambar).
- **Favicon baru belum langsung berubah di tab browser setelah disimpan**:
  Server mengirim header `Cache-Control: public, max-age=300` untuk `/favicon.ico` dan dashboard memperbarui `<link rel="icon">` secara real-time. Jika browser masih menampilkan cache lama, lakukan hard refresh (`Ctrl + Shift + R`).
- **Error `better-sqlite3` mismatch versi Node.js setelah upgrade Node**:
  Jalankan `npm rebuild better-sqlite3` di direktori aplikasi lalu restart PM2 / cPanel Node.js App.
