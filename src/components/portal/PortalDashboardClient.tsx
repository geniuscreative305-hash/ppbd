"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bed,
  CheckCircle,
  Eye,
  FilePdf,
  LockSimple,
  SignOut,
  UploadSimple,
  WarningCircle,
} from "@phosphor-icons/react";
import type {
  DocType,
  EducationLevel,
  Gender,
  RegistrationStatus,
} from "@/db/schema";
import {
  portalLogoutAction,
  portalUpdateBiodataAction,
} from "@/app/actions/portal";
import {
  DOC_TYPE_LABELS,
  FATHER_JOB_OPTIONS,
  GENDER_LABELS,
  INCOME_RANGE_OPTIONS,
  MOTHER_JOB_OPTIONS,
  formatFileSize,
  formatWibDate,
  formatWibDateTime,
} from "@/lib/formatters";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";

export interface PortalDashboardData {
  id: string;
  regNumber: string;
  academicYearLabel: string;
  status: RegistrationStatus;
  verificationNote: string | null;
  isReregistered: boolean;
  reregisteredAtWib: string | null;
  dormRoom: {
    dormName: string;
    roomNumber: string;
    supervisorName: string | null;
  } | null;
  email: string;
  fullName: string;
  educationLevel: EducationLevel;
  nik: string;
  kkNumber: string;
  nisn: string | null;
  gender: Gender;
  birthPlace: string;
  birthDate: string;
  fullAddress: string;
  phoneWa: string;
  fatherName: string;
  fatherJob: string;
  fatherIncome: string;
  motherName: string;
  motherJob: string;
  motherIncome: string;
  createdAtWib: string;
  documents: Array<{
    id: string;
    docType: DocType;
    mimeType: string;
    fileSizeBytes: number;
    uploadedAtWib: string;
  }>;
  announcements: Array<{
    id: string;
    slug: string;
    title: string;
    publishedAt: string | null;
    isPinned: boolean;
  }>;
}

const ALL_DOC_SLOTS: Array<{ type: DocType; accept: string; hint: string }> = [
  { type: "PAS_FOTO", accept: "image/jpeg,image/png", hint: "JPG/PNG, maks 2 MB" },
  { type: "KK", accept: "image/jpeg,image/png,application/pdf", hint: "JPG/PNG/PDF, maks 2 MB" },
  { type: "AKTA_LAHIR", accept: "image/jpeg,image/png,application/pdf", hint: "JPG/PNG/PDF, maks 2 MB" },
  { type: "IJAZAH_SKL", accept: "image/jpeg,image/png,application/pdf", hint: "JPG/PNG/PDF, maks 2 MB" },
];

