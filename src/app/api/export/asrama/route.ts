import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { and, asc, eq, isNotNull, type SQL } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { dormRooms, registrations } from "@/db/schema";
import { AuthError, requireAdminSession } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import {
  GENDER_LABELS,
  formatWibDateTime,
  getClientIpFromHeaders,
} from "@/lib/formatters";

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (safe.includes(",") || safe.includes('"') || safe.includes("\n")) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export async function GET(request: Request) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "VERIFIKATOR"]);

    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        { error: "Database belum terkonfigurasi." },
        { status: 503 }
      );
    }

    const url = new URL(request.url);
    const format = url.searchParams.get("format") === "csv" ? "csv" : "xlsx";
    const roomIdParam = url.searchParams.get("roomId");
    const yearIdParam = url.searchParams.get("yearId");

    const conditions: SQL[] = [
      eq(registrations.isDeleted, false),
      eq(registrations.status, "DITERIMA"),
      isNotNull(registrations.dormRoomId),
    ];

    if (roomIdParam && /^\d+$/.test(roomIdParam)) {
      conditions.push(eq(registrations.dormRoomId, Number(roomIdParam)));
    }
    if (yearIdParam && /^\d+$/.test(yearIdParam)) {
      conditions.push(eq(registrations.academicYearId, Number(yearIdParam)));
    }

    const rows = await db
      .select({
        dormName: dormRooms.dormName,
        roomNumber: dormRooms.roomNumber,
        roomGender: dormRooms.gender,
        supervisorName: dormRooms.supervisorName,
        regNumber: registrations.regNumber,
        fullName: registrations.fullName,
        educationLevel: registrations.educationLevel,
        phoneWa: registrations.phoneWa,
        fatherName: registrations.fatherName,
        isReregistered: registrations.isReregistered,
        reregisteredAt: registrations.reregisteredAt,
      })
      .from(registrations)
      .innerJoin(dormRooms, eq(registrations.dormRoomId, dormRooms.id))
      .where(and(...conditions))
      .orderBy(
        asc(dormRooms.dormName),
        asc(dormRooms.roomNumber),
        asc(registrations.fullName)
      );

    await recordAuditLog({
      actorId: admin.sub,
      actorRole: admin.role,
      action: "EXPORT_ASRAMA",
      targetType: "dorm_rooms",
      targetId: roomIdParam || "all",
      metadata: { count: rows.length, format },
      ipAddress: getClientIpFromHeaders(request.headers),
    });

    const headersList = [
      "Nama Asrama",
      "Nomor Kamar",
      "Peruntukan",
      "Musyrif / Pengurus",
      "No Registrasi",
      "Nama Santri",
      "Tingkatan",
      "No HP/WA",
      "Nama Ayah",
      "Status Daftar Ulang",
      "Waktu Daftar Ulang (WIB)",
    ];

    const mapped = rows.map((r) => [
      r.dormName,
      r.roomNumber,
      GENDER_LABELS[r.roomGender],
      r.supervisorName || "-",
      r.regNumber,
      r.fullName,
      r.educationLevel,
      r.phoneWa,
      r.fatherName,
      r.isReregistered ? "Sudah Daftar Ulang" : "Belum",
      formatWibDateTime(r.reregisteredAt),
    ]);

    const dateStamp = new Date().toISOString().slice(0, 10);

    if (format === "csv") {
      const csvLines = [
        headersList.map(escapeCsvCell).join(","),
        ...mapped.map((line) => line.map((v) => escapeCsvCell(String(v))).join(",")),
      ].join("\r\n");

      return new NextResponse(`\uFEFF${csvLines}`, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="penghuni-asrama-pp-jamanis-${dateStamp}.csv"`,
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Penghuni Asrama");
    sheet.addRow(headersList);
    sheet.getRow(1).font = { bold: true };
    for (const line of mapped) {
      sheet.addRow(line);
    }
    sheet.columns.forEach((col) => {
      col.width = 20;
    });

    const buffer = await workbook.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="penghuni-asrama-pp-jamanis-${dateStamp}.xlsx"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[api/export/asrama] Error:", err);
    return NextResponse.json(
      { error: "Gagal mengekspor data penghuni asrama." },
      { status: 500 }
    );
  }
}

