"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, PencilSimple, Plus } from "@phosphor-icons/react";
import {
  adminActivateAcademicYearAction,
  adminSaveAcademicYearAction,
} from "@/app/actions/admin";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";

export interface AcademicYearRow {
  id: number;
  code: string;
  label: string;
  isActive: boolean;
  registrationOpen: boolean;
  quotaSmp: number;
  quotaMa: number;
  quotaKuliah: number;
  quotaTakhosus: number;
  applicantCount: number;
}

export function TahunAjaranClient({ years }: { years: AcademicYearRow[] }) {
  const router = useRouter();
  const { notify } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AcademicYearRow | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    code: "2027",
    label: "2027/2028",
    registrationOpen: true,
    quotaSmp: 120,
    quotaMa: 120,
    quotaKuliah: 60,
    quotaTakhosus: 60,
  });

  function openCreate() {
    setEditing(null);
    setForm({
      code: String(new Date().getFullYear() + 1),
      label: `${new Date().getFullYear() + 1}/${new Date().getFullYear() + 2}`,
      registrationOpen: true,
      quotaSmp: 120,
      quotaMa: 120,
      quotaKuliah: 60,
      quotaTakhosus: 60,
    });
    setModalOpen(true);
  }

  function openEdit(y: AcademicYearRow) {
    setEditing(y);
    setForm({
      code: y.code,
      label: y.label,
      registrationOpen: y.registrationOpen,
      quotaSmp: y.quotaSmp,
      quotaMa: y.quotaMa,
      quotaKuliah: y.quotaKuliah,
      quotaTakhosus: y.quotaTakhosus,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminSaveAcademicYearAction(editing?.id ?? null, form);
      if (!res.ok) {
        notify({ title: "Gagal menyimpan", description: res.error, tone: "error" });
      } else {
        notify({ title: "Tahun ajaran disimpan", tone: "success" });
        setModalOpen(false);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleActivate(id: number) {
    const res = await adminActivateAcademicYearAction(id);
    if (!res.ok) {
      notify({ title: "Gagal mengaktifkan", description: res.error, tone: "error" });
    } else {
      notify({ title: "Tahun ajaran aktif diperbarui", tone: "success" });
      router.refresh();
    }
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
          <span>Tambah Tahun Ajaran</span>
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {years.map((y) => (
          <div
            key={y.id}
            className={`rounded-xl border bg-white p-5 ${
              y.isActive ? "border-[#0F5132]" : "border-zinc-200"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="tabular-nums text-xs font-bold text-[#52525B]">
                  KODE: PPJ-{y.code}-XXXX
                </p>
                <h2 className="mt-0.5 text-lg font-extrabold text-[#18181B]">
                  Tahun Ajaran {y.label}
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {y.isActive ? (
                  <span className="rounded-md bg-[#E8F3EE] px-2.5 py-1 text-xs font-bold text-[#0F5132]">
                    Aktif
                  </span>
                ) : null}
                <span
                  className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                    y.registrationOpen
                      ? "bg-emerald-50 text-[#0F5132]"
                      : "bg-amber-50 text-[#B45309]"
                  }`}
                >
                  {y.registrationOpen ? "Formulir Dibuka" : "Formulir Ditutup"}
                </span>
              </div>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-[#FAF9F6] p-3 text-xs sm:grid-cols-5">
              <div>
                <dt className="text-[#52525B]">Pendaftar</dt>
                <dd className="tabular-nums mt-0.5 text-sm font-bold">{y.applicantCount}</dd>
              </div>
              <div>
                <dt className="text-[#52525B]">Kuota SMP</dt>
                <dd className="tabular-nums mt-0.5 text-sm font-bold">{y.quotaSmp}</dd>
              </div>
              <div>
                <dt className="text-[#52525B]">Kuota MA</dt>
                <dd className="tabular-nums mt-0.5 text-sm font-bold">{y.quotaMa}</dd>
              </div>
              <div>
                <dt className="text-[#52525B]">Kuliah</dt>
                <dd className="tabular-nums mt-0.5 text-sm font-bold">{y.quotaKuliah}</dd>
              </div>
              <div>
                <dt className="text-[#52525B]">Takhosus</dt>
                <dd className="tabular-nums mt-0.5 text-sm font-bold">{y.quotaTakhosus}</dd>
              </div>
            </dl>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => openEdit(y)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-zinc-300 px-3.5 text-xs font-semibold hover:border-[#0F5132]"
              >
                <PencilSimple size={16} aria-hidden="true" />
                <span>Atur Kuota & Buka/Tutup</span>
              </button>
              {!y.isActive ? (
                <button
                  type="button"
                  onClick={() => handleActivate(y.id)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#0F5132] px-3.5 text-xs font-bold text-white hover:bg-[#0B3D26]"
                >
                  <CheckCircle size={16} aria-hidden="true" />
                  <span>Jadikan Tahun Aktif</span>
                </button>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Tahun Ajaran ${editing.label}` : "Tambah Tahun Ajaran Baru"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="y-code" className="block text-sm font-semibold">
                Kode 4 Digit
              </label>
              <input
                id="y-code"
                required
                maxLength={4}
                inputMode="numeric"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.replace(/\D/g, "").slice(0, 4) })}
                className="tabular-nums mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
            <div>
              <label htmlFor="y-label" className="block text-sm font-semibold">
                Label Tahun Ajaran
              </label>
              <input
                id="y-label"
                required
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                placeholder="2026/2027"
                className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="q-smp" className="block text-xs font-semibold">Kuota SMP</label>
              <input id="q-smp" type="number" min={0} value={form.quotaSmp} onChange={(e) => setForm({ ...form, quotaSmp: Number(e.target.value) })} className="tabular-nums mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3" />
            </div>
            <div>
              <label htmlFor="q-ma" className="block text-xs font-semibold">Kuota MA</label>
              <input id="q-ma" type="number" min={0} value={form.quotaMa} onChange={(e) => setForm({ ...form, quotaMa: Number(e.target.value) })} className="tabular-nums mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3" />
            </div>
            <div>
              <label htmlFor="q-kul" className="block text-xs font-semibold">Kuota Kuliah</label>
              <input id="q-kul" type="number" min={0} value={form.quotaKuliah} onChange={(e) => setForm({ ...form, quotaKuliah: Number(e.target.value) })} className="tabular-nums mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3" />
            </div>
            <div>
              <label htmlFor="q-tak" className="block text-xs font-semibold">Kuota Takhosus</label>
              <input id="q-tak" type="number" min={0} value={form.quotaTakhosus} onChange={(e) => setForm({ ...form, quotaTakhosus: Number(e.target.value) })} className="tabular-nums mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3" />
            </div>
          </div>

          <label className="flex min-h-[44px] items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={form.registrationOpen}
              onChange={(e) => setForm({ ...form, registrationOpen: e.target.checked })}
              className="h-5 w-5 accent-[#0F5132]"
            />
            <span>Buka formulir pendaftaran publik untuk tahun ajaran ini</span>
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
              {saving ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