export function PortalDashboardClient({ data }: { data: PortalDashboardData }) {
  const router = useRouter();
  const { notify } = useToast();

  const isLocked = data.status === "DITERIMA" || data.status === "DITOLAK";
  const isAccepted = data.status === "DITERIMA";

  const [activeTab, setActiveTab] = useState<"ringkasan" | "biodata" | "berkas">(
    "ringkasan"
  );
  const [saving, setSaving] = useState(false);
  const [uploadingType, setUploadingType] = useState<DocType | null>(null);

  const [form, setForm] = useState({
    email: data.email,
    fullName: data.fullName,
    educationLevel: data.educationLevel,
    nik: data.nik,
    kkNumber: data.kkNumber,
    nisn: data.nisn ?? "",
    gender: data.gender,
    birthPlace: data.birthPlace,
    birthDate: data.birthDate,
    fullAddress: data.fullAddress,
    phoneWa: data.phoneWa,
    fatherName: data.fatherName,
    fatherJob: data.fatherJob,
    fatherIncome: data.fatherIncome,
    motherName: data.motherName,
    motherJob: data.motherJob,
    motherIncome: data.motherIncome,
  });

  const docMap = new Map(data.documents.map((d) => [d.docType, d]));

  async function handleSaveBiodata(e: React.FormEvent) {
    e.preventDefault();
    if (isLocked) return;
    setSaving(true);
    try {
      const res = await portalUpdateBiodataAction({
        ...form,
        nisn: form.nisn.trim() || null,
      });
      if (!res.ok) {
        notify({
          title: "Gagal menyimpan biodata",
          description: res.error,
          tone: "error",
        });
      } else {
        notify({
          title: "Biodata berhasil diperbarui",
          description:
            data.status === "PERLU_PERBAIKAN"
              ? "Status kembali ke Menunggu Verifikasi untuk dicek panitia."
              : undefined,
          tone: "success",
        });
        router.refresh();
      }
    } catch {
      notify({ title: "Koneksi terputus", tone: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function handleUploadDoc(docType: DocType, file: File | null) {
    if (!file || isLocked) return;
    if (file.size > 2 * 1024 * 1024) {
      notify({
        title: "Ukuran berkas melebihi 2 MB",
        tone: "error",
      });
      return;
    }

    setUploadingType(docType);
    try {
      const fd = new FormData();
      fd.set("scope", "santri_doc");
      fd.set("docType", docType);
      fd.set("file", file);

      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const body = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !body.ok) {
        notify({
          title: "Unggah gagal",
          description: body.error || "Periksa format berkas Anda.",
          tone: "error",
        });
      } else {
        notify({
          title: `${DOC_TYPE_LABELS[docType]} berhasil disimpan`,
          tone: "success",
        });
        router.refresh();
      }
    } catch {
      notify({ title: "Gagal menghubungi server", tone: "error" });
    } finally {
      setUploadingType(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="tabular-nums rounded-lg bg-[#E8F3EE] px-2.5 py-1 text-xs font-extrabold text-[#0F5132]">
                {data.regNumber}
              </span>
              <StatusBadge status={data.status} />
            </div>
            <h1 className="mt-2.5 text-xl font-extrabold text-[#18181B] sm:text-2xl">
              {data.fullName}
            </h1>
            <p className="mt-0.5 text-xs text-[#52525B] sm:text-sm">
              Jenjang {data.educationLevel} • Tahun Ajaran {data.academicYearLabel} • Terdaftar{" "}
              {data.createdAtWib}
            </p>
          </div>

          <form action={portalLogoutAction}>
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-[#18181B] hover:bg-zinc-50"
            >
              <SignOut size={18} aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </form>
        </div>

        {data.verificationNote ? (
          <div
            className={`mt-4 rounded-xl border p-4 text-sm ${
              data.status === "PERLU_PERBAIKAN"
                ? "border-orange-200 bg-orange-50 text-orange-950"
                : data.status === "DITOLAK"
                  ? "border-red-200 bg-red-50 text-red-950"
                  : "border-[#B7DFC8] bg-[#E8F3EE] text-[#0F5132]"
            }`}
          >
            <p className="text-xs font-bold">Catatan Verifikator Panitia</p>
            <p className="mt-1 leading-relaxed">{data.verificationNote}</p>
          </div>
        ) : null}
      </div>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Menu Portal Santri"
        className="grid grid-cols-3 gap-2 rounded-xl border border-zinc-200 bg-white p-1.5"
      >
        {(
          [
            { id: "ringkasan", label: "Ringkasan & PDF" },
            { id: "biodata", label: isLocked ? "Biodata (Terkunci)" : "Revisi Biodata" },
            { id: "berkas", label: `Berkas (${data.documents.length}/4)` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={activeTab === t.id}
            onClick={() => setActiveTab(t.id)}
            className={`min-h-[44px] rounded-lg px-2 text-xs font-bold transition-colors sm:text-sm ${
              activeTab === t.id
                ? "bg-[#0F5132] text-white"
                : "text-[#52525B] hover:bg-zinc-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Ringkasan, PDF, Asrama, Pengumuman */}
      {activeTab === "ringkasan" ? (
        <div className="space-y-5">
          {/* Daftar Ulang & Kamar Asrama (if DITERIMA) */}
          {isAccepted ? (
            <div className="rounded-2xl border border-[#B7DFC8] bg-[#E8F3EE] p-5 sm:p-6">
              <div className="flex items-center gap-2 text-base font-bold text-[#0F5132]">
                <Bed size={22} weight="fill" aria-hidden="true" />
                <h2>Informasi Daftar Ulang & Penempatan Kamar Asrama</h2>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-white p-4">
                  <p className="text-xs text-[#52525B]">Status Daftar Ulang</p>
                  <p className="mt-1 text-base font-bold text-[#18181B]">
                    {data.isReregistered
                      ? "Sudah Daftar Ulang"
                      : "Belum Daftar Ulang"}
                  </p>
                  {data.reregisteredAtWib ? (
                    <p className="tabular-nums mt-0.5 text-xs text-[#52525B]">
                      Tercatat: {data.reregisteredAtWib}
                    </p>
                  ) : null}
                </div>
                <div className="rounded-xl bg-white p-4">
                  <p className="text-xs text-[#52525B]">Kamar Asrama</p>
                  {data.dormRoom ? (
                    <>
                      <p className="mt-1 text-base font-bold text-[#0F5132]">
                        {data.dormRoom.dormName} - Kamar {data.dormRoom.roomNumber}
                      </p>
                      {data.dormRoom.supervisorName ? (
                        <p className="mt-0.5 text-xs text-[#52525B]">
                          Pengurus: {data.dormRoom.supervisorName}
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <p className="mt-1 text-sm font-semibold text-[#B45309]">
                      Menunggu alokasi kamar oleh panitia
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : null}

          {/* Dokumen PDF Siap Unduh */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
            <h2 className="text-base font-bold text-[#18181B]">
              Dokumen PDF Resmi Siap Unduh
            </h2>
            <p className="mt-1 text-xs text-[#52525B]">
              Seluruh dokumen dilengkapi kode QR untuk verifikasi keaslian.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <a
                href={`/api/pdf/bukti/${data.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[56px] items-center gap-3 rounded-xl border border-zinc-200 bg-[#FAF9F6] p-3.5 transition-colors hover:border-[#0F5132] hover:bg-[#E8F3EE]"
              >
                <FilePdf size={26} weight="fill" className="shrink-0 text-[#0F5132]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#18181B]">
                    Bukti Pendaftaran
                  </p>
                  <p className="text-xs text-[#52525B]">Tersedia sekarang</p>
                </div>
              </a>

              {isAccepted ? (
                <a
                  href={`/api/pdf/surat-diterima/${data.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[56px] items-center gap-3 rounded-xl border border-[#B7DFC8] bg-[#E8F3EE] p-3.5 transition-colors hover:bg-[#0F5132] hover:text-white"
                >
                  <FilePdf size={26} weight="fill" className="shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold">Surat Diterima</p>
                    <p className="text-xs opacity-80">Unduh PDF resmi</p>
                  </div>
                </a>
              ) : (
                <div className="flex min-h-[56px] items-center gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-zinc-400">
                  <LockSimple size={22} className="shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold">Surat Diterima</p>
                    <p className="text-xs">Terbuka saat Diterima</p>
                  </div>
                </div>
              )}

              {isAccepted ? (
                <a
                  href={`/api/pdf/kartu-santri/${data.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[56px] items-center gap-3 rounded-xl border border-[#B7DFC8] bg-[#E8F3EE] p-3.5 transition-colors hover:bg-[#0F5132] hover:text-white"
                >
                  <FilePdf size={26} weight="fill" className="shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold">Kartu Santri</p>
                    <p className="text-xs opacity-80">Kartu sementara PDF</p>
                  </div>
                </a>
              ) : (
                <div className="flex min-h-[56px] items-center gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-zinc-400">
                  <LockSimple size={22} className="shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold">Kartu Santri</p>
                    <p className="text-xs">Terbuka saat Diterima</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Papan Pengumuman */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
            <h2 className="text-base font-bold text-[#18181B]">
              Pengumuman Pesantren Terbaru
            </h2>
            {data.announcements.length === 0 ? (
              <p className="mt-3 text-sm text-[#52525B]">
                Belum ada pengumuman aktif saat ini.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-zinc-200">
                {data.announcements.map((ann) => (
                  <li key={ann.id} className="py-3 first:pt-0 last:pb-0">
                    <Link
                      href={`/pengumuman/${ann.slug}`}
                      className="block rounded-lg hover:text-[#0F5132]"
                    >
                      <p className="text-xs text-[#52525B]">
                        {formatWibDate(ann.publishedAt)}
                      </p>
                      <p className="mt-0.5 text-sm font-bold">{ann.title}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}

      {/* TAB 2: Biodata & Revisi Mandiri */}
      {activeTab === "biodata" ? (
        <form
          onSubmit={handleSaveBiodata}
          className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6"
        >
          {isLocked ? (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-zinc-200 bg-zinc-100 p-3.5 text-sm text-[#52525B]">
              <LockSimple size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                Biodata terkunci otomatis karena status akhir sudah ditetapkan.
                Hubungi panitia apabila ada perubahan mendesak.
              </span>
            </div>
          ) : (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#C6E1D3] bg-[#E8F3EE] p-3.5 text-sm text-[#0F5132]">
              <WarningCircle size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                Anda dapat memperbaiki data selama status masih Menunggu
                Verifikasi atau Perlu Perbaikan.
              </span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="p-fullName" className="block text-sm font-semibold">
                Nama Lengkap
              </label>
              <input
                id="p-fullName"
                disabled={isLocked}
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 disabled:bg-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="p-level" className="block text-sm font-semibold">
                Tingkatan Pendidikan
              </label>
              <select
                id="p-level"
                disabled={isLocked}
                value={form.educationLevel}
                onChange={(e) =>
                  setForm({
                    ...form,
                    educationLevel: e.target.value as EducationLevel,
                  })
                }
                className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 bg-white px-3 disabled:bg-zinc-100"
              >
                <option value="SMP">SMP</option>
                <option value="MA">MA</option>
                <option value="KULIAH">KULIAH</option>
                <option value="TAKHOSUS">TAKHOSUS</option>
              </select>
            </div>

            <div>
              <label htmlFor="p-gender" className="block text-sm font-semibold">
                Jenis Kelamin
              </label>
              <select
                id="p-gender"
                disabled={isLocked}
                value={form.gender}
                onChange={(e) =>
                  setForm({ ...form, gender: e.target.value as Gender })
                }
                className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 bg-white px-3 disabled:bg-zinc-100"
              >
                <option value="LAKI_LAKI">{GENDER_LABELS.LAKI_LAKI}</option>
                <option value="PEREMPUAN">{GENDER_LABELS.PEREMPUAN}</option>
              </select>
            </div>

            <div>
              <label htmlFor="p-email" className="block text-sm font-semibold">
                Email
              </label>
              <input
                id="p-email"
                type="email"
                inputMode="email"
                disabled={isLocked}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 disabled:bg-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="p-phone" className="block text-sm font-semibold">
                No HP / WA
              </label>
              <input
                id="p-phone"
                type="tel"
                inputMode="numeric"
                disabled={isLocked}
                value={form.phoneWa}
                onChange={(e) => setForm({ ...form, phoneWa: e.target.value })}
                className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 disabled:bg-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="p-nik" className="block text-sm font-semibold">
                NIK (16 Digit)
              </label>
              <input
                id="p-nik"
                inputMode="numeric"
                maxLength={16}
                disabled={isLocked}
                value={form.nik}
                onChange={(e) =>
                  setForm({
                    ...form,
                    nik: e.target.value.replace(/\D/g, "").slice(0, 16),
                  })
                }
                className="tabular-nums mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 disabled:bg-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="p-kk" className="block text-sm font-semibold">
                Nomor KK (16 Digit)
              </label>
              <input
                id="p-kk"
                inputMode="numeric"
                maxLength={16}
                disabled={isLocked}
                value={form.kkNumber}
                onChange={(e) =>
                  setForm({
                    ...form,
                    kkNumber: e.target.value.replace(/\D/g, "").slice(0, 16),
                  })
                }
                className="tabular-nums mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 disabled:bg-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="p-nisn" className="block text-sm font-semibold">
                NISN (10 Digit)
              </label>
              <input
                id="p-nisn"
                inputMode="numeric"
                maxLength={10}
                disabled={isLocked}
                value={form.nisn}
                onChange={(e) =>
                  setForm({
                    ...form,
                    nisn: e.target.value.replace(/\D/g, "").slice(0, 10),
                  })
                }
                className="tabular-nums mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 disabled:bg-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="p-birthPlace" className="block text-sm font-semibold">
                Tempat Lahir
              </label>
              <input
                id="p-birthPlace"
                disabled={isLocked}
                value={form.birthPlace}
                onChange={(e) =>
                  setForm({ ...form, birthPlace: e.target.value })
                }
                className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 disabled:bg-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="p-birthDate" className="block text-sm font-semibold">
                Tanggal Lahir
              </label>
              <input
                id="p-birthDate"
                type="date"
                disabled={isLocked}
                value={form.birthDate}
                onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 disabled:bg-zinc-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="p-address" className="block text-sm font-semibold">
                Alamat Lengkap
              </label>
              <textarea
                id="p-address"
                rows={3}
                disabled={isLocked}
                value={form.fullAddress}
                onChange={(e) =>
                  setForm({ ...form, fullAddress: e.target.value })
                }
                className="mt-1.5 w-full rounded-lg border border-zinc-300 p-3.5 disabled:bg-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="p-fatherName" className="block text-sm font-semibold">
                Nama Ayah
              </label>
              <input
                id="p-fatherName"
                disabled={isLocked}
                value={form.fatherName}
                onChange={(e) =>
                  setForm({ ...form, fatherName: e.target.value })
                }
                className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 disabled:bg-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="p-fatherJob" className="block text-sm font-semibold">
                Pekerjaan Ayah
              </label>
              <input
                id="p-fatherJob"
                list="father-job-list"
                disabled={isLocked}
                value={form.fatherJob}
                onChange={(e) => setForm({ ...form, fatherJob: e.target.value })}
                className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 disabled:bg-zinc-100"
              />
              <datalist id="father-job-list">
                {FATHER_JOB_OPTIONS.map((opt) => (
                  <option key={opt} value={opt} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="p-fatherIncome" className="block text-sm font-semibold">
                Penghasilan Ayah
              </label>
              <select
                id="p-fatherIncome"
                disabled={isLocked}
                value={form.fatherIncome}
                onChange={(e) =>
                  setForm({ ...form, fatherIncome: e.target.value })
                }
                className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 bg-white px-3 disabled:bg-zinc-100"
              >
                {INCOME_RANGE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="p-motherName" className="block text-sm font-semibold">
                Nama Ibu
              </label>
              <input
                id="p-motherName"
                disabled={isLocked}
                value={form.motherName}
                onChange={(e) =>
                  setForm({ ...form, motherName: e.target.value })
                }
                className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 disabled:bg-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="p-motherJob" className="block text-sm font-semibold">
                Pekerjaan Ibu
              </label>
              <input
                id="p-motherJob"
                list="mother-job-list"
                disabled={isLocked}
                value={form.motherJob}
                onChange={(e) => setForm({ ...form, motherJob: e.target.value })}
                className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 disabled:bg-zinc-100"
              />
              <datalist id="mother-job-list">
                {MOTHER_JOB_OPTIONS.map((opt) => (
                  <option key={opt} value={opt} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="p-motherIncome" className="block text-sm font-semibold">
                Penghasilan Ibu
              </label>
              <select
                id="p-motherIncome"
                disabled={isLocked}
                value={form.motherIncome}
                onChange={(e) =>
                  setForm({ ...form, motherIncome: e.target.value })
                }
                className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 bg-white px-3 disabled:bg-zinc-100"
              >
                {INCOME_RANGE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!isLocked ? (
            <div className="mt-6 flex justify-end border-t border-zinc-200 pt-4">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-[#0F5132] px-6 text-sm font-bold text-white hover:bg-[#0B3D26] disabled:bg-zinc-300"
              >
                {saving ? "Menyimpan..." : "Simpan Perubahan Biodata"}
              </button>
            </div>
          ) : null}
        </form>
      ) : null}

      {/* TAB 3: Berkas Pendukung */}
      {activeTab === "berkas" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {ALL_DOC_SLOTS.map((slot) => {
            const doc = docMap.get(slot.type);
            const busy = uploadingType === slot.type;
            return (
              <div
                key={slot.type}
                className="rounded-xl border border-zinc-200 bg-white p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#18181B]">
                      {DOC_TYPE_LABELS[slot.type]}
                    </p>
                    <p className="mt-0.5 text-xs text-[#52525B]">{slot.hint}</p>
                  </div>
                  {doc ? (
                    <CheckCircle
                      size={22}
                      weight="fill"
                      className="shrink-0 text-[#0F5132]"
                      aria-hidden="true"
                    />
                  ) : null}
                </div>

                {doc ? (
                  <p className="mt-2 text-xs text-[#52525B]">
                    Terunggah ({formatFileSize(doc.fileSizeBytes)}) • {doc.uploadedAtWib}
                  </p>
                ) : (
                  <p className="mt-2 text-xs text-[#B45309]">Belum diunggah</p>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  {doc ? (
                    <a
                      href={`/api/documents/${doc.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-zinc-300 px-3.5 text-xs font-semibold text-[#18181B] hover:border-[#0F5132] hover:text-[#0F5132]"
                    >
                      <Eye size={16} aria-hidden="true" />
                      <span>Lihat Berkas</span>
                    </a>
                  ) : null}

                  {!isLocked ? (
                    <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#0F5132] px-3.5 text-xs font-semibold text-white hover:bg-[#0B3D26]">
                      <UploadSimple size={16} aria-hidden="true" />
                      <span>
                        {busy
                          ? "Mengunggah..."
                          : doc
                            ? "Ganti Berkas"
                            : "Unggah Berkas"}
                      </span>
                      <input
                        type="file"
                        accept={slot.accept}
                        disabled={busy}
                        className="sr-only"
                        onChange={(e) =>
                          handleUploadDoc(slot.type, e.target.files?.[0] ?? null)
                        }
                      />
                    </label>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

