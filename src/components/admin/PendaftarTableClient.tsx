"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DownloadSimple, MagnifyingGlass } from "@phosphor-icons/react";
import type { EducationLevel, Gender, RegistrationStatus } from "@/db/schema";
import { GENDER_LABELS } from "@/lib/formatters";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/StateBlocks";

export interface PendaftarListItem {
  id: string;
  regNumber: string;
  fullName: string;
  nik: string;
  educationLevel: EducationLevel;
  gender: Gender;
  status: RegistrationStatus;
  phoneWa: string;
  createdAtWib: string;
}

interface PendaftarTableClientProps {
  rows: PendaftarListItem[];
  total: number;
  page: number;
  pageSize: number;
  years: Array<{ id: number; label: string; isActive: boolean }>;
  filters: {
    q: string;
    yearId: string;
    level: string;
    gender: string;
    status: string;
  };
}

export function PendaftarTableClient({
  rows,
  total,
  page,
  pageSize,
  years,
  filters,
}: PendaftarTableClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [q, setQ] = useState(filters.q);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  function buildUrl(overrides: Partial<typeof filters & { page: number }>) {
    const params = new URLSearchParams();
    const merged = { ...filters, ...overrides };
    if (merged.q) params.set("q", merged.q);
    if (merged.yearId) params.set("yearId", merged.yearId);
    if (merged.level) params.set("level", merged.level);
    if (merged.gender) params.set("gender", merged.gender);
    if (merged.status) params.set("status", merged.status);
    if (overrides.page && overrides.page > 1) {
      params.set("page", String(overrides.page));
    }
    const qs = params.toString();
    return qs ? `/admin/pendaftar?${qs}` : "/admin/pendaftar";
  }

  function applyFilter(overrides: Partial<typeof filters & { page: number }>) {
    startTransition(() => {
      router.push(buildUrl({ ...overrides, page: overrides.page ?? 1 }));
    });
  }

  function buildExportUrl(format: "xlsx" | "csv") {
    const params = new URLSearchParams({ format });
    if (filters.q) params.set("q", filters.q);
    if (filters.yearId) params.set("yearId", filters.yearId);
    if (filters.level) params.set("level", filters.level);
    if (filters.gender) params.set("gender", filters.gender);
    if (filters.status) params.set("status", filters.status);
    return `/api/export/pendaftar?${params.toString()}`;
  }

  return (
    <div className="space-y-4">
      {/* Filter & Export Toolbar */}
      <div className="rounded-xl border border-zinc-200 bg-white p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyFilter({ q: q.trim() });
          }}
          className="grid gap-3 md:grid-cols-12"
        >
          <div className="flex gap-2 md:col-span-4">
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari Nama, No Reg, NIK, NISN..."
              aria-label="Cari pendaftar"
              className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-zinc-300 px-3 focus:border-[#0F5132] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Jalankan pencarian"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg bg-[#0F5132] px-3 text-white hover:bg-[#0B3D26]"
            >
              <MagnifyingGlass size={18} aria-hidden="true" />
            </button>
          </div>

          <select
            aria-label="Filter Tahun Ajaran"
            value={filters.yearId}
            onChange={(e) => applyFilter({ yearId: e.target.value })}
            className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-3 md:col-span-2"
          >
            <option value="">Semua Tahun</option>
            {years.map((y) => (
              <option key={y.id} value={String(y.id)}>
                {y.label} {y.isActive ? "(Aktif)" : ""}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Tingkatan"
            value={filters.level}
            onChange={(e) => applyFilter({ level: e.target.value })}
            className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-3 md:col-span-2"
          >
            <option value="">Semua Jenjang</option>
            <option value="SMP">SMP</option>
            <option value="MA">MA</option>
            <option value="KULIAH">KULIAH</option>
            <option value="TAKHOSUS">TAKHOSUS</option>
          </select>

          <select
            aria-label="Filter Jenis Kelamin"
            value={filters.gender}
            onChange={(e) => applyFilter({ gender: e.target.value })}
            className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-3 md:col-span-2"
          >
            <option value="">Semua Gender</option>
            <option value="LAKI_LAKI">Laki-Laki</option>
            <option value="PEREMPUAN">Perempuan</option>
          </select>

          <select
            aria-label="Filter Status"
            value={filters.status}
            onChange={(e) => applyFilter({ status: e.target.value })}
            className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-3 md:col-span-2"
          >
            <option value="">Semua Status</option>
            <option value="MENUNGGU_VERIFIKASI">Menunggu</option>
            <option value="PERLU_PERBAIKAN">Perlu Perbaikan</option>
            <option value="DITERIMA">Diterima</option>
            <option value="DITOLAK">Ditolak</option>
          </select>
        </form>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3">
          <p className="tabular-nums text-xs text-[#52525B]">
            {isPending ? "Memuat data..." : `Menampilkan ${rows.length} dari ${total} pendaftar`}
          </p>
          <div className="flex flex-wrap gap-2">
            <a
              href={buildExportUrl("xlsx")}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#0F5132] bg-[#E8F3EE] px-3 text-xs font-bold text-[#0F5132] hover:bg-[#0F5132] hover:text-white"
            >
              <DownloadSimple size={16} aria-hidden="true" />
              <span>Export Excel</span>
            </a>
            <a
              href={buildExportUrl("csv")}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-[#18181B] hover:bg-zinc-50"
            >
              <DownloadSimple size={16} aria-hidden="true" />
              <span>CSV</span>
            </a>
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="Tidak ada pendaftar yang cocok"
          description="Ubah kata kunci pencarian atau setel ulang filter untuk melihat pendaftar lainnya."
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-xl border border-zinc-200 bg-white md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-zinc-200 bg-[#FAF9F6] text-xs font-bold text-[#52525B]">
                <tr>
                  <th className="px-4 py-3">No Reg & Waktu</th>
                  <th className="px-4 py-3">Santri</th>
                  <th className="px-4 py-3">Jenjang & Gender</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-[#FAF9F6]">
                    <td className="px-4 py-3 align-top">
                      <p className="tabular-nums font-bold text-[#0F5132]">
                        {r.regNumber}
                      </p>
                      <p className="tabular-nums text-xs text-[#52525B]">
                        {r.createdAtWib}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <p className="font-bold text-[#18181B]">{r.fullName}</p>
                      <p className="tabular-nums text-xs text-[#52525B]">
                        NIK: {r.nik}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <p className="font-semibold text-[#18181B]">
                        {r.educationLevel}
                      </p>
                      <p className="text-xs text-[#52525B]">
                        {GENDER_LABELS[r.gender]}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3 text-right align-top">
                      <Link
                        href={`/admin/pendaftar/${r.id}`}
                        className="inline-flex min-h-[40px] items-center rounded-lg border border-zinc-300 bg-white px-3 text-xs font-bold text-[#18181B] hover:border-[#0F5132] hover:text-[#0F5132]"
                      >
                        Detail & Verifikasi
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Vertical Cards (Zero horizontal overflow) */}
          <div className="space-y-3 md:hidden">
            {rows.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-zinc-200 bg-white p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="tabular-nums text-xs font-extrabold text-[#0F5132]">
                    {r.regNumber}
                  </p>
                  <StatusBadge status={r.status} />
                </div>
                <p className="mt-1.5 text-base font-bold text-[#18181B]">
                  {r.fullName}
                </p>
                <p className="tabular-nums mt-0.5 text-xs text-[#52525B]">
                  {r.educationLevel} • {GENDER_LABELS[r.gender]} • NIK {r.nik}
                </p>
                <p className="tabular-nums mt-0.5 text-xs text-[#52525B]">
                  Daftar: {r.createdAtWib}
                </p>
                <div className="mt-3 pt-3 border-t border-zinc-100">
                  <Link
                    href={`/admin/pendaftar/${r.id}`}
                    className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#E8F3EE] text-xs font-bold text-[#0F5132]"
                  >
                    Buka Detail & Verifikasi
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Server-Side Pagination */}
          {totalPages > 1 ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3">
              <button
                type="button"
                disabled={page <= 1 || isPending}
                onClick={() => applyFilter({ page: page - 1 })}
                className="min-h-[44px] rounded-lg border border-zinc-300 px-4 text-xs font-semibold disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <span className="tabular-nums text-xs font-semibold text-[#52525B]">
                Halaman {page} dari {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || isPending}
                onClick={() => applyFilter({ page: page + 1 })}
                className="min-h-[44px] rounded-lg border border-zinc-300 px-4 text-xs font-semibold disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

