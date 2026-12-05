import fs from "node:fs";
import path from "node:path";

const SEED_ASSETS_DIR = path.resolve(process.cwd(), "seed-assets");

const ASSETS = [
  // Portrait
  { url: "https://ariel.web.id/ariel2.webp", name: "portrait-ariel.webp" },

  // Projects (6)
  { url: "https://ariel.web.id/storage/uploads/d3941265-d832-4ba9-9428-0e6addc8549b.webp", name: "proj-rajahemat-v2.webp" },
  { url: "https://ariel.web.id/storage/uploads/bd4097fe-df1e-4d92-a52d-b7bc30f775fb.webp", name: "proj-inidoc.webp" },
  { url: "https://ariel.web.id/storage/uploads/9f1644db-843e-4535-9b29-ef6fafbe29ce.webp", name: "proj-rajahemattracker-web.webp" },
  { url: "https://ariel.web.id/storage/uploads/51e129bf-d620-4aa6-b800-70734a07d75f.webp", name: "proj-rajahemattracker-desktop.webp" },
  { url: "https://ariel.web.id/storage/uploads/3790bba6-49e1-4949-8796-3386e298b7aa.webp", name: "proj-rajahemat-v1.webp" },
  { url: "https://ariel.web.id/storage/uploads/3c11086f-3106-4462-99ae-d3b29984372a.webp", name: "proj-loot-defense.webp" },

  // Certificates (6)
  { url: "https://ariel.web.id/storage/uploads/44931370-1381-47a8-8717-9afb81d5af6f.webp", name: "cert-alibaba-cloud.webp" },
  { url: "https://ariel.web.id/storage/uploads/56221996-46b0-418b-9ace-724b30b70d86.webp", name: "cert-itday-2025.webp" },
  { url: "https://ariel.web.id/storage/uploads/8b8fb0de-e759-4c54-bc05-1420acedb7e5.webp", name: "cert-itphoria-2024.webp" },
  { url: "https://ariel.web.id/storage/uploads/c5d2a2bc-8137-4084-b0bb-c87789d24486.webp", name: "cert-codepolitan-html.webp" },
  { url: "https://ariel.web.id/storage/uploads/3d7af432-0b3e-43c1-b5b3-a1389fa5673f.webp", name: "cert-codepolitan-css.webp" },
  { url: "https://ariel.web.id/storage/uploads/af7ca0ed-9e6e-45b6-a30d-60aed06aeda8.webp", name: "cert-ldko-unpas.webp" },

  // Tech Logos (16)
  { url: "https://ariel.web.id/storage/uploads/reactjs.webp", name: "tech-reactjs.webp" },
  { url: "https://ariel.web.id/storage/uploads/tailwindcss.webp", name: "tech-tailwindcss.webp" },
  { url: "https://ariel.web.id/storage/uploads/shadcnui.webp", name: "tech-shadcnui.webp" },
  { url: "https://ariel.web.id/storage/uploads/javascript.webp", name: "tech-javascript.webp" },
  { url: "https://ariel.web.id/storage/uploads/html5.webp", name: "tech-html5.webp" },
  { url: "https://ariel.web.id/storage/uploads/css3.webp", name: "tech-css3.webp" },
  { url: "https://ariel.web.id/storage/uploads/php.webp", name: "tech-php.webp" },
  { url: "https://ariel.web.id/storage/uploads/mysql.webp", name: "tech-mysql.webp" },
  { url: "https://ariel.web.id/storage/uploads/bootstrap5.webp", name: "tech-bootstrap5.webp" },
  { url: "https://ariel.web.id/storage/uploads/figma.webp", name: "tech-figma.webp" },
  { url: "https://ariel.web.id/storage/uploads/adobeillustrator.webp", name: "tech-adobeillustrator.webp" },
  { url: "https://ariel.web.id/storage/uploads/adobephotoshop.webp", name: "tech-adobephotoshop.webp" },
  { url: "https://ariel.web.id/storage/uploads/adobeanimate.webp", name: "tech-adobeanimate.webp" },
  { url: "https://ariel.web.id/storage/uploads/wordpress.webp", name: "tech-wordpress.webp" },
  { url: "https://ariel.web.id/storage/uploads/capcut.webp", name: "tech-capcut.webp" },
  {
    url: "https://cdn.brandfetch.io/laravel.com/fallback/lettermark/theme/dark/h/256/w/256/icon?c=1bfwsmEH20zzEfSNTed",
    name: "tech-laravel.png",
    detectExt: true,
  },
];

function detectImageExtension(buf, contentType) {
  if (buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
    return ".webp";
  }
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return ".png";
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return ".jpg";
  }
  const head = buf.subarray(0, 256).toString("utf8").trimStart();
  if (head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"))) {
    return ".svg";
  }
  if (contentType?.includes("webp")) return ".webp";
  if (contentType?.includes("png")) return ".png";
  if (contentType?.includes("jpeg") || contentType?.includes("jpg")) return ".jpg";
  if (contentType?.includes("svg")) return ".svg";
  return null;
}

async function main() {
  fs.mkdirSync(SEED_ASSETS_DIR, { recursive: true });

  let downloaded = 0;
  const failures = [];
  for (const asset of ASSETS) {
    try {
      const res = await fetch(asset.url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; PortfolioSeedFetcher/1.0)" },
      });
      if (!res.ok) {
        throw new Error(`${res.status} ${res.statusText}`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length === 0) {
        throw new Error("Empty response body");
      }

      const detectedExt = detectImageExtension(buf, res.headers.get("content-type"));
      if (!detectedExt) {
        throw new Error(`Not a recognized image (content-type: ${res.headers.get("content-type")})`);
      }

      let filename = asset.name;
      if (asset.detectExt) {
        const base = path.basename(asset.name, path.extname(asset.name));
        filename = `${base}${detectedExt}`;
      }

      const dest = path.join(SEED_ASSETS_DIR, filename);
      fs.writeFileSync(dest, buf);
      downloaded += 1;
      console.log(`[${downloaded}/${ASSETS.length}] OK ${filename} (${buf.length} bytes, ${detectedExt})`);
    } catch (err) {
      failures.push({ asset, error: err.message });
      console.error(`[FAIL] ${asset.name} <- ${asset.url}: ${err.message}`);
    }
  }

  console.log(`Fetched ${downloaded}/${ASSETS.length} seed assets into ${SEED_ASSETS_DIR}`);
  if (failures.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
