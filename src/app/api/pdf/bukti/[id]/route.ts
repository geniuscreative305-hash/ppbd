import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import {
  academicYears,
  registrationDocuments,
  registrations,
} from "@/db/schema";
import { verifyUploadToken } from "@/lib/auth";
import { requireAdminSession, requireSantriSession } from "@/lib/rbac";
import { getCmsSettings } from "@/lib/queries";
import { generateBuktiPendaftaranPdf } from "@/lib/pdf-generator";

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
    const url = new URL(request.url);
    const tokenParam = url.searchParams.get("token");
    const pinParam = url.searchParams.get("pin");

    let authorized = false;
    let allowPinPrint = false;

    if (tokenParam) {
      const tokenPayload = await verifyUploadToken(tokenParam);
      if (tokenPayload && tokenPayload.sub === id) {
        authorized = true;
        allowPinPrint = true;
      }
    }

    if (!authorized) {
      try {
        await requireAdminSession(["SUPER_ADMIN", "VERIFIKATOR"]);
        authorized = true;
      } catch {
        try {
          const santri = await requireSantriSession();
          if (santri.sub === id) {
            authorized = true;
          }
        } catch {
          authorized = false;
        }
      }
    }

    if (!authorized) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin mengunduh bukti pendaftaran ini." },
        { status: 403 }
      );
    }

    const [reg] = await db
      .select()
      .from(registrations)
      .where(and(eq(registrations.id, id), eq(registrations.isDeleted, false)))
      .limit(1);

    if (!reg) {
      return NextResponse.json(
        { error: "Data pendaftaran tidak ditemukan." },
        { status: 404 }
      );
    }

    const [[year], docs, cms] = await Promise.all([
      db
        .select()
        .from(academicYears)
        .where(eq(academicYears.id, reg.academicYearId))
        .limit(1),
      db
        .select({ docType: registrationDocuments.docType })
        .from(registrationDocuments)
        .where(eq(registrationDocuments.registrationId, reg.id)),
      getCmsSettings(),
    ]);

    if (!year) {
      return NextResponse.json(
        { error: "Data tahun ajaran tidak ditemukan." },
        { status: 404 }
      );
    }

    const validPin =
      allowPinPrint && pinParam && /^\d{6}$/.test(pinParam) ? pinParam : null;

    const pdfBytes = await generateBuktiPendaftaranPdf({
      registration: reg,
      academicYear: year,
      uploadedDocTypes: docs.map((d) => d.docType),
      cms,
      plainPin: validPin,
      origin: url.origin,
    });

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Bukti-Pendaftaran-${reg.regNumber}.pdf"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch (err) {
    console.error("[api/pdf/bukti] Error:", err);
    return NextResponse.json(
      { error: "Gagal membuat dokumen PDF." },
      { status: 500 }
    );
  }
}

