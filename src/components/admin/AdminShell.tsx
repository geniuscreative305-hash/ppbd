"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bed,
  CalendarBlank,
  ChartBar,
  CheckSquareOffset,
  ClipboardText,
  GearSix,
  Globe,
  List,
  Megaphone,
  ShieldCheck,
  SignOut,
  Users,
  X,
} from "@phosphor-icons/react";
import type { AdminRole } from "@/db/schema";
import { adminLogoutAction } from "@/app/actions/admin";

interface AdminShellProps {
  adminName: string;
  adminEmail: string;
  adminRole: AdminRole;
  logoUrl?: string | null;
  shortName?: string;
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ size?: number; weight?: "regular" | "fill"; "aria-hidden"?: boolean }>;
  superAdminOnly?: boolean;
}

const ADMIN_NAV: NavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: ChartBar },
  { href: "/admin/pendaftar", label: "Data Pendaftar", icon: ClipboardText },
  {
    href: "/admin/daftar-ulang",
    label: "Daftar Ulang & Kamar",
    icon: CheckSquareOffset,
  },
  {
    href: "/admin/asrama",
    label: "Master Asrama",
    icon: Bed,
    superAdminOnly: true,
  },
  {
    href: "/admin/tahun-ajaran",
    label: "Tahun Ajaran",
    icon: CalendarBlank,
    superAdminOnly: true,
  },
  {
    href: "/admin/pengumuman",
    label: "Pengumuman CMS",
    icon: Megaphone,
    superAdminOnly: true,
  },
  {
    href: "/admin/cms",
    label: "Pengaturan Situs & Kop",
    icon: GearSix,
    superAdminOnly: true,
  },
  {
    href: "/admin/users",
    label: "User Admin",
    icon: Users,
    superAdminOnly: true,
  },
  {
    href: "/admin/audit-log",
    label: "Audit Log",
    icon: ShieldCheck,
    superAdminOnly: true,
  },
];

export function AdminShell({
  adminName,
  adminEmail,
  adminRole,
  logoUrl,
  shortName = "PP Jamanis",
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const visibleNav = ADMIN_NAV.filter(
    (item) => !item.superAdminOnly || adminRole === "SUPER_ADMIN"
  );

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const renderLinks = (onSelect?: () => void) => (
    <nav aria-label="Menu Panel Admin" className="space-y-1">
      {visibleNav.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onSelect}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
              active
                ? "bg-[#E8F3EE] font-semibold text-[#0F5132]"
                : "text-[#52525B] hover:bg-zinc-100 hover:text-[#18181B]"
            }`}
          >
            <Icon size={19} weight={active ? "fill" : "regular"} aria-hidden />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-[#FAF9F6] text-[#18181B] lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-zinc-200 bg-white lg:flex">
        <div className="border-b border-zinc-200 px-5 py-4">
          <Link href="/admin/dashboard" className="flex items-center gap-2.5">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={`Logo ${shortName}`}
                width={36}
                height={36}
                className="h-9 w-9 shrink-0 rounded-lg border border-zinc-200 bg-white object-contain"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F5132] text-xs font-extrabold text-white"
              >
                PPJ
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#18181B]">
                Admin {shortName}
              </p>
              <p className="truncate text-[11px] font-semibold text-[#0F5132]">
                {adminRole === "SUPER_ADMIN" ? "Super Admin" : "Verifikator"}
              </p>
            </div>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">{renderLinks()}</div>

        <div className="border-t border-zinc-200 p-4">
          <p className="truncate text-xs font-bold text-[#18181B]">{adminName}</p>
          <p className="truncate text-[11px] text-[#52525B]">{adminEmail}</p>
          <div className="mt-3 flex gap-2">
            <Link
              href="/"
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 text-xs font-semibold text-[#52525B] hover:bg-zinc-50 hover:text-[#18181B]"
            >
              <Globe size={15} aria-hidden="true" />
              <span>Situs</span>
            </Link>
            <form action={adminLogoutAction} className="flex-1">
              <button
                type="submit"
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                <SignOut size={15} aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="safe-top sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-zinc-200 bg-white px-4 lg:hidden">
        <Link href="/admin/dashboard" className="flex min-w-0 items-center gap-2">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={`Logo ${shortName}`}
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 rounded-lg border border-zinc-200 bg-white object-contain"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0F5132] text-xs font-extrabold text-white"
            >
              PPJ
            </span>
          )}
          <span className="truncate text-sm font-bold text-[#18181B]">
            Panel Admin
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Buka menu navigasi admin"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-semibold text-[#18181B] active:bg-zinc-100"
        >
          <List size={18} aria-hidden="true" />
          <span>Menu</span>
        </button>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen ? (
        <div
          className="fixed inset-0 z-50 flex bg-zinc-950/50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigasi Admin"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div className="safe-top safe-bottom flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{adminName}</p>
                <p className="text-xs font-semibold text-[#0F5132]">
                  {adminRole === "SUPER_ADMIN" ? "Super Admin" : "Verifikator"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup menu"
                className="flex h-11 w-11 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-3">
              {renderLinks(() => setDrawerOpen(false))}
            </div>
            <div className="border-t border-zinc-200 p-4">
              <div className="flex gap-2">
                <Link
                  href="/"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-300 text-xs font-semibold"
                >
                  <Globe size={16} aria-hidden="true" />
                  <span>Lihat Situs</span>
                </Link>
                <form action={adminLogoutAction} className="flex-1">
                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-red-600 text-xs font-semibold text-white"
                  >
                    <SignOut size={16} aria-hidden="true" />
                    <span>Keluar</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Main Panel Content */}
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-[1200px]">{children}</div>
      </main>
    </div>
  );
}

