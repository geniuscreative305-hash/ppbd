"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { DownloadSimple, PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import type { Gender } from "@/db/schema";
import {
  adminDeleteDormRoomAction,
  adminSaveDormRoomAction,
} from "@/app/actions/admin";
import { GENDER_LABELS } from "@/lib/formatters";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";
import { EmptyState } from "@/components/ui/StateBlocks";

export interface DormRoomAdminRow {
  id: number;
  dormName: string;
  roomNumber: string;
  gender: Gender;
  capacity: number;
  supervisorName: string | null;
  isActive: boolean;
  occupied: number;
}

export function AsramaClient({ rooms }: { rooms: DormRoomAdminRow[] }) {
  const router = useRouter();
  const { notify } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DormRoomAdminRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DormRoomAdminRow | null>(null);

  const [form, setForm] = useState({
    dormName: "",
    roomNumber: "",
    gender: "LAKI_LAKI" as Gender,
    capacity: 12,
    supervisorName: "",
    isActive: true,
  });

  function openCreate() {
    setEditing(null);
    setForm({
      dormName: "",
      roomNumber: "",
      gender: "LAKI_LAKI",
      capacity: 12,
      supervisorName: "",
      isActive: true,
    });
    setModalOpen(true);
  }

  function openEdit(room: DormRoomAdminRow) {
    setEditing(room);
    setForm({
      dormName: room.dormName,
      roomNumber: room.roomNumber,
      gender: room.gender,
      capacity: room.capacity,
      supervisorName: room.supervisorName ?? "",
      isActive: room.isActive,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminSaveDormRoomAction(editing?.id ?? null, form);
      if (!res.ok) {
        notify({ title: "Gagal menyimpan kamar", description: res.error, tone: "error" });
      } else {
        notify({
          title: editing ? "Kamar diperbarui" : "Kamar asrama ditambahkan",
          tone: "success",
        });
        setModalOpen(false);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const res = await adminDeleteDormRoomAction(deleteTarget.id);
    if (!res.ok) {
      notify({ title: "Gagal menghapus kamar", description: res.error, tone: "error" });
    } else {
      notify({ title: "Kamar asrama dihapus", tone: "success" });
      router.refresh();
    }
    setDeleteTarget(null);
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#0F5132] px-4 text-sm font-bold text-white hover:bg-[#0B3D26]"
        >
          <Plus size={18} aria-hidden="true" />
          <span>Tambah Kamar Asrama</span>
        </button>
      </div>

      {rooms.length === 0 ? (
        <EmptyState
          title="Belum ada master kamar asrama"
          description="Tambahkan kamar asrama putra dan putri beserta kapasitas maksimalnya."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((rm) => {
            const pct = Math.min(100, Math.round((rm.occupied / rm.capacity) * 100));
            return (
              <div
                key={rm.id}
                className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#0F5132]">
                        {GENDER_LABELS[rm.gender]}
                      </p>
                      <h2 className="mt-0.5 text-base font-bold text-[#18181B]">
                        {rm.dormName} • Kamar {rm.roomNumber}
                      </h2>
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        rm.isActive
                          ? "bg-[#E8F3EE] text-[#0F5132]"
                          : "bg-zinc-100 text-zinc-500"
                      }`}
                    >
                      {rm.isActive ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-[#52525B]">
                    Musyrif/Pengurus: {rm.supervisorName || "-"}
                  </p>

                  <div className="mt-4">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-[#52525B]">Keterisian</span>
                      <span className="tabular-nums text-[#18181B]">
                        {rm.occupied} / {rm.capacity} santri
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-md bg-zinc-100">
                      <div
                        className={`h-full ${
                          rm.occupied >= rm.capacity ? "bg-[#B45309]" : "bg-[#0F5132]"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-zinc-200 pt-3">
                  <a
                    href={`/api/export/asrama?format=xlsx&roomId=${rm.id}`}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-zinc-300 px-2.5 text-xs font-semibold hover:border-[#0F5132]"
                  >
                    <DownloadSimple size={15} aria-hidden="true" />
                    <span>Excel</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => openEdit(rm)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-zinc-300 px-2.5 text-xs font-semibold hover:border-[#0F5132]"
                  >
                    <PencilSimple size={15} aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(rm)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash size={15} aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Kamar Asrama" : "Tambah Kamar Asrama"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="d-name" className="block text-sm font-semibold">
              Nama Asrama
            </label>
            <input
              id="d-name"
              required
              value={form.dormName}
              onChange={(e) => setForm({ ...form, dormName: e.target.value })}
              placeholder="Contoh: Asrama Putra Al-Falah"
              className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="d-num" className="block text-sm font-semibold">
                Nomor Kamar
              </label>
              <input
                id="d-num"
                required
                value={form.roomNumber}
                onChange={(e) => setForm({ ...form, roomNumber: e.target.value })}
                placeholder="A-01"
                className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
            <div>
              <label htmlFor="d-cap" className="block text-sm font-semibold">
                Kapasitas
              </label>
              <input
                id="d-cap"
                type="number"
                min={1}
                max={200}
                required
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                className="tabular-nums mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
          </div>
          <div>
            <label htmlFor="d-gender" className="block text-sm font-semibold">
              Peruntukan Gender (Gender-Lock)
            </label>
            <select
              id="d-gender"
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}
              className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 bg-white px-3"
            >
              <option value="LAKI_LAKI">Laki-Laki (Putra)</option>
              <option value="PEREMPUAN">Perempuan (Putri)</option>
            </select>
          </div>
          <div>
            <label htmlFor="d-sup" className="block text-sm font-semibold">
              Nama Pengurus / Musyrif (Opsional)
            </label>
            <input
              id="d-sup"
              value={form.supervisorName}
              onChange={(e) => setForm({ ...form, supervisorName: e.target.value })}
              className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>
          <label className="flex min-h-[44px] items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="h-5 w-5 accent-[#0F5132]"
            />
            <span>Kamar aktif menerima penempatan santri</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[44px] rounded-lg border border-zinc-300 px-4 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-lg bg-[#0F5132] px-5 text-sm font-bold text-white"
            >
              {saving ? "Menyimpan..." : "Simpan Kamar"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Kamar Asrama"
        description={
          deleteTarget
            ? `Hapus ${deleteTarget.dormName} Kamar ${deleteTarget.roomNumber}?`
            : undefined
        }
      >
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setDeleteTarget(null)}
            className="min-h-[44px] rounded-lg border border-zinc-300 px-4 text-sm font-semibold"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="min-h-[44px] rounded-lg bg-red-600 px-4 text-sm font-bold text-white"
          >
            Ya, Hapus
          </button>
        </div>
      </Modal>
    </div>
  );
}

