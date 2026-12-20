"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MagnifyingGlass, ShieldCheck } from "@phosphor-icons/react";
import {
  checkPublicStatusAction,
  type PublicStatusResult,
} from "@/app/actions/public";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";

export function StatusCheckClient() {
  const [query, setQuery] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetSignal, setResetSignal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PublicStatusResult | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setResult(null);

    try {
      const res = await checkPublicStatusAction({
        query: query.trim(),
        turnstileToken,
      });
      setResult(res);
      setResetSignal((n) => n + 1);
    } catch {
      setResult({
        ok: false,
        error: "Terjadi kesalahan jaringan. Periksa koneksi internet Anda.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6"
      >
        <label
          htmlFor="status-query"
          className="block text-sm font-semibold text-[#18181B]"
        >
          Nomor Registrasi atau NIK (16 Digit)
        </label>
        <p className="mt-1 text-xs text-[#52525B]">
          Contoh Nomor Registrasi: PPJ-2026-0001 atau 16 digit NIK sesuai Kartu Keluarga.
        </p>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            id="status-query"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="PPJ-2026-0001 atau 3206xxxxxxxxxxxx"
            autoComplete="off"
            required
            className="min-h-[48px] w-full flex-1 rounded-lg border border-zinc-300 bg-white px-3.5 text-[#18181B] placeholder:text-zinc-400 focus:border-[#0F5132] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !turnstileToken}
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0F5132] px-6 text-sm font-bold text-white transition-colors hover:bg-[#0B3D26] active:bg-[#082E1C] disabled:bg-zinc-300 disabled:text-zinc-500"
          >
            <MagnifyingGlass size={18} aria-hidden="true" />
            <span>{loading ? "Memeriksa..." : "Periksa Status"}</span>
          </button>
        </div>

        <div className="mt-4">
          <TurnstileWidget
            onVerify={setTurnstileToken}
            resetSignal={resetSignal}
          />
        </div>
      </form>

      {result && !result.ok ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {result.error}
        </div>
      ) : null}

      {result?.ok && result.data ? (
        <div className="rounded-2xl border border-[#B7DFC8] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-200 pb-4">
            <div>
              <p className="text-xs font-semibold text-[#52525B]">
                Nomor Registrasi
              </p>
              <p className="tabular-nums mt-0.5 text-lg font-extrabold text-[#0F5132]">
                {result.data.regNumber}
              </p>
            </div>
            <StatusBadge status={result.data.status} />
          </div>

          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[#52525B]">Nama Lengkap (Disamarkan)</dt>
              <dd className="mt-0.5 font-semibold text-[#18181B]">
                {result.data.maskedName}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#52525B]">Tingkatan Pendidikan</dt>
              <dd className="mt-0.5 font-semibold text-[#18181B]">
                {result.data.educationLevel} (TA {result.data.academicYearLabel})
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-[#52525B]">Waktu Pendaftaran</dt>
              <dd className="tabular-nums mt-0.5 font-medium text-[#18181B]">
                {result.data.registeredAtWib}
              </dd>
            </div>
          </dl>

          {result.data.verificationNote ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950">
              <p className="text-xs font-bold text-[#B45309]">Catatan Panitia</p>
              <p className="mt-1 leading-relaxed">{result.data.verificationNote}</p>
            </div>
          ) : null}

          <div className="mt-5 flex flex-col gap-2 border-t border-zinc-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="inline-flex items-center gap-1.5 text-xs text-[#52525B]">
              <ShieldCheck size={16} className="text-[#0F5132]" aria-hidden="true" />
              Data sensitif keluarga disembunyikan untuk privasi santri.
            </p>
            <Link
              href="/portal"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#0F5132] bg-[#E8F3EE] px-4 text-sm font-semibold text-[#0F5132] hover:bg-[#0F5132] hover:text-white"
            >
              Buka Portal Santri
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

