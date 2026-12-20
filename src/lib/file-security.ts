import crypto from "crypto";
import sharp from "sharp";
import { put, del } from "@vercel/blob";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

export type AllowedMimeType = "image/jpeg" | "image/png" | "application/pdf";

const BLOCKED_EXTENSIONS = new Set([
  ".svg",
  ".html",
  ".htm",
  ".js",
  ".mjs",
  ".cjs",
  ".php",
  ".exe",
  ".sh",
  ".bat",
  ".cmd",
  ".zip",
  ".rar",
  ".7z",
  ".tar",
  ".gz",
]);

export function detectMagicMime(buffer: Buffer): AllowedMimeType | null {
  if (buffer.length < 8) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // PDF: %PDF-
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return "application/pdf";
  }

  return null;
}

export interface SanitizedFileResult {
  buffer: Buffer;
  mimeType: AllowedMimeType;
  extension: "jpg" | "png" | "pdf";
  sizeBytes: number;
}

export async function validateAndSanitizeFile(
  file: File,
  options: { allowPdf: boolean }
): Promise<SanitizedFileResult> {
  const originalName = (file.name || "").toLowerCase();
  const extMatch = /\.[a-z0-9]+$/.exec(originalName);
  if (extMatch && BLOCKED_EXTENSIONS.has(extMatch[0])) {
    throw new Error("Jenis berkas ini diblokir demi keamanan sistem.");
  }

  if (file.size === 0) {
    throw new Error("Berkas kosong tidak dapat diunggah.");
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("Ukuran berkas melebihi batas maksimal 2 MB.");
  }

  const rawBuffer = Buffer.from(await file.arrayBuffer());
  const detectedMime = detectMagicMime(rawBuffer);

  if (!detectedMime) {
    throw new Error(
      "Format berkas tidak valid. Hanya JPG, PNG, dan PDF asli yang diperbolehkan."
    );
  }

  if (detectedMime === "application/pdf") {
    if (!options.allowPdf) {
      throw new Error("Berkas ini hanya menerima format gambar JPG atau PNG.");
    }
    return {
      buffer: rawBuffer,
      mimeType: "application/pdf",
      extension: "pdf",
      sizeBytes: rawBuffer.length,
    };
  }

  // Re-encode image with sharp to strip EXIF metadata and hidden payloads
  let sanitized: Buffer;
  let finalMime: AllowedMimeType;
  let extension: "jpg" | "png";

  try {
    const pipeline = sharp(rawBuffer, { failOn: "error" })
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: "inside",
        withoutEnlargement: true,
      });

    if (detectedMime === "image/png") {
      sanitized = await pipeline.png({ compressionLevel: 8 }).toBuffer();
      finalMime = "image/png";
      extension = "png";
    } else {
      sanitized = await pipeline
        .jpeg({ quality: 86, mozjpeg: true })
        .toBuffer();
      finalMime = "image/jpeg";
      extension = "jpg";
    }
  } catch {
    throw new Error(
      "Gambar rusak atau tidak bisa diproses. Unggah gambar JPG/PNG yang bersih."
    );
  }

  if (sanitized.length > MAX_UPLOAD_BYTES) {
    throw new Error("Ukuran berkas setelah pemrosesan melebihi 2 MB.");
  }

  return {
    buffer: sanitized,
    mimeType: finalMime,
    extension,
    sizeBytes: sanitized.length,
  };
}

export async function uploadToVercelBlob(
  folder: "santri-docs" | "announcements" | "cms",
  sanitized: SanitizedFileResult
): Promise<{ url: string; pathname: string }> {
  if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
    throw new Error(
      "BLOB_READ_WRITE_TOKEN belum diatur. Atur token Vercel Blob di .env.local atau Vercel Dashboard."
    );
  }

  const safeName = `${folder}/${crypto.randomUUID()}.${sanitized.extension}`;

  const blob = await put(safeName, sanitized.buffer, {
    access: "public",
    contentType: sanitized.mimeType,
    addRandomSuffix: false,
  });

  return {
    url: blob.url,
    pathname: blob.pathname,
  };
}

export async function deleteBlobSafely(urlOrPathname: string | null | undefined): Promise<void> {
  if (!urlOrPathname || !process.env.BLOB_READ_WRITE_TOKEN?.trim()) return;
  try {
    await del(urlOrPathname);
  } catch (err) {
    console.error("[blob] Gagal menghapus berkas lama:", err);
  }
}

