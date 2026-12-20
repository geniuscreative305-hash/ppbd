import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { Warning } from "@phosphor-icons/react/dist/ssr";
import { db } from "@/db";
import { registrations } from "@/db/schema";
import {
  EMPTY_LANDING_STATS,
  getActiveAcademicYear,
  getLandingStats,
} from "@/lib/queries";
import { formatWibDateTime } from "@/lib/formatters";
import { StatusBadge } from "@/components/ui/StatusBadge";

export const metadata: Metadata = {
  title: "Dashboard Admin",
};

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const sp = await searchParams;
  const activeYear = await getActiveAcademicYear();
  const stats = activeYear
    ? await getLandingStats(activeYear.id)
    : EMPTY_LANDING_STATS;

  const sinceDate = new Date(Date.now() - 13 * 24 * 60 * 60 * 1000);

  const [dailyRows, recentRows] = activeYear
    ? await Promise.all([
        db
          .select({
            day: sql<string>`to_char(${registrations.createdAt} AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD')`,
            count: sql<number>`count(*)::int`,
          })
          .from(registrations)
          .where(
            and(
              eq(registrations.academicYearId, activeYear.id),
              eq(registrations.isDeleted, false),
              gte(registrations.createdAt, sinceDate)
            )
          )
          .groupBy(
            sql`to_char(${registrations.createdAt} AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD')`
          )
          .orderBy(
            sql`to_char(${registrations.createdAt} AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD')`
          ),
        db
          .select({
            id: registrations.id,
            regNumber: registrations.regNumber,
            fullName: registrations.fullName,
            educationLevel: registrations.educationLevel,
            status: registrations.status,
            createdAt: registrations.createdAt,
          })
          .from(registrations)
          .where(
            and(
              eq(registrations.academicYearId, activeYear.id),
              eq(registrations.isDeleted, false)
            )
          )
          .orderBy(desc(registrations.createdAt))
          .limit(6),
      ])
    : [[], []];

  const levelData = [
    { label: "SMP", count: stats.smp, quota: activeYear?.quotaSmp ?? 0 },
    { label: "MA", count: stats.ma, quota: activeYear?.quotaMa ?? 0 },
    { label: "KULIAH", count: stats.kuliah, quota: activeYear?.quotaKuliah ?? 0 },
    { label: "TAKHOSUS", count: stats.takhosus, quota: activeYear?.quotaTakhosus ?? 0 },
  ];

  const exceededLevels = levelData.filter(
    (l) => l.quota > 0 && l.count >= l.quota
  );

  const maxDaily = Math.max(1, ...dailyRows.map((d) => d.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold text-[#0F5132]">
            TAHUN AJARAN AKTIF: {activeYear?.label ?? "-"}
          </p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-[#18181B]">
            Dashboard Analitik PPDB
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/pendaftar"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-[#0F5132] px-4 text-sm font-semibold text-white hover:bg-[#0B3D26]"
          >
            Kelola Pendaftar
          </Link>
          <Link
            href="/admin/daftar-ulang"
            className="inline-flex min-h-[44px] items-center rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-[#18181B] hover:bg-zinc-50"
          >
            Daftar Ulang & Kamar
          </Link>
        </div>
      </div>

      {sp.error === "forbidden" ? (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          Akses dibatasi. Halaman yang Anda coba buka hanya tersedia untuk peran
          Super Admin.
        </div>
      ) : null}

      {/* Quota Warning Banner (Decision A2: warn admin while keeping form open until manually closed) */}
      {exceededLevels.length > 0 ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <Warning
            size={22}
            weight="fill"
            className="mt-0.5 shrink-0 text-[#B45309]"
            aria-hidden="true"
          />
          <div>
            <p className="font-bold text-[#B45309]">
              Peringatan Kuota Tingkatan Tercapai
            </p>
            <p className="mt-0.5">
              Jenjang{" "}
              {exceededLevels
                .map((l) => `${l.label} (${l.count}/${l.quota})`)
                .join(", ")}{" "}
              telah mencapai target kuota. Formulir pendaftaran tetap buka
              sampai panitia menutupnya di menu Tahun Ajaran.
            </p>
          </div>
        </div>
      ) : null}

      {/* KPI Grid (2 cols mobile, 4 cols desktop) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <p className="text-xs font-medium text-[#52525B]">Total Pendaftar</p>
          <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#18181B]">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-[#52525B]">
            Putra {stats.male} • Putri {stats.female}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
          <p className="text-xs font-medium text-[#B45309]">Menunggu Verifikasi</p>
          <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#B45309]">
            {stats.pending}
          </p>
          <p className="mt-1 text-xs text-[#52525B]">
            Perlu perbaikan: {stats.needsRevision}
          </p>
        </div>
        <div className="rounded-xl border border-[#B7DFC8] bg-[#E8F3EE] p-4">
          <p className="text-xs font-medium text-[#0F5132]">Santri Diterima</p>
          <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#0F5132]">
            {stats.accepted}
          </p>
          <p className="mt-1 text-xs text-[#0F5132]/80">
            Ditolak: {stats.rejected}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <p className="text-xs font-medium text-[#52525B]">Sudah Daftar Ulang</p>
          <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#18181B]">
            {stats.reregistered}
          </p>
          <p className="mt-1 text-xs text-[#52525B]">
            Dari {stats.accepted} santri diterima
          </p>
        </div>
      </div>

      {/* Level vs Quota & 14-Day Daily Trend */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-5">
          <h2 className="text-sm font-bold text-[#18181B]">
            Sebaran Tingkatan vs Kuota
          </h2>
          <div className="mt-4 space-y-3.5">
            {levelData.map((item) => {
              const reached = item.quota > 0 && item.count >= item.quota;
              const pct =
                item.quota > 0
                  ? Math.min(100, Math.round((item.count / item.quota) * 100))
                  : stats.total > 0
                    ? Math.round((item.count / stats.total) * 100)
                    : 0;
              return (
                <div key={item.label}>
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-bold text-[#18181B]">{item.label}</span>
                    <span
                      className={`tabular-nums font-semibold ${
                        reached ? "text-[#B45309]" : "text-[#52525B]"
                      }`}
                    >
                      {item.count}
                      {item.quota > 0 ? ` / ${item.quota}` : ""}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-md bg-zinc-100">
                    <div
                      className={`h-full rounded-md ${
                        reached ? "bg-[#B45309]" : "bg-[#0F5132]"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-7">
          <h2 className="text-sm font-bold text-[#18181B]">
            Tren Pendaftaran 14 Hari Terakhir
          </h2>
          {dailyRows.length === 0 ? (
            <p className="mt-6 text-sm text-[#52525B]">
              Belum ada pendaftar baru dalam 14 hari terakhir.
            </p>
          ) : (
            <div className="mt-4 flex h-44 items-end gap-2 overflow-x-auto pb-2">
              {dailyRows.map((d) => {
                const heightPct = Math.max(
                  10,
                  Math.round((d.count / maxDaily) * 100)
                );
                return (
                  <div
                    key={d.day}
                    className="flex min-w-[36px] flex-1 flex-col items-center gap-1"
                  >
                    <span className="tabular-nums text-[11px] font-bold text-[#0F5132]">
                      {d.count}
                    </span>
                    <div className="flex h-28 w-full items-end rounded-md bg-[#FAF9F6] p-1">
                      <div
                        className="w-full rounded-sm bg-[#0F5132]"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="tabular-nums text-[10px] text-[#52525B]">
                      {d.day.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Registrants */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#18181B]">Pendaftar Terbaru</h2>
          <Link
            href="/admin/pendaftar"
            className="text-xs font-semibold text-[#0F5132] hover:underline"
          >
            Lihat semua
          </Link>
        </div>

        {recentRows.length === 0 ? (
          <p className="mt-4 text-sm text-[#52525B]">
            Belum ada pendaftar masuk pada tahun ajaran ini.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-zinc-200">
            {recentRows.map((row) => (
              <Link
                key={row.id}
                href={`/admin/pendaftar/${row.id}`}
                className="flex flex-wrap items-center justify-between gap-2 py-3 transition-colors hover:bg-[#FAF9F6]"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#18181B]">
                    {row.fullName}
                  </p>
                  <p className="tabular-nums text-xs text-[#52525B]">
                    {row.regNumber} • {row.educationLevel} •{" "}
                    {formatWibDateTime(row.createdAt)}
                  </p>
                </div>
                <StatusBadge status={row.status} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

