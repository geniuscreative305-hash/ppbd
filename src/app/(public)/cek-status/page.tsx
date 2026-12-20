import type { Metadata } from "next";
import { StatusCheckClient } from "@/components/public/StatusCheckClient";

export const metadata: Metadata = {
  title: "Cek Status Pendaftaran",
  description:
    "Periksa status verifikasi pendaftaran santri baru Pondok Pesantren Jamanis menggunakan Nomor Registrasi atau NIK.",
};

export default function CekStatusPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 md:px-6 md:py-12">
      <div className="mb-6">
        <p className="text-xs font-bold text-[#0F5132]">LAYANAN CEPAT TANPA LOGIN</p>
        <h1 className="mt-1 text-[clamp(1.5rem,3vw,2rem)] font-extrabold tracking-tight text-[#18181B]">
          Cek Status Pendaftaran
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#52525B]">
          Masukkan Nomor Registrasi atau NIK 16 digit untuk melihat status
          verifikasi terbaru. Untuk mengedit data, menyusulkan berkas, atau
          mencetak surat resmi, gunakan Portal Santri.
        </p>
      </div>

      <StatusCheckClient />
    </div>
  );
}

