"use client";

import React from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FAF9F6] px-4 text-center">
      <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6">
        <h1 className="text-lg font-extrabold text-red-900">
          Terjadi Kendala Saat Memuat Halaman
        </h1>
        <p className="mt-2 text-sm text-[#52525B]">
          {error.message || "Permintaan gagal diproses. Coba muat ulang halaman."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 inline-flex min-h-[46px] items-center rounded-lg bg-[#0F5132] px-5 text-sm font-bold text-white hover:bg-[#0B3D26]"
        >
          Coba Lagi
        </button>
      </div>
    </div>
  );
}

