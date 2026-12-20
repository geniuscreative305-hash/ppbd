"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { LockKey, WhatsappLogo } from "@phosphor-icons/react";
import { portalLoginAction } from "@/app/actions/portal";
import { buildWhatsAppUrl } from "@/lib/formatters";

export function PortalLoginClient({
  committeeWa,
  institutionName,
}: {
  committeeWa: string;
  institutionName: string;
}) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const forgotPinWa = buildWhatsAppUrl(
    committeeWa,
    `Assalamu'alaikum Panitia PPDB ${institutionName}. Saya lupa PIN 6 digit Portal Santri atas nama/NIK berikut dan mohon bantuan Reset PIN:`
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await portalLoginAction({
        identifier: identifier.trim(),
        pin: pin.trim(),
      });
      if (!res.ok) {
        setError(res.error || "Gagal masuk ke Portal Santri.");
        setLoading(false);
        return;
      }
      router.push("/portal/dashboard");
      router.refresh();
    } catch {
      setError("Koneksi terganggu. Coba lagi.");
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-7"
    >
      {error ? (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
        >
          {error}
        </div>
      ) : null}

      <div className="space-y-4">
        <div>
          <label
            htmlFor="portal-identifier"
            className="block text-sm font-semibold text-[#18181B]"
          >
            Email, NIK (16 Digit), atau NISN (10 Digit)
          </label>
          <input
            id="portal-identifier"
            type="text"
            autoComplete="username"
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="Masukkan Email / NIK / NISN saat daftar"
            className="mt-1.5 min-h-[48px] w-full rounded-lg border border-zinc-300 px-3.5 focus:border-[#0F5132] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="portal-pin"
            className="block text-sm font-semibold text-[#18181B]"
          >
            PIN 6 Digit
          </label>
          <input
            id="portal-pin"
            type="password"
            inputMode="numeric"
            maxLength={6}
            autoComplete="current-password"
            required
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="6 digit angka"
            className="tabular-nums mt-1.5 min-h-[48px] w-full rounded-lg border border-zinc-300 px-3.5 tracking-[0.25em] focus:border-[#0F5132] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#0F5132] px-5 text-sm font-bold text-white transition-colors hover:bg-[#0B3D26] active:bg-[#082E1C] disabled:bg-zinc-300 disabled:text-zinc-500"
        >
          <LockKey size={18} aria-hidden="true" />
          <span>{loading ? "Memverifikasi..." : "Masuk Portal Santri"}</span>
        </button>
      </div>

      <div className="mt-6 border-t border-zinc-200 pt-5">
        <p className="text-xs font-semibold text-[#52525B]">Lupa PIN 6 Digit?</p>
        <p className="mt-1 text-xs leading-relaxed text-[#52525B]">
          Hubungi panitia PPDB via WhatsApp untuk meminta Reset PIN baru.
        </p>
        <a
          href={forgotPinWa}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#0F5132] bg-[#E8F3EE] px-4 text-xs font-bold text-[#0F5132] hover:bg-[#0F5132] hover:text-white"
        >
          <WhatsappLogo size={17} weight="fill" aria-hidden="true" />
          <span>Minta Reset PIN ke Panitia</span>
        </a>
      </div>
    </form>
  );
}

