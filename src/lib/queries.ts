import { unstable_cache } from "next/cache";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import {
  academicYears,
  announcements,
  cmsSettings,
  registrations,
  type AcademicYear,
} from "@/db/schema";
import {
  DEFAULT_CMS_SETTINGS,
  type AllCmsSettings,
  type ContactWaCms,
  type LandingContentCms,
  type LetterheadPdfCms,
  type SiteIdentityCms,
} from "@/db/defaults";
import { CACHE_TAGS } from "./cache-tags";

export interface LandingStats {
  total: number;
  verified: number;
  accepted: number;
  pending: number;
  needsRevision: number;
  rejected: number;
  male: number;
  female: number;
  smp: number;
  ma: number;
  kuliah: number;
  takhosus: number;
  reregistered: number;
}

export const EMPTY_LANDING_STATS: LandingStats = {
  total: 0,
  verified: 0,
  accepted: 0,
  pending: 0,
  needsRevision: 0,
  rejected: 0,
  male: 0,
  female: 0,
  smp: 0,
  ma: 0,
  kuliah: 0,
  takhosus: 0,
  reregistered: 0,
};

const fetchActiveAcademicYearUncached = async (): Promise<AcademicYear | null> => {
  if (!isDatabaseConfigured()) return null;
  try {
    const [active] = await db
      .select()
      .from(academicYears)
      .where(eq(academicYears.isActive, true))
      .limit(1);

    if (active) return active;

    const [latest] = await db
      .select()
      .from(academicYears)
      .orderBy(desc(academicYears.code))
      .limit(1);

    return latest ?? null;
  } catch (err) {
    console.error("[queries] getActiveAcademicYear error:", err);
    return null;
  }
};

export const getActiveAcademicYear = unstable_cache(
  fetchActiveAcademicYearUncached,
  ["ppj-active-academic-year"],
  {
    revalidate: 120,
    tags: [CACHE_TAGS.ACADEMIC_YEARS],
  }
);

const fetchLandingStatsUncached = async (
  academicYearId: number
): Promise<LandingStats> => {
  if (!isDatabaseConfigured() || !academicYearId) {
    return EMPTY_LANDING_STATS;
  }

  try {
    // Single-trip PostgreSQL aggregation using COUNT(*) FILTER (WHERE ...)
    const [row] = await db
      .select({
        total: sql<number>`count(*)::int`,
        verified: sql<number>`count(*) filter (where ${registrations.status} in ('DITERIMA', 'DITOLAK', 'PERLU_PERBAIKAN'))::int`,
        accepted: sql<number>`count(*) filter (where ${registrations.status} = 'DITERIMA')::int`,
        pending: sql<number>`count(*) filter (where ${registrations.status} = 'MENUNGGU_VERIFIKASI')::int`,
        needsRevision: sql<number>`count(*) filter (where ${registrations.status} = 'PERLU_PERBAIKAN')::int`,
        rejected: sql<number>`count(*) filter (where ${registrations.status} = 'DITOLAK')::int`,
        male: sql<number>`count(*) filter (where ${registrations.gender} = 'LAKI_LAKI')::int`,
        female: sql<number>`count(*) filter (where ${registrations.gender} = 'PEREMPUAN')::int`,
        smp: sql<number>`count(*) filter (where ${registrations.educationLevel} = 'SMP')::int`,
        ma: sql<number>`count(*) filter (where ${registrations.educationLevel} = 'MA')::int`,
        kuliah: sql<number>`count(*) filter (where ${registrations.educationLevel} = 'KULIAH')::int`,
        takhosus: sql<number>`count(*) filter (where ${registrations.educationLevel} = 'TAKHOSUS')::int`,
        reregistered: sql<number>`count(*) filter (where ${registrations.isReregistered} = true)::int`,
      })
      .from(registrations)
      .where(
        and(
          eq(registrations.academicYearId, academicYearId),
          eq(registrations.isDeleted, false)
        )
      );

    return row ?? EMPTY_LANDING_STATS;
  } catch (err) {
    console.error("[queries] getLandingStats error:", err);
    return EMPTY_LANDING_STATS;
  }
};

export const getLandingStats = unstable_cache(
  fetchLandingStatsUncached,
  ["ppj-landing-stats"],
  {
    revalidate: 60,
    tags: [CACHE_TAGS.LANDING_STATS],
  }
);

