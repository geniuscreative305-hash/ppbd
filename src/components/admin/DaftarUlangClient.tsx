"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, DownloadSimple } from "@phosphor-icons/react";
import type { EducationLevel, Gender } from "@/db/schema";
import {
  adminAssignDormRoomAction,
  adminToggleReregisterAction,
} from "@/app/actions/admin";
import { GENDER_LABELS } from "@/lib/formatters";
import { useToast } from "@/components/ui/ToastProvider";
import { EmptyState } from "@/components/ui/StateBlocks";

export interface AcceptedSantriRow {
  id: string;
  regNumber: string;
  fullName: string;
  educationLevel: EducationLevel;
  gender: Gender;
  isReregistered: boolean;
  reregisteredAtWib: string | null;
  dormRoomId: number | null;
}

export interface RoomOption {
  id: number;
  dormName: string;
  roomNumber: string;
  gender: Gender;
  capacity: number;
  occupied: number;
}

export function DaftarUlangClient({
  rows,
  rooms,
  yearId,
}: {
  rows: AcceptedSantriRow[];
  rooms: RoomOption[];
  yearId: number | null;
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [genderFilter, setGenderFilter] = useState<"" | Gender>("");
  const [query, setQuery] = useState("");

  const filtered = rows.filter((r) => {
    if (genderFilter && r.gender !== genderFilter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.regNumber.toLowerCase().includes(q)
      );
    }
    return true;
  });

  function handleToggleRereg(row: AcceptedSantriRow) {
    setBusyId(row.id);
    startTransition(async () => {
      const res = await adminToggleReregisterAction(row.id, !row.isReregistered);
      setBusyId(null);
      if (!res.ok) {
        notify({ title: "Gagal memperbarui daftar ulang", description: res.error, tone: "error" });
      } else {
        notify({
          title: !row.isReregistered
            ? `${row.fullName} ditandai Sudah Daftar Ulang`
            : `Daftar ulang ${row.fullName} dibatalkan`,
          tone: "success",
        });
        router.refresh();
      }
    });
  }

  function handleAssignRoom(row: AcceptedSantriRow, roomIdStr: string) {
    const nextRoomId = roomIdStr ? Number(roomIdStr) : null;
    setBusyId(row.id);
    startTransition(async () => {
      const res = await adminAssignDormRoomAction(row.id, nextRoomId);
      setBusyId(null);
      if (!res.ok) {
        notify({
          title: "Penempatan kamar ditolak",
          description: res.error,
          tone: "error",
        });
      } else {
        notify({ title: "Penempatan kamar diperbarui", tone: "success" });
        router.refresh();
      }
    });
  }

  const exportQuery = yearId ? `&yearId=${yearId}` : "";

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama / nomor registrasi santri diterima..."
            className="min-h-[44px] flex-1 rounded-lg border border-zinc-300 px-3 focus:border-[#0F5132] focus:outline-none"
          />
          <select
            aria-label="Filter Gender"
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value as "" | Gender)}
            className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-3"
          >
            <option value="">Semua Gender</option>
            <option value="LAKI_LAKI">Putra (Laki-Laki)</option>
            <option value="PEREMPUAN">Putri (Perempuan)</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/export/asrama?format=xlsx${exportQuery}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#0F5132] bg-[#E8F3EE] px-3.5 text-xs font-bold text-[#0F5132] hover:bg-[#0F5132] hover:text-white"
          >
            <DownloadSimple size={16} aria-hidden="true" />
            <span>Export Kamar (Excel)</span>
          </a>
          <a
            href={`/api/export/asrama?format=csv${exportQuery}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 text-xs font-semibold"
          >
            <DownloadSimple size={16} aria-hidden="true" />
            <span>CSV</span>
          </a>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada santri berstatus Diterima"
          description="Santri yang statusnya diubah menjadi Diterima pada halaman Pendaftar akan otomatis muncul di sini untuk daftar ulang dan penempatan kamar."
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-xl border border-zinc-200 bg-white md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-zinc-200 bg-[#FAF9F6] text-xs font-bold text-[#52525B]">
                <tr>
                  <th className="px-4 py-3">Santri</th>
                  <th className="px-4 py-3">Jenjang & Gender</th>
                  <th className="px-4 py-3">Daftar Ulang</th>
                  <th className="px-4 py-3">Penempatan Kamar (Gender-Lock)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {filtered.map((row) => {
                  const matchingRooms = rooms.filter((rm) => rm.gender === row.gender);
                  const disabled = isPending && busyId === row.id;
                  return (
                    <tr key={row.id} className="hover:bg-[#FAF9F6]">
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#18181B]">{row.fullName}</p>
                        <p className="tabular-nums text-xs text-[#0F5132]">
                          {row.regNumber}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{row.educationLevel}</p>
                        <p className="text-xs text-[#52525B]">
                          {GENDER_LABELS[row.gender]}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => handleToggleRereg(row)}
                          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors ${
                            row.isReregistered
                              ? "border-[#B7DFC8] bg-[#E8F3EE] text-[#0F5132]"
                              : "border-zinc-300 bg-white text-[#52525B] hover:border-[#0F5132]"
                          }`}
                        >
                          <CheckCircle
                            size={16}
                            weight={row.isReregistered ? "fill" : "regular"}
                            aria-hidden="true"
                          />
                          <span>
                            {row.isReregistered ? "Sudah Daftar Ulang" : "Tandai Daftar Ulang"}
                          </span>
                        </button>
                        {row.reregisteredAtWib ? (
                          <p className="tabular-nums mt-1 text-[11px] text-[#52525B]">
                            {row.reregisteredAtWib}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Kamar untuk ${row.fullName}`}
                          disabled={disabled}
                          value={row.dormRoomId ? String(row.dormRoomId) : ""}
                          onChange={(e) => handleAssignRoom(row, e.target.value)}
                          className="min-h-[42px] w-full max-w-xs rounded-lg border border-zinc-300 bg-white px-3 text-xs font-medium focus:border-[#0F5132] focus:outline-none"
                        >
                          <option value="">-- Belum Ditempatkan --</option>
                          {matchingRooms.map((rm) => {
                            const full = rm.occupied >= rm.capacity && rm.id !== row.dormRoomId;
                            return (
                              <option
                                key={rm.id}
                                value={String(rm.id)}
                                disabled={full}
                              >
                                {rm.dormName} - Kamar {rm.roomNumber} ({rm.occupied}/{rm.capacity})
                                {full ? " [PENUH]" : ""}
                              </option>
                            );
                          })}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((row) => {
              const matchingRooms = rooms.filter((rm) => rm.gender === row.gender);
              const disabled = isPending && busyId === row.id;
              return (
                <div
                  key={row.id}
                  className="rounded-xl border border-zinc-200 bg-white p-4 space-y-3"
                >
                  <div>
                    <p className="tabular-nums text-xs font-extrabold text-[#0F5132]">
                      {row.regNumber}
                    </p>
                    <p className="text-base font-bold text-[#18181B]">
                      {row.fullName}
                    </p>
                    <p className="text-xs text-[#52525B]">
                      {row.educationLevel} • {GENDER_LABELS[row.gender]}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleToggleRereg(row)}
                    className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border text-xs font-bold ${
                      row.isReregistered
                        ? "border-[#B7DFC8] bg-[#E8F3EE] text-[#0F5132]"
                        : "border-zinc-300 bg-white text-[#18181B]"
                    }`}
                  >
                    <CheckCircle
                      size={17}
                      weight={row.isReregistered ? "fill" : "regular"}
                      aria-hidden="true"
                    />
                    <span>
                      {row.isReregistered ? "Sudah Daftar Ulang" : "Tandai Daftar Ulang"}
                    </span>
                  </button>

                  <div>
                    <label
                      htmlFor={`m-room-${row.id}`}
                      className="block text-xs font-semibold text-[#52525B]"
                    >
                      Kamar Asrama ({GENDER_LABELS[row.gender]})
                    </label>
                    <select
                      id={`m-room-${row.id}`}
                      disabled={disabled}
                      value={row.dormRoomId ? String(row.dormRoomId) : ""}
                      onChange={(e) => handleAssignRoom(row, e.target.value)}
                      className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm"
                    >
                      <option value="">-- Belum Ditempatkan --</option>
                      {matchingRooms.map((rm) => {
                        const full = rm.occupied >= rm.capacity && rm.id !== row.dormRoomId;
                        return (
                          <option
                            key={rm.id}
                            value={String(rm.id)}
                            disabled={full}
                          >
                            {rm.dormName} - {rm.roomNumber} ({rm.occupied}/{rm.capacity})
                            {full ? " [PENUH]" : ""}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

