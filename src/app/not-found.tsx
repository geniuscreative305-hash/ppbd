import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FAF9F6] px-4 text-center">
      <p className="tabular-nums text-xs font-bold text-[#0F5132]">GALAT 404</p>
      <h1 className="mt-2 text-2xl font-extrabold text-[#18181B]">
        Halaman Tidak Ditemukan
      </h1>
      <p className="mt-2 max-w-md text-sm text-[#52525B]">
        Tautan yang Anda buka mungkin sudah dipindahkan atau alamatnya tidak
        sesuai.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-[46px] items-center rounded-lg bg-[#0F5132] px-5 text-sm font-bold text-white hover:bg-[#0B3D26]"
      >
        Kembali ke Beranda
      </Link>
    </div>
  );
}

