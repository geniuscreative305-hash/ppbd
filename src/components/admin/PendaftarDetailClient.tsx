"use client";

import React, { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Copy,
  Eye,
  FilePdf,
  Key,
  Trash,
  WhatsappLogo,
} from "@phosphor-icons/react";
import type {
  AdminRole,
  DocType,
  EducationLevel,
  Gender,
  RegistrationStatus,
} from "@/db/schema";
import {
  adminResetSantriPinAction,
  adminSoftDeleteRegistrationAction,
  adminUpdateRegistrationAction,
  adminUpdateStatusAction,
} from "@/app/actions/admin";
import {
  DOC_TYPE_LABELS,
  FATHER_JOB_OPTIONS,
  GENDER_LABELS,
  INCOME_RANGE_OPTIONS,
  MOTHER_JOB_OPTIONS,
  buildWhatsAppUrl,
  formatFileSize,
} from "@/lib/formatters";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";

export interface AdminRegistrantDetail {
  id: string;
  regNumber: string;
  academicYearLabel: string;
  status: RegistrationStatus;
  verificationNote: string | null;
  verifiedAtWib: string | null;
  isReregistered: boolean;
  dormLabel: string | null;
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
}

export function PendaftarDetailClient({
  detail,
  adminRole,
}: {
  detail: AdminRegistrantDetail;
  adminRole: AdminRole;
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();

  const [optimisticStatus, setOptimisticStatus] = useOptimistic(detail.status);
  const [statusChoice, setStatusChoice] = useState<RegistrationStatus>(detail.status);
  const [note, setNote] = useState(detail.verificationNote ?? "");
  const [savingBio, setSavingBio] = useState(false);

  const [resetPinModal, setResetPinModal] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    email: detail.email,
    fullName: detail.fullName,
    educationLevel: detail.educationLevel,
    nik: detail.nik,
    kkNumber: detail.kkNumber,
    nisn: detail.nisn ?? "",
    gender: detail.gender,
    birthPlace: detail.birthPlace,
    birthDate: detail.birthDate,
    fullAddress: detail.fullAddress,
    phoneWa: detail.phoneWa,
    fatherName: detail.fatherName,
    fatherJob: detail.fatherJob,
    fatherIncome: detail.fatherIncome,
    motherName: detail.motherName,
    motherJob: detail.motherJob,
    motherIncome: detail.motherIncome,
  });

  function handleVerifySubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      setOptimisticStatus(statusChoice);
      const res = await adminUpdateStatusAction({
        registrationId: detail.id,
        status: statusChoice,
        verificationNote: note.trim() || undefined,
      });
      if (!res.ok) {
        notify({
          title: "Gagal memperbarui status",
          description: res.error,
          tone: "error",
        });
      } else {
        notify({
          title: "Status verifikasi diperbarui",
          tone: "success",
        });
        router.refresh();
      }
    });
  }

  async function handleSaveBiodata(e: React.FormEvent) {
    e.preventDefault();
    setSavingBio(true);
    try {
      const res = await adminUpdateRegistrationAction(detail.id, {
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
        notify({ title: "Biodata santri diperbarui", tone: "success" });
        router.refresh();
      }
    } finally {
      setSavingBio(false);
    }
  }

  async function handleResetPin() {
    const res = await adminResetSantriPinAction(detail.id);
    if (!res.ok || !res.newPin) {
      notify({
        title: "Gagal mereset PIN",
        description: res.error,
        tone: "error",
      });
      return;
    }
    setResetPinModal(res.newPin);
    notify({ title: "PIN 6 digit baru diterbitkan", tone: "success" });
  }

  async function handleSoftDelete() {
    setDeleting(true);
    try {
      const res = await adminSoftDeleteRegistrationAction(detail.id);
      if (!res.ok) {
        notify({
          title: "Gagal menghapus data",
          description: res.error,
          tone: "error",
        });
      } else {
        notify({ title: "Data pendaftar diarsipkan (soft delete)", tone: "success" });
        router.push("/admin/pendaftar");
        router.refresh();
      }
    } finally {
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  }

  const waSantriUrl = buildWhatsAppUrl(
    detail.phoneWa,
    `Assalamu'alaikum ${detail.fullName} (${detail.regNumber}). Ini dari Panitia PPDB Pondok Pesantren Jamanis.`
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/pendaftar"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#0F5132] hover:underline"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Kembali ke Daftar Pendaftar</span>
        </Link>

        <div className="flex flex-wrap gap-2">
          <a
            href={waSantriUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#0F5132] bg-[#E8F3EE] px-3.5 text-xs font-bold text-[#0F5132]"
          >
            <WhatsappLogo size={17} weight="fill" aria-hidden="true" />
            <span>Hubungi WA</span>
          </a>
          <button
            type="button"
            onClick={handleResetPin}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 text-xs font-bold text-[#B45309] hover:bg-amber-100"
          >
            <Key size={16} aria-hidden="true" />
            <span>Reset PIN Santri</span>
          </button>
          {adminRole === "SUPER_ADMIN" ? (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 text-xs font-bold text-red-700 hover:bg-red-100"
            >
              <Trash size={16} aria-hidden="true" />
              <span>Hapus (Soft)</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Summary Header */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="tabular-nums text-xs font-extrabold text-[#0F5132]">
              {detail.regNumber} • TA {detail.academicYearLabel}
            </p>
            <h1 className="mt-1 text-xl font-extrabold text-[#18181B]">
              {detail.fullName}
            </h1>
            <p className="mt-0.5 text-xs text-[#52525B]">
              Terdaftar: {detail.createdAtWib}
              {detail.dormLabel ? ` • Kamar: ${detail.dormLabel}` : ""}
            </p>
          </div>
          <StatusBadge status={optimisticStatus} />
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-zinc-200 pt-4">
          <a
            href={`/api/pdf/bukti/${detail.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 px-3 text-xs font-semibold text-[#18181B] hover:border-[#0F5132]"
          >
            <FilePdf size={16} className="text-[#0F5132]" aria-hidden="true" />
            <span>Bukti Pendaftaran PDF</span>
          </a>
          {optimisticStatus === "DITERIMA" ? (
            <>
              <a
                href={`/api/pdf/surat-diterima/${detail.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#B7DFC8] bg-[#E8F3EE] px-3 text-xs font-semibold text-[#0F5132]"
              >
                <FilePdf size={16} aria-hidden="true" />
                <span>Surat Diterima PDF</span>
              </a>
              <a
                href={`/api/pdf/kartu-santri/${detail.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#B7DFC8] bg-[#E8F3EE] px-3 text-xs font-semibold text-[#0F5132]"
              >
                <FilePdf size={16} aria-hidden="true" />
                <span>Kartu Santri PDF</span>
              </a>
            </>
          ) : null}
        </div>
      </div>

      {/* Verification Form + Uploaded Docs */}
      <div className="grid gap-5 lg:grid-cols-12">
        <form
          onSubmit={handleVerifySubmit}
          className="rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-6"
        >
          <h2 className="text-base font-bold text-[#18181B]">
            Keputusan Verifikasi Panitia
          </h2>
          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="v-status" className="block text-sm font-semibold">
                Status Pendaftaran
              </label>
              <select
                id="v-status"
                value={statusChoice}
                onChange={(e) =>
                  setStatusChoice(e.target.value as RegistrationStatus)
                }
                className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 bg-white px-3"
              >
                <option value="MENUNGGU_VERIFIKASI">Menunggu Verifikasi</option>
                <option value="PERLU_PERBAIKAN">Perlu Perbaikan</option>
                <option value="DITERIMA">Diterima</option>
                <option value="DITOLAK">Ditolak</option>
              </select>
            </div>

            <div>
              <label htmlFor="v-note" className="block text-sm font-semibold">
                Catatan Verifikator{" "}
                {statusChoice === "PERLU_PERBAIKAN" ||
                statusChoice === "DITOLAK" ? (
                  <span className="text-red-600">* (Wajib)</span>
                ) : (
                  <span className="text-xs font-normal text-[#52525B]">
                    (Opsional)
                  </span>
                )}
              </label>
              <textarea
                id="v-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Tuliskan catatan perbaikan atau keterangan keputusan..."
                className="mt-1.5 w-full rounded-lg border border-zinc-300 p-3"
              />
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="inline-flex min-h-[46px] w-full items-center justify-center rounded-lg bg-[#0F5132] px-5 text-sm font-bold text-white hover:bg-[#0B3D26] disabled:bg-zinc-300"
            >
              {isPending ? "Menyimpan..." : "Simpan Keputusan Verifikasi"}
            </button>
          </div>
        </form>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-6">
          <h2 className="text-base font-bold text-[#18181B]">
            Berkas Pendukung Santri ({detail.documents.length}/4)
          </h2>
          <p className="mt-1 text-xs text-[#52525B]">
            Seluruh berkas dibuka lewat endpoint terproteksi sesi admin.
          </p>
          <ul className="mt-4 space-y-2.5">
            {(["PAS_FOTO", "KK", "AKTA_LAHIR", "IJAZAH_SKL"] as DocType[]).map(
              (dt) => {
                const doc = detail.documents.find((d) => d.docType === dt);
                return (
                  <li
                    key={dt}
                    className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-[#FAF9F6] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#18181B]">
                        {DOC_TYPE_LABELS[dt]}
                      </p>
                      <p className="text-xs text-[#52525B]">
                        {doc
                          ? `${formatFileSize(doc.fileSizeBytes)} • ${doc.uploadedAtWib}`
                          : "Belum diunggah"}
                      </p>
                    </div>
                    {doc ? (
                      <a
                        href={`/api/documents/${doc.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg bg-[#0F5132] px-3 text-xs font-semibold text-white hover:bg-[#0B3D26]"
                      >
                        <Eye size={15} aria-hidden="true" />
                        <span>Lihat</span>
                      </a>
                    ) : null}
                  </li>
                );
              }
            )}
          </ul>
        </div>
      </div>

      {/* Editable Biodata Form */}
      <form
        onSubmit={handleSaveBiodata}
        className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6"
      >
        <h2 className="text-base font-bold text-[#18181B]">
          Edit Biodata & Orang Tua
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="a-fullName" className="block text-xs font-semibold text-[#52525B]">
              Nama Lengkap
            </label>
            <input
              id="a-fullName"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>
          <div>
            <label htmlFor="a-level" className="block text-xs font-semibold text-[#52525B]">
              Tingkatan
            </label>
            <select
              id="a-level"
              value={form.educationLevel}
              onChange={(e) =>
                setForm({
                  ...form,
                  educationLevel: e.target.value as EducationLevel,
                })
              }
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3"
            >
              <option value="SMP">SMP</option>
              <option value="MA">MA</option>
              <option value="KULIAH">KULIAH</option>
              <option value="TAKHOSUS">TAKHOSUS</option>
            </select>
          </div>
          <div>
            <label htmlFor="a-gender" className="block text-xs font-semibold text-[#52525B]">
              Jenis Kelamin
            </label>
            <select
              id="a-gender"
              value={form.gender}
              onChange={(e) =>
                setForm({ ...form, gender: e.target.value as Gender })
              }
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3"
            >
              <option value="LAKI_LAKI">{GENDER_LABELS.LAKI_LAKI}</option>
              <option value="PEREMPUAN">{GENDER_LABELS.PEREMPUAN}</option>
            </select>
          </div>
          <div>
            <label htmlFor="a-nik" className="block text-xs font-semibold text-[#52525B]">
              NIK
            </label>
            <input
              id="a-nik"
              inputMode="numeric"
              maxLength={16}
              value={form.nik}
              onChange={(e) => setForm({ ...form, nik: e.target.value.replace(/\D/g, "").slice(0, 16) })}
              className="tabular-nums mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>
          <div>
            <label htmlFor="a-kk" className="block text-xs font-semibold text-[#52525B]">
              No KK
            </label>
            <input
              id="a-kk"
              inputMode="numeric"
              maxLength={16}
              value={form.kkNumber}
              onChange={(e) => setForm({ ...form, kkNumber: e.target.value.replace(/\D/g, "").slice(0, 16) })}
              className="tabular-nums mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>
          <div>
            <label htmlFor="a-nisn" className="block text-xs font-semibold text-[#52525B]">
              NISN
            </label>
            <input
              id="a-nisn"
              inputMode="numeric"
              maxLength={10}
              value={form.nisn}
              onChange={(e) => setForm({ ...form, nisn: e.target.value.replace(/\D/g, "").slice(0, 10) })}
              className="tabular-nums mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>
          <div>
            <label htmlFor="a-email" className="block text-xs font-semibold text-[#52525B]">
              Email
            </label>
            <input
              id="a-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>
          <div>
            <label htmlFor="a-wa" className="block text-xs font-semibold text-[#52525B]">
              No HP / WA
            </label>
            <input
              id="a-wa"
              inputMode="numeric"
              value={form.phoneWa}
              onChange={(e) => setForm({ ...form, phoneWa: e.target.value })}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>
          <div>
            <label htmlFor="a-bplace" className="block text-xs font-semibold text-[#52525B]">
              Tempat Lahir
            </label>
            <input
              id="a-bplace"
              value={form.birthPlace}
              onChange={(e) => setForm({ ...form, birthPlace: e.target.value })}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>
          <div>
            <label htmlFor="a-bdate" className="block text-xs font-semibold text-[#52525B]">
              Tanggal Lahir
            </label>
            <input
              id="a-bdate"
              type="date"
              value={form.birthDate}
              onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="a-addr" className="block text-xs font-semibold text-[#52525B]">
              Alamat Lengkap
            </label>
            <textarea
              id="a-addr"
              rows={2}
              value={form.fullAddress}
              onChange={(e) => setForm({ ...form, fullAddress: e.target.value })}
              className="mt-1 w-full rounded-lg border border-zinc-300 p-3"
            />
          </div>
          <div>
            <label htmlFor="a-fname" className="block text-xs font-semibold text-[#52525B]">
              Nama Ayah
            </label>
            <input
              id="a-fname"
              value={form.fatherName}
              onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>
          <div>
            <label htmlFor="a-fjob" className="block text-xs font-semibold text-[#52525B]">
              Pekerjaan Ayah
            </label>
            <input
              id="a-fjob"
              list="admin-fjob"
              value={form.fatherJob}
              onChange={(e) => setForm({ ...form, fatherJob: e.target.value })}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3"
            />
            <datalist id="admin-fjob">
              {FATHER_JOB_OPTIONS.map((o) => (
                <option key={o} value={o} />
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="a-finc" className="block text-xs font-semibold text-[#52525B]">
              Penghasilan Ayah
            </label>
            <select
              id="a-finc"
              value={form.fatherIncome}
              onChange={(e) => setForm({ ...form, fatherIncome: e.target.value })}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3"
            >
              {INCOME_RANGE_OPTIONS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="a-mname" className="block text-xs font-semibold text-[#52525B]">
              Nama Ibu
            </label>
            <input
              id="a-mname"
              value={form.motherName}
              onChange={(e) => setForm({ ...form, motherName: e.target.value })}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3"
            />
          </div>
          <div>
            <label htmlFor="a-mjob" className="block text-xs font-semibold text-[#52525B]">
              Pekerjaan Ibu
            </label>
            <input
              id="a-mjob"
              list="admin-mjob"
              value={form.motherJob}
              onChange={(e) => setForm({ ...form, motherJob: e.target.value })}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3"
            />
            <datalist id="admin-mjob">
              {MOTHER_JOB_OPTIONS.map((o) => (
                <option key={o} value={o} />
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="a-minc" className="block text-xs font-semibold text-[#52525B]">
              Penghasilan Ibu
            </label>
            <select
              id="a-minc"
              value={form.motherIncome}
              onChange={(e) => setForm({ ...form, motherIncome: e.target.value })}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3"
            >
              {INCOME_RANGE_OPTIONS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            disabled={savingBio}
            className="min-h-[46px] rounded-lg bg-[#0F5132] px-5 text-sm font-bold text-white hover:bg-[#0B3D26] disabled:bg-zinc-300"
          >
            {savingBio ? "Menyimpan..." : "Simpan Edit Biodata"}
          </button>
        </div>
      </form>

      {/* One-time Reset PIN Modal */}
      <Modal
        open={Boolean(resetPinModal)}
        onClose={() => setResetPinModal(null)}
        title="PIN 6 Digit Baru Santri"
        description="PIN ini hanya ditampilkan sekali. Segera kirimkan kepada wali santri melalui WhatsApp."
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50 p-4">
            <span className="tabular-nums text-3xl font-extrabold tracking-widest text-[#18181B]">
              {resetPinModal}
            </span>
            <button
              type="button"
              onClick={async () => {
                if (resetPinModal) {
                  await navigator.clipboard.writeText(resetPinModal);
                  notify({ title: "PIN disalin", tone: "success" });
                }
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-bold text-[#B45309]"
            >
              <Copy size={16} aria-hidden="true" />
              <span>Salin</span>
            </button>
          </div>
          {resetPinModal ? (
            <a
              href={buildWhatsAppUrl(
                detail.phoneWa,
                `Assalamu'alaikum ${detail.fullName}. Berikut PIN 6 digit baru Portal Santri (${detail.regNumber}): ${resetPinModal}. Harap simpan dan jangan dibagikan ke pihak lain.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#0F5132] text-sm font-bold text-white"
            >
              <WhatsappLogo size={18} weight="fill" aria-hidden="true" />
              <span>Kirim PIN via WhatsApp</span>
            </a>
          ) : null}
        </div>
      </Modal>

      {/* Confirm Soft Delete Modal */}
      <Modal
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title="Konfirmasi Hapus Pendaftar"
        description={`Data ${detail.fullName} (${detail.regNumber}) akan ditandai terhapus secara lunak dan tidak muncul di statistik maupun daftar aktif.`}
      >
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(false)}
            className="min-h-[44px] rounded-lg border border-zinc-300 px-4 text-sm font-semibold"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleSoftDelete}
            className="min-h-[44px] rounded-lg bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {deleting ? "Menghapus..." : "Ya, Hapus Data"}
          </button>
        </div>
      </Modal>
    </div>
  );
}

