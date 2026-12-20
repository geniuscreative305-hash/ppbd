import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { adminUsers } from "@/db/schema";
import { requireSuperAdmin } from "@/lib/rbac";
import { formatWibDateTime } from "@/lib/formatters";
import { UsersClient } from "@/components/admin/UsersClient";

export const metadata: Metadata = {
  title: "Manajemen User Admin",
};

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  let admin;
  try {
    admin = await requireSuperAdmin();
  } catch {
    redirect("/admin/dashboard?error=forbidden");
  }

  const users = await db
    .select({
      id: adminUsers.id,
      fullName: adminUsers.fullName,
      email: adminUsers.email,
      role: adminUsers.role,
      isActive: adminUsers.isActive,
      lastLoginAt: adminUsers.lastLoginAt,
    })
    .from(adminUsers)
    .orderBy(asc(adminUsers.createdAt));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#18181B]">
          Manajemen User Admin & Verifikator
        </h1>
        <p className="mt-1 text-sm text-[#52525B]">
          Tambah akun panitia, atur peran Super Admin atau Verifikator, dan nonaktifkan akun yang sudah tidak bertugas.
        </p>
      </div>

      <UsersClient
        currentAdminId={admin.sub}
        users={users.map((u) => ({
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          role: u.role,
          isActive: u.isActive,
          lastLoginAtWib: u.lastLoginAt ? formatWibDateTime(u.lastLoginAt) : "Belum pernah",
        }))}
      />
    </div>
  );
}

