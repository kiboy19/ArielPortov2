import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Hono } from "hono";
import type { AuthVariables } from "../middleware/auth.js";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

interface DetectedImage {
  ext: "png" | "jpg" | "webp" | "ico";
  mimeType: "image/png" | "image/jpeg" | "image/webp" | "image/x-icon";
}

function detectImageType(bytes: Uint8Array): DetectedImage | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ext: "png", mimeType: "image/png" };
  }

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: "jpg", mimeType: "image/jpeg" };
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: "webp", mimeType: "image/webp" };
  }

  if (
    bytes.length >= 22 &&
    bytes[0] === 0x00 &&
    bytes[1] === 0x00 &&
    bytes[2] === 0x01 &&
    bytes[3] === 0x00 &&
    (bytes[4] !== 0x00 || bytes[5] !== 0x00)
  ) {
    return { ext: "ico", mimeType: "image/x-icon" };
  }

  return null;
}

type SafePathResult =
  | { ok: true; filePath: string; contentType: string }
  | { ok: false; status: 400 | 404 };

export async function resolveSafeUploadPath(
  uploadDir: string,
  reqPath: string
): Promise<SafePathResult> {
  if (!reqPath.startsWith("/uploads/")) {
    return { ok: false, status: 404 };
  }

  const rawSubpath = reqPath.slice("/uploads/".length);
  if (!rawSubpath) {
    return { ok: false, status: 404 };
  }
  if (rawSubpath.includes("\\") || /%5c/i.test(rawSubpath) || rawSubpath.includes("\0")) {
    return { ok: false, status: 400 };
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(rawSubpath);
  } catch {
    return { ok: false, status: 400 };
  }

  if (decoded.includes("\\") || decoded.includes("\0")) {
    return { ok: false, status: 400 };
  }

  const segments = decoded.split("/");
  if (
    segments.some(
      (seg) =>
        seg === "" || seg === "." || seg === ".." || seg.startsWith(".") || seg.includes(":")
    )
  ) {
    return { ok: false, status: 400 };
  }

  const resolvedRoot = path.resolve(uploadDir);
  const targetPath = path.resolve(resolvedRoot, ...segments);
  const rel = path.relative(resolvedRoot, targetPath);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
    return { ok: false, status: 400 };
  }

  let stat: fs.Stats;
  try {
    stat = await fs.promises.stat(targetPath);
  } catch {
    return { ok: false, status: 404 };
  }
  if (!stat.isFile()) {
    return { ok: false, status: 404 };
  }

  const realRoot = await fs.promises.realpath(resolvedRoot);
  const realTarget = await fs.promises.realpath(targetPath);
  const realRel = path.relative(realRoot, realTarget);
  if (!realRel || realRel.startsWith("..") || path.isAbsolute(realRel)) {
    return { ok: false, status: 400 };
  }

  const contentType = MIME_BY_EXT[path.extname(realTarget).toLowerCase()];
  if (!contentType) {
    return { ok: false, status: 404 };
  }

  return { ok: true, filePath: realTarget, contentType };
}

/** Creates authenticated multipart image upload route mounted under /api/admin. */
export function createUploadAdminRoutes(uploadDir: string) {
  const app = new Hono<{ Variables: AuthVariables }>();

  app.post("/upload", async (c) => {
    const rawContentLength = c.req.header("content-length");
    if (rawContentLength) {
      const declaredLength = Number(rawContentLength);
      if (Number.isFinite(declaredLength) && declaredLength > MAX_UPLOAD_BYTES + 64 * 1024) {
        return c.json({ error: "File exceeds 5 MB limit" }, 413);
      }
    }

    let formData: FormData;
    try {
      formData = await c.req.formData();
    } catch {
      return c.json({ error: "Expected multipart/form-data body" }, 400);
    }

    const file = formData.get("file");
    if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
      return c.json({ error: "Missing image file" }, 400);
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return c.json({ error: "File exceeds 5 MB limit" }, 413);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.byteLength > MAX_UPLOAD_BYTES) {
      return c.json({ error: "File exceeds 5 MB limit" }, 413);
    }

    const detected = detectImageType(bytes);
    if (!detected) {
      return c.json(
        { error: "Unsupported or invalid image file. Allowed: PNG, JPEG, WebP, ICO" },
        400
      );
    }

    await fs.promises.mkdir(uploadDir, { recursive: true });
    const filename = `${randomUUID()}.${detected.ext}`;
    await fs.promises.writeFile(path.join(uploadDir, filename), bytes);

    return c.json(
      {
        url: `/uploads/${filename}`,
        mimeType: detected.mimeType,
        size: bytes.byteLength,
      },
      201
    );
  });

  return app;
}

/** Creates hardened static upload serving route mounted under /uploads. */
export function createUploadPublicRoutes(uploadDir: string) {
  const app = new Hono();

  app.get("/*", async (c) => {
    const resolved = await resolveSafeUploadPath(uploadDir, c.req.path);
    if (!resolved.ok) {
      return c.json(
        { error: resolved.status === 400 ? "Invalid upload path" : "File not found" },
        resolved.status
      );
    }

    const buffer = await fs.promises.readFile(resolved.filePath);
    const bytes = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": resolved.contentType,
        "Content-Length": String(bytes.byteLength),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  });

  return app;
}
