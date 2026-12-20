import React from "react";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/rbac";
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

  return (
    <AdminShell
      adminName={admin.fullName}
      adminEmail={admin.email}
      adminRole={admin.role}
    >
      {children}
    </AdminShell>
  );
}

