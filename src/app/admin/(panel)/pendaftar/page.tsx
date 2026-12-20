import type { Metadata } from "next";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  academicYears,
  registrations,
  type EducationLevel,
  type Gender,
  type RegistrationStatus,
} from "@/db/schema";
import { formatWibDateTime } from "@/lib/formatters";
import { PendaftarTableClient } from "@/components/admin/PendaftarTableClient";

export const metadata: Metadata = {
  title: "Manajemen Pendaftar",
};

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

export default async function AdminPendaftarPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    yearId?: string;
    level?: string;
    gender?: string;
    status?: string;
    page?: string;
  }>;
}) {
  const sp = await searchParams;
  const years = await db
    .select({
      id: academicYears.id,
      label: academicYears.label,
      isActive: academicYears.isActive,
    })
    .from(academicYears)
    .orderBy(desc(academicYears.code));

  const activeYear = years.find((y) => y.isActive) ?? years[0];
  const yearId = sp.yearId !== undefined ? sp.yearId : activeYear ? String(activeYear.id) : "";
  const q = sp.q?.trim() ?? "";
  const level = sp.level ?? "";
  const gender = sp.gender ?? "";
  const status = sp.status ?? "";
  const page = Math.max(1, Number(sp.page) || 1);

  const conditions: SQL[] = [eq(registrations.isDeleted, false)];

  if (yearId && /^\d+$/.test(yearId)) {
    conditions.push(eq(registrations.academicYearId, Number(yearId)));
  }
  if (["SMP", "MA", "KULIAH", "TAKHOSUS"].includes(level)) {
    conditions.push(eq(registrations.educationLevel, level as EducationLevel));
  }
  if (["LAKI_LAKI", "PEREMPUAN"].includes(gender)) {
    conditions.push(eq(registrations.gender, gender as Gender));
  }
  if (
    ["MENUNGGU_VERIFIKASI", "PERLU_PERBAIKAN", "DITERIMA", "DITOLAK"].includes(
      status
    )
  ) {
    conditions.push(eq(registrations.status, status as RegistrationStatus));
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

  const whereClause = and(...conditions);

  const [countResult, rows] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(registrations)
      .where(whereClause),
    db
      .select({
        id: registrations.id,
        regNumber: registrations.regNumber,
        fullName: registrations.fullName,
        nik: registrations.nik,
        educationLevel: registrations.educationLevel,
        gender: registrations.gender,
        status: registrations.status,
        phoneWa: registrations.phoneWa,
        createdAt: registrations.createdAt,
      })
      .from(registrations)
      .where(whereClause)
      .orderBy(desc(registrations.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#18181B]">
          Manajemen Pendaftar Santri
        </h1>
        <p className="mt-1 text-sm text-[#52525B]">
          Cari, saring, verifikasi berkas, reset PIN, atau ekspor data pendaftar.
        </p>
      </div>

      <PendaftarTableClient
        rows={rows.map((r) => ({
          ...r,
          createdAtWib: formatWibDateTime(r.createdAt),
        }))}
        total={countResult[0]?.total ?? 0}
        page={page}
        pageSize={PAGE_SIZE}
        years={years}
        filters={{ q, yearId, level, gender, status }}
      />
    </div>
  );
}

