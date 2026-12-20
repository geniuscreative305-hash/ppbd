"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { PencilSimple, Plus } from "@phosphor-icons/react";
import type { AdminRole } from "@/db/schema";
import {
  adminCreateUserAction,
  adminUpdateUserAction,
} from "@/app/actions/admin";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";

export interface AdminUserRow {
  id: string;
  fullName: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  lastLoginAtWib: string;
}

export function UsersClient({
  users,
  currentAdminId,
}: {
  users: AdminUserRow[];
  currentAdminId: string;
}) {
  const router = useRouter();
  const { notify } = useToast();

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<AdminUserRow | null>(null);
  const [saving, setSaving] = useState(false);

  const [createForm, setCreateForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "VERIFIKATOR" as AdminRole,
    isActive: true,
  });

  const [editForm, setEditForm] = useState({
    fullName: "",
    role: "VERIFIKATOR" as AdminRole,
    isActive: true,
    newPassword: "",
  });

  function openEdit(u: AdminUserRow) {
    setEditing(u);
    setEditForm({
      fullName: u.fullName,
      role: u.role,
      isActive: u.isActive,
      newPassword: "",
    });
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminCreateUserAction(createForm);
      if (!res.ok) {
        notify({ title: "Gagal membuat akun", description: res.error, tone: "error" });
      } else {
        notify({ title: "Akun admin berhasil dibuat", tone: "success" });
        setCreateOpen(false);
        setCreateForm({
          fullName: "",
          email: "",
          password: "",
          role: "VERIFIKATOR",
          isActive: true,
        });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await adminUpdateUserAction({
        userId: editing.id,
        fullName: editForm.fullName,
        role: editForm.role,
        isActive: editForm.isActive,
        newPassword: editForm.newPassword.trim() || undefined,
      });
      if (!res.ok) {
        notify({ title: "Gagal memperbarui akun", description: res.error, tone: "error" });
      } else {
        notify({ title: "Akun admin diperbarui", tone: "success" });
        setEditing(null);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#0F5132] px-4 text-sm font-bold text-white hover:bg-[#0B3D26]"
        >
          <Plus size={18} aria-hidden="true" />
          <span>Tambah User Admin</span>
        </button>
      </div>

      {/* Desktop Table */}
      <div className="hidden overflow-hidden rounded-xl border border-zinc-200 bg-white md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-zinc-200 bg-[#FAF9F6] text-xs font-bold text-[#52525B]">
            <tr>
              <th className="px-4 py-3">Nama & Email</th>
              <th className="px-4 py-3">Peran (RBAC)</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Login Terakhir</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <p className="font-bold text-[#18181B]">
                    {u.fullName}
                    {u.id === currentAdminId ? (
                      <span className="ml-1.5 text-xs font-normal text-[#0F5132]">
                        (Anda)
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-[#52525B]">{u.email}</p>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                      u.role === "SUPER_ADMIN"
                        ? "bg-[#E8F3EE] text-[#0F5132]"
                        : "bg-amber-50 text-[#B45309]"
                    }`}
                  >
                    {u.role === "SUPER_ADMIN" ? "Super Admin" : "Verifikator"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                      u.isActive
                        ? "bg-emerald-50 text-[#0F5132]"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    {u.isActive ? "Aktif" : "Nonaktif"}
                  </span>
                </td>
                <td className="tabular-nums px-4 py-3 text-xs text-[#52525B]">
                  {u.lastLoginAtWib}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => openEdit(u)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-zinc-300 px-3 text-xs font-semibold hover:border-[#0F5132]"
                  >
                    <PencilSimple size={15} aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {users.map((u) => (
          <div key={u.id} className="rounded-xl border border-zinc-200 bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold text-[#18181B]">{u.fullName}</p>
                <p className="text-xs text-[#52525B]">{u.email}</p>
              </div>
              <span className="rounded-md bg-[#E8F3EE] px-2 py-0.5 text-xs font-bold text-[#0F5132]">
                {u.role === "SUPER_ADMIN" ? "Super Admin" : "Verifikator"}
              </span>
            </div>
            <p className="mt-2 text-xs text-[#52525B]">
              Status: {u.isActive ? "Aktif" : "Nonaktif"} • Login: {u.lastLoginAtWib}
            </p>
            <button
              type="button"
              onClick={() => openEdit(u)}
              className="mt-3 min-h-[44px] w-full rounded-lg border border-zinc-300 text-xs font-bold"
            >
              Edit Akun
            </button>
          </div>
        ))}
      </div>

      {/* Create Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tambah Akun Admin Baru"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="cu-name" className="block text-sm font-semibold">
              Nama Lengkap
            </label>
            <input
              id="cu-name"
              required
              value={createForm.fullName}
              onChange={(e) =>
                setCreateForm({ ...createForm, fullName: e.target.value })
              }
              className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>
          <div>
            <label htmlFor="cu-email" className="block text-sm font-semibold">
              Email Login
            </label>
            <input
              id="cu-email"
              type="email"
              required
              value={createForm.email}
              onChange={(e) =>
                setCreateForm({ ...createForm, email: e.target.value })
              }
              className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>
          <div>
            <label htmlFor="cu-pass" className="block text-sm font-semibold">
              Kata Sandi Awal (Minimal 8 Karakter)
            </label>
            <input
              id="cu-pass"
              type="password"
              required
              minLength={8}
              value={createForm.password}
              onChange={(e) =>
                setCreateForm({ ...createForm, password: e.target.value })
              }
              className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>
          <div>
            <label htmlFor="cu-role" className="block text-sm font-semibold">
              Peran Akses
            </label>
            <select
              id="cu-role"
              value={createForm.role}
              onChange={(e) =>
                setCreateForm({ ...createForm, role: e.target.value as AdminRole })
              }
              className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 bg-white px-3"
            >
              <option value="VERIFIKATOR">Verifikator (Operasional Terbatas)</option>
              <option value="SUPER_ADMIN">Super Admin (Akses Penuh)</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="min-h-[44px] rounded-lg border border-zinc-300 px-4 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-lg bg-[#0F5132] px-5 text-sm font-bold text-white"
            >
              {saving ? "Menyimpan..." : "Buat Akun"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Edit Akun: ${editing?.email ?? ""}`}
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          <div>
            <label htmlFor="eu-name" className="block text-sm font-semibold">
              Nama Lengkap
            </label>
            <input
              id="eu-name"
              required
              value={editForm.fullName}
              onChange={(e) =>
                setEditForm({ ...editForm, fullName: e.target.value })
              }
              className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>
          <div>
            <label htmlFor="eu-role" className="block text-sm font-semibold">
              Peran Akses
            </label>
            <select
              id="eu-role"
              value={editForm.role}
              onChange={(e) =>
                setEditForm({ ...editForm, role: e.target.value as AdminRole })
              }
              className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 bg-white px-3"
            >
              <option value="VERIFIKATOR">Verifikator</option>
              <option value="SUPER_ADMIN">Super Admin</option>
            </select>
          </div>
          <div>
            <label htmlFor="eu-pass" className="block text-sm font-semibold">
              Kata Sandi Baru (Kosongkan jika tidak diganti)
            </label>
            <input
              id="eu-pass"
              type="password"
              minLength={8}
              value={editForm.newPassword}
              onChange={(e) =>
                setEditForm({ ...editForm, newPassword: e.target.value })
              }
              className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>
          <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={editForm.isActive}
              onChange={(e) =>
                setEditForm({ ...editForm, isActive: e.target.checked })
              }
              className="h-5 w-5 accent-[#0F5132]"
            />
            <span>Akun aktif (dapat masuk ke Panel Admin)</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="min-h-[44px] rounded-lg border border-zinc-300 px-4 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-lg bg-[#0F5132] px-5 text-sm font-bold text-white"
            >
              {saving ? "Menyimpan..." : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

