import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  academicYears,
  dormRooms,
  registrationDocuments,
  registrations,
} from "@/db/schema";
import { requireSantriSession } from "@/lib/rbac";
import { getPublishedAnnouncements } from "@/lib/queries";
import { formatWibDateTime } from "@/lib/formatters";
import {
  PortalDashboardClient,
  type PortalDashboardData,
} from "@/components/portal/PortalDashboardClient";

export const metadata: Metadata = {
  title: "Dashboard Portal Santri",
};

export const dynamic = "force-dynamic";

export default async function PortalDashboardPage() {
  let session;
  try {
    session = await requireSantriSession();
  } catch {
    redirect("/portal");
  }

  const [reg] = await db
    .select()
    .from(registrations)
    .where(
      and(eq(registrations.id, session.sub), eq(registrations.isDeleted, false))
    )
    .limit(1);

  if (!reg) {
    redirect("/portal");
  }

  const [[year], roomRows, docs, announcements] = await Promise.all([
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
      .select({
        id: registrationDocuments.id,
        docType: registrationDocuments.docType,
        mimeType: registrationDocuments.mimeType,
        fileSizeBytes: registrationDocuments.fileSizeBytes,
        uploadedAt: registrationDocuments.uploadedAt,
      })
      .from(registrationDocuments)
      .where(eq(registrationDocuments.registrationId, reg.id)),
    getPublishedAnnouncements(5),
  ]);

  const payload: PortalDashboardData = {
    id: reg.id,
    regNumber: reg.regNumber,
    academicYearLabel: year?.label ?? "-",
    status: reg.status,
    verificationNote: reg.verificationNote,
    isReregistered: reg.isReregistered,
    reregisteredAtWib: reg.reregisteredAt
      ? formatWibDateTime(reg.reregisteredAt)
      : null,
    dormRoom: roomRows[0]
      ? {
          dormName: roomRows[0].dormName,
          roomNumber: roomRows[0].roomNumber,
          supervisorName: roomRows[0].supervisorName,
        }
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
    announcements: announcements.map((a) => ({
      id: a.id,
      slug: a.slug,
      title: a.title,
      publishedAt: a.publishedAt,
      isPinned: a.isPinned,
    })),
  };

  return (
    <div>
      <div className="bg-pesantren-pattern border-b-4 border-[#B45309] px-4 py-5 text-white md:px-6">
        <div className="mx-auto max-w-4xl">
          <p className="text-xs font-bold text-[#FEF3C7]">
            DASHBOARD PORTAL SANTRI
          </p>
          <p className="mt-0.5 text-sm text-[#E8F3EE]/90">
            Kelola biodata, berkas pendukung, dan cetak dokumen resmi PPDB.
          </p>
        </div>
      </div>
      <div className="mx-auto max-w-4xl px-4 py-8 md:px-6 md:py-10">
        <PortalDashboardClient data={payload} />
      </div>
    </div>
  );
}

