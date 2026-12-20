import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { registrationDocuments } from "@/db/schema";
import { requireAdminSession, requireSantriSession } from "@/lib/rbac";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        { error: "Database belum terkonfigurasi." },
        { status: 503 }
      );
    }

    const { id } = await context.params;
    const [doc] = await db
      .select()
      .from(registrationDocuments)
      .where(eq(registrationDocuments.id, id))
      .limit(1);

    if (!doc) {
      return NextResponse.json(
        { error: "Dokumen tidak ditemukan." },
        { status: 404 }
      );
    }

    let authorized = false;
    try {
      await requireAdminSession(["SUPER_ADMIN", "VERIFIKATOR"]);
      authorized = true;
    } catch {
      try {
        const santri = await requireSantriSession();
        if (santri.sub === doc.registrationId) {
          authorized = true;
        }
      } catch {
        authorized = false;
      }
    }

    if (!authorized) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin mengakses dokumen ini." },
        { status: 403 }
      );
    }

    const upstream = await fetch(doc.blobUrl, { cache: "no-store" });
    if (!upstream.ok) {
      return NextResponse.json(
        { error: "Berkas tidak ditemukan di penyimpanan." },
        { status: 404 }
      );
    }

    const buffer = await upstream.arrayBuffer();
    const url = new URL(request.url);
    const isDownload = url.searchParams.get("download") === "1";
    const ext =
      doc.mimeType === "application/pdf"
        ? "pdf"
        : doc.mimeType === "image/png"
          ? "png"
          : "jpg";
    const filename = `${doc.docType.toLowerCase()}-${doc.id.slice(0, 8)}.${ext}`;

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="${filename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch (err) {
    console.error("[api/documents] Error:", err);
    return NextResponse.json(
      { error: "Gagal mengambil berkas." },
      { status: 500 }
    );
  }
}

