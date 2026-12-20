import type { Metadata } from "next";
import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { db, isDatabaseConfigured } from "@/db";
import { academicYears, registrations } from "@/db/schema";
import {
  EDUCATION_LEVEL_LABELS,
  formatWibDateTime,
  maskFullName,
} from "@/lib/formatters";
import { StatusBadge } from "@/components/ui/StatusBadge";

export const metadata: Metadata = {
  title: "Verifikasi Keaslian Dokumen",
  description:
    "Halaman verifikasi keaslian Bukti Pendaftaran dan Surat Keterangan Diterima Pondok Pesantren Jamanis.",
};

export const dynamic = "force-dynamic";

export default async function VerificationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  let record: {
    regNumber: string;
    fullName: string;
    educationLevel: "SMP" | "MA" | "KULIAH" | "TAKHOSUS";
    status: "MENUNGGU_VERIFIKASI" | "PERLU_PERBAIKAN" | "DITERIMA" | "DITOLAK";
    createdAt: Date;
    yearLabel: string;
  } | null = null;

  if (isDatabaseConfigured() && token && token.length >= 16) {
    const [found] = await db
      .select({
        regNumber: registrations.regNumber,
        fullName: registrations.fullName,
        educationLevel: registrations.educationLevel,
        status: registrations.status,
        createdAt: registrations.createdAt,
        yearLabel: academicYears.label,
      })
      .from(registrations)
      .innerJoin(academicYears, eq(registrations.academicYearId, academicYears.id))
      .where(
        and(
          eq(registrations.verificationToken, token),
          eq(registrations.isDeleted, false)
        )
      )
      .limit(1);

    record = found ?? null;
  }

  return (
    <div>
      <section className="bg-pesantren-pattern border-b-4 border-[#B45309] text-white">
        <div className="mx-auto max-w-xl px-4 py-6 md:px-6">
          <p className="text-xs font-bold text-[#FEF3C7]">
            VERIFIKASI DOKUMEN RESMI
          </p>
          <p className="mt-0.5 text-sm text-[#E8F3EE]/90">
            Validasi keaslian kode QR Bukti Pendaftaran dan Surat Keterangan Diterima.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-xl px-4 py-8 md:px-6 md:py-12">
      {record ? (
        <div className="rounded-2xl border border-[#B7DFC8] bg-white p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <CheckCircle
              size={32}
              weight="fill"
              className="shrink-0 text-[#0F5132]"
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-bold text-[#0F5132]">
                DOKUMEN TERVERIFIKASI SAH
              </p>
              <h1 className="mt-0.5 text-xl font-extrabold text-[#18181B]">
                Keaslian Dokumen PPDB Dikonfirmasi
              </h1>
              <p className="mt-1 text-sm text-[#52525B]">
                Kode QR ini cocok dengan catatan resmi Pondok Pesantren Jamanis.
              </p>
            </div>
          </div>

          <dl className="mt-6 space-y-3 rounded-xl border border-zinc-200 bg-[#FAF9F6] p-4 text-sm">
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-[#52525B]">Nomor Registrasi</dt>
              <dd className="tabular-nums font-bold text-[#0F5132]">
                {record.regNumber}
              </dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-[#52525B]">Nama Santri (Privasi)</dt>
              <dd className="font-bold text-[#18181B]">
                {maskFullName(record.fullName)}
              </dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-[#52525B]">Tingkatan Pendidikan</dt>
              <dd className="font-semibold text-[#18181B]">
                {EDUCATION_LEVEL_LABELS[record.educationLevel]}
              </dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-[#52525B]">Tahun Ajaran</dt>
              <dd className="tabular-nums font-semibold text-[#18181B]">
                {record.yearLabel}
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-[#52525B]">Status Resmi</dt>
              <dd>
                <StatusBadge status={record.status} />
              </dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-[#52525B]">Terdaftar Pada</dt>
              <dd className="tabular-nums font-medium text-[#18181B]">
                {formatWibDateTime(record.createdAt)}
              </dd>
            </div>
          </dl>

          <p className="mt-4 text-xs leading-relaxed text-[#52525B]">
            Demi keamanan data kependudukan, halaman verifikasi publik tidak
            menampilkan NIK, Nomor KK, alamat, maupun berkas pribadi santri.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-red-200 bg-white p-6 text-center sm:p-8">
          <WarningCircle
            size={40}
            weight="fill"
            className="mx-auto text-red-600"
            aria-hidden="true"
          />
          <h1 className="mt-3 text-xl font-extrabold text-[#18181B]">
            Token Verifikasi Tidak Ditemukan
          </h1>
          <p className="mt-2 text-sm text-[#52525B]">
            Kode QR atau tautan verifikasi ini tidak terdaftar pada sistem PPDB
            Pondok Pesantren Jamanis.
          </p>
          <div className="mt-5">
            <Link
              href="/"
              className="inline-flex min-h-[46px] items-center rounded-lg bg-[#0F5132] px-5 text-sm font-semibold text-white hover:bg-[#0B3D26]"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

