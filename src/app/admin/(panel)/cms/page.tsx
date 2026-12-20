import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/rbac";
import { getCmsSettings } from "@/lib/queries";
import { CmsSettingsClient } from "@/components/admin/CmsSettingsClient";

export const metadata: Metadata = {
  title: "Pengaturan Situs & Kop PDF",
};

export const dynamic = "force-dynamic";

export default async function AdminCmsPage() {
  try {
    await requireSuperAdmin();
  } catch {
    redirect("/admin/dashboard?error=forbidden");
  }

  const cms = await getCmsSettings();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#18181B]">
          Pengaturan Situs, Landing Page & Kop PDF
        </h1>
        <p className="mt-1 text-sm text-[#52525B]">
          Perubahan otomatis menyegarkan cache halaman publik dan dokumen PDF resmi.
        </p>
      </div>
      <CmsSettingsClient initial={cms} />
    </div>
  );
}