const fetchCmsSettingsUncached = async (): Promise<AllCmsSettings> => {
  if (!isDatabaseConfigured()) {
    return DEFAULT_CMS_SETTINGS;
  }

  try {
    const rows = await db
      .select({
        key: cmsSettings.key,
        valueJson: cmsSettings.valueJson,
      })
      .from(cmsSettings);

    const map = new Map(rows.map((r) => [r.key, r.valueJson]));

    return {
      siteIdentity: {
        ...DEFAULT_CMS_SETTINGS.siteIdentity,
        ...((map.get("site_identity") as Partial<SiteIdentityCms>) ?? {}),
      },
      landingContent: {
        ...DEFAULT_CMS_SETTINGS.landingContent,
        ...((map.get("landing_content") as Partial<LandingContentCms>) ?? {}),
      },
      letterheadPdf: {
        ...DEFAULT_CMS_SETTINGS.letterheadPdf,
        ...((map.get("letterhead_pdf") as Partial<LetterheadPdfCms>) ?? {}),
      },
      contactWa: {
        ...DEFAULT_CMS_SETTINGS.contactWa,
        ...((map.get("contact_wa") as Partial<ContactWaCms>) ?? {}),
      },
    };
  } catch (err) {
    console.error("[queries] getCmsSettings error:", err);
    return DEFAULT_CMS_SETTINGS;
  }
};

export const getCmsSettings = unstable_cache(
  fetchCmsSettingsUncached,
  ["ppj-cms-settings"],
  {
    revalidate: 120,
    tags: [CACHE_TAGS.CMS_SETTINGS],
  }
);

export interface PublicAnnouncementSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  isPinned: boolean;
  publishedAt: string | null;
  hasAttachment: boolean;
}

const fetchPublishedAnnouncementsUncached = async (
  limit = 6
): Promise<PublicAnnouncementSummary[]> => {
  if (!isDatabaseConfigured()) return [];

  try {
    const rows = await db
      .select({
        id: announcements.id,
        slug: announcements.slug,
        title: announcements.title,
        contentText: announcements.contentText,
        isPinned: announcements.isPinned,
        publishedAt: announcements.publishedAt,
        attachmentBlobUrl: announcements.attachmentBlobUrl,
      })
      .from(announcements)
      .where(eq(announcements.isPublished, true))
      .orderBy(desc(announcements.isPinned), desc(announcements.publishedAt))
      .limit(limit);

    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      excerpt:
        row.contentText.length > 180
          ? `${row.contentText.slice(0, 177).trim()}...`
          : row.contentText,
      isPinned: row.isPinned,
      publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
      hasAttachment: Boolean(row.attachmentBlobUrl),
    }));
  } catch (err) {
    console.error("[queries] getPublishedAnnouncements error:", err);
    return [];
  }
};

export const getPublishedAnnouncements = unstable_cache(
  fetchPublishedAnnouncementsUncached,
  ["ppj-published-announcements"],
  {
    revalidate: 120,
    tags: [CACHE_TAGS.ANNOUNCEMENTS],
  }
);

const fetchAnnouncementBySlugUncached = async (slug: string) => {
  if (!isDatabaseConfigured()) return null;

  try {
    const [row] = await db
      .select({
        id: announcements.id,
        slug: announcements.slug,
        title: announcements.title,
        contentText: announcements.contentText,
        isPinned: announcements.isPinned,
        publishedAt: announcements.publishedAt,
        attachmentBlobUrl: announcements.attachmentBlobUrl,
        attachmentMime: announcements.attachmentMime,
      })
      .from(announcements)
      .where(
        and(eq(announcements.slug, slug), eq(announcements.isPublished, true))
      )
      .limit(1);

    if (!row) return null;
    return {
      ...row,
      publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    };
  } catch (err) {
    console.error("[queries] getAnnouncementBySlug error:", err);
    return null;
  }
};

export const getAnnouncementBySlug = unstable_cache(
  fetchAnnouncementBySlugUncached,
  ["ppj-announcement-by-slug"],
  {
    revalidate: 120,
    tags: [CACHE_TAGS.ANNOUNCEMENTS],
  }
);

