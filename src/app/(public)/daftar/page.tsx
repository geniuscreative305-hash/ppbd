import type { Metadata } from "next";
import Link from "next/link";
import { WhatsappLogo } from "@phosphor-icons/react/dist/ssr";
import { getActiveAcademicYear, getCmsSettings } from "@/lib/queries";
import { buildWhatsAppUrl } from "@/lib/formatters";
import { RegistrationWizard } from "@/components/form/RegistrationWizard";

export const metadata: Metadata = {
  title: "Formulir Pendaftaran Santri Baru",
  description:
    "Isi formulir pendaftaran santri baru Pondok Pesantren Jamanis secara online tanpa biaya.",
};

export const dynamic = "force-dynamic";

export default async function DaftarPage() {
  const [activeYear, cms] = await Promise.all([
    getActiveAcademicYear(),
    getCmsSettings(),
  ]);

  const isOpen = activeYear ? activeYear.registrationOpen : true;
  const yearLabel = activeYear?.label ?? "2026/2027";
  const waUrl = buildWhatsAppUrl(
    cms.contactWa.whatsappNumber,
    `Assalamu'alaikum Panitia PPDB ${cms.siteIdentity.institutionName}, kapan pendaftaran santri baru dibuka kembali?`
  );

  return (
    <div>
      <section className="bg-pesantren-pattern border-b-4 border-[#B45309] text-white">
        <div className="mx-auto max-w-3xl px-4 py-7 md:px-6 md:py-9">
          <p className="text-xs font-bold text-[#FEF3C7]">
            TAHUN AJARAN {yearLabel} • PENDAFTARAN GRATIS
          </p>
          <h1 className="mt-1 text-[clamp(1.5rem,3vw,2rem)] font-extrabold tracking-tight text-white">
            Formulir Pendaftaran Santri Baru
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#E8F3EE]/90">
            Siapkan Kartu Keluarga sebelum mengisi. Draf sementara tersimpan
            selama tab ini terbuka dan dihapus otomatis begitu pendaftaran dikirim.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-4 py-8 md:px-6 md:py-10">
        {!isOpen ? (
          <div className="rounded-2xl border border-amber-200 bg-white p-6 sm:p-8">
            <h2 className="text-lg font-bold text-[#B45309]">
              Pendaftaran Sedang Ditutup
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
              {cms.landingContent.closedNotice}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#0F5132] px-5 text-sm font-semibold text-white hover:bg-[#0B3D26]"
              >
                <WhatsappLogo size={18} weight="fill" aria-hidden="true" />
                <span>Hubungi Panitia</span>
              </a>
              <Link
                href="/portal"
                className="inline-flex min-h-[46px] items-center rounded-lg border border-zinc-300 px-5 text-sm font-semibold text-[#18181B]"
              >
                Masuk Portal Santri
              </Link>
            </div>
          </div>
        ) : (
          <RegistrationWizard
            academicYearLabel={yearLabel}
            committeeWa={cms.contactWa.whatsappNumber}
            institutionName={cms.siteIdentity.institutionName}
          />
        )}
      </div>
    </div>
  );
}

