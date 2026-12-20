import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { adminUsers, auditLogs } from "@/db/schema";
import { requireSuperAdmin } from "@/lib/rbac";
import { formatWibDateTime } from "@/lib/formatters";
import { EmptyState } from "@/components/ui/StateBlocks";

export const metadata: Metadata = {
  title: "Audit Log Sistem",
};

export const dynamic = "force-dynamic";

const PAGE_SIZE = 30;

export default async function AdminAuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  try {
    await requireSuperAdmin();
  } catch {
    redirect("/admin/dashboard?error=forbidden");
  }

  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);

  const [countRes, logs] = await Promise.all([
    db.select({ total: sql<number>`count(*)::int` }).from(auditLogs),
    db
      .select({
        id: auditLogs.id,
        actorName: adminUsers.fullName,
        actorEmail: adminUsers.email,
        actorRole: auditLogs.actorRole,
        action: auditLogs.action,
        targetType: auditLogs.targetType,
        targetId: auditLogs.targetId,
        ipAddress: auditLogs.ipAddress,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(adminUsers, eq(auditLogs.actorId, adminUsers.id))
      .orderBy(desc(auditLogs.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
  ]);

  const total = countRes[0]?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#18181B]">
          Audit Log Aktivitas Admin
        </h1>
        <p className="mt-1 text-sm text-[#52525B]">
          Rekam jejak seluruh aksi penting panitia beserta peran, target, alamat IP, dan waktu WIB.
        </p>
      </div>

      {logs.length === 0 ? (
        <EmptyState
          title="Belum ada catatan audit"
          description="Aktivitas masuk admin, verifikasi, reset PIN, penempatan kamar, dan perubahan CMS akan otomatis tercatat di sini."
        />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-xl border border-zinc-200 bg-white md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-zinc-200 bg-[#FAF9F6] text-xs font-bold text-[#52525B]">
                <tr>
                  <th className="px-4 py-3">Waktu (WIB)</th>
                  <th className="px-4 py-3">Aktor & Peran</th>
                  <th className="px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="tabular-nums px-4 py-3 text-xs text-[#52525B]">
                      {formatWibDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#18181B]">
                        {log.actorName || "-"}
                      </p>
                      <p className="text-xs text-[#52525B]">{log.actorRole}</p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#0F5132]">
                      {log.action}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-xs text-[#18181B]">
                      {log.targetType}: {log.targetId}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-xs text-[#52525B]">
                      {log.ipAddress}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-2.5 md:hidden">
            {logs.map((log) => (
              <div key={log.id} className="rounded-xl border border-zinc-200 bg-white p-4">
                <p className="text-xs font-bold text-[#0F5132]">{log.action}</p>
                <p className="mt-1 text-sm font-semibold text-[#18181B]">
                  {log.actorName || "-"} ({log.actorRole})
                </p>
                <p className="tabular-nums mt-0.5 text-xs text-[#52525B]">
                  Target: {log.targetType} / {log.targetId}
                </p>
                <p className="tabular-nums mt-0.5 text-xs text-[#52525B]">
                  {formatWibDateTime(log.createdAt)} • IP {log.ipAddress}
                </p>
              </div>
            ))}
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 py-3">
              {page > 1 ? (
                <Link
                  href={`/admin/audit-log?page=${page - 1}`}
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-zinc-300 px-4 text-xs font-semibold"
                >
                  Sebelumnya
                </Link>
              ) : (
                <span />
              )}
              <span className="tabular-nums text-xs font-semibold text-[#52525B]">
                Halaman {page} dari {totalPages}
              </span>
              {page < totalPages ? (
                <Link
                  href={`/admin/audit-log?page=${page + 1}`}
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-zinc-300 px-4 text-xs font-semibold"
                >
                  Berikutnya
                </Link>
              ) : (
                <span />
              )}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

