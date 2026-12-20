import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { announcements } from "@/db/schema";
import { requireSuperAdmin } from "@/lib/rbac";
import { formatWibDateTime } from "@/lib/formatters";
import { PengumumanClient } from "@/components/admin/PengumumanClient";

export const metadata: Metadata = {
  title: "Pengumuman CMS",
};

export const dynamic = "force-dynamic";

export default async function AdminPengumumanPage() {
  try {
    await requireSuperAdmin();
  } catch {
    redirect("/admin/dashboard?error=forbidden");
  }

  const rows = await db
    .select()
    .from(announcements)
    .orderBy(desc(announcements.isPinned), desc(announcements.createdAt));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#18181B]">
          Modul Pengumuman CMS
        </h1>
        <p className="mt-1 text-sm text-[#52525B]">
          Kelola pengumuman resmi untuk Landing Page dan Portal Santri.
        </p>
      </div>
      <PengumumanClient
        items={rows.map((r) => ({
          id: r.id,
          slug: r.slug,
          title: r.title,
          contentText: r.contentText,
          isPinned: r.isPinned,
          isPublished: r.isPublished,
          attachmentBlobUrl: r.attachmentBlobUrl,
          attachmentPathname: r.attachmentPathname,
          attachmentMime: r.attachmentMime,
          publishedAtWib: r.publishedAt
            ? formatWibDateTime(r.publishedAt)
            : "Belum terbit",
        }))}
      />
    </div>
  );
}

