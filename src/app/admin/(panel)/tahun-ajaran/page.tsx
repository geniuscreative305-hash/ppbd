import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { academicYears, registrations } from "@/db/schema";
import { requireSuperAdmin } from "@/lib/rbac";
import { TahunAjaranClient } from "@/components/admin/TahunAjaranClient";

export const metadata: Metadata = {
  title: "Manajemen Tahun Ajaran",
};

export const dynamic = "force-dynamic";

export default async function AdminTahunAjaranPage() {
  try {
    await requireSuperAdmin();
  } catch {
    redirect("/admin/dashboard?error=forbidden");
  }

  const rows = await db
    .select({
      id: academicYears.id,
      code: academicYears.code,
      label: academicYears.label,
      isActive: academicYears.isActive,
      registrationOpen: academicYears.registrationOpen,
      quotaSmp: academicYears.quotaSmp,
      quotaMa: academicYears.quotaMa,
      quotaKuliah: academicYears.quotaKuliah,
      quotaTakhosus: academicYears.quotaTakhosus,
      applicantCount: sql<number>`count(${registrations.id})::int`,
    })
    .from(academicYears)
    .leftJoin(
      registrations,
      and(
        eq(registrations.academicYearId, academicYears.id),
        eq(registrations.isDeleted, false)
      )
    )
    .groupBy(academicYears.id)
    .orderBy(desc(academicYears.code));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#18181B]">
          Manajemen Tahun Ajaran & Gelombang
        </h1>
        <p className="mt-1 text-sm text-[#52525B]">
          Tambah tahun ajaran lintas periode, buka atau tutup pendaftaran, dan atur kuota tiap tingkatan.
        </p>
      </div>
      <TahunAjaranClient years={rows} />
    </div>
  );
}

