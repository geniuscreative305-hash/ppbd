import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { dormRooms, registrations } from "@/db/schema";
import { requireSuperAdmin } from "@/lib/rbac";
import { AsramaClient } from "@/components/admin/AsramaClient";

export const metadata: Metadata = {
  title: "Master Asrama & Kamar",
};

export const dynamic = "force-dynamic";

export default async function AdminAsramaPage() {
  try {
    await requireSuperAdmin();
  } catch {
    redirect("/admin/dashboard?error=forbidden");
  }

  const rooms = await db
    .select({
      id: dormRooms.id,
      dormName: dormRooms.dormName,
      roomNumber: dormRooms.roomNumber,
      gender: dormRooms.gender,
      capacity: dormRooms.capacity,
      supervisorName: dormRooms.supervisorName,
      isActive: dormRooms.isActive,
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
    .groupBy(dormRooms.id)
    .orderBy(asc(dormRooms.gender), asc(dormRooms.dormName), asc(dormRooms.roomNumber));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#18181B]">
          Master Asrama & Kamar
        </h1>
        <p className="mt-1 text-sm text-[#52525B]">
          Kelola kamar putra dan putri, kapasitas maksimal, dan unduh daftar penghuni per kamar.
        </p>
      </div>
      <AsramaClient rooms={rooms} />
    </div>
  );
}

