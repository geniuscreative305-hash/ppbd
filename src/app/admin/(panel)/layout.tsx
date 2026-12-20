import React from "react";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/rbac";
import { getCmsSettings } from "@/lib/queries";
import { AdminShell } from "@/components/admin/AdminShell";

export default async function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let admin;
  try {
    admin = await requireAdminSession(["SUPER_ADMIN", "VERIFIKATOR"]);
  } catch {
    redirect("/admin/login");
  }

  const cms = await getCmsSettings();

  return (
    <AdminShell
      adminName={admin.fullName}
      adminEmail={admin.email}
      adminRole={admin.role}
      logoUrl={cms.siteIdentity.logoUrl}
      shortName={cms.siteIdentity.shortName}
    >
      {children}
    </AdminShell>
  );
}

