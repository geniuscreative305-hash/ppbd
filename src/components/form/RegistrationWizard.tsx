"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle,
  Copy,
  FilePdf,
  UploadSimple,
  WarningCircle,
  WhatsappLogo,
} from "@phosphor-icons/react";
import type { DocType, EducationLevel, Gender } from "@/db/schema";
import {
  submitRegistrationAction,
  type SubmitRegistrationResult,
} from "@/app/actions/public";
import {
  DOC_TYPE_LABELS,
  EDUCATION_LEVEL_LABELS,
  FATHER_JOB_OPTIONS,
  GENDER_LABELS,
  INCOME_RANGE_OPTIONS,
  MOTHER_JOB_OPTIONS,
  buildWhatsAppUrl,
  formatBirthDate,
  formatFileSize,
} from "@/lib/formatters";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";
import { useToast } from "@/components/ui/ToastProvider";

const DRAFT_STORAGE_KEY = "ppj_daftar_draft_v1";
const MAX_FILE_BYTES = 2 * 1024 * 1024;

interface DraftState {
  email: string;
  fullName: string;
  educationLevel: EducationLevel;
  nik: string;
  kkNumber: string;
  nisn: string;
  gender: Gender;
  birthPlace: string;
  birthDate: string;
  fullAddress: string;
  phoneWa: string;
  fatherName: string;
  fatherJobSelect: string;
  fatherJobOther: string;
  fatherIncome: string;
  motherName: string;
  motherJobSelect: string;
  motherJobOther: string;
  motherIncome: string;
}

const INITIAL_DRAFT: DraftState = {
  email: "",
  fullName: "",
  educationLevel: "SMP",
  nik: "",
  kkNumber: "",
  nisn: "",
  gender: "LAKI_LAKI",
  birthPlace: "",
  birthDate: "",
  fullAddress: "",
  phoneWa: "",
  fatherName: "",
  fatherJobSelect: FATHER_JOB_OPTIONS[0],
  fatherJobOther: "",
  fatherIncome: INCOME_RANGE_OPTIONS[2],
  motherName: "",
  motherJobSelect: MOTHER_JOB_OPTIONS[0],
  motherJobOther: "",
  motherIncome: INCOME_RANGE_OPTIONS[0],
};

const DOC_SLOTS: Array<{ type: DocType; accept: string; hint: string }> = [
  {
    type: "PAS_FOTO",
    accept: "image/jpeg,image/png",
    hint: "JPG atau PNG, maksimal 2 MB.",
  },
  {
    type: "KK",
    accept: "image/jpeg,image/png,application/pdf",
    hint: "JPG, PNG, atau PDF, maksimal 2 MB.",
  },
  {
    type: "AKTA_LAHIR",
    accept: "image/jpeg,image/png,application/pdf",
    hint: "JPG, PNG, atau PDF, maksimal 2 MB.",
  },
  {
    type: "IJAZAH_SKL",
    accept: "image/jpeg,image/png,application/pdf",
    hint: "JPG, PNG, atau PDF, maksimal 2 MB.",
  },
];

interface RegistrationWizardProps {
  academicYearLabel: string;
  committeeWa: string;
  institutionName: string;
}

