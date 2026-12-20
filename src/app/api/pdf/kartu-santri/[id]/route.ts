import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import {
  academicYears,
  dormRooms,
  registrationDocuments,
  registrations,
} from "@/db/schema";
import { requireAdminSession, requireSantriSession } from "@/lib/rbac";
import { getCmsSettings } from "@/lib/queries";
import { generateKartuSantriPdf } from "@/lib/pdf-generator";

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

    let authorized = false;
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

    if (!authorized) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin mengunduh kartu santri ini." },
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

    if (reg.status !== "DITERIMA") {
      return NextResponse.json(
        { error: "Kartu Santri Sementara hanya tersedia setelah status Diterima." },
        { status: 403 }
      );
    }

    const [[year], roomRows, photoDocs, cms] = await Promise.all([
      db
        .select()
        .from(academicYears)
        .where(eq(academicYears.id, reg.academicYearId))
        .limit(1),
      reg.dormRoomId
        ? db
            .select()
            .from(dormRooms)
            .where(eq(dormRooms.id, reg.dormRoomId))
            .limit(1)
        : Promise.resolve([]),
      db
        .select()
        .from(registrationDocuments)
        .where(
          and(
            eq(registrationDocuments.registrationId, reg.id),
            eq(registrationDocuments.docType, "PAS_FOTO")
          )
        )
        .limit(1),
      getCmsSettings(),
    ]);

    if (!year) {
      return NextResponse.json(
        { error: "Tahun ajaran tidak ditemukan." },
        { status: 404 }
      );
    }

    let photoBytes: { buffer: Buffer; mimeType: string } | null = null;
    if (photoDocs[0]) {
      try {
        const res = await fetch(photoDocs[0].blobUrl, { cache: "no-store" });
        if (res.ok) {
          photoBytes = {
            buffer: Buffer.from(await res.arrayBuffer()),
            mimeType: photoDocs[0].mimeType,
          };
        }
      } catch {
        photoBytes = null;
      }
    }

    const pdfBytes = await generateKartuSantriPdf({
      registration: reg,
      academicYear: year,
      dormRoom: roomRows[0] ?? null,
      photoBytes,
      cms,
      origin: url.origin,
    });

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Kartu-Santri-${reg.regNumber}.pdf"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch (err) {
    console.error("[api/pdf/kartu-santri] Error:", err);
    return NextResponse.json(
      { error: "Gagal membuat Kartu Santri Sementara." },
      { status: 500 }
    );
  }
}

