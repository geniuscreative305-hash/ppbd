"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  House,
  NotePencil,
  MagnifyingGlass,
  UserCircle,
  List,
  X,
  WhatsappLogo,
} from "@phosphor-icons/react";
import type { ContactWaCms, SiteIdentityCms } from "@/db/defaults";
import { buildWhatsAppUrl } from "@/lib/formatters";

interface PublicShellProps {
  identity: SiteIdentityCms;
  contactWa: ContactWaCms;
  children: React.ReactNode;
}

const DESKTOP_LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/#statistik", label: "Statistik" },
  { href: "/#pengumuman", label: "Pengumuman" },
  { href: "/cek-status", label: "Cek Status" },
  { href: "/portal", label: "Portal Santri" },
];

export function PublicShell({
  identity,
  contactWa,
  children,
}: PublicShellProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const waUrl = buildWhatsAppUrl(
    contactWa.whatsappNumber,
    `Assalamu'alaikum Panitia PPDB ${identity.institutionName}, saya ingin menanyakan informasi pendaftaran santri baru.`
  );

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href.startsWith("/#")) return false;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#FAF9F6] text-[#18181B]">
      {/* Sticky Header (max 56px on mobile, clean full header on desktop) */}
      <header className="safe-top sticky top-0 z-40 border-b border-zinc-200/90 bg-white/95 shadow-[0_1px_2px_rgba(0,0,0,0.03)] backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-3 px-4 md:h-16 md:px-6">
          <Link
            href="/"
            className="flex min-h-[44px] min-w-0 items-center gap-2.5 rounded-lg pr-2"
          >
            {identity.logoUrl ? (
              <img
                src={identity.logoUrl}
                alt={`Logo ${identity.institutionName}`}
                width={36}
                height={36}
                className="h-9 w-9 shrink-0 rounded-lg border border-zinc-200 object-contain bg-white"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0F5132] text-xs font-extrabold tracking-tight text-white"
              >
                PPJ
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-tight text-[#18181B] md:text-base">
                {identity.shortName}
              </p>
              <p className="hidden truncate text-xs text-[#52525B] sm:block">
                {identity.tagline}
              </p>
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-1 md:flex"
          >
            {DESKTOP_LINKS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex min-h-[44px] items-center rounded-lg px-3.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#E8F3EE] font-semibold text-[#0F5132]"
                      : "text-[#52525B] hover:bg-zinc-100 hover:text-[#18181B]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/daftar"
              className="ml-2 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#0F5132] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0B3D26] active:bg-[#082E1C]"
            >
              Daftar Santri
            </Link>
          </nav>

          {/* Mobile Menu Toggle (secondary links) */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Tutup menu tambahan" : "Buka menu tambahan"}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-semibold text-[#18181B] transition-colors active:bg-zinc-100 md:hidden"
          >
            {menuOpen ? (
              <X size={18} aria-hidden="true" />
            ) : (
              <List size={18} aria-hidden="true" />
            )}
            <span>Menu</span>
          </button>
        </div>

        {/* Mobile Secondary Dropdown */}
        {menuOpen ? (
          <div className="border-t border-zinc-200 bg-white px-4 py-3 shadow-md md:hidden">
            <div className="grid grid-cols-1 gap-2">
              <Link
                href="/#statistik"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#18181B] hover:bg-[#E8F3EE] active:bg-[#E8F3EE]"
              >
                Statistik Pendaftar
              </Link>
              <Link
                href="/#pengumuman"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#18181B] hover:bg-[#E8F3EE] active:bg-[#E8F3EE]"
              >
                Pengumuman Resmi
              </Link>
              <Link
                href="/#alur"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#18181B] hover:bg-[#E8F3EE] active:bg-[#E8F3EE]"
              >
                Alur & Persyaratan
              </Link>
              <Link
                href="/#faq"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#18181B] hover:bg-[#E8F3EE] active:bg-[#E8F3EE]"
              >
                Pertanyaan Umum (FAQ)
              </Link>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E8F3EE] px-3 text-sm font-semibold text-[#0F5132]"
              >
                <WhatsappLogo size={18} weight="fill" aria-hidden="true" />
                <span>Hubungi Panitia via WhatsApp</span>
              </a>
              <Link
                href="/admin/login"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg border border-zinc-200 px-3 text-sm font-medium text-[#52525B]"
              >
                Masuk Panel Admin Panitia
              </Link>
            </div>
          </div>
        ) : null}
      </header>

      {/* Main Content */}
      <main className="pb-mobile-nav flex-1">{children}</main>

      {/* Footer */}
      <footer className="pb-mobile-nav border-t border-zinc-200 bg-white">
        <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-10 md:grid-cols-3 md:px-6">
          <div className="min-w-0">
            <p className="text-base font-bold text-[#0F5132]">
              {identity.institutionName}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
              {identity.address}
            </p>
            <p className="mt-3 text-xs text-[#52525B]">
              Jam layanan: {contactWa.officeHours}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-sm font-bold text-[#18181B]">Akses Cepat</p>
            <ul className="mt-3 space-y-2 text-sm text-[#52525B]">
              <li>
                <Link href="/daftar" className="hover:text-[#0F5132] hover:underline">
                  Formulir Pendaftaran Santri
                </Link>
              </li>
              <li>
                <Link href="/cek-status" className="hover:text-[#0F5132] hover:underline">
                  Cek Status Pendaftaran
                </Link>
              </li>
              <li>
                <Link href="/portal" className="hover:text-[#0F5132] hover:underline">
                  Portal Login Santri
                </Link>
              </li>
              <li>
                <Link href="/admin/login" className="hover:text-[#0F5132] hover:underline">
                  Panel Admin Panitia
                </Link>
              </li>
            </ul>
          </div>

          <div className="min-w-0">
            <p className="text-sm font-bold text-[#18181B]">Bantuan Panitia</p>
            <p className="mt-2 text-sm text-[#52525B]">
              Ada kendala saat mengisi data atau lupa PIN? Hubungi sekretariat
              panitia langsung lewat WhatsApp.
            </p>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#0F5132] bg-[#E8F3EE] px-4 text-sm font-semibold text-[#0F5132] transition-colors hover:bg-[#0F5132] hover:text-white"
            >
              <WhatsappLogo size={18} weight="fill" aria-hidden="true" />
              <span>Chat {contactWa.committeeName}</span>
            </a>
          </div>
        </div>
        <div className="border-t border-zinc-200 px-4 py-4 text-center text-xs text-[#52525B]">
          &copy; {new Date().getFullYear()} {identity.institutionName}. Sistem
          Penerimaan Santri Baru Online.
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (4 primary destinations with clear labels + safe-area) */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 shadow-[0_-2px_10px_rgba(0,0,0,0.05)] backdrop-blur md:hidden"
      >
        <div className="grid grid-cols-4 gap-1 px-2 py-1.5">
          {[
            { href: "/", label: "Beranda", icon: House },
            { href: "/daftar", label: "Daftar", icon: NotePencil },
            { href: "/cek-status", label: "Cek Status", icon: MagnifyingGlass },
            { href: "/portal", label: "Portal", icon: UserCircle },
          ].map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[11px] font-semibold transition-colors active:bg-zinc-100 ${
                  active
                    ? "bg-[#E8F3EE] text-[#0F5132]"
                    : "text-[#52525B]"
                }`}
              >
                <Icon
                  size={20}
                  weight={active ? "fill" : "regular"}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

