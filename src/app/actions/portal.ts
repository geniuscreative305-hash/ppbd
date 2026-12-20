"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, desc, eq, ne, or } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { registrations } from "@/db/schema";
import {
  clearSantriSessionCookie,
  setSantriSessionCookie,
  verifySecret,
} from "@/lib/auth";
import { invalidateRegistrationCaches } from "@/lib/cache-tags";
import { getClientIpFromHeaders } from "@/lib/formatters";
import { checkRateLimit, consumeRateLimit, resetRateLimit } from "@/lib/rate-limit";
import { requireSantriSession } from "@/lib/rbac";
import {
  portalLoginSchema,
  portalUpdateRegistrationSchema,
  type PortalUpdateInput,
} from "@/lib/validators";

const GENERIC_LOGIN_ERROR =
  "Kombinasi Email/NIK/NISN dan PIN 6 digit tidak cocok. Periksa kembali atau hubungi panitia.";

export async function portalLoginAction(rawInput: {
  identifier: string;
  pin: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    if (!isDatabaseConfigured()) {
      return { ok: false, error: "Database belum terkonfigurasi." };
    }

    const parsed = portalLoginSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || GENERIC_LOGIN_ERROR,
      };
    }

    const reqHeaders = await headers();
    const ip = getClientIpFromHeaders(reqHeaders);
    const identifier = parsed.data.identifier.trim().toLowerCase();
    const rateId = `${ip}:${identifier}`;

    const preCheck = await checkRateLimit({
      action: "santri_login",
      identifier: rateId,
      maxAttempts: 5,
      windowSeconds: 15 * 60,
      lockoutSeconds: 15 * 60,
    });

    if (!preCheck.allowed) {
      return {
        ok: false,
        error: `Terlalu banyak percobaan masuk gagal. Akun dikunci sementara selama ${Math.ceil(preCheck.retryAfterSeconds / 60)} menit.`,
      };
    }

    const candidates = await db
      .select({
        id: registrations.id,
        regNumber: registrations.regNumber,
        pinHash: registrations.pinHash,
      })
      .from(registrations)
      .where(
        and(
          eq(registrations.isDeleted, false),
          or(
            eq(registrations.email, identifier),
            eq(registrations.nik, parsed.data.identifier.trim()),
            eq(registrations.nisn, parsed.data.identifier.trim())
          )
        )
      )
      .orderBy(desc(registrations.createdAt))
      .limit(5);

    let matched: { id: string; regNumber: string } | null = null;
    for (const candidate of candidates) {
      const ok = await verifySecret(parsed.data.pin, candidate.pinHash);
      if (ok) {
        matched = { id: candidate.id, regNumber: candidate.regNumber };
        break;
      }
    }

    if (!matched) {
      await consumeRateLimit({
        action: "santri_login",
        identifier: rateId,
        maxAttempts: 5,
        windowSeconds: 15 * 60,
        lockoutSeconds: 15 * 60,
      });
      return { ok: false, error: GENERIC_LOGIN_ERROR };
    }

    await resetRateLimit("santri_login", rateId);
    await setSantriSessionCookie({
      sub: matched.id,
      regNumber: matched.regNumber,
    });

    return { ok: true };
  } catch (err) {
    console.error("[portalLoginAction] Error:", err);
    return {
      ok: false,
      error: "Gagal memproses masuk ke Portal Santri. Coba lagi sebentar.",
    };
  }
}

export async function portalLogoutAction(): Promise<void> {
  await clearSantriSessionCookie();
  redirect("/portal");
}

export async function portalUpdateBiodataAction(
  rawInput: PortalUpdateInput
): Promise<{
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
}> {
  try {
    const session = await requireSantriSession();
    const parsed = portalUpdateRegistrationSchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        error: "Periksa kembali kolom yang masih belum valid.",
        fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
      };
    }

    const [current] = await db
      .select({
        id: registrations.id,
        academicYearId: registrations.academicYearId,
        status: registrations.status,
      })
      .from(registrations)
      .where(
        and(
          eq(registrations.id, session.sub),
          eq(registrations.isDeleted, false)
        )
      )
      .limit(1);

    if (!current) {
      return { ok: false, error: "Data pendaftaran tidak ditemukan." };
    }

    if (current.status === "DITERIMA" || current.status === "DITOLAK") {
      return {
        ok: false,
        error:
          "Data sudah dikunci karena status final telah ditetapkan oleh panitia.",
      };
    }

    const data = parsed.data;

    // Verify no duplicate NIK on the same academic year
    const duplicate = await db
      .select({ id: registrations.id })
      .from(registrations)
      .where(
        and(
          eq(registrations.academicYearId, current.academicYearId),
          eq(registrations.nik, data.nik),
          eq(registrations.isDeleted, false),
          ne(registrations.id, current.id)
        )
      )
      .limit(1);

    if (duplicate.length > 0) {
      return {
        ok: false,
        error: "NIK tersebut sudah dipakai oleh pendaftar lain pada tahun ajaran ini.",
      };
    }

    await db
      .update(registrations)
      .set({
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
        status:
          current.status === "PERLU_PERBAIKAN"
            ? "MENUNGGU_VERIFIKASI"
            : current.status,
        updatedAt: new Date(),
      })
      .where(eq(registrations.id, current.id));

    invalidateRegistrationCaches();
    revalidatePath("/portal/dashboard");

    return { ok: true };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal menyimpan pembaruan data.";
    return { ok: false, error: message };
  }
}

