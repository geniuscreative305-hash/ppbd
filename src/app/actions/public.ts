"use server";

import { headers } from "next/headers";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { academicYears, registrations } from "@/db/schema";
import {
  createUploadToken,
  generateRandomPin,
  generateVerificationToken,
  hashSecret,
} from "@/lib/auth";
import { invalidateRegistrationCaches } from "@/lib/cache-tags";
import {
  formatWibDateTime,
  getClientIpFromHeaders,
  maskFullName,
} from "@/lib/formatters";
import { consumeRateLimit } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import {
  registrationSubmitSchema,
  statusCheckSchema,
  type RegistrationSubmitInput,
} from "@/lib/validators";

export interface SubmitRegistrationResult {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
  data?: {
    registrationId: string;
    regNumber: string;
    plainPin: string;
    uploadToken: string;
    fullName: string;
    educationLevel: string;
    academicYearLabel: string;
  };
}

export async function submitRegistrationAction(
  rawInput: RegistrationSubmitInput
): Promise<SubmitRegistrationResult> {
  try {
    if (!isDatabaseConfigured()) {
      return {
        ok: false,
        error: "Sistem belum terhubung ke database. Hubungi panitia PPDB.",
      };
    }

    // Honeypot anti-bot trap
    if (rawInput.websiteHp && rawInput.websiteHp.trim().length > 0) {
      return {
        ok: false,
        error: "Permintaan tidak dapat diproses. Muat ulang halaman dan coba lagi.",
      };
    }

    const reqHeaders = await headers();
    const ip = getClientIpFromHeaders(reqHeaders);

    const rate = await consumeRateLimit({
      action: "register_submit",
      identifier: ip,
      maxAttempts: 12,
      windowSeconds: 30 * 60,
      lockoutSeconds: 15 * 60,
    });

    if (!rate.allowed) {
      return {
        ok: false,
        error: `Terlalu banyak percobaan pendaftaran. Coba kembali dalam ${Math.ceil(rate.retryAfterSeconds / 60)} menit.`,
      };
    }

    const parsed = registrationSubmitSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: "Mohon periksa kembali isian formulir yang ditandai merah.",
        fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
      };
    }

    const turnstile = await verifyTurnstileToken(parsed.data.turnstileToken, ip);
    if (!turnstile.success) {
      return {
        ok: false,
        error: turnstile.error || "Verifikasi keamanan gagal.",
      };
    }

    const data = parsed.data;
    const plainPin = generateRandomPin();
    const pinHash = await hashSecret(plainPin);
    const verificationToken = generateVerificationToken();

    const created = await db.transaction(async (tx) => {
      // Lock active academic year row to prevent registration number race conditions
      const lockedYears = await tx
        .select()
        .from(academicYears)
        .where(eq(academicYears.isActive, true))
        .for("update")
        .limit(1);

      const activeYear = lockedYears[0];
      if (!activeYear) {
        throw new Error("Belum ada Tahun Ajaran aktif yang dibuka oleh panitia.");
      }
      if (!activeYear.registrationOpen) {
        throw new Error(
          `Pendaftaran untuk Tahun Ajaran ${activeYear.label} sedang ditutup.`
        );
      }

      const duplicateNik = await tx
        .select({ id: registrations.id, regNumber: registrations.regNumber })
        .from(registrations)
        .where(
          and(
            eq(registrations.academicYearId, activeYear.id),
            eq(registrations.nik, data.nik),
            eq(registrations.isDeleted, false)
          )
        )
        .limit(1);

      if (duplicateNik.length > 0) {
        throw new Error(
          `NIK ${data.nik} sudah terdaftar pada Tahun Ajaran ${activeYear.label}. Gunakan menu Cek Status atau Portal Santri.`
        );
      }

      const nextSequence = activeYear.lastSequence + 1;
      const regNumber = `PPJ-${activeYear.code}-${String(nextSequence).padStart(4, "0")}`;

      await tx
        .update(academicYears)
        .set({
          lastSequence: nextSequence,
          updatedAt: new Date(),
        })
        .where(eq(academicYears.id, activeYear.id));

      const [inserted] = await tx
        .insert(registrations)
        .values({
          academicYearId: activeYear.id,
          regNumber,
          verificationToken,
          pinHash,
          status: "MENUNGGU_VERIFIKASI",
          email: data.email,
          fullName: data.fullName,
          educationLevel: data.educationLevel,
          nik: data.nik,
          kkNumber: data.kkNumber,
          nisn: data.nisn,
          gender: data.gender,
          birthPlace: data.birthPlace,
          birthDate: data.birthDate,
          fullAddress: data.fullAddress,
          phoneWa: data.phoneWa,
          fatherName: data.fatherName,
          fatherJob: data.fatherJob,
          fatherIncome: data.fatherIncome,
          motherName: data.motherName,
          motherJob: data.motherJob,
          motherIncome: data.motherIncome,
        })
        .returning({
          id: registrations.id,
          regNumber: registrations.regNumber,
        });

      return {
        id: inserted.id,
        regNumber: inserted.regNumber,
        academicYearLabel: activeYear.label,
      };
    });

    const uploadToken = await createUploadToken(created.id);
    invalidateRegistrationCaches();

    return {
      ok: true,
      data: {
        registrationId: created.id,
        regNumber: created.regNumber,
        plainPin,
        uploadToken,
        fullName: data.fullName,
        educationLevel: data.educationLevel,
        academicYearLabel: created.academicYearLabel,
      },
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Terjadi kendala saat menyimpan pendaftaran.";
    return { ok: false, error: message };
  }
}

