import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FilePdf, PushPin } from "@phosphor-icons/react/dist/ssr";
import { getAnnouncementBySlug } from "@/lib/queries";
import { formatWibDateTime } from "@/lib/formatters";

export const dynamic = "force-dynamic";

export default async function AnnouncementDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = await getAnnouncementBySlug(slug);

  if (!item) {
    notFound();
  }

  const paragraphs = item.contentText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div>
      <div className="bg-pesantren-pattern border-b-4 border-[#B45309] px-4 py-5 text-white md:px-6">
        <div className="mx-auto max-w-3xl">
          <Link
            href="/#pengumuman"
            className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#FEF3C7] hover:underline"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-8 md:px-6 md:py-10">
        <article className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525B]">
          {item.isPinned ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2.5 py-1 font-semibold text-[#B45309]">
              <PushPin size={13} weight="fill" aria-hidden="true" />
              Pengumuman Disematkan
            </span>
          ) : null}
          <time dateTime={item.publishedAt || undefined}>
            Diterbitkan {formatWibDateTime(item.publishedAt)}
          </time>
        </div>

        <h1 className="mt-3 text-[clamp(1.5rem,3vw,2.1rem)] font-extrabold leading-tight text-[#18181B]">
          {item.title}
        </h1>

        <div className="mt-6 space-y-4 text-sm leading-relaxed text-[#18181B] sm:text-base">
          {paragraphs.map((p, idx) => (
            <p key={idx} className="whitespace-pre-line">
              {p}
            </p>
          ))}
        </div>

        {item.attachmentBlobUrl ? (
          <div className="mt-8 rounded-xl border border-zinc-200 bg-[#FAF9F6] p-4">
            <p className="text-xs font-bold text-[#52525B]">LAMPIRAN RESMI</p>
            {item.attachmentMime?.startsWith("image/") ? (
              <div className="mt-3 overflow-hidden rounded-lg border border-zinc-200 bg-white">
                <img
                  src={item.attachmentBlobUrl}
                  alt={`Lampiran ${item.title}`}
                  width={900}
                  height={600}
                  className="h-auto w-full object-contain"
                />
              </div>
            ) : (
              <a
                href={item.attachmentBlobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F5132] px-4 text-sm font-semibold text-white hover:bg-[#0B3D26]"
              >
                <FilePdf size={18} aria-hidden="true" />
                <span>Buka Lampiran PDF</span>
              </a>
            )}
          </div>
        ) : null}
        </article>
      </div>
    </div>
  );
}

