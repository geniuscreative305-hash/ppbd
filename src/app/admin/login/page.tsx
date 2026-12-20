import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { AdminLoginClient } from "@/components/admin/AdminLoginClient";

export const metadata: Metadata = {
  title: "Masuk Panel Admin",
};

export const dynamic = "force-dynamic";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await getAdminSession();
  if (session) {
    redirect("/admin/dashboard");
  }

  const sp = await searchParams;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FAF9F6] px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <span
            aria-hidden="true"
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#0F5132] text-sm font-extrabold text-white"
          >
            PPJ
          </span>
          <h1 className="mt-3 text-xl font-extrabold text-[#18181B]">
            Panel Admin PPDB PP Jamanis
          </h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Khusus Super Admin dan Verifikator panitia pendaftaran.
          </p>
        </div>

        <AdminLoginClient nextPath={sp.next} />

        <div className="mt-5 text-center">
          <Link
            href="/"
            className="text-xs font-semibold text-[#0F5132] hover:underline"
          >
            Kembali ke Beranda Publik
          </Link>
        </div>
      </div>
    </div>
  );
}