export interface PublicStatusResult {
  ok: boolean;
  error?: string;
  data?: {
    regNumber: string;
    maskedName: string;
    educationLevel: string;
    academicYearLabel: string;
    registeredAtWib: string;
    status: "MENUNGGU_VERIFIKASI" | "PERLU_PERBAIKAN" | "DITERIMA" | "DITOLAK";
    verificationNote: string | null;
  };
}

export async function checkPublicStatusAction(rawInput: {
  query: string;
  turnstileToken: string;
}): Promise<PublicStatusResult> {
  try {
    if (!isDatabaseConfigured()) {
      return {
        ok: false,
        error: "Sistem belum terhubung ke database.",
      };
    }

    const reqHeaders = await headers();
    const ip = getClientIpFromHeaders(reqHeaders);

    const rate = await consumeRateLimit({
      action: "public_status_check",
      identifier: ip,
      maxAttempts: 20,
      windowSeconds: 10 * 60,
      lockoutSeconds: 10 * 60,
    });

    if (!rate.allowed) {
      return {
        ok: false,
        error: `Batas pencarian tercapai. Coba lagi dalam ${Math.ceil(rate.retryAfterSeconds / 60)} menit.`,
      };
    }

    const parsed = statusCheckSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ||
          "Masukkan Nomor Registrasi atau NIK 16 digit dengan benar.",
      };
    }

    const turnstile = await verifyTurnstileToken(parsed.data.turnstileToken, ip);
    if (!turnstile.success) {
      return {
        ok: false,
        error: turnstile.error || "Verifikasi keamanan gagal.",
      };
    }

    const cleanQuery = parsed.data.query.trim();

    const [found] = await db
      .select({
        regNumber: registrations.regNumber,
        fullName: registrations.fullName,
        educationLevel: registrations.educationLevel,
        status: registrations.status,
        verificationNote: registrations.verificationNote,
        createdAt: registrations.createdAt,
        yearLabel: academicYears.label,
      })
      .from(registrations)
      .innerJoin(academicYears, eq(registrations.academicYearId, academicYears.id))
      .where(
        and(
          eq(registrations.isDeleted, false),
          or(
            ilike(registrations.regNumber, cleanQuery),
            eq(registrations.nik, cleanQuery)
          )
        )
      )
      .orderBy(desc(registrations.createdAt))
      .limit(1);

    if (!found) {
      return {
        ok: false,
        error:
          "Data pendaftaran tidak ditemukan. Pastikan Nomor Registrasi atau 16 digit NIK sudah sesuai.",
      };
    }

    // Strict privacy protection: never return KK, address, phone, parent income, or document links
    return {
      ok: true,
      data: {
        regNumber: found.regNumber,
        maskedName: maskFullName(found.fullName),
        educationLevel: found.educationLevel,
        academicYearLabel: found.yearLabel,
        registeredAtWib: formatWibDateTime(found.createdAt),
        status: found.status,
        verificationNote: found.verificationNote,
      },
    };
  } catch (err) {
    console.error("[checkPublicStatusAction] Error:", err);
    return {
      ok: false,
      error: "Terjadi kendala saat memeriksa status. Coba lagi beberapa saat.",
    };
  }
}

export async function getActiveQuotaSummary(academicYearId: number) {
  if (!isDatabaseConfigured()) return null;
  const [row] = await db
    .select({
      smp: sql<number>`count(*) filter (where ${registrations.educationLevel} = 'SMP')::int`,
      ma: sql<number>`count(*) filter (where ${registrations.educationLevel} = 'MA')::int`,
      kuliah: sql<number>`count(*) filter (where ${registrations.educationLevel} = 'KULIAH')::int`,
      takhosus: sql<number>`count(*) filter (where ${registrations.educationLevel} = 'TAKHOSUS')::int`,
    })
    .from(registrations)
    .where(
      and(
        eq(registrations.academicYearId, academicYearId),
        eq(registrations.isDeleted, false)
      )
    );
  return row ?? null;
}

