import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import {
  academicYears,
  dormRooms,
  registrations,
  type EducationLevel,
  type Gender,
  type RegistrationStatus,
} from "@/db/schema";
import { AuthError, requireAdminSession } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import {
  GENDER_LABELS,
  STATUS_META,
  formatBirthDate,
  formatWibDateTime,
  getClientIpFromHeaders,
} from "@/lib/formatters";

function escapeCsvCell(value: string): string {
  // Neutralize formula injection in spreadsheet tools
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
    const yearIdParam = url.searchParams.get("yearId");
    const levelParam = url.searchParams.get("level") as EducationLevel | null;
    const genderParam = url.searchParams.get("gender") as Gender | null;
    const statusParam = url.searchParams.get("status") as RegistrationStatus | null;
    const q = url.searchParams.get("q")?.trim() || "";

    const conditions: SQL[] = [eq(registrations.isDeleted, false)];

    if (yearIdParam && /^\d+$/.test(yearIdParam)) {
      conditions.push(eq(registrations.academicYearId, Number(yearIdParam)));
    }
    if (levelParam && ["SMP", "MA", "KULIAH", "TAKHOSUS"].includes(levelParam)) {
      conditions.push(eq(registrations.educationLevel, levelParam));
    }
    if (genderParam && ["LAKI_LAKI", "PEREMPUAN"].includes(genderParam)) {
      conditions.push(eq(registrations.gender, genderParam));
    }
    if (
      statusParam &&
      ["MENUNGGU_VERIFIKASI", "PERLU_PERBAIKAN", "DITERIMA", "DITOLAK"].includes(
        statusParam
      )
    ) {
      conditions.push(eq(registrations.status, statusParam));
    }
    if (q) {
      const pattern = `%${q}%`;
      const searchCond = or(
        ilike(registrations.fullName, pattern),
        ilike(registrations.regNumber, pattern),
        ilike(registrations.nik, pattern),
        ilike(registrations.nisn, pattern)
      );
      if (searchCond) conditions.push(searchCond);
    }

    const rows = await db
      .select({
        regNumber: registrations.regNumber,
        yearLabel: academicYears.label,
        fullName: registrations.fullName,
        educationLevel: registrations.educationLevel,
        gender: registrations.gender,
        nik: registrations.nik,
        kkNumber: registrations.kkNumber,
        nisn: registrations.nisn,
        birthPlace: registrations.birthPlace,
        birthDate: registrations.birthDate,
        email: registrations.email,
        phoneWa: registrations.phoneWa,
        fullAddress: registrations.fullAddress,
        fatherName: registrations.fatherName,
        fatherJob: registrations.fatherJob,
        fatherIncome: registrations.fatherIncome,
        motherName: registrations.motherName,
        motherJob: registrations.motherJob,
        motherIncome: registrations.motherIncome,
        status: registrations.status,
        isReregistered: registrations.isReregistered,
        dormName: dormRooms.dormName,
        roomNumber: dormRooms.roomNumber,
        createdAt: registrations.createdAt,
      })
      .from(registrations)
      .leftJoin(academicYears, eq(registrations.academicYearId, academicYears.id))
      .leftJoin(dormRooms, eq(registrations.dormRoomId, dormRooms.id))
      .where(and(...conditions))
      .orderBy(desc(registrations.createdAt));

    await recordAuditLog({
      actorId: admin.sub,
      actorRole: admin.role,
      action: "EXPORT_PENDAFTAR",
      targetType: "registrations",
      targetId: format,
      metadata: {
        count: rows.length,
        yearId: yearIdParam,
        level: levelParam,
        gender: genderParam,
        status: statusParam,
      },
      ipAddress: getClientIpFromHeaders(request.headers),
    });

    const headersList = [
      "No Registrasi",
      "Tahun Ajaran",
      "Nama Lengkap",
      "Tingkatan",
      "Jenis Kelamin",
      "NIK",
      "No KK",
      "NISN",
      "Tempat Lahir",
      "Tanggal Lahir",
      "Email",
      "No HP/WA",
      "Alamat Lengkap",
      "Nama Ayah",
      "Pekerjaan Ayah",
      "Penghasilan Ayah",
      "Nama Ibu",
      "Pekerjaan Ibu",
      "Penghasilan Ibu",
      "Status",
      "Daftar Ulang",
      "Asrama / Kamar",
      "Waktu Daftar (WIB)",
    ];

    const mapped = rows.map((r) => [
      r.regNumber,
      r.yearLabel || "-",
      r.fullName,
      r.educationLevel,
      GENDER_LABELS[r.gender],
      r.nik,
      r.kkNumber,
      r.nisn || "-",
      r.birthPlace,
      formatBirthDate(r.birthDate),
      r.email,
      r.phoneWa,
      r.fullAddress,
      r.fatherName,
      r.fatherJob,
      r.fatherIncome,
      r.motherName,
      r.motherJob,
      r.motherIncome,
      STATUS_META[r.status].label,
      r.isReregistered ? "Sudah" : "Belum",
      r.dormName && r.roomNumber ? `${r.dormName} - ${r.roomNumber}` : "-",
      formatWibDateTime(r.createdAt),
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
          "Content-Disposition": `attachment; filename="pendaftar-pp-jamanis-${dateStamp}.csv"`,
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Data Pendaftar");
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
        "Content-Disposition": `attachment; filename="pendaftar-pp-jamanis-${dateStamp}.xlsx"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[api/export/pendaftar] Error:", err);
    return NextResponse.json(
      { error: "Gagal mengekspor data pendaftar." },
      { status: 500 }
    );
  }
}

