import type { Metadata } from "next";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { dormRooms, registrations } from "@/db/schema";
import { getActiveAcademicYear } from "@/lib/queries";
import { formatWibDateTime } from "@/lib/formatters";
import { DaftarUlangClient } from "@/components/admin/DaftarUlangClient";

export const metadata: Metadata = {
  title: "Daftar Ulang & Penempatan Kamar",
};

export const dynamic = "force-dynamic";

export default async function AdminDaftarUlangPage() {
  const activeYear = await getActiveAcademicYear();

  const [acceptedRows, roomRows] = await Promise.all([
    activeYear
      ? db
          .select({
            id: registrations.id,
            regNumber: registrations.regNumber,
            fullName: registrations.fullName,
            educationLevel: registrations.educationLevel,
            gender: registrations.gender,
            isReregistered: registrations.isReregistered,
            reregisteredAt: registrations.reregisteredAt,
            dormRoomId: registrations.dormRoomId,
          })
          .from(registrations)
          .where(
            and(
              eq(registrations.academicYearId, activeYear.id),
              eq(registrations.isDeleted, false),
              eq(registrations.status, "DITERIMA")
            )
          )
          .orderBy(asc(registrations.fullName))
      : Promise.resolve([]),
    db
      .select({
        id: dormRooms.id,
        dormName: dormRooms.dormName,
        roomNumber: dormRooms.roomNumber,
        gender: dormRooms.gender,
        capacity: dormRooms.capacity,
        occupied: sql<number>`count(${registrations.id})::int`,
      })
      .from(dormRooms)
      .leftJoin(
        registrations,
        and(
          eq(registrations.dormRoomId, dormRooms.id),
          eq(registrations.isDeleted, false)
        )
      )
      .where(eq(dormRooms.isActive, true))
      .groupBy(dormRooms.id)
      .orderBy(asc(dormRooms.gender), asc(dormRooms.dormName), asc(dormRooms.roomNumber)),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold text-[#0F5132]">
          TAHUN AJARAN AKTIF: {activeYear?.label ?? "-"}
        </p>
        <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-[#18181B]">
          Daftar Ulang & Penempatan Kamar Asrama
        </h1>
        <p className="mt-1 text-sm text-[#52525B]">
          Alokasi kamar otomatis menegakkan aturan Gender-Lock dan penguncian
          kapasitas atomik agar kamar tidak melebihi kuota.
        </p>
      </div>

      <DaftarUlangClient
        rows={acceptedRows.map((r) => ({
          ...r,
          reregisteredAtWib: r.reregisteredAt
            ? formatWibDateTime(r.reregisteredAt)
            : null,
        }))}
        rooms={roomRows}
        yearId={activeYear?.id ?? null}
      />
    </div>
  );
}

