import { revalidateTag } from "next/cache";

export const CACHE_TAGS = {
  LANDING_STATS: "ppj-landing-stats",
  CMS_SETTINGS: "ppj-cms-settings",
  ANNOUNCEMENTS: "ppj-announcements",
  ACADEMIC_YEARS: "ppj-academic-years",
} as const;

export type CacheTag = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];

export function invalidateCacheTag(tag: CacheTag): void {
  try {
    revalidateTag(tag, { expire: 0 });
  } catch {
    // No-op outside request/action lifecycle (e.g., standalone scripts)
  }
}

export function invalidateRegistrationCaches(): void {
  invalidateCacheTag(CACHE_TAGS.LANDING_STATS);
}

export function invalidateCmsCaches(): void {
  invalidateCacheTag(CACHE_TAGS.CMS_SETTINGS);
  invalidateCacheTag(CACHE_TAGS.LANDING_STATS);
}

export function invalidateAnnouncementCaches(): void {
  invalidateCacheTag(CACHE_TAGS.ANNOUNCEMENTS);
}

export function invalidateAcademicYearCaches(): void {
  invalidateCacheTag(CACHE_TAGS.ACADEMIC_YEARS);
  invalidateCacheTag(CACHE_TAGS.LANDING_STATS);
}

