import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { academicYears, dormRooms, registrations } from "@/db/schema";
import { requireAdminSession, requireSantriSession } from "@/lib/rbac";
import { getCmsSettings } from "@/lib/queries";
import { generateSuratDiterimaPdf } from "@/lib/pdf-generator";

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
        { error: "Anda tidak memiliki izin mengunduh surat ini." },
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
        { error: "Surat Keterangan Diterima hanya tersedia untuk santri berstatus Diterima." },
        { status: 403 }
      );
    }

    const [[year], roomRows, cms] = await Promise.all([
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
      getCmsSettings(),
    ]);

    if (!year) {
      return NextResponse.json(
        { error: "Tahun ajaran tidak ditemukan." },
        { status: 404 }
      );
    }

    const pdfBytes = await generateSuratDiterimaPdf({
      registration: reg,
      academicYear: year,
      dormRoom: roomRows[0] ?? null,
      cms,
      origin: url.origin,
    });

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Surat-Diterima-${reg.regNumber}.pdf"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch (err) {
    console.error("[api/pdf/surat-diterima] Error:", err);
    return NextResponse.json(
      { error: "Gagal membuat Surat Keterangan Diterima." },
      { status: 500 }
    );
  }
}