export function RegistrationWizard({
  academicYearLabel,
  committeeWa,
  institutionName,
}: RegistrationWizardProps) {
  const { notify } = useToast();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [draft, setDraft] = useState<DraftState>(INITIAL_DRAFT);
  const [files, setFiles] = useState<Partial<Record<DocType, File>>>({});
  const [declarationAccepted, setDeclarationAccepted] = useState(false);
  const [websiteHp, setWebsiteHp] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetTurnstile, setResetTurnstile] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [uploadReport, setUploadReport] = useState<
    Array<{ docType: DocType; ok: boolean; message: string }>
  >([]);
  const [successData, setSuccessData] = useState<
    SubmitRegistrationResult["data"] | null
  >(null);

  // Restore temporary session draft (cleared automatically on submit or tab close)
  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<DraftState>;
        setDraft((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (successData) return;
    try {
      window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // ignore
    }
  }, [draft, successData]);

  const nisnRequired =
    draft.educationLevel === "SMP" || draft.educationLevel === "MA";

  const resolvedFatherJob =
    draft.fatherJobSelect === "Lainnya"
      ? draft.fatherJobOther.trim()
      : draft.fatherJobSelect;
  const resolvedMotherJob =
    draft.motherJobSelect === "Lainnya"
      ? draft.motherJobOther.trim()
      : draft.motherJobSelect;

  function updateField<K extends keyof DraftState>(key: K, value: DraftState[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setStepError(null);
  }

  function validateStep1(): string | null {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      return "Masukkan alamat email aktif yang valid.";
    }
    if (draft.fullName.trim().length < 3) {
      return "Nama lengkap pendaftar minimal 3 karakter.";
    }
    if (!/^\d{16}$/.test(draft.nik.trim())) {
      return "NIK wajib diisi tepat 16 digit angka.";
    }
    if (!/^\d{16}$/.test(draft.kkNumber.trim())) {
      return "Nomor KK wajib diisi tepat 16 digit angka.";
    }
    if (nisnRequired && !/^\d{10}$/.test(draft.nisn.trim())) {
      return "NISN wajib diisi tepat 10 digit angka untuk jenjang SMP dan MA.";
    }
    if (!nisnRequired && draft.nisn.trim().length > 0 && !/^\d{10}$/.test(draft.nisn.trim())) {
      return "Jika diisi, NISN wajib terdiri dari tepat 10 digit angka.";
    }
    if (draft.birthPlace.trim().length < 2 || !draft.birthDate) {
      return "Tempat lahir dan tanggal lahir wajib dilengkapi.";
    }
    if (draft.fullAddress.trim().length < 10) {
      return "Alamat lengkap minimal 10 karakter (cantumkan desa/kecamatan/kota).";
    }
    const digitsPhone = draft.phoneWa.replace(/\D/g, "");
    if (digitsPhone.length < 9 || digitsPhone.length > 15) {
      return "Masukkan nomor HP/WA aktif Indonesia yang valid.";
    }
    return null;
  }

  function validateStep2(): string | null {
    if (draft.fatherName.trim().length < 2) return "Nama ayah wajib diisi.";
    if (resolvedFatherJob.length < 2) return "Pekerjaan ayah wajib diisi.";
    if (!draft.fatherIncome) return "Rentang penghasilan ayah wajib dipilih.";
    if (draft.motherName.trim().length < 2) return "Nama ibu wajib diisi.";
    if (resolvedMotherJob.length < 2) return "Pekerjaan ibu wajib diisi.";
    if (!draft.motherIncome) return "Rentang penghasilan ibu wajib dipilih.";
    return null;
  }

  function handleNextStep() {
    if (step === 1) {
      const err = validateStep1();
      if (err) {
        setStepError(err);
        return;
      }
      setStep(2);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (step === 2) {
      const err = validateStep2();
      if (err) {
        setStepError(err);
        return;
      }
      setStep(3);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (step === 3) {
      setStep(4);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function handleFileChange(docType: DocType, selected: File | null) {
    if (!selected) {
      setFiles((prev) => {
        const copy = { ...prev };
        delete copy[docType];
        return copy;
      });
      return;
    }

    if (selected.size > MAX_FILE_BYTES) {
      notify({
        title: "Ukuran berkas terlalu besar",
        description: `${DOC_TYPE_LABELS[docType]} melebihi batas maksimal 2 MB.`,
        tone: "error",
      });
      return;
    }

    const allowed =
      docType === "PAS_FOTO"
        ? ["image/jpeg", "image/png"]
        : ["image/jpeg", "image/png", "application/pdf"];
    if (!allowed.includes(selected.type)) {
      notify({
        title: "Format tidak didukung",
        description:
          docType === "PAS_FOTO"
            ? "Pas Foto hanya mendukung format JPG atau PNG."
            : "Berkas hanya mendukung format JPG, PNG, atau PDF.",
        tone: "error",
      });
      return;
    }

    setFiles((prev) => ({ ...prev, [docType]: selected }));
  }

  async function handleFinalSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStepError(null);

    if (!declarationAccepted) {
      setStepError("Centang pernyataan keaslian data terlebih dahulu.");
      return;
    }
    if (!turnstileToken) {
      setStepError("Selesaikan verifikasi keamanan sebelum mengirim formulir.");
      return;
    }

    setSubmitting(true);
    setUploadProgress("Menyimpan biodata & menerbitkan nomor registrasi...");

    try {
      const res = await submitRegistrationAction({
        email: draft.email.trim(),
        fullName: draft.fullName.trim(),
        educationLevel: draft.educationLevel,
        nik: draft.nik.trim(),
        kkNumber: draft.kkNumber.trim(),
        nisn: draft.nisn.trim() || null,
        gender: draft.gender,
        birthPlace: draft.birthPlace.trim(),
        birthDate: draft.birthDate,
        fullAddress: draft.fullAddress.trim(),
        phoneWa: draft.phoneWa.trim(),
        fatherName: draft.fatherName.trim(),
        fatherJob: resolvedFatherJob,
        fatherIncome: draft.fatherIncome,
        motherName: draft.motherName.trim(),
        motherJob: resolvedMotherJob,
        motherIncome: draft.motherIncome,
        declarationAccepted: true,
        turnstileToken,
        websiteHp,
      });

      if (!res.ok || !res.data) {
        setStepError(res.error || "Pendaftaran gagal disimpan.");
        setResetTurnstile((n) => n + 1);
        setSubmitting(false);
        setUploadProgress(null);
        return;
      }

      // Clear sensitive PII draft immediately after registration row is created
      try {
        window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // ignore
      }

      // Step 2 of two-step upload: send each optional file separately (< 2 MB each, safe under Vercel 4.5 MB limit)
      const selectedEntries = Object.entries(files).filter(
        (pair): pair is [DocType, File] => Boolean(pair[1])
      );

      const reports: Array<{ docType: DocType; ok: boolean; message: string }> =
        [];

      for (const [docType, file] of selectedEntries) {
        setUploadProgress(`Mengunggah ${DOC_TYPE_LABELS[docType]}...`);
        const fd = new FormData();
        fd.set("scope", "santri_doc");
        fd.set("docType", docType);
        fd.set("file", file);

        try {
          const uploadRes = await fetch("/api/upload", {
            method: "POST",
            headers: { "x-upload-token": res.data.uploadToken },
            body: fd,
          });
          const body = (await uploadRes.json()) as { ok?: boolean; error?: string };
          if (uploadRes.ok && body.ok) {
            reports.push({
              docType,
              ok: true,
              message: "Berhasil diunggah",
            });
          } else {
            reports.push({
              docType,
              ok: false,
              message: body.error || "Gagal diunggah, bisa disusulkan lewat Portal Santri",
            });
          }
        } catch {
          reports.push({
            docType,
            ok: false,
            message: "Koneksi terputus, bisa disusulkan lewat Portal Santri",
          });
        }
      }

      setUploadReport(reports);
      setSuccessData(res.data);
      notify({
        title: "Pendaftaran berhasil tercatat",
        description: `Nomor Registrasi: ${res.data.regNumber}`,
        tone: "success",
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setStepError("Terjadi kesalahan jaringan. Coba kirim ulang.");
      setResetTurnstile((n) => n + 1);
    } finally {
      setSubmitting(false);
      setUploadProgress(null);
    }
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      notify({ title: `${label} disalin`, tone: "success" });
    } catch {
      notify({ title: "Salin manual dari kotak di layar", tone: "info" });
    }
  }

  if (successData) {
    const buktiPdfUrl = `/api/pdf/bukti/${successData.registrationId}?token=${encodeURIComponent(successData.uploadToken)}&pin=${encodeURIComponent(successData.plainPin)}`;
    const waConfirmUrl = buildWhatsAppUrl(
      committeeWa,
      `Assalamu'alaikum Panitia PPDB ${institutionName}.\nSaya telah mendaftar online:\n- No Registrasi: ${successData.regNumber}\n- Nama Santri: ${successData.fullName}\n- Tingkatan: ${successData.educationLevel}\n- Tahun Ajaran: ${successData.academicYearLabel}\nMohon arahan verifikasi selanjutnya.`
    );

    return (
      <div className="rounded-2xl border border-[#B7DFC8] bg-white p-5 sm:p-8">
        <div className="flex items-start gap-3">
          <CheckCircle
            size={32}
            weight="fill"
            className="shrink-0 text-[#0F5132]"
            aria-hidden="true"
          />
          <div>
            <p className="text-xs font-bold text-[#0F5132]">
              PENDAFTARAN TERCATAT
            </p>
            <h2 className="mt-0.5 text-xl font-extrabold text-[#18181B]">
              Pendaftaran Santri Baru Berhasil
            </h2>
            <p className="mt-1 text-sm text-[#52525B]">
              Simpan Nomor Registrasi dan PIN 6 digit di bawah ini sebelum
              menutup halaman. PIN hanya ditampilkan sekali di layar ini.
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#B7DFC8] bg-[#E8F3EE] p-4">
            <p className="text-xs font-semibold text-[#0F5132]">
              Nomor Registrasi
            </p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="tabular-nums text-xl font-extrabold text-[#18181B]">
                {successData.regNumber}
              </p>
              <button
                type="button"
                onClick={() => copyText(successData.regNumber, "Nomor Registrasi")}
                aria-label="Salin Nomor Registrasi"
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-[#0F5132] hover:bg-zinc-50"
              >
                <Copy size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
            <p className="text-xs font-semibold text-[#B45309]">
              PIN 6 Digit Portal Santri (Rahasia)
            </p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="tabular-nums text-2xl font-extrabold tracking-widest text-[#18181B]">
                {successData.plainPin}
              </p>
              <button
                type="button"
                onClick={() => copyText(successData.plainPin, "PIN 6 Digit")}
                aria-label="Salin PIN 6 Digit"
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-[#B45309] hover:bg-zinc-50"
              >
                <Copy size={18} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {uploadReport.length > 0 ? (
          <div className="mt-5 rounded-xl border border-zinc-200 bg-[#FAF9F6] p-4">
            <p className="text-xs font-bold text-[#18181B]">Status Unggah Berkas</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {uploadReport.map((item) => (
                <li
                  key={item.docType}
                  className="flex items-center justify-between gap-2"
                >
                  <span>{DOC_TYPE_LABELS[item.docType]}</span>
                  <span
                    className={
                      item.ok
                        ? "font-semibold text-[#0F5132]"
                        : "font-semibold text-[#B45309]"
                    }
                  >
                    {item.message}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <a
            href={buktiPdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#0F5132] px-5 text-sm font-bold text-white transition-colors hover:bg-[#0B3D26]"
          >
            <FilePdf size={20} aria-hidden="true" />
            <span>Unduh Bukti Pendaftaran (PDF)</span>
          </a>
          <a
            href={waConfirmUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-[#0F5132] bg-[#E8F3EE] px-5 text-sm font-bold text-[#0F5132] hover:bg-[#0F5132] hover:text-white"
          >
            <WhatsappLogo size={20} weight="fill" aria-hidden="true" />
            <span>Konfirmasi via WhatsApp</span>
          </a>
          <Link
            href="/portal"
            className="inline-flex min-h-[48px] items-center justify-center rounded-lg border border-zinc-300 bg-white px-5 text-sm font-semibold text-[#18181B] hover:bg-zinc-50"
          >
            Masuk Portal Santri
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stepper */}
      <nav aria-label="Tahapan pendaftaran" className="rounded-xl border border-zinc-200 bg-white p-3.5 sm:p-4">
        <ol className="grid grid-cols-4 gap-2">
          {[
            { num: 1 as const, label: "Data Santri" },
            { num: 2 as const, label: "Orang Tua" },
            { num: 3 as const, label: "Berkas" },
            { num: 4 as const, label: "Review" },
          ].map((item) => {
            const active = step === item.num;
            const done = step > item.num;
            return (
              <li key={item.num} className="min-w-0">
                <button
                  type="button"
                  disabled={item.num > step}
                  onClick={() => {
                    if (item.num < step) setStep(item.num);
                  }}
                  className={`flex min-h-[44px] w-full flex-col items-center justify-center rounded-lg px-2 py-1.5 text-center transition-colors ${
                    active
                      ? "bg-[#0F5132] text-white"
                      : done
                        ? "bg-[#E8F3EE] text-[#0F5132]"
                        : "bg-zinc-100 text-zinc-500"
                  }`}
                >
                  <span className="tabular-nums text-xs font-extrabold">
                    Tahap {item.num}
                  </span>
                  <span className="truncate text-[11px] font-medium sm:text-xs">
                    {item.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {stepError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <WarningCircle size={20} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{stepError}</span>
        </div>
      ) : null}

      <form
        onSubmit={handleFinalSubmit}
        className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-7"
      >
        {/* STEP 1 */}
        {step === 1 ? (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-bold text-[#18181B]">
                Tahap 1: Data Diri & Akademik Santri
              </h2>
              <p className="mt-0.5 text-xs text-[#52525B]">
                Isi data sesuai Kartu Keluarga untuk Tahun Ajaran {academicYearLabel}.
              </p>
            </div>

            <div>
              <span className="block text-sm font-semibold text-[#18181B]">
                Tingkatan Pendidikan <span className="text-red-600">*</span>
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {(["SMP", "MA", "KULIAH", "TAKHOSUS"] as EducationLevel[]).map(
                  (lvl) => {
                    const selected = draft.educationLevel === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => updateField("educationLevel", lvl)}
                        aria-pressed={selected}
                        className={`min-h-[52px] rounded-lg border px-3 py-2.5 text-left transition-colors ${
                          selected
                            ? "border-[#0F5132] bg-[#E8F3EE] text-[#0F5132]"
                            : "border-zinc-300 bg-white text-[#18181B] hover:border-zinc-400"
                        }`}
                      >
                        <span className="block text-sm font-bold">{lvl}</span>
                        <span className="block text-[11px] text-[#52525B]">
                          {lvl === "SMP" || lvl === "MA"
                            ? "NISN wajib"
                            : "NISN opsional"}
                        </span>
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="fullName" className="block text-sm font-semibold text-[#18181B]">
                  Nama Lengkap Pendaftar <span className="text-red-600">*</span>
                </label>
                <input
                  id="fullName"
                  type="text"
                  autoComplete="name"
                  value={draft.fullName}
                  onChange={(e) => updateField("fullName", e.target.value)}
                  placeholder="Sesuai akta kelahiran / ijazah"
                  className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 focus:border-[#0F5132] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-semibold text-[#18181B]">
                  Email Aktif <span className="text-red-600">*</span>
                </label>
                <input
                  id="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={draft.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="nama@email.com"
                  className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 focus:border-[#0F5132] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="phoneWa" className="block text-sm font-semibold text-[#18181B]">
                  Nomor HP / WhatsApp Aktif <span className="text-red-600">*</span>
                </label>
                <input
                  id="phoneWa"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  value={draft.phoneWa}
                  onChange={(e) => updateField("phoneWa", e.target.value)}
                  placeholder="081234567890"
                  className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 focus:border-[#0F5132] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="nik" className="block text-sm font-semibold text-[#18181B]">
                  NIK (16 Digit) <span className="text-red-600">*</span>
                </label>
                <input
                  id="nik"
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  value={draft.nik}
                  onChange={(e) =>
                    updateField("nik", e.target.value.replace(/\D/g, "").slice(0, 16))
                  }
                  placeholder="16 digit angka"
                  className="tabular-nums mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 focus:border-[#0F5132] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="kkNumber" className="block text-sm font-semibold text-[#18181B]">
                  Nomor Kartu Keluarga / KK (16 Digit) <span className="text-red-600">*</span>
                </label>
                <input
                  id="kkNumber"
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  value={draft.kkNumber}
                  onChange={(e) =>
                    updateField("kkNumber", e.target.value.replace(/\D/g, "").slice(0, 16))
                  }
                  placeholder="16 digit angka"
                  className="tabular-nums mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 focus:border-[#0F5132] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="nisn" className="block text-sm font-semibold text-[#18181B]">
                  NISN (10 Digit){" "}
                  {nisnRequired ? (
                    <span className="text-red-600">*</span>
                  ) : (
                    <span className="text-xs font-normal text-[#52525B]">(Opsional)</span>
                  )}
                </label>
                <input
                  id="nisn"
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={draft.nisn}
                  onChange={(e) =>
                    updateField("nisn", e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                  placeholder={nisnRequired ? "Wajib 10 digit angka" : "Boleh dikosongkan"}
                  className="tabular-nums mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 focus:border-[#0F5132] focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-sm font-semibold text-[#18181B]">
                  Jenis Kelamin <span className="text-red-600">*</span>
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {(["LAKI_LAKI", "PEREMPUAN"] as Gender[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => updateField("gender", g)}
                      aria-pressed={draft.gender === g}
                      className={`min-h-[46px] rounded-lg border px-3 text-sm font-semibold transition-colors ${
                        draft.gender === g
                          ? "border-[#0F5132] bg-[#E8F3EE] text-[#0F5132]"
                          : "border-zinc-300 bg-white text-[#18181B]"
                      }`}
                    >
                      {GENDER_LABELS[g]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="birthPlace" className="block text-sm font-semibold text-[#18181B]">
                  Tempat Lahir <span className="text-red-600">*</span>
                </label>
                <input
                  id="birthPlace"
                  type="text"
                  value={draft.birthPlace}
                  onChange={(e) => updateField("birthPlace", e.target.value)}
                  placeholder="Contoh: Tasikmalaya"
                  className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 focus:border-[#0F5132] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="birthDate" className="block text-sm font-semibold text-[#18181B]">
                  Tanggal Lahir <span className="text-red-600">*</span>
                </label>
                <input
                  id="birthDate"
                  type="date"
                  value={draft.birthDate}
                  onChange={(e) => updateField("birthDate", e.target.value)}
                  className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 focus:border-[#0F5132] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="fullAddress" className="block text-sm font-semibold text-[#18181B]">
                  Alamat Lengkap <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="fullAddress"
                  rows={3}
                  value={draft.fullAddress}
                  onChange={(e) => updateField("fullAddress", e.target.value)}
                  placeholder="Kampung/Jalan, RT/RW, Desa/Kelurahan, Kecamatan, Kabupaten/Kota, Provinsi"
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 p-3.5 focus:border-[#0F5132] focus:outline-none"
                />
              </div>
            </div>
          </div>
        ) : null}

        {/* STEP 2 */}
        {step === 2 ? (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-bold text-[#18181B]">
                Tahap 2: Data Orang Tua / Wali
              </h2>
              <p className="mt-0.5 text-xs text-[#52525B]">
                Data pekerjaan dan rentang penghasilan digunakan untuk administrasi internal pesantren.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="fatherName" className="block text-sm font-semibold text-[#18181B]">
                  Nama Ayah <span className="text-red-600">*</span>
                </label>
                <input
                  id="fatherName"
                  type="text"
                  value={draft.fatherName}
                  onChange={(e) => updateField("fatherName", e.target.value)}
                  placeholder="Nama lengkap ayah"
                  className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 focus:border-[#0F5132] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="fatherJob" className="block text-sm font-semibold text-[#18181B]">
                  Pekerjaan Ayah <span className="text-red-600">*</span>
                </label>
                <select
                  id="fatherJob"
                  value={draft.fatherJobSelect}
                  onChange={(e) => updateField("fatherJobSelect", e.target.value)}
                  className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 bg-white px-3 focus:border-[#0F5132] focus:outline-none"
                >
                  {FATHER_JOB_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                {draft.fatherJobSelect === "Lainnya" ? (
                  <input
                    type="text"
                    value={draft.fatherJobOther}
                    onChange={(e) => updateField("fatherJobOther", e.target.value)}
                    placeholder="Sebutkan pekerjaan ayah"
                    className="mt-2 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3.5 focus:border-[#0F5132] focus:outline-none"
                  />
                ) : null}
              </div>

              <div>
                <label htmlFor="fatherIncome" className="block text-sm font-semibold text-[#18181B]">
                  Penghasilan Ayah per Bulan <span className="text-red-600">*</span>
                </label>
                <select
                  id="fatherIncome"
                  value={draft.fatherIncome}
                  onChange={(e) => updateField("fatherIncome", e.target.value)}
                  className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 bg-white px-3 focus:border-[#0F5132] focus:outline-none"
                >
                  {INCOME_RANGE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="border-t border-zinc-200 pt-4 sm:col-span-2">
                <label htmlFor="motherName" className="block text-sm font-semibold text-[#18181B]">
                  Nama Ibu <span className="text-red-600">*</span>
                </label>
                <input
                  id="motherName"
                  type="text"
                  value={draft.motherName}
                  onChange={(e) => updateField("motherName", e.target.value)}
                  placeholder="Nama lengkap ibu"
                  className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3.5 focus:border-[#0F5132] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="motherJob" className="block text-sm font-semibold text-[#18181B]">
                  Pekerjaan Ibu <span className="text-red-600">*</span>
                </label>
                <select
                  id="motherJob"
                  value={draft.motherJobSelect}
                  onChange={(e) => updateField("motherJobSelect", e.target.value)}
                  className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 bg-white px-3 focus:border-[#0F5132] focus:outline-none"
                >
                  {MOTHER_JOB_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                {draft.motherJobSelect === "Lainnya" ? (
                  <input
                    type="text"
                    value={draft.motherJobOther}
                    onChange={(e) => updateField("motherJobOther", e.target.value)}
                    placeholder="Sebutkan pekerjaan ibu"
                    className="mt-2 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3.5 focus:border-[#0F5132] focus:outline-none"
                  />
                ) : null}
              </div>

              <div>
                <label htmlFor="motherIncome" className="block text-sm font-semibold text-[#18181B]">
                  Penghasilan Ibu per Bulan <span className="text-red-600">*</span>
                </label>
                <select
                  id="motherIncome"
                  value={draft.motherIncome}
                  onChange={(e) => updateField("motherIncome", e.target.value)}
                  className="mt-1.5 min-h-[46px] w-full rounded-lg border border-zinc-300 bg-white px-3 focus:border-[#0F5132] focus:outline-none"
                >
                  {INCOME_RANGE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        ) : null}

        {/* STEP 3 */}
        {step === 3 ? (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-bold text-[#18181B]">
                Tahap 3: Upload Berkas Pendukung (Opsional)
              </h2>
              <div className="mt-2 rounded-xl border border-[#C6E1D3] bg-[#E8F3EE] p-3.5 text-sm text-[#0F5132]">
                Seluruh berkas pada tahap ini bersifat opsional. Jika belum
                siap, langsung klik Lanjut ke Review dan berkas bisa disusulkan
                kapan saja melalui Portal Santri.
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {DOC_SLOTS.map((slot) => {
                const chosen = files[slot.type];
                return (
                  <div
                    key={slot.type}
                    className="rounded-xl border border-zinc-200 bg-[#FAF9F6] p-4"
                  >
                    <p className="text-sm font-bold text-[#18181B]">
                      {DOC_TYPE_LABELS[slot.type]}
                    </p>
                    <p className="mt-0.5 text-xs text-[#52525B]">{slot.hint}</p>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 text-xs font-semibold text-[#18181B] hover:border-[#0F5132] hover:text-[#0F5132]">
                        <UploadSimple size={16} aria-hidden="true" />
                        <span>{chosen ? "Ganti Berkas" : "Pilih Berkas"}</span>
                        <input
                          type="file"
                          accept={slot.accept}
                          className="sr-only"
                          onChange={(e) =>
                            handleFileChange(slot.type, e.target.files?.[0] ?? null)
                          }
                        />
                      </label>
                      {chosen ? (
                        <button
                          type="button"
                          onClick={() => handleFileChange(slot.type, null)}
                          className="inline-flex min-h-[44px] items-center rounded-lg px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          Hapus
                        </button>
                      ) : null}
                    </div>

                    {chosen ? (
                      <p className="mt-2 truncate text-xs font-medium text-[#0F5132]">
                        Terpilih: {chosen.name} ({formatFileSize(chosen.size)})
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* STEP 4 */}
        {step === 4 ? (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-bold text-[#18181B]">
                Tahap 4: Review & Konfirmasi Pendaftaran
              </h2>
              <p className="mt-0.5 text-xs text-[#52525B]">
                Periksa seluruh data sebelum dikirim. Klik Ubah jika ada bagian yang keliru.
              </p>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-zinc-200 p-4">
                <div className="flex items-center justify-between gap-2 border-b border-zinc-200 pb-2.5">
                  <h3 className="text-sm font-bold text-[#0F5132]">Data Santri</h3>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="min-h-[36px] rounded-lg px-2.5 text-xs font-semibold text-[#0F5132] hover:bg-[#E8F3EE]"
                  >
                    Ubah
                  </button>
                </div>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-[#52525B]">Nama Lengkap</dt>
                    <dd className="font-semibold">{draft.fullName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#52525B]">Tingkatan</dt>
                    <dd className="font-semibold">
                      {EDUCATION_LEVEL_LABELS[draft.educationLevel]}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#52525B]">NIK / No KK</dt>
                    <dd className="tabular-nums font-medium">
                      {draft.nik} / {draft.kkNumber}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#52525B]">NISN</dt>
                    <dd className="tabular-nums font-medium">{draft.nisn || "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#52525B]">Jenis Kelamin</dt>
                    <dd className="font-medium">{GENDER_LABELS[draft.gender]}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#52525B]">Tempat, Tanggal Lahir</dt>
                    <dd className="font-medium">
                      {draft.birthPlace}, {formatBirthDate(draft.birthDate)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#52525B]">Email / No WA</dt>
                    <dd className="font-medium">
                      {draft.email} • {draft.phoneWa}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-[#52525B]">Alamat Lengkap</dt>
                    <dd className="font-medium">{draft.fullAddress}</dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-xl border border-zinc-200 p-4">
                <div className="flex items-center justify-between gap-2 border-b border-zinc-200 pb-2.5">
                  <h3 className="text-sm font-bold text-[#0F5132]">Data Orang Tua</h3>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="min-h-[36px] rounded-lg px-2.5 text-xs font-semibold text-[#0F5132] hover:bg-[#E8F3EE]"
                  >
                    Ubah
                  </button>
                </div>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-[#52525B]">Ayah</dt>
                    <dd className="font-semibold">{draft.fatherName}</dd>
                    <dd className="text-xs text-[#52525B]">
                      {resolvedFatherJob} • {draft.fatherIncome}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#52525B]">Ibu</dt>
                    <dd className="font-semibold">{draft.motherName}</dd>
                    <dd className="text-xs text-[#52525B]">
                      {resolvedMotherJob} • {draft.motherIncome}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-xl border border-zinc-200 p-4">
                <div className="flex items-center justify-between gap-2 border-b border-zinc-200 pb-2.5">
                  <h3 className="text-sm font-bold text-[#0F5132]">
                    Berkas Terpilih
                  </h3>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="min-h-[36px] rounded-lg px-2.5 text-xs font-semibold text-[#0F5132] hover:bg-[#E8F3EE]"
                  >
                    Ubah
                  </button>
                </div>
                <ul className="mt-2.5 space-y-1 text-sm">
                  {DOC_SLOTS.map((s) => (
                    <li key={s.type} className="flex justify-between gap-2">
                      <span className="text-[#52525B]">{DOC_TYPE_LABELS[s.type]}</span>
                      <span className="font-medium text-[#18181B]">
                        {files[s.type] ? files[s.type]!.name : "Disusulkan nanti"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Honeypot anti-bot field (hidden from human users) */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="websiteHp">Website</label>
              <input
                id="websiteHp"
                name="websiteHp"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={websiteHp}
                onChange={(e) => setWebsiteHp(e.target.value)}
              />
            </div>

            <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border border-zinc-200 bg-[#FAF9F6] p-3.5 text-sm text-[#18181B]">
              <input
                type="checkbox"
                checked={declarationAccepted}
                onChange={(e) => setDeclarationAccepted(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[#0F5132]"
              />
              <span>
                Saya menyatakan seluruh data kependudukan dan biodata di atas
                diisi dengan benar sesuai dokumen asli.
              </span>
            </label>

            <TurnstileWidget
              onVerify={setTurnstileToken}
              resetSignal={resetTurnstile}
            />

            {uploadProgress ? (
              <p className="text-sm font-semibold text-[#0F5132]">
                {uploadProgress}
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Footer Action Buttons */}
        <div className="mt-7 flex flex-col-reverse gap-3 border-t border-zinc-200 pt-5 sm:flex-row sm:justify-between">
          {step > 1 ? (
            <button
              type="button"
              disabled={submitting}
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
              className="inline-flex min-h-[48px] items-center justify-center rounded-lg border border-zinc-300 bg-white px-5 text-sm font-semibold text-[#18181B] hover:bg-zinc-50"
            >
              Sebelumnya
            </button>
          ) : (
            <div />
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={handleNextStep}
              className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-[#0F5132] px-6 text-sm font-bold text-white transition-colors hover:bg-[#0B3D26] active:bg-[#082E1C]"
            >
              Lanjut ke Tahap {step + 1}
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting || !declarationAccepted || !turnstileToken}
              className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-[#0F5132] px-7 text-sm font-bold text-white transition-colors hover:bg-[#0B3D26] active:bg-[#082E1C] disabled:bg-zinc-300 disabled:text-zinc-500"
            >
              {submitting ? "Memproses Pendaftaran..." : "Kirim Pendaftaran"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

