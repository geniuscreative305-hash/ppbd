import Link from "next/link";
import {
  CalendarBlank,
  CheckCircle,
  ClipboardText,
  FileText,
  PushPin,
  UsersThree,
  WhatsappLogo,
} from "@phosphor-icons/react/dist/ssr";
import {
  EMPTY_LANDING_STATS,
  getActiveAcademicYear,
  getCmsSettings,
  getLandingStats,
  getPublishedAnnouncements,
} from "@/lib/queries";
import {
  buildWhatsAppUrl,
  formatWibDate,
} from "@/lib/formatters";
import { EmptyState } from "@/components/ui/StateBlocks";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const [activeYear, cms, announcements] = await Promise.all([
    getActiveAcademicYear(),
    getCmsSettings(),
    getPublishedAnnouncements(6),
  ]);

  const stats = activeYear
    ? await getLandingStats(activeYear.id)
    : EMPTY_LANDING_STATS;

  const isOpen = activeYear ? activeYear.registrationOpen : true;
  const yearLabel = activeYear?.label ?? "2026/2027";
  const totalGender = stats.male + stats.female;
  const malePct = totalGender > 0 ? Math.round((stats.male / totalGender) * 100) : 0;
  const femalePct = totalGender > 0 ? 100 - malePct : 0;

  const levelBreakdown = [
    { key: "SMP", label: "SMP", count: stats.smp, quota: activeYear?.quotaSmp ?? 0 },
    { key: "MA", label: "MA", count: stats.ma, quota: activeYear?.quotaMa ?? 0 },
    { key: "KULIAH", label: "Kuliah", count: stats.kuliah, quota: activeYear?.quotaKuliah ?? 0 },
    { key: "TAKHOSUS", label: "Takhosus", count: stats.takhosus, quota: activeYear?.quotaTakhosus ?? 0 },
  ];

  const waUrl = buildWhatsAppUrl(
    cms.contactWa.whatsappNumber,
    `Assalamu'alaikum Panitia PPDB ${cms.siteIdentity.institutionName}, saya ingin bertanya mengenai pendaftaran Tahun Ajaran ${yearLabel}.`
  );

  return (
    <div>
      {/* 1. Asymmetric Hero Section */}
      <section className="bg-pesantren-pattern border-b-4 border-[#B45309] text-white">
        <div className="mx-auto grid max-w-[1200px] items-center gap-8 px-4 py-8 sm:py-12 lg:grid-cols-12 lg:gap-10 lg:px-6 lg:py-16">
          <div className="min-w-0 lg:col-span-7">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold backdrop-blur-sm">
              <span
                className={`h-2 w-2 rounded-full ${
                  isOpen ? "bg-[#FDE68A]" : "bg-red-300"
                }`}
                aria-hidden="true"
              />
              <span className={isOpen ? "text-[#FEF3C7]" : "text-red-100"}>
                {isOpen ? "Pendaftaran Dibuka" : "Pendaftaran Ditutup"}
              </span>
              <span className="text-white/40">|</span>
              <span className="tabular-nums text-[#E8F3EE]">
                Tahun Ajaran {yearLabel}
              </span>
            </div>

            <h1 className="mt-4 text-[clamp(1.75rem,4vw,2.75rem)] font-extrabold leading-[1.15] tracking-tight text-white">
              {cms.landingContent.heroTitle}
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#E8F3EE]/90 sm:text-base">
              {cms.landingContent.heroSubtitle}
            </p>

            {!isOpen ? (
              <div className="mt-5 rounded-xl border border-amber-300/40 bg-[#B45309]/30 p-4 text-sm text-[#FEF3C7]">
                {cms.landingContent.closedNotice}
              </div>
            ) : null}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                href="/daftar"
                className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-[#FEF3C7] px-6 text-sm font-bold text-[#0B3D26] shadow-sm transition-colors hover:bg-white active:bg-[#FDE68A]"
              >
                Daftar Santri Baru
              </Link>
              <Link
                href="/cek-status"
                className="inline-flex min-h-[48px] items-center justify-center rounded-lg border border-white/35 bg-white/10 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/20 active:bg-white/25"
              >
                Cek Status Pendaftaran
              </Link>
              <Link
                href="/portal"
                className="inline-flex min-h-[48px] items-center justify-center rounded-lg px-4 text-sm font-semibold text-[#FEF3C7] underline-offset-4 hover:underline"
              >
                Masuk Portal Santri
              </Link>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-5">
            {cms.siteIdentity.bannerUrl ? (
              <div className="overflow-hidden rounded-2xl border-2 border-white/20 bg-[#0B3D26] shadow-lg">
                <img
                  src={cms.siteIdentity.bannerUrl}
                  alt={`Banner resmi ${cms.siteIdentity.institutionName}`}
                  width={640}
                  height={420}
                  fetchPriority="high"
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
            ) : (
              <div className="rounded-2xl border border-white/20 bg-[#0B3D26]/85 p-6 shadow-lg backdrop-blur-sm sm:p-7">
                <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-4">
                  <div className="flex min-w-0 items-center gap-3">
                    {cms.siteIdentity.logoUrl ? (
                      <img
                        src={cms.siteIdentity.logoUrl}
                        alt={`Logo ${cms.siteIdentity.institutionName}`}
                        width={44}
                        height={44}
                        className="h-11 w-11 shrink-0 rounded-lg border border-white/20 bg-white object-contain p-0.5"
                      />
                    ) : null}
                    <div className="min-w-0">
                      {!cms.siteIdentity.logoUrl ? (
                        <p className="text-xs font-bold text-[#FDE68A]">
                          [LOGO PP JAMANIS]
                        </p>
                      ) : null}
                      <p className="mt-0.5 text-base font-bold text-white">
                        {cms.siteIdentity.institutionName}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-[#FEF3C7] px-2.5 py-1 text-xs font-bold text-[#B45309]">
                    Gratis Daftar
                  </span>
                </div>
                <p className="mt-4 text-xs font-medium text-[#E8F3EE]/80">
                  [BANNER RESMI PESANTREN - Dapat diunggah melalui Panel Admin CMS]
                </p>
                <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl border border-white/15 bg-white/10 p-3.5">
                    <dt className="text-xs text-[#E8F3EE]/80">Jenjang Tersedia</dt>
                    <dd className="mt-1 font-bold text-white">
                      SMP, MA, Kuliah, Takhosus
                    </dd>
                  </div>
                  <div className="rounded-xl border border-white/15 bg-white/10 p-3.5">
                    <dt className="text-xs text-[#E8F3EE]/80">Dokumen Digital</dt>
                    <dd className="mt-1 font-bold text-white">
                      Bukti, Surat & Kartu PDF
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Live Statistics Section (Single-Trip SQL Aggregation) */}
      <section id="statistik" className="bg-[#F3EFE6]">
        <div className="mx-auto max-w-[1200px] px-4 py-10 md:px-6 md:py-14">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold text-[#0F5132]">
                DATA REAL-TIME TAHUN AJARAN {yearLabel}
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-[#18181B] sm:text-2xl">
                Statistik Pendaftaran Santri
              </h2>
            </div>
            <p className="text-xs text-[#52525B]">
              Angka diperbarui langsung dari basis data pendaftaran aktif.
            </p>
          </div>

          {/* 3-column compact KPI row (never 1-col tall stack) */}
          <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-4">
            <div className="rounded-xl border border-zinc-200 border-t-[3px] border-t-[#18181B] bg-white p-3.5 shadow-sm sm:p-5">
              <p className="text-xs font-medium text-[#52525B]">Total Pendaftar</p>
              <p className="tabular-nums mt-1.5 text-2xl font-extrabold text-[#18181B] sm:text-3xl">
                {stats.total}
              </p>
              <p className="mt-1 hidden text-xs text-[#52525B] sm:block">
                {stats.total === 0
                  ? "Belum ada pendaftar masuk."
                  : "Pendaftar aktif terdata."}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 border-t-[3px] border-t-[#B45309] bg-white p-3.5 shadow-sm sm:p-5">
              <p className="text-xs font-medium text-[#52525B]">Diverifikasi</p>
              <p className="tabular-nums mt-1.5 text-2xl font-extrabold text-[#B45309] sm:text-3xl">
                {stats.verified}
              </p>
              <p className="mt-1 hidden text-xs text-[#52525B] sm:block">
                Sudah diperiksa panitia.
              </p>
            </div>
            <div className="rounded-xl border border-[#B7DFC8] border-t-[3px] border-t-[#0F5132] bg-[#E8F3EE] p-3.5 shadow-sm sm:p-5">
              <p className="text-xs font-medium text-[#0F5132]">Santri Diterima</p>
              <p className="tabular-nums mt-1.5 text-2xl font-extrabold text-[#0F5132] sm:text-3xl">
                {stats.accepted}
              </p>
              <p className="mt-1 hidden text-xs text-[#0F5132]/80 sm:block">
                Dinyatakan lulus verifikasi.
              </p>
            </div>
          </div>

          {/* Split Distribution: Gender + Education Level vs Quota */}
          <div className="mt-4 grid gap-4 md:grid-cols-12">
            <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm md:col-span-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#18181B]">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E8F3EE] text-[#0F5132]">
                  <UsersThree size={18} aria-hidden="true" />
                </span>
                <h3>Sebaran Jenis Kelamin</h3>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-zinc-200 bg-[#FAF9F6] p-3">
                  <p className="text-xs text-[#52525B]">Laki-Laki (Putra)</p>
                  <p className="tabular-nums mt-1 text-xl font-bold text-[#18181B]">
                    {stats.male}
                    <span className="ml-1.5 text-xs font-medium text-[#52525B]">
                      ({malePct}%)
                    </span>
                  </p>
                </div>
                <div className="rounded-lg border border-zinc-200 bg-[#FAF9F6] p-3">
                  <p className="text-xs text-[#52525B]">Perempuan (Putri)</p>
                  <p className="tabular-nums mt-1 text-xl font-bold text-[#18181B]">
                    {stats.female}
                    <span className="ml-1.5 text-xs font-medium text-[#52525B]">
                      ({femalePct}%)
                    </span>
                  </p>
                </div>
              </div>

              <div
                className="mt-4 flex h-3 w-full overflow-hidden rounded-lg bg-zinc-100"
                role="img"
                aria-label={`Perbandingan jenis kelamin: ${stats.male} Laki-Laki dan ${stats.female} Perempuan`}
              >
                {totalGender > 0 ? (
                  <>
                    <div
                      className="h-full bg-[#0F5132]"
                      style={{ width: `${malePct}%` }}
                    />
                    <div
                      className="h-full bg-[#B45309]"
                      style={{ width: `${femalePct}%` }}
                    />
                  </>
                ) : null}
              </div>
              <div className="mt-2.5 flex items-center justify-between text-xs text-[#52525B]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#0F5132]" aria-hidden="true" />
                  Putra
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#B45309]" aria-hidden="true" />
                  Putri
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm md:col-span-7">
              <div className="flex items-center gap-2 text-sm font-bold text-[#18181B]">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E8F3EE] text-[#0F5132]">
                  <ClipboardText size={18} aria-hidden="true" />
                </span>
                <h3>Rincian per Tingkatan Pendidikan</h3>
              </div>
              <div className="mt-4 space-y-3.5">
                {levelBreakdown.map((item) => {
                  const pct =
                    item.quota > 0
                      ? Math.min(100, Math.round((item.count / item.quota) * 100))
                      : stats.total > 0
                        ? Math.round((item.count / stats.total) * 100)
                        : 0;
                  return (
                    <div key={item.key}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-[#18181B]">
                          {item.label}
                        </span>
                        <span className="tabular-nums text-xs font-semibold text-[#52525B]">
                          {item.count} santri
                          {item.quota > 0 ? ` / kuota ${item.quota}` : ""}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-md bg-zinc-100">
                        <div
                          className="h-full rounded-md bg-[#0F5132]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Adaptive Timeline (Alur Pendaftaran) + Jadwal & Persyaratan */}
      <section id="alur" className="border-y border-[#C6E1D3] bg-[#E8F3EE]">
        <div className="mx-auto max-w-[1200px] px-4 py-10 md:px-6 md:py-14">
          <h2 className="text-xl font-bold tracking-tight text-[#0F5132] sm:text-2xl">
            Alur Pendaftaran Santri Baru
          </h2>
          <p className="mt-1.5 text-sm text-[#18181B]/80">
            Empat tahapan pendaftaran mulai dari pengisian formulir hingga penempatan kamar asrama.
          </p>

          <ol className="mt-6 grid gap-4 md:grid-cols-4">
            {cms.landingContent.flowSteps.map((step, idx) => (
              <li
                key={`${step.step}-${idx}`}
                className="relative flex gap-3.5 rounded-xl border border-[#C6E1D3] bg-white p-4 shadow-sm md:flex-col md:gap-3"
              >
                <span className="tabular-nums flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0F5132] text-sm font-extrabold text-white">
                  {step.step}
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#18181B] sm:text-base">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#52525B]">
                    {step.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {/* Jadwal / Gelombang */}
            <div className="rounded-xl border border-[#C6E1D3] bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-base font-bold text-[#18181B]">
                <CalendarBlank size={20} className="text-[#0F5132]" aria-hidden="true" />
                <h3>Jadwal & Gelombang PPDB</h3>
              </div>
              <div className="mt-4 divide-y divide-zinc-200">
                {cms.landingContent.schedules.map((sch, i) => (
                  <div key={`${sch.wave}-${i}`} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm font-bold text-[#18181B]">{sch.wave}</p>
                      <span className="rounded-md bg-[#E8F3EE] px-2.5 py-0.5 text-xs font-semibold text-[#0F5132]">
                        {sch.period}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#52525B] sm:text-sm">
                      {sch.note}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Persyaratan Berkas */}
            <div className="rounded-xl border border-[#C6E1D3] bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-base font-bold text-[#18181B]">
                <FileText size={20} className="text-[#0F5132]" aria-hidden="true" />
                <h3>Persyaratan Berkas</h3>
              </div>
              <p className="mt-1.5 text-xs text-[#52525B]">
                Seluruh berkas di bawah bersifat opsional saat mendaftar dan bisa disusulkan lewat Portal Santri.
              </p>
              <ul className="mt-4 space-y-3">
                {cms.landingContent.requirements.map((req, i) => (
                  <li key={`${req.title}-${i}`} className="flex items-start gap-2.5">
                    <CheckCircle
                      size={18}
                      weight="fill"
                      className="mt-0.5 shrink-0 text-[#0F5132]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#18181B]">
                        {req.title}{" "}
                        {req.optional ? (
                          <span className="text-xs font-normal text-[#52525B]">
                            (Opsional saat daftar)
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs leading-relaxed text-[#52525B]">
                        {req.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Editorial Announcements List */}
      <section id="pengumuman" className="mx-auto max-w-[1200px] px-4 py-10 md:px-6 md:py-14">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#18181B] sm:text-2xl">
              Pengumuman Resmi Pesantren
            </h2>
            <p className="mt-1 text-sm text-[#52525B]">
              Informasi jadwal ujian masuk, kelulusan, dan ketentuan daftar ulang dari panitia.
            </p>
          </div>
        </div>

        <div className="mt-6">
          {announcements.length === 0 ? (
            <EmptyState
              title="Belum ada pengumuman terbaru"
              description="Panitia belum menerbitkan pengumuman baru untuk tahun ajaran ini. Pantau halaman ini atau cek langsung di Portal Santri."
            />
          ) : (
            <div className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
              {announcements.map((item) => (
                <article
                  key={item.id}
                  className={`p-4 transition-colors hover:bg-[#FAF9F6] sm:p-5 ${
                    item.isPinned ? "border-l-4 border-l-[#B45309]" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525B]">
                    {item.isPinned ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-[#B45309]">
                        <PushPin size={13} weight="fill" aria-hidden="true" />
                        Disematkan
                      </span>
                    ) : null}
                    <time dateTime={item.publishedAt || undefined}>
                      {formatWibDate(item.publishedAt)}
                    </time>
                    {item.hasAttachment ? (
                      <span className="rounded-md bg-[#E8F3EE] px-2 py-0.5 font-medium text-[#0F5132]">
                        Ada Lampiran
                      </span>
                    ) : null}
                  </div>
                  <h3 className="mt-2 text-base font-bold text-[#18181B]">
                    <Link
                      href={`/pengumuman/${item.slug}`}
                      className="hover:text-[#0F5132] hover:underline"
                    >
                      {item.title}
                    </Link>
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#52525B]">
                    {item.excerpt}
                  </p>
                  <div className="mt-3">
                    <Link
                      href={`/pengumuman/${item.slug}`}
                      className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#0F5132] hover:underline"
                    >
                      Baca pengumuman lengkap
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. FAQ Accordion + Contact Strip */}
      <section id="faq" className="border-t border-zinc-200 bg-[#F3EFE6]">
        <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-10 md:grid-cols-12 md:px-6 md:py-14">
          <div className="min-w-0 md:col-span-5">
            <h2 className="text-xl font-bold tracking-tight text-[#18181B] sm:text-2xl">
              Pertanyaan yang Sering Diajukan
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
              Jawaban singkat seputar pendaftaran online, kelengkapan berkas, dan akses Portal Santri.
            </p>
            <div className="mt-6 rounded-xl bg-[#0F5132] p-5 text-white shadow-sm">
              <p className="text-sm font-bold text-[#FEF3C7]">
                Masih butuh penjelasan panitia?
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#E8F3EE]/90">
                Hubungi {cms.contactWa.committeeName} pada jam layanan{" "}
                {cms.contactWa.officeHours}.
              </p>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#FEF3C7] px-4 text-sm font-bold text-[#0B3D26] transition-colors hover:bg-white"
              >
                <WhatsappLogo size={18} weight="fill" aria-hidden="true" />
                <span>Tanya via WhatsApp</span>
              </a>
            </div>
          </div>

          <div className="min-w-0 space-y-2.5 md:col-span-7">
            {cms.landingContent.faqs.map((faq, idx) => (
              <details
                key={`${faq.question}-${idx}`}
                className="group rounded-xl border border-zinc-200 bg-white shadow-sm"
              >
                <summary className="flex min-h-[52px] list-none items-center justify-between gap-4 px-4 py-3.5 text-sm font-semibold text-[#18181B] sm:px-5">
                  <span>{faq.question}</span>
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-lg font-bold text-[#0F5132] transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <div className="border-t border-zinc-200 px-4 py-3.5 text-sm leading-relaxed text-[#52525B] sm:px-5">
                  {faq.answer}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

