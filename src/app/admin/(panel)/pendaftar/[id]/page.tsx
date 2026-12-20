import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  academicYears,
  dormRooms,
  registrationDocuments,
  registrations,
} from "@/db/schema";
import { requireAdminSession } from "@/lib/rbac";
import { formatWibDateTime } from "@/lib/formatters";
import {
  PendaftarDetailClient,
  type AdminRegistrantDetail,
} from "@/components/admin/PendaftarDetailClient";

export const metadata: Metadata = {
  title: "Detail Pendaftar",
};

export const dynamic = "force-dynamic";

export default async function AdminPendaftarDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdminSession(["SUPER_ADMIN", "VERIFIKATOR"]);
  const { id } = await params;

  const [reg] = await db
    .select()
    .from(registrations)
    .where(and(eq(registrations.id, id), eq(registrations.isDeleted, false)))
    .limit(1);

  if (!reg) {
    notFound();
  }

  const [[year], roomRows, docs] = await Promise.all([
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
      .where(eq(registrationDocuments.registrationId, reg.id)),
  ]);

  const detail: AdminRegistrantDetail = {
    id: reg.id,
    regNumber: reg.regNumber,
    academicYearLabel: year?.label ?? "-",
    status: reg.status,
    verificationNote: reg.verificationNote,
    verifiedAtWib: reg.verifiedAt ? formatWibDateTime(reg.verifiedAt) : null,
    isReregistered: reg.isReregistered,
    dormLabel: roomRows[0]
      ? `${roomRows[0].dormName} - Kamar ${roomRows[0].roomNumber}`
      : null,
    email: reg.email,
    fullName: reg.fullName,
    educationLevel: reg.educationLevel,
    nik: reg.nik,
    kkNumber: reg.kkNumber,
    nisn: reg.nisn,
    gender: reg.gender,
    birthPlace: reg.birthPlace,
    birthDate: reg.birthDate,
    fullAddress: reg.fullAddress,
    phoneWa: reg.phoneWa,
    fatherName: reg.fatherName,
    fatherJob: reg.fatherJob,
    fatherIncome: reg.fatherIncome,
    motherName: reg.motherName,
    motherJob: reg.motherJob,
    motherIncome: reg.motherIncome,
    createdAtWib: formatWibDateTime(reg.createdAt),
    documents: docs.map((d) => ({
      id: d.id,
      docType: d.docType,
      mimeType: d.mimeType,
      fileSizeBytes: d.fileSizeBytes,
      uploadedAtWib: formatWibDateTime(d.uploadedAt),
    })),
  };

  return <PendaftarDetailClient detail={detail} adminRole={admin.role} />;
}

