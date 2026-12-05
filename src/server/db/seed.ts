import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hashPassword } from "better-auth/crypto";
import { createDb, type AppDatabase } from "./client.js";
import {
  account,
  blogPosts,
  certificates,
  experiences,
  profile,
  projects,
  skills,
  socialLinks,
  user,
} from "./schema.js";

export interface SeedOptions {
  adminEmail: string;
  adminPassword: string;
  uploadDir: string;
  seedAssetsDir: string;
}

function copySeedAssets(seedAssetsDir: string, uploadDir: string): void {
  const destDir = path.join(uploadDir, "seed");
  fs.mkdirSync(destDir, { recursive: true });
  if (!fs.existsSync(seedAssetsDir)) return;

  for (const entry of fs.readdirSync(seedAssetsDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    fs.copyFileSync(path.join(seedAssetsDir, entry.name), path.join(destDir, entry.name));
  }
}

function resolveSeedAsset(seedAssetsDir: string, filename: string): string | null {
  const filePath = path.join(seedAssetsDir, filename);
  if (!fs.existsSync(filePath)) return null;
  return fs.statSync(filePath).size > 0 ? `/uploads/seed/${filename}` : null;
}

/** Seeds admin credentials and Ariel's portfolio content idempotently. */
export async function seedDatabase(
  db: AppDatabase,
  opts: SeedOptions
): Promise<{ seeded: boolean }> {
  copySeedAssets(opts.seedAssetsDir, opts.uploadDir);

  const hasUser = db.select({ id: user.id }).from(user).limit(1).all().length > 0;
  const hasProfile = db.select({ id: profile.id }).from(profile).limit(1).all().length > 0;
  if (hasUser || hasProfile) {
    return { seeded: false };
  }

  const passwordHash = await hashPassword(opts.adminPassword);
  const adminId = randomUUID();
  const asset = (filename: string) => resolveSeedAsset(opts.seedAssetsDir, filename);

  db.transaction((tx) => {
    tx.insert(user)
      .values({
        id: adminId,
        name: "Muhamad Ariel Septiadi",
        email: opts.adminEmail,
        emailVerified: true,
      })
      .run();

    tx.insert(account)
      .values({
        id: randomUUID(),
        accountId: adminId,
        providerId: "credential",
        userId: adminId,
        password: passwordHash,
      })
      .run();

    tx.insert(profile)
      .values({
        fullName: "Muhamad Ariel Septiadi",
        shortName: "Ariel Septiadi",
        headline: "Front-End Developer & UI/UX Designer",
        availabilityText: "Open for Full-Time & Kolaborasi Frontend",
        location: "Bandung, Indonesia",
        campus: "Teknik Informatika — Universitas Pasundan",
        email: "arielseptiadi3@gmail.com",
        phone: "",
        websiteUrl: "https://ariel.web.id",
        introText:
          "Mahasiswa Teknik Informatika Universitas Pasundan yang berfokus merancang dan membangun antarmuka web modern, cepat, dan interaktif dengan React, TypeScript, dan Tailwind CSS.",
        portraitUrl: asset("portrait-ariel.webp") ?? "",
      })
      .run();

    tx.insert(projects)
      .values([
        {
          title: "Rajahemat V2",
          slug: "rajahemat-v2",
          category: "Fullstack Web Platform",
          year: "2025",
          summary:
            "Platform layanan Social Media Marketing generasi kedua dengan frontend React + Shadcn UI + TanStack Router/Query dan backend Laravel 12.",
          contentMd: `## Ringkasan Proyek\n\nRajahemat V2 adalah pembaruan menyeluruh platform layanan Social Media Marketing dengan fokus pada kecepatan transaksi, kejelasan status pesanan real-time, dan arsitektur SPA modern.\n\n### Sorotan Teknis\n- **Frontend:** React, Tailwind CSS, Shadcn UI, dan TanStack Router/Query untuk caching state server.\n- **Backend:** REST API Laravel 12 dan MySQL dengan validasi pesanan otomatis.`,
          stackJson: JSON.stringify([
            "React JS",
            "Tailwind CSS",
            "Shadcn UI",
            "TanStack Query",
            "Laravel 12",
            "MySQL",
          ]),
          coverImageUrl: asset("proj-rajahemat-v2.webp"),
          galleryJson: "[]",
          liveUrl: "https://rajahemat.com",
          repoUrl: null,
          isFeatured: true,
          showInCv: true,
          sortOrder: 1,
        },
        {
          title: "Inidoc Health Portal",
          slug: "inidoc",
          category: "Telemedicine & Health Commerce",
          year: "2024",
          summary:
            "Sistem informasi kesehatan digital menggabungkan edukasi medis, profil dokter, simulasi konsultasi resep obat, dan dashboard admin CRUD.",
          contentMd: `## Ringkasan Proyek\n\nInidoc Health Portal menghubungkan pasien dengan informasi medis terverifikasi, direktori dokter, serta alur konsultasi dan pengelolaan resep obat digital.\n\n### Sorotan Teknis\n- Dibangun dengan PHP Native, Bootstrap 5, HTML 5, CSS 3, dan MySQL.\n- Dashboard admin CRUD lengkap untuk artikel kesehatan, jadwal dokter, dan produk farmasi.`,
          stackJson: JSON.stringify(["PHP Native", "Bootstrap 5", "HTML 5", "CSS 3", "MySQL"]),
          coverImageUrl: asset("proj-inidoc.webp"),
          galleryJson: "[]",
          liveUrl: "https://inidoc.ariel.web.id",
          repoUrl: "https://github.com/kiboy19/InidocV2",
          isFeatured: true,
          showInCv: true,
          sortOrder: 2,
        },
        {
          title: "RajahematTracker Web",
          slug: "rajahemattracker-web",
          category: "Batch Analytics SaaS",
          year: "2026",
          summary:
            "Aplikasi analisis dan monitoring jumlah tayangan TikTok massal (1–500 URL) berbasis Laravel 13 REST API + React 19 SPA dengan ekspor PDF lanskap.",
          contentMd: `## Ringkasan Proyek\n\nRajahematTracker Web mempermudah tim kampanye memantau pertumbuhan views ratusan tautan video TikTok secara bersamaan tanpa pengecekan manual.\n\n### Sorotan Teknis\n- **Frontend:** React 19 + TanStack Router + Tailwind CSS.\n- **Backend:** Laravel 13 REST API dengan pemrosesan batch dan generator laporan PDF lanskap.`,
          stackJson: JSON.stringify([
            "React 19",
            "Tailwind CSS",
            "TanStack Router",
            "Laravel 13",
            "MySQL",
          ]),
          coverImageUrl: asset("proj-rajahemattracker-web.webp"),
          galleryJson: "[]",
          liveUrl: null,
          repoUrl: "https://github.com/kiboy19/rajahemattracker",
          isFeatured: true,
          showInCv: true,
          sortOrder: 3,
        },
        {
          title: "RajahematTracker Desktop",
          slug: "rajahemattracker-desktop",
          category: "Windows Analytics App",
          year: "2026",
          summary:
            "Aplikasi desktop Windows untuk snapshot & perbandingan delta views TikTok massal dengan FastAPI, HTMX, SQLite WAL, dan ekspor CSV/PDF.",
          contentMd: `## Ringkasan Proyek\n\nVersi desktop mandiri untuk operasi lokal berkecepatan tinggi dalam mengambil snapshot tayangan TikTok dan menghitung delta pertumbuhan antar-periode.\n\n### Sorotan Teknis\n- Dibangun menggunakan Python, FastAPI, HTMX, SQLite WAL, dan PyWebView.\n- Mendukung ekspor CSV dan PDF siap audit langsung dari perangkat Windows.`,
          stackJson: JSON.stringify(["Python", "FastAPI", "HTMX", "SQLite", "PyWebView"]),
          coverImageUrl: asset("proj-rajahemattracker-desktop.webp"),
          galleryJson: "[]",
          liveUrl: null,
          repoUrl: "https://github.com/kiboy19/rajahemattracker-windows",
          isFeatured: true,
          showInCv: true,
          sortOrder: 4,
        },
        {
          title: "Rajahemat V1",
          slug: "rajahemat-v1",
          category: "Web Platform",
          year: "2024",
          summary:
            "Versi perdana platform SMM Rajahemat yang dibangun sebagai Project Leader & Backend Developer menggunakan Laravel 11 dan Tailwind CSS.",
          contentMd: `## Ringkasan Proyek\n\nIterasi pertama platform SMM Rajahemat yang meletakkan fondasi alur pemesanan layanan, manajemen saldo, dan panel admin.\n\n### Sorotan Teknis\n- Dibangun dengan Laravel 11, Tailwind CSS, dan MySQL.`,
          stackJson: JSON.stringify(["Laravel 11", "Tailwind CSS", "MySQL"]),
          coverImageUrl: asset("proj-rajahemat-v1.webp"),
          galleryJson: "[]",
          liveUrl: "https://rajahematv1.ariel.web.id",
          repoUrl: "https://github.com/kiboy19/rajahemat",
          isFeatured: false,
          showInCv: false,
          sortOrder: 5,
        },
        {
          title: "Game Loot Defense",
          slug: "game-loot-defense",
          category: "Interactive 2D Game",
          year: "2025",
          summary:
            "Proyek game shooter interaktif berbasis Unity dengan peran penuh sebagai Game Artist & Character Designer menggunakan Adobe Illustrator.",
          contentMd: `## Ringkasan Proyek\n\nProyek praktikum pemrograman game berbasis Unity 2D dengan gaya visual vektor yang dirancang khusus dari nol.\n\n### Sorotan Peran\n- Merancang karakter utama, musuh, item loot, dan elemen HUD menggunakan Adobe Illustrator.`,
          stackJson: JSON.stringify(["Unity", "Adobe Illustrator", "Game Art"]),
          coverImageUrl: asset("proj-loot-defense.webp"),
          galleryJson: "[]",
          liveUrl: null,
          repoUrl: null,
          isFeatured: false,
          showInCv: false,
          sortOrder: 6,
        },
      ])
      .run();

    const hardSkillRows = [
      { name: "React JS", category: "Web Dev", file: "tech-reactjs.webp" },
      { name: "Tailwind CSS", category: "Web Dev", file: "tech-tailwindcss.webp" },
      { name: "Shadcn UI", category: "Web Dev", file: "tech-shadcnui.webp" },
      { name: "JavaScript", category: "Web Dev", file: "tech-javascript.webp" },
      { name: "HTML 5", category: "Web Dev", file: "tech-html5.webp" },
      { name: "CSS 3", category: "Web Dev", file: "tech-css3.webp" },
      { name: "Laravel", category: "Web Dev", file: "tech-laravel.webp" },
      { name: "PHP", category: "Web Dev", file: "tech-php.webp" },
      { name: "MySQL", category: "Web Dev", file: "tech-mysql.webp" },
      { name: "Bootstrap 5", category: "Web Dev", file: "tech-bootstrap5.webp" },
      { name: "Figma", category: "Design & Video", file: "tech-figma.webp" },
      { name: "Illustrator", category: "Design & Video", file: "tech-adobeillustrator.webp" },
      { name: "Photoshop", category: "Design & Video", file: "tech-adobephotoshop.webp" },
      { name: "Adobe Animate", category: "Design & Video", file: "tech-adobeanimate.webp" },
      { name: "WordPress", category: "Web Dev", file: "tech-wordpress.webp" },
      { name: "CapCut", category: "Design & Video", file: "tech-capcut.webp" },
    ];

    const softSkillRows = [
      {
        name: "Adaptif",
        faIcon: "fa-solid fa-arrows-spin",
        note: "Cepat menyesuaikan stack & alur tim",
      },
      {
        name: "Kolaboratif",
        faIcon: "fa-solid fa-people-group",
        note: "Sinergi mulus lintas UI/UX & Backend",
      },
      {
        name: "Pemecah Solusi",
        faIcon: "fa-solid fa-lightbulb",
        note: "Analitis saat debugging & arsitektur",
      },
      {
        name: "Disiplin",
        faIcon: "fa-solid fa-clock",
        note: "Konsisten pada kualitas kode & tenggat",
      },
      {
        name: "Komunikatif",
        faIcon: "fa-solid fa-comments",
        note: "Jelas menjelaskan keputusan teknis",
      },
      {
        name: "Pembelajar Cepat",
        faIcon: "fa-solid fa-bolt",
        note: "Cepat menguasai framework & pola baru",
      },
    ];

    tx.insert(skills)
      .values([
        ...hardSkillRows.map((s, idx) => ({
          name: s.name,
          type: "hard" as const,
          category: s.category,
          note: null,
          logoUrl: asset(s.file),
          faIcon: null,
          showInCv: true,
          sortOrder: idx + 1,
        })),
        ...softSkillRows.map((s, idx) => ({
          name: s.name,
          type: "soft" as const,
          category: "Soft Skill",
          note: s.note,
          logoUrl: null,
          faIcon: s.faIcon,
          showInCv: true,
          sortOrder: hardSkillRows.length + idx + 1,
        })),
      ])
      .run();

    tx.insert(experiences)
      .values([
        // Work (3)
        {
          category: "work",
          role: "Frontend Developer",
          organization: "PT. Naru Catur Indonesia",
          location: "Bandung",
          startDate: "Agu 2025",
          endDate: "Sep 2025",
          description:
            "Membangun UI skalabel dengan React JS & TypeScript, komponen reusable (Shadcn UI), alur autentikasi end-to-end (Login, Forgot Password, Email OTP), modul Master Data Pembiayaan, serta Dashboard Pemberkasan dengan TanStack Query & Router.",
          tagsJson: JSON.stringify(["React JS", "TypeScript", "Shadcn UI", "TanStack Query"]),
          showInCv: true,
          sortOrder: 1,
        },
        {
          category: "work",
          role: "Founder",
          organization: "Official Rajahemat SMM",
          location: "Online",
          startDate: "Sep 2018",
          endDate: null,
          description:
            "Membangun dan menumbuhkan bisnis layanan Social Media Marketing lintas platform, memimpin tim operasional, keuangan, strategi pemasaran, hingga pengembangan sistem web internal.",
          tagsJson: JSON.stringify(["Leadership", "Product", "Marketing"]),
          showInCv: true,
          sortOrder: 2,
        },
        {
          category: "work",
          role: "Sosial Media Spesialis",
          organization: "Papuac HD",
          location: "Pangandaran",
          startDate: "Mar 2018",
          endDate: "Feb 2022",
          description:
            "Mengelola kampanye iklan digital berbayar (Facebook, Instagram, YouTube, Twitter) target pasar Eropa & Amerika Utara lengkap dengan A/B testing, funneling, dan optimasi ROAS.",
          tagsJson: JSON.stringify(["Paid Ads", "Analytics", "Funneling"]),
          showInCv: true,
          sortOrder: 3,
        },
        // Academic (1 formal education showInCv: true + 3 academic course projects showInCv: false)
        {
          category: "academic",
          role: "S1 Teknik Informatika",
          organization: "Universitas Pasundan",
          location: "Bandung",
          startDate: "2022",
          endDate: null,
          description:
            "Menempuh studi sarjana Teknik Informatika dengan fokus pada rekayasa perangkat lunak, pengembangan web modern, perancangan antarmuka pengguna, dan sistem basis data.",
          tagsJson: JSON.stringify(["Teknik Informatika", "Software Engineering", "UI/UX"]),
          showInCv: true,
          sortOrder: 1,
        },
        {
          category: "academic",
          role: "Game Artist — Loot Defense",
          organization: "Universitas Pasundan",
          location: "Praktikum Pemrograman Games",
          startDate: "Jan 2025",
          endDate: "Jun 2025",
          description:
            "Merancang karakter, aset visual, dan antarmuka game shooter 2D di Unity menggunakan Adobe Illustrator.",
          tagsJson: JSON.stringify(["Unity", "Adobe Illustrator"]),
          showInCv: false,
          sortOrder: 2,
        },
        {
          category: "academic",
          role: "Project Leader & Backend Developer — Rajahemat V1",
          organization: "Universitas Pasundan",
          location: "Akademik Project",
          startDate: "Sep 2024",
          endDate: "Jan 2025",
          description:
            "Memimpin arsitektur dan implementasi backend Laravel 11 serta antarmuka Tailwind CSS.",
          tagsJson: JSON.stringify(["Laravel 11", "Tailwind CSS"]),
          showInCv: false,
          sortOrder: 3,
        },
        {
          category: "academic",
          role: "Fullstack Developer — Inidoc",
          organization: "Universitas Pasundan",
          location: "Akademik Project",
          startDate: "Sep 2022",
          endDate: "Jan 2023",
          description:
            "Mengembangkan portal telemedicine dan e-commerce kesehatan menggunakan PHP Native & Bootstrap 5.",
          tagsJson: JSON.stringify(["PHP Native", "Bootstrap 5"]),
          showInCv: false,
          sortOrder: 4,
        },
        // Non-academic (3)
        {
          category: "nonacademic",
          role: "Koordinator Hubungan Masyarakat",
          organization: "IT DAY & IT PHORIA 2025 — HMTIF Unpas",
          location: "Bandung",
          startDate: "Feb 2025",
          endDate: "Mei 2025",
          description:
            "Memimpin strategi komunikasi eksternal, media partner, dan koordinasi publikasi acara unggulan informatika.",
          tagsJson: JSON.stringify(["Leadership", "Public Relations"]),
          showInCv: true,
          sortOrder: 1,
        },
        {
          category: "nonacademic",
          role: "Staff Ekonomi Kreatif",
          organization: "Himpunan Mahasiswa Teknik Informatika (HMTIF) Unpas",
          location: "Bandung",
          startDate: "Agu 2024",
          endDate: "Jul 2025",
          description:
            "Mengelola program kewirausahaan mahasiswa, kemitraan vendor, pemasaran digital, dan pelaporan keuangan.",
          tagsJson: JSON.stringify(["Entrepreneurship", "Digital Marketing"]),
          showInCv: true,
          sortOrder: 2,
        },
        {
          category: "nonacademic",
          role: "Anggota Muda",
          organization: "Lembaga Pers Mahasiswa (LPM) Universitas Pasundan",
          location: "Bandung",
          startDate: "Nov 2022",
          endDate: "Agu 2023",
          description: "Editorial konten, publikasi media sosial, dan liputan kegiatan kampus.",
          tagsJson: JSON.stringify(["Editorial", "Media"]),
          showInCv: true,
          sortOrder: 3,
        },
      ])
      .run();

    tx.insert(certificates)
      .values([
        {
          title: "Alibaba Cloud Developer",
          issuer: "Alibaba Cloud",
          issueDate: "Januari 2025",
          credentialId: "ACCD0119700100005260",
          credentialUrl: null,
          imageUrl: asset("cert-alibaba-cloud.webp"),
          showInCv: true,
          sortOrder: 1,
        },
        {
          title: "Koordinator Divisi Humas IT DAY 2025",
          issuer: "HMTIF Universitas Pasundan",
          issueDate: "Mei 2025",
          credentialId: null,
          credentialUrl: null,
          imageUrl: asset("cert-itday-2025.webp"),
          showInCv: true,
          sortOrder: 2,
        },
        {
          title: "Staff Hubungan Masyarakat ITPHORIA 2024",
          issuer: "HMTIF Universitas Pasundan",
          issueDate: "Mei 2024",
          credentialId: null,
          credentialUrl: null,
          imageUrl: asset("cert-itphoria-2024.webp"),
          showInCv: true,
          sortOrder: 3,
        },
        {
          title: "Belajar Dasar HTML",
          issuer: "CODEPOLITAN",
          issueDate: "Februari 2024",
          credentialId: "PXMDO67",
          credentialUrl: "https://www.codepolitan.com/c/PXMDO67",
          imageUrl: asset("cert-codepolitan-html.webp"),
          showInCv: true,
          sortOrder: 4,
        },
        {
          title: "Belajar Dasar CSS",
          issuer: "CODEPOLITAN",
          issueDate: "Februari 2024",
          credentialId: "WA576GA",
          credentialUrl: "https://www.codepolitan.com/c/WA576GA",
          imageUrl: asset("cert-codepolitan-css.webp"),
          showInCv: true,
          sortOrder: 5,
        },
        {
          title: "Latihan Dasar Kepemimpinan Organisasi",
          issuer: "HMTIF Universitas Pasundan",
          issueDate: "Maret 2023",
          credentialId: null,
          credentialUrl: null,
          imageUrl: asset("cert-ldko-unpas.webp"),
          showInCv: true,
          sortOrder: 6,
        },
      ])
      .run();

    tx.insert(socialLinks)
      .values([
        {
          platform: "GitHub",
          url: "https://github.com/kiboy19",
          faIcon: "fa-brands fa-github",
          isActive: true,
          sortOrder: 1,
        },
        {
          platform: "Instagram",
          url: "https://www.instagram.com/ariel.septiadi/",
          faIcon: "fa-brands fa-instagram",
          isActive: true,
          sortOrder: 2,
        },
        {
          platform: "WhatsApp",
          url: "https://wa.me/6283112294774",
          faIcon: "fa-brands fa-whatsapp",
          isActive: true,
          sortOrder: 3,
        },
        {
          platform: "TikTok",
          url: "https://www.tiktok.com/@ariel.septiadi",
          faIcon: "fa-brands fa-tiktok",
          isActive: true,
          sortOrder: 4,
        },
        {
          platform: "Facebook",
          url: "https://www.facebook.com/profile.php?id=61589849639157",
          faIcon: "fa-brands fa-facebook-f",
          isActive: true,
          sortOrder: 5,
        },
        {
          platform: "Email",
          url: "mailto:arielseptiadi3@gmail.com",
          faIcon: "fa-solid fa-envelope",
          isActive: true,
          sortOrder: 6,
        },
      ])
      .run();

    tx.insert(blogPosts)
      .values([
        {
          title: "Merancang Parallax 60fps di React Tanpa Mengorbankan Core Web Vitals",
          slug: "merancang-parallax-60fps-react",
          excerpt:
            "Strategi praktis menggabungkan GSAP ScrollTrigger, GPU transform compositing, dan prefers-reduced-motion pada aplikasi produksi.",
          contentMd: `Animasi scroll yang halus tidak boleh memicu *layout thrashing*. Kuncinya adalah membatasi animasi hanya pada properti komposit GPU (\`transform\` dan \`opacity\`) serta selalu menghormati preferensi aksesibilitas pengguna.\n\n## Pola \`useGSAP\` yang Aman\n\n\`\`\`tsx\nimport { useRef } from "react";\nimport gsap from "gsap";\nimport { useGSAP } from "@gsap/react";\n\nexport function ProjectDeck({ children }: { children: React.ReactNode }) {\n  const container = useRef<HTMLDivElement>(null);\n\n  useGSAP(() => {\n    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;\n    gsap.to(".deck-card", { y: -12, ease: "none", scrollTrigger: { scrub: true } });\n  }, { scope: container });\n\n  return <div ref={container}>{children}</div>;\n}\n\`\`\`\n\nDengan membungkus animasi di dalam scope ref, seluruh instance GSAP otomatis dibersihkan saat komponen unmount.`,
          coverImageUrl: null,
          tagsJson: JSON.stringify(["React", "GSAP", "Performance"]),
          status: "published",
          publishedAt: new Date("2026-11-14T09:00:00Z"),
        },
        {
          title: "Dari Dashboard CMS ke CV ATS-Friendly: Satu Sumber Data untuk Rekruter",
          slug: "dashboard-cms-ke-cv-ats-friendly",
          excerpt:
            "Mengapa struktur teks satu kolom tanpa gambar sertifikat membuat CV otomatis lolos parser ATS lebih konsisten.",
          contentMd: `Banyak kandidat kehilangan peluang wawancara bukan karena kurang pengalaman, melainkan karena CV mereka dirender sebagai tabel multi-kolom atau gambar yang gagal dibaca oleh Applicant Tracking System (ATS).\n\n## Prinsip Satu Sumber Data\n\nAlih-alih menyinkronkan file Word terpisah setiap kali menyelesaikan proyek baru, seluruh data di portofolio cukup diberi penanda \`showInCv\` lalu dirender langsung menjadi PDF vektor satu kolom:\n\n\`\`\`ts\nconst cvItems = {\n  certificates: allCerts.filter((c) => c.showInCv),\n  experiences: allExperiences.filter((e) => e.showInCv),\n  projects: allProjects.filter((p) => p.showInCv),\n};\n\`\`\`\n\nSertifikat pada halaman web tetap tampil dengan galeri gambar dan lightbox, sedangkan di dalam PDF ATS dirender murni sebagai teks terstruktur.`,
          coverImageUrl: null,
          tagsJson: JSON.stringify(["Architecture", "ATS CV", "React PDF"]),
          status: "published",
          publishedAt: new Date("2026-11-02T09:00:00Z"),
        },
        {
          title: "Implementasi Better Auth: Sesi Aman dan Reset Password untuk Dashboard Admin",
          slug: "implementasi-better-auth-sqlite",
          excerpt:
            "Catatan arsitektur menyiapkan autentikasi modern dengan cookie HttpOnly, penguncian registrasi publik, dan alur pemulihan akun.",
          contentMd: `Untuk CMS portofolio pribadi, keamanan terpenting bukan banyaknya fitur peran pengguna, melainkan memastikan hanya pemilik situs yang dapat masuk serta menutup celah registrasi publik.\n\n## Mengunci Endpoint Sign-Up Publik\n\n\`\`\`ts\napp.use("/api/auth/sign-up/*", async (c, next) => {\n  const existing = db.select({ id: user.id }).from(user).limit(1).all();\n  if (existing.length > 0) {\n    return c.json({ error: "Registration disabled" }, 403);\n  }\n  return next();\n});\n\`\`\`\n\nDengan pola ini, kredensial admin di-seed secara idempoten melalui CLI, sementara alur *forgot password* dan *reset password* tetap aktif penuh untuk pemulihan akses.`,
          coverImageUrl: null,
          tagsJson: JSON.stringify(["Auth", "Security", "Better Auth", "SQLite"]),
          status: "published",
          publishedAt: new Date("2026-10-19T09:00:00Z"),
        },
      ])
      .run();
  });

  return { seeded: true };
}

function isDirectCliRun(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  return path.resolve(entry) === path.resolve(fileURLToPath(import.meta.url));
}

if (isDirectCliRun()) {
  if (fs.existsSync(".env") && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(".env");
  }

  const adminEmail = process.env.ADMIN_EMAIL || "arielseptiadi3@gmail.com";
  const adminPassword = process.env.ADMIN_PASSWORD || "ChangeMe123!";
  const uploadDir = process.env.UPLOAD_DIR || "./uploads";
  const seedAssetsDir = path.resolve("seed-assets");

  const { db, sqlite } = createDb();
  try {
    const result = await seedDatabase(db, {
      adminEmail,
      adminPassword,
      uploadDir,
      seedAssetsDir,
    });
    console.log(result.seeded ? "Database seeded successfully." : "Database already seeded; skipped.");
  } finally {
    sqlite.close();
  }
}
