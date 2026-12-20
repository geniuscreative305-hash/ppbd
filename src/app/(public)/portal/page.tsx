import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSantriSession } from "@/lib/auth";
import { getCmsSettings } from "@/lib/queries";
import { PortalLoginClient } from "@/components/portal/PortalLoginClient";

export const metadata: Metadata = {
  title: "Portal Login Santri",
  description:
    "Masuk ke Portal Santri Pondok Pesantren Jamanis untuk revisi biodata, unggah berkas susulan, cek kamar asrama, dan cetak dokumen PDF.",
};

export const dynamic = "force-dynamic";

export default async function PortalLoginPage() {
  const session = await getSantriSession();
  if (session) {
    redirect("/portal/dashboard");
  }

  const cms = await getCmsSettings();

  return (
    <div>
      <section className="bg-pesantren-pattern border-b-4 border-[#B45309] text-white">
        <div className="mx-auto max-w-md px-4 py-7 md:px-6 md:py-9">
          <p className="text-xs font-bold text-[#FEF3C7]">PORTAL SANTRI</p>
          <h1 className="mt-1 text-[clamp(1.5rem,3vw,1.9rem)] font-extrabold tracking-tight text-white">
            Masuk ke Portal Santri
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#E8F3EE]/90">
            Gunakan Email, NIK, atau NISN yang didaftarkan bersama PIN 6 digit
            dari Bukti Pendaftaran Anda.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-md px-4 py-8 md:px-6 md:py-10">
        <PortalLoginClient
          committeeWa={cms.contactWa.whatsappNumber}
          institutionName={cms.siteIdentity.institutionName}
        />
      </div>
    </div>
  );
}

