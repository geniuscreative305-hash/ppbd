import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import {
  registrationDocuments,
  registrations,
  type DocType,
} from "@/db/schema";
import { verifyUploadToken } from "@/lib/auth";
import {
  AuthError,
  requireAdminSession,
  requireSantriSession,
  requireSuperAdmin,
  verifyRequestOrigin,
} from "@/lib/rbac";
import {
  deleteBlobSafely,
  uploadToVercelBlob,
  validateAndSanitizeFile,
} from "@/lib/file-security";

const VALID_DOC_TYPES = new Set<DocType>([
  "PAS_FOTO",
  "KK",
  "AKTA_LAHIR",
  "IJAZAH_SKL",
]);

export async function POST(request: Request) {
  try {
    if (!verifyRequestOrigin(request)) {
      return NextResponse.json(
        { error: "Permintaan lintas origin ditolak." },
        { status: 403 }
      );
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        { error: "Database belum terkonfigurasi." },
        { status: 503 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const scope = String(formData.get("scope") || "santri_doc");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Berkas tidak ditemukan pada permintaan." },
        { status: 400 }
      );
    }

    // Scope 1: Admin uploading announcement attachment or CMS asset
    if (scope === "announcement" || scope === "cms_asset") {
      await requireSuperAdmin();

      const sanitized = await validateAndSanitizeFile(file, {
        allowPdf: scope === "announcement",
      });

      const uploaded = await uploadToVercelBlob(
        scope === "announcement" ? "announcements" : "cms",
        sanitized
      );

      return NextResponse.json({
        ok: true,
        url: uploaded.url,
        pathname: uploaded.pathname,
        mimeType: sanitized.mimeType,
        sizeBytes: sanitized.sizeBytes,
      });
    }

    // Scope 2: Santri document upload (from registration step 4 post-submit, Portal Santri, or Admin)
    const rawDocType = String(formData.get("docType") || "") as DocType;
    if (!VALID_DOC_TYPES.has(rawDocType)) {
      return NextResponse.json(
        { error: "Jenis dokumen tidak dikenali." },
        { status: 400 }
      );
    }

    let registrationId: string | null = null;
    let bypassLock = false;

    const uploadTokenHeader = request.headers.get("x-upload-token");
    if (uploadTokenHeader) {
      const tokenPayload = await verifyUploadToken(uploadTokenHeader);
      if (!tokenPayload) {
        return NextResponse.json(
          { error: "Token unggah sementara sudah kedaluwarsa. Unggah lewat Portal Santri." },
          { status: 401 }
        );
      }
      registrationId = tokenPayload.sub;
    } else {
      const targetRegId = formData.get("registrationId");
      try {
        const santriSession = await requireSantriSession();
        registrationId = santriSession.sub;
      } catch {
        // Fallback: allow logged-in Admin to upload on behalf of a registrant
        await requireAdminSession(["SUPER_ADMIN", "VERIFIKATOR"]);
        if (typeof targetRegId !== "string" || !targetRegId) {
          return NextResponse.json(
            { error: "ID pendaftar wajib disertakan." },
            { status: 400 }
          );
        }
        registrationId = targetRegId;
        bypassLock = true;
      }
    }

    const [reg] = await db
      .select({
        id: registrations.id,
        status: registrations.status,
      })
      .from(registrations)
      .where(
        and(
          eq(registrations.id, registrationId),
          eq(registrations.isDeleted, false)
        )
      )
      .limit(1);

    if (!reg) {
      return NextResponse.json(
        { error: "Data pendaftaran tidak ditemukan." },
        { status: 404 }
      );
    }

    if (
      !bypassLock &&
      (reg.status === "DITERIMA" || reg.status === "DITOLAK")
    ) {
      return NextResponse.json(
        {
          error:
            "Status pendaftaran sudah dikunci. Pengubahan berkas tidak lagi diizinkan.",
        },
        { status: 403 }
      );
    }

    const sanitized = await validateAndSanitizeFile(file, {
      allowPdf: rawDocType !== "PAS_FOTO",
    });

    const uploaded = await uploadToVercelBlob("santri-docs", sanitized);

    const [existingDoc] = await db
      .select({
        id: registrationDocuments.id,
        blobUrl: registrationDocuments.blobUrl,
        blobPathname: registrationDocuments.blobPathname,
      })
      .from(registrationDocuments)
      .where(
        and(
          eq(registrationDocuments.registrationId, reg.id),
          eq(registrationDocuments.docType, rawDocType)
        )
      )
      .limit(1);

    let savedId: string;
    if (existingDoc) {
      await db
        .update(registrationDocuments)
        .set({
          blobUrl: uploaded.url,
          blobPathname: uploaded.pathname,
          mimeType: sanitized.mimeType,
          fileSizeBytes: sanitized.sizeBytes,
          uploadedAt: new Date(),
        })
        .where(eq(registrationDocuments.id, existingDoc.id));
      savedId = existingDoc.id;

      // Remove old file from Vercel Blob after DB points to the new one
      await deleteBlobSafely(existingDoc.blobUrl);
    } else {
      const [inserted] = await db
        .insert(registrationDocuments)
        .values({
          registrationId: reg.id,
          docType: rawDocType,
          blobUrl: uploaded.url,
          blobPathname: uploaded.pathname,
          mimeType: sanitized.mimeType,
          fileSizeBytes: sanitized.sizeBytes,
        })
        .returning({ id: registrationDocuments.id });
      savedId = inserted.id;
    }

    return NextResponse.json({
      ok: true,
      document: {
        id: savedId,
        docType: rawDocType,
        mimeType: sanitized.mimeType,
        fileSizeBytes: sanitized.sizeBytes,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const message =
      err instanceof Error ? err.message : "Gagal mengunggah berkas.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

