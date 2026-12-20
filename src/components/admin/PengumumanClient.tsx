"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  PencilSimple,
  Plus,
  PushPin,
  Trash,
  UploadSimple,
} from "@phosphor-icons/react";
import {
  adminDeleteAnnouncementAction,
  adminSaveAnnouncementAction,
  adminTogglePinAnnouncementAction,
} from "@/app/actions/admin";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";
import { EmptyState } from "@/components/ui/StateBlocks";

export interface AnnouncementAdminRow {
  id: string;
  slug: string;
  title: string;
  contentText: string;
  isPinned: boolean;
  isPublished: boolean;
  attachmentBlobUrl: string | null;
  attachmentPathname: string | null;
  attachmentMime: string | null;
  publishedAtWib: string;
}

export function PengumumanClient({ items }: { items: AnnouncementAdminRow[] }) {
  const router = useRouter();
  const { notify } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AnnouncementAdminRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AnnouncementAdminRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    title: "",
    contentText: "",
    isPinned: false,
    isPublished: true,
    attachmentBlobUrl: null as string | null,
    attachmentPathname: null as string | null,
    attachmentMime: null as string | null,
    removeAttachment: false,
  });

  function openCreate() {
    setEditing(null);
    setForm({
      title: "",
      contentText: "",
      isPinned: false,
      isPublished: true,
      attachmentBlobUrl: null,
      attachmentPathname: null,
      attachmentMime: null,
      removeAttachment: false,
    });
    setModalOpen(true);
  }

  function openEdit(item: AnnouncementAdminRow) {
    setEditing(item);
    setForm({
      title: item.title,
      contentText: item.contentText,
      isPinned: item.isPinned,
      isPublished: item.isPublished,
      attachmentBlobUrl: item.attachmentBlobUrl,
      attachmentPathname: item.attachmentPathname,
      attachmentMime: item.attachmentMime,
      removeAttachment: false,
    });
    setModalOpen(true);
  }

  async function handleUploadAttachment(file: File | null) {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("scope", "announcement");
      fd.set("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const body = (await res.json()) as {
        ok?: boolean;
        url?: string;
        pathname?: string;
        mimeType?: string;
        error?: string;
      };
      if (!res.ok || !body.ok || !body.url) {
        notify({ title: "Unggah lampiran gagal", description: body.error, tone: "error" });
      } else {
        setForm((prev) => ({
          ...prev,
          attachmentBlobUrl: body.url!,
          attachmentPathname: body.pathname ?? null,
          attachmentMime: body.mimeType ?? null,
          removeAttachment: false,
        }));
        notify({ title: "Lampiran berhasil diunggah", tone: "success" });
      }
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminSaveAnnouncementAction(editing?.id ?? null, form);
      if (!res.ok) {
        notify({ title: "Gagal menyimpan pengumuman", description: res.error, tone: "error" });
      } else {
        notify({ title: "Pengumuman disimpan", tone: "success" });
        setModalOpen(false);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePin(item: AnnouncementAdminRow) {
    const res = await adminTogglePinAnnouncementAction(item.id, !item.isPinned);
    if (!res.ok) {
      notify({ title: "Gagal mengubah sematan", description: res.error, tone: "error" });
    } else {
      notify({
        title: !item.isPinned ? "Pengumuman disematkan ke atas" : "Sematan dilepas",
        tone: "success",
      });
      router.refresh();
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const res = await adminDeleteAnnouncementAction(deleteTarget.id);
    if (!res.ok) {
      notify({ title: "Gagal menghapus", description: res.error, tone: "error" });
    } else {
      notify({ title: "Pengumuman dihapus", tone: "success" });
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
          <span>Buat Pengumuman</span>
        </button>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Belum ada pengumuman"
          description="Buat pengumuman resmi untuk ditampilkan di Landing Page dan Portal Santri."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-zinc-200 bg-white p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span
                      className={`rounded-md px-2 py-0.5 font-bold ${
                        item.isPublished
                          ? "bg-[#E8F3EE] text-[#0F5132]"
                          : "bg-zinc-100 text-zinc-600"
                      }`}
                    >
                      {item.isPublished ? "Terbit" : "Draf"}
                    </span>
                    {item.isPinned ? (
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 font-bold text-[#B45309]">
                        Disematkan
                      </span>
                    ) : null}
                    <span className="text-[#52525B]">{item.publishedAtWib}</span>
                  </div>
                  <h2 className="mt-1.5 text-base font-bold text-[#18181B]">
                    {item.title}
                  </h2>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleTogglePin(item)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-zinc-300 px-3 text-xs font-semibold hover:border-[#B45309]"
                  >
                    <PushPin size={15} weight={item.isPinned ? "fill" : "regular"} aria-hidden="true" />
                    <span>{item.isPinned ? "Lepas Pin" : "Sematkan"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-zinc-300 px-3 text-xs font-semibold"
                  >
                    <PencilSimple size={15} aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700"
                  >
                    <Trash size={15} aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>

              <p className="mt-2 line-clamp-2 text-sm text-[#52525B]">
                {item.contentText}
              </p>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Pengumuman" : "Buat Pengumuman Baru"}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="ann-title" className="block text-sm font-semibold">
              Judul Pengumuman
            </label>
            <input
              id="ann-title"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>

          <div>
            <label htmlFor="ann-body" className="block text-sm font-semibold">
              Isi Pengumuman (Teks Terstruktur Aman)
            </label>
            <textarea
              id="ann-body"
              rows={7}
              required
              value={form.contentText}
              onChange={(e) => setForm({ ...form, contentText: e.target.value })}
              placeholder="Pisahkan paragraf dengan baris kosong..."
              className="mt-1 w-full rounded-lg border border-zinc-300 p-3"
            />
          </div>

          <div className="rounded-xl border border-zinc-200 bg-[#FAF9F6] p-3.5">
            <p className="text-xs font-bold text-[#18181B]">
              Lampiran Opsional (JPG, PNG, atau PDF maks 2 MB)
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold">
                <UploadSimple size={16} aria-hidden="true" />
                <span>{uploading ? "Mengunggah..." : "Unggah Lampiran"}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  disabled={uploading}
                  className="sr-only"
                  onChange={(e) => handleUploadAttachment(e.target.files?.[0] ?? null)}
                />
              </label>
              {form.attachmentBlobUrl && !form.removeAttachment ? (
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      attachmentBlobUrl: null,
                      removeAttachment: true,
                    }))
                  }
                  className="min-h-[42px] rounded-lg px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  Hapus Lampiran
                </button>
              ) : null}
            </div>
            {form.attachmentBlobUrl && !form.removeAttachment ? (
              <p className="mt-2 truncate text-xs text-[#0F5132]">
                Lampiran terpasang ({form.attachmentMime || "berkas"})
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                className="h-5 w-5 accent-[#0F5132]"
              />
              <span>Terbitkan ke publik</span>
            </label>
            <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={form.isPinned}
                onChange={(e) => setForm({ ...form, isPinned: e.target.checked })}
                className="h-5 w-5 accent-[#B45309]"
              />
              <span>Sematkan paling atas</span>
            </label>
          </div>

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
              disabled={saving || uploading}
              className="min-h-[44px] rounded-lg bg-[#0F5132] px-5 text-sm font-bold text-white"
            >
              {saving ? "Menyimpan..." : "Simpan Pengumuman"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Pengumuman"
        description={deleteTarget ? `Hapus pengumuman "${deleteTarget.title}"?` : undefined}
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

