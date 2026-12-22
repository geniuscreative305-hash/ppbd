"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash, UploadSimple } from "@phosphor-icons/react";
import type { AllCmsSettings } from "@/db/defaults";
import { adminSaveCmsSettingsAction } from "@/app/actions/admin";
import { useToast } from "@/components/ui/ToastProvider";

export function CmsSettingsClient({ initial }: { initial: AllCmsSettings }) {
  const router = useRouter();
  const { notify } = useToast();

  const [tab, setTab] = useState<"identity" | "landing" | "pdf" | "contact">(
    "identity"
  );
  const [saving, setSaving] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState<string | null>(null);

  const [siteIdentity, setSiteIdentity] = useState(initial.siteIdentity);
  const [landingContent, setLandingContent] = useState(initial.landingContent);
  const [letterheadPdf, setLetterheadPdf] = useState(initial.letterheadPdf);
  const [contactWa, setContactWa] = useState(initial.contactWa);

  async function handleAssetUpload(
    field: "logoUrl" | "bannerUrl" | "letterheadImageUrl" | "cardLogoUrl",
    file: File | null
  ) {
    if (!file) return;
    setUploadingAsset(field);
    try {
      const fd = new FormData();
      fd.set("scope", "cms_asset");
      fd.set("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const body = (await res.json()) as {
        ok?: boolean;
        url?: string;
        error?: string;
      };
      if (!res.ok || !body.ok || !body.url) {
        notify({
          title: "Unggah gambar gagal",
          description: body.error,
          tone: "error",
        });
      } else {
        if (field === "logoUrl" || field === "bannerUrl") {
          setSiteIdentity((prev) => ({ ...prev, [field]: body.url! }));
        } else {
          setLetterheadPdf((prev) => ({ ...prev, [field]: body.url! }));
        }
        notify({
          title: "Gambar diunggah, klik Simpan untuk menerapkannya",
          tone: "success",
        });
      }
    } finally {
      setUploadingAsset(null);
    }
  }

  async function saveSection(
    key: "site_identity" | "landing_content" | "letterhead_pdf" | "contact_wa",
    payload: unknown
  ) {
    setSaving(true);
    try {
      const res = await adminSaveCmsSettingsAction(
        key,
        payload as Record<string, unknown>
      );
      if (!res.ok) {
        notify({ title: "Gagal menyimpan CMS", description: res.error, tone: "error" });
      } else {
        notify({
          title: "Pengaturan CMS tersimpan & cache diperbarui",
          tone: "success",
        });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Kategori Pengaturan CMS"
        className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-200 bg-white p-1.5 sm:grid-cols-4"
      >
        {(
          [
            { id: "identity", label: "Identitas & Logo" },
            { id: "landing", label: "Konten Landing" },
            { id: "pdf", label: "Kop Surat PDF" },
            { id: "contact", label: "Kontak WA" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`min-h-[44px] rounded-lg px-3 text-xs font-bold sm:text-sm ${
              tab === t.id
                ? "bg-[#0F5132] text-white"
                : "text-[#52525B] hover:bg-zinc-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Site Identity */}
      {tab === "identity" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSection("site_identity", siteIdentity);
          }}
          className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ci-name" className="block text-sm font-semibold">
                Nama Lengkap Lembaga
              </label>
              <input
                id="ci-name"
                value={siteIdentity.institutionName}
                onChange={(e) =>
                  setSiteIdentity({ ...siteIdentity, institutionName: e.target.value })
                }
                className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
            <div>
              <label htmlFor="ci-short" className="block text-sm font-semibold">
                Nama Singkat (Header)
              </label>
              <input
                id="ci-short"
                value={siteIdentity.shortName}
                onChange={(e) =>
                  setSiteIdentity({ ...siteIdentity, shortName: e.target.value })
                }
                className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="ci-tag" className="block text-sm font-semibold">
                Tagline
              </label>
              <input
                id="ci-tag"
                value={siteIdentity.tagline}
                onChange={(e) =>
                  setSiteIdentity({ ...siteIdentity, tagline: e.target.value })
                }
                className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="ci-addr" className="block text-sm font-semibold">
                Alamat Pesantren
              </label>
              <textarea
                id="ci-addr"
                rows={2}
                value={siteIdentity.address}
                onChange={(e) =>
                  setSiteIdentity({ ...siteIdentity, address: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-zinc-300 p-3"
              />
            </div>
          </div>

          <div className="grid gap-4 border-t border-zinc-200 pt-4 sm:grid-cols-2">
            <div className="rounded-xl border border-zinc-200 bg-[#FAF9F6] p-4">
              <p className="text-sm font-bold">Logo Resmi Pesantren</p>
              <p className="mt-0.5 text-xs text-[#52525B]">
                JPG atau PNG maks 2 MB. Dipakai di Header Web, Ikon Tab Browser
                (Favicon), Panel Admin, dan Preview Link WhatsApp.
              </p>
              {siteIdentity.logoUrl ? (
                <img
                  src={siteIdentity.logoUrl}
                  alt="Preview logo"
                  width={64}
                  height={64}
                  className="mt-3 h-16 w-16 rounded-lg border border-zinc-200 bg-white object-contain"
                />
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold">
                  <UploadSimple size={16} aria-hidden="true" />
                  <span>
                    {uploadingAsset === "logoUrl" ? "Mengunggah..." : "Unggah Logo"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    className="sr-only"
                    onChange={(e) =>
                      handleAssetUpload("logoUrl", e.target.files?.[0] ?? null)
                    }
                  />
                </label>
                {siteIdentity.logoUrl ? (
                  <button
                    type="button"
                    onClick={() => setSiteIdentity({ ...siteIdentity, logoUrl: null })}
                    className="min-h-[42px] rounded-lg px-2.5 text-xs font-semibold text-red-700"
                  >
                    Hapus
                  </button>
                ) : null}
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-[#FAF9F6] p-4">
              <p className="text-sm font-bold">Banner Hero Landing Page</p>
              <p className="mt-0.5 text-xs text-[#52525B]">
                JPG atau PNG rasio lanskap 16:10, maks 2 MB.
              </p>
              {siteIdentity.bannerUrl ? (
                <img
                  src={siteIdentity.bannerUrl}
                  alt="Preview banner"
                  width={200}
                  height={125}
                  className="mt-3 aspect-[16/10] w-44 rounded-lg border border-zinc-200 object-cover"
                />
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold">
                  <UploadSimple size={16} aria-hidden="true" />
                  <span>
                    {uploadingAsset === "bannerUrl"
                      ? "Mengunggah..."
                      : "Unggah Banner"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    className="sr-only"
                    onChange={(e) =>
                      handleAssetUpload("bannerUrl", e.target.files?.[0] ?? null)
                    }
                  />
                </label>
                {siteIdentity.bannerUrl ? (
                  <button
                    type="button"
                    onClick={() =>
                      setSiteIdentity({ ...siteIdentity, bannerUrl: null })
                    }
                    className="min-h-[42px] rounded-lg px-2.5 text-xs font-semibold text-red-700"
                  >
                    Hapus
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] rounded-lg bg-[#0F5132] px-6 text-sm font-bold text-white hover:bg-[#0B3D26]"
            >
              {saving ? "Menyimpan..." : "Simpan Identitas Situs"}
            </button>
          </div>
        </form>
      ) : null}

      {/* TAB 2: Landing Content */}
      {tab === "landing" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSection("landing_content", landingContent);
          }}
          className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6"
        >
          <div className="space-y-4">
            <div>
              <label htmlFor="lc-title" className="block text-sm font-semibold">
                Judul Utama Hero
              </label>
              <input
                id="lc-title"
                value={landingContent.heroTitle}
                onChange={(e) =>
                  setLandingContent({ ...landingContent, heroTitle: e.target.value })
                }
                className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
            <div>
              <label htmlFor="lc-sub" className="block text-sm font-semibold">
                Subjudul Hero
              </label>
              <textarea
                id="lc-sub"
                rows={2}
                value={landingContent.heroSubtitle}
                onChange={(e) =>
                  setLandingContent({
                    ...landingContent,
                    heroSubtitle: e.target.value,
                  })
                }
                className="mt-1 w-full rounded-lg border border-zinc-300 p-3"
              />
            </div>
            <div>
              <label htmlFor="lc-closed" className="block text-sm font-semibold">
                Pesan Saat Pendaftaran Ditutup
              </label>
              <textarea
                id="lc-closed"
                rows={2}
                value={landingContent.closedNotice}
                onChange={(e) =>
                  setLandingContent({
                    ...landingContent,
                    closedNotice: e.target.value,
                  })
                }
                className="mt-1 w-full rounded-lg border border-zinc-300 p-3"
              />
            </div>
          </div>

          {/* Dynamic Schedules */}
          <div className="border-t border-zinc-200 pt-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Jadwal & Gelombang</h2>
              <button
                type="button"
                onClick={() =>
                  setLandingContent({
                    ...landingContent,
                    schedules: [
                      ...landingContent.schedules,
                      { wave: "Gelombang Baru", period: "", note: "" },
                    ],
                  })
                }
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-zinc-300 px-3 text-xs font-semibold"
              >
                <Plus size={14} aria-hidden="true" />
                <span>Tambah Jadwal</span>
              </button>
            </div>
            <div className="mt-3 space-y-3">
              {landingContent.schedules.map((sch, idx) => (
                <div
                  key={idx}
                  className="grid gap-2 rounded-xl border border-zinc-200 bg-[#FAF9F6] p-3 sm:grid-cols-12"
                >
                  <input
                    value={sch.wave}
                    onChange={(e) => {
                      const next = [...landingContent.schedules];
                      next[idx] = { ...sch, wave: e.target.value };
                      setLandingContent({ ...landingContent, schedules: next });
                    }}
                    placeholder="Gelombang"
                    className="min-h-[42px] rounded-lg border border-zinc-300 bg-white px-2.5 text-sm sm:col-span-3"
                  />
                  <input
                    value={sch.period}
                    onChange={(e) => {
                      const next = [...landingContent.schedules];
                      next[idx] = { ...sch, period: e.target.value };
                      setLandingContent({ ...landingContent, schedules: next });
                    }}
                    placeholder="Periode"
                    className="min-h-[42px] rounded-lg border border-zinc-300 bg-white px-2.5 text-sm sm:col-span-3"
                  />
                  <input
                    value={sch.note}
                    onChange={(e) => {
                      const next = [...landingContent.schedules];
                      next[idx] = { ...sch, note: e.target.value };
                      setLandingContent({ ...landingContent, schedules: next });
                    }}
                    placeholder="Keterangan"
                    className="min-h-[42px] rounded-lg border border-zinc-300 bg-white px-2.5 text-sm sm:col-span-5"
                  />
                  <button
                    type="button"
                    aria-label="Hapus jadwal"
                    onClick={() => {
                      const next = landingContent.schedules.filter((_, i) => i !== idx);
                      setLandingContent({ ...landingContent, schedules: next });
                    }}
                    className="flex min-h-[42px] items-center justify-center rounded-lg text-red-600 hover:bg-red-50 sm:col-span-1"
                  >
                    <Trash size={17} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Dynamic FAQs */}
          <div className="border-t border-zinc-200 pt-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Daftar FAQ</h2>
              <button
                type="button"
                onClick={() =>
                  setLandingContent({
                    ...landingContent,
                    faqs: [
                      ...landingContent.faqs,
                      { question: "", answer: "" },
                    ],
                  })
                }
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-zinc-300 px-3 text-xs font-semibold"
              >
                <Plus size={14} aria-hidden="true" />
                <span>Tambah FAQ</span>
              </button>
            </div>
            <div className="mt-3 space-y-3">
              {landingContent.faqs.map((faq, idx) => (
                <div
                  key={idx}
                  className="space-y-2 rounded-xl border border-zinc-200 bg-[#FAF9F6] p-3"
                >
                  <div className="flex gap-2">
                    <input
                      value={faq.question}
                      onChange={(e) => {
                        const next = [...landingContent.faqs];
                        next[idx] = { ...faq, question: e.target.value };
                        setLandingContent({ ...landingContent, faqs: next });
                      }}
                      placeholder="Pertanyaan"
                      className="min-h-[42px] flex-1 rounded-lg border border-zinc-300 bg-white px-3 text-sm font-semibold"
                    />
                    <button
                      type="button"
                      aria-label="Hapus FAQ"
                      onClick={() => {
                        const next = landingContent.faqs.filter((_, i) => i !== idx);
                        setLandingContent({ ...landingContent, faqs: next });
                      }}
                      className="flex h-[42px] w-[42px] items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                    >
                      <Trash size={17} aria-hidden="true" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={faq.answer}
                    onChange={(e) => {
                      const next = [...landingContent.faqs];
                      next[idx] = { ...faq, answer: e.target.value };
                      setLandingContent({ ...landingContent, faqs: next });
                    }}
                    placeholder="Jawaban"
                    className="w-full rounded-lg border border-zinc-300 bg-white p-2.5 text-sm"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] rounded-lg bg-[#0F5132] px-6 text-sm font-bold text-white hover:bg-[#0B3D26]"
            >
              {saving ? "Menyimpan..." : "Simpan Konten Landing Page"}
            </button>
          </div>
        </form>
      ) : null}

      {/* TAB 3: Letterhead PDF */}
      {tab === "pdf" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSection("letterhead_pdf", letterheadPdf);
          }}
          className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="pdf-l1" className="block text-sm font-semibold">
                Baris Kop 1 (Nama Yayasan / Pesantren)
              </label>
              <input
                id="pdf-l1"
                value={letterheadPdf.headerLine1}
                onChange={(e) =>
                  setLetterheadPdf({ ...letterheadPdf, headerLine1: e.target.value })
                }
                className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="pdf-l2" className="block text-sm font-semibold">
                Baris Kop 2 (Nama Panitia)
              </label>
              <input
                id="pdf-l2"
                value={letterheadPdf.headerLine2}
                onChange={(e) =>
                  setLetterheadPdf({ ...letterheadPdf, headerLine2: e.target.value })
                }
                className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="pdf-addr" className="block text-sm font-semibold">
                Alamat Kop Surat
              </label>
              <input
                id="pdf-addr"
                value={letterheadPdf.headerAddress}
                onChange={(e) =>
                  setLetterheadPdf({
                    ...letterheadPdf,
                    headerAddress: e.target.value,
                  })
                }
                className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
            <div>
              <label htmlFor="pdf-city" className="block text-sm font-semibold">
                Nama Kota (Tanggal Surat)
              </label>
              <input
                id="pdf-city"
                value={letterheadPdf.cityName}
                onChange={(e) =>
                  setLetterheadPdf({ ...letterheadPdf, cityName: e.target.value })
                }
                className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
            <div>
              <label htmlFor="pdf-stitle" className="block text-sm font-semibold">
                Jabatan Penanda Tangan
              </label>
              <input
                id="pdf-stitle"
                value={letterheadPdf.signerTitle}
                onChange={(e) =>
                  setLetterheadPdf({ ...letterheadPdf, signerTitle: e.target.value })
                }
                className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
            <div>
              <label htmlFor="pdf-sname" className="block text-sm font-semibold">
                Nama Pejabat Penanda Tangan
              </label>
              <input
                id="pdf-sname"
                value={letterheadPdf.signerName}
                onChange={(e) =>
                  setLetterheadPdf({ ...letterheadPdf, signerName: e.target.value })
                }
                className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
            <div>
              <label htmlFor="pdf-snip" className="block text-sm font-semibold">
                NIP / NIY (Opsional)
              </label>
              <input
                id="pdf-snip"
                value={letterheadPdf.signerNip}
                onChange={(e) =>
                  setLetterheadPdf({ ...letterheadPdf, signerNip: e.target.value })
                }
                className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
          </div>

          <div className="grid gap-4 border-t border-zinc-200 pt-4 sm:grid-cols-2">
            <div className="rounded-xl border border-zinc-200 bg-[#FAF9F6] p-4">
              <p className="text-sm font-bold">Gambar Kop Surat (Opsional)</p>
              <p className="mt-0.5 text-xs text-[#52525B]">
                JPG atau PNG rasio lebar (contoh 1200x260 px, maks 2 MB). Jika
                diunggah, menggantikan kop teks pada Bukti Pendaftaran & Surat
                Diterima.
              </p>
              {letterheadPdf.letterheadImageUrl ? (
                <img
                  src={letterheadPdf.letterheadImageUrl}
                  alt="Preview gambar kop surat"
                  width={320}
                  height={80}
                  className="mt-3 max-h-24 w-full rounded-lg border border-zinc-200 bg-white object-contain p-1"
                />
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold">
                  <UploadSimple size={16} aria-hidden="true" />
                  <span>
                    {uploadingAsset === "letterheadImageUrl"
                      ? "Mengunggah..."
                      : "Unggah Kop Surat"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    className="sr-only"
                    onChange={(e) =>
                      handleAssetUpload(
                        "letterheadImageUrl",
                        e.target.files?.[0] ?? null
                      )
                    }
                  />
                </label>
                {letterheadPdf.letterheadImageUrl ? (
                  <button
                    type="button"
                    onClick={() =>
                      setLetterheadPdf({
                        ...letterheadPdf,
                        letterheadImageUrl: null,
                      })
                    }
                    className="min-h-[42px] rounded-lg px-2.5 text-xs font-semibold text-red-700"
                  >
                    Hapus
                  </button>
                ) : null}
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-[#FAF9F6] p-4">
              <p className="text-sm font-bold">Logo Kartu Santri (Opsional)</p>
              <p className="mt-0.5 text-xs text-[#52525B]">
                JPG atau PNG persegi maks 2 MB untuk header Kartu Santri
                Sementara PDF. Jika kosong, otomatis memakai Logo Resmi
                Pesantren.
              </p>
              {letterheadPdf.cardLogoUrl ? (
                <img
                  src={letterheadPdf.cardLogoUrl}
                  alt="Preview logo kartu santri"
                  width={64}
                  height={64}
                  className="mt-3 h-16 w-16 rounded-lg border border-zinc-200 bg-white object-contain p-1"
                />
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold">
                  <UploadSimple size={16} aria-hidden="true" />
                  <span>
                    {uploadingAsset === "cardLogoUrl"
                      ? "Mengunggah..."
                      : "Unggah Logo Kartu"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    className="sr-only"
                    onChange={(e) =>
                      handleAssetUpload(
                        "cardLogoUrl",
                        e.target.files?.[0] ?? null
                      )
                    }
                  />
                </label>
                {letterheadPdf.cardLogoUrl ? (
                  <button
                    type="button"
                    onClick={() =>
                      setLetterheadPdf({
                        ...letterheadPdf,
                        cardLogoUrl: null,
                      })
                    }
                    className="min-h-[42px] rounded-lg px-2.5 text-xs font-semibold text-red-700"
                  >
                    Hapus
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] rounded-lg bg-[#0F5132] px-6 text-sm font-bold text-white hover:bg-[#0B3D26]"
            >
              {saving ? "Menyimpan..." : "Simpan Kop Surat PDF"}
            </button>
          </div>
        </form>
      ) : null}

      {/* TAB 4: Contact WA */}
      {tab === "contact" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSection("contact_wa", contactWa);
          }}
          className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="wa-name" className="block text-sm font-semibold">
                Nama Kontak Panitia
              </label>
              <input
                id="wa-name"
                value={contactWa.committeeName}
                onChange={(e) =>
                  setContactWa({ ...contactWa, committeeName: e.target.value })
                }
                className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
            <div>
              <label htmlFor="wa-num" className="block text-sm font-semibold">
                Nomor WhatsApp (Format 628...)
              </label>
              <input
                id="wa-num"
                inputMode="numeric"
                value={contactWa.whatsappNumber}
                onChange={(e) =>
                  setContactWa({
                    ...contactWa,
                    whatsappNumber: e.target.value.replace(/\D/g, ""),
                  })
                }
                className="tabular-nums mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="wa-hours" className="block text-sm font-semibold">
                Jam Layanan Panitia
              </label>
              <input
                id="wa-hours"
                value={contactWa.officeHours}
                onChange={(e) =>
                  setContactWa({ ...contactWa, officeHours: e.target.value })
                }
                className="mt-1 min-h-[46px] w-full rounded-lg border border-zinc-300 px-3"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] rounded-lg bg-[#0F5132] px-6 text-sm font-bold text-white hover:bg-[#0B3D26]"
            >
              {saving ? "Menyimpan..." : "Simpan Kontak Panitia"}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

