import type { Metadata } from "next";
import { StatusCheckClient } from "@/components/public/StatusCheckClient";

export const metadata: Metadata = {
  title: "Cek Status Pendaftaran",
  description:
    "Periksa status verifikasi pendaftaran santri baru Pondok Pesantren Jamanis menggunakan Nomor Registrasi atau NIK.",
};

export default function CekStatusPage() {
  return (
    <div>
      <section className="bg-pesantren-pattern border-b-4 border-[#B45309] text-white">
        <div className="mx-auto max-w-2xl px-4 py-7 md:px-6 md:py-9">
          <p className="text-xs font-bold text-[#FEF3C7]">
            LAYANAN CEPAT TANPA LOGIN
          </p>
          <h1 className="mt-1 text-[clamp(1.5rem,3vw,2rem)] font-extrabold tracking-tight text-white">
            Cek Status Pendaftaran
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#E8F3EE]/90">
            Masukkan Nomor Registrasi atau NIK 16 digit untuk melihat status
            verifikasi terbaru. Untuk mengedit data, menyusulkan berkas, atau
            mencetak surat resmi, gunakan Portal Santri.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-2xl px-4 py-8 md:px-6 md:py-10">
        <StatusCheckClient />
      </div>
    </div>
  );
}

