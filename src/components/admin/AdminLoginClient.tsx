"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { LockKey } from "@phosphor-icons/react";
import { adminLoginAction } from "@/app/actions/admin";

export function AdminLoginClient({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await adminLoginAction({
        email: email.trim(),
        password,
      });
      if (!res.ok) {
        setError(res.error || "Email atau kata sandi salah.");
        setLoading(false);
        return;
      }
      const target =
        nextPath && nextPath.startsWith("/admin")
          ? nextPath
          : "/admin/dashboard";
      router.push(target);
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server.");
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-7"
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
            htmlFor="admin-email"
            className="block text-sm font-semibold text-[#18181B]"
          >
            Email Admin
          </label>
          <input
            id="admin-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@ppjamanis.id"
            className="mt-1.5 min-h-[48px] w-full rounded-lg border border-zinc-300 px-3.5 focus:border-[#0F5132] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="admin-password"
            className="block text-sm font-semibold text-[#18181B]"
          >
            Kata Sandi
          </label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan kata sandi"
            className="mt-1.5 min-h-[48px] w-full rounded-lg border border-zinc-300 px-3.5 focus:border-[#0F5132] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#0F5132] px-5 text-sm font-bold text-white transition-colors hover:bg-[#0B3D26] disabled:bg-zinc-300"
        >
          <LockKey size={18} aria-hidden="true" />
          <span>{loading ? "Memverifikasi..." : "Masuk Panel Admin"}</span>
        </button>
      </div>
    </form>
  );
}

