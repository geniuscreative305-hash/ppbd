"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, ne, sql } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import {
  academicYears,
  adminUsers,
  announcements,
  cmsSettings,
  dormRooms,
  registrations,
  type AdminRole,
  type RegistrationStatus,
} from "@/db/schema";
import {
  clearAdminSessionCookie,
  generateRandomPin,
  hashSecret,
  setAdminSessionCookie,
  verifySecret,
} from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import {
  invalidateAcademicYearCaches,
  invalidateAnnouncementCaches,
  invalidateCmsCaches,
  invalidateRegistrationCaches,
} from "@/lib/cache-tags";
import { deleteBlobSafely } from "@/lib/file-security";
import { getClientIpFromHeaders, slugify } from "@/lib/formatters";
import { checkRateLimit, consumeRateLimit, resetRateLimit } from "@/lib/rate-limit";
import { requireAdminSession, requireSuperAdmin } from "@/lib/rbac";
import {
  academicYearSchema,
  adminCreateUserSchema,
  adminLoginSchema,
  adminUpdateUserSchema,
  adminVerifySchema,
  announcementSchema,
  dormRoomSchema,
  portalUpdateRegistrationSchema,
  type PortalUpdateInput,
} from "@/lib/validators";

const GENERIC_ADMIN_LOGIN_ERROR =
  "Email atau kata sandi tidak valid. Hubungi Super Admin jika akun bermasalah.";

export async function adminLoginAction(rawInput: {
  email: string;
  password: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    if (!isDatabaseConfigured()) {
      return {
        ok: false,
        error: "Database belum terkonfigurasi. Isi DATABASE_URL di .env.local.",
      };
    }

    const parsed = adminLoginSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: GENERIC_ADMIN_LOGIN_ERROR };
    }

    const reqHeaders = await headers();
    const ip = getClientIpFromHeaders(reqHeaders);
    const email = parsed.data.email;
    const rateId = `${ip}:${email}`;

    const preCheck = await checkRateLimit({
      action: "admin_login",
      identifier: rateId,
      maxAttempts: 5,
      windowSeconds: 15 * 60,
      lockoutSeconds: 15 * 60,
    });

    if (!preCheck.allowed) {
      return {
        ok: false,
        error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${Math.ceil(preCheck.retryAfterSeconds / 60)} menit.`,
      };
    }

    const [user] = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.email, email))
      .limit(1);

    if (!user || !user.isActive) {
      await consumeRateLimit({
        action: "admin_login",
        identifier: rateId,
        maxAttempts: 5,
        windowSeconds: 15 * 60,
        lockoutSeconds: 15 * 60,
      });
      return { ok: false, error: GENERIC_ADMIN_LOGIN_ERROR };
    }

    const passwordOk = await verifySecret(parsed.data.password, user.passwordHash);
    if (!passwordOk) {
      await consumeRateLimit({
        action: "admin_login",
        identifier: rateId,
        maxAttempts: 5,
        windowSeconds: 15 * 60,
        lockoutSeconds: 15 * 60,
      });
      return { ok: false, error: GENERIC_ADMIN_LOGIN_ERROR };
    }

    await resetRateLimit("admin_login", rateId);
    await db
      .update(adminUsers)
      .set({ lastLoginAt: new Date(), updatedAt: new Date() })
      .where(eq(adminUsers.id, user.id));

    await setAdminSessionCookie({
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    });

    await recordAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "ADMIN_LOGIN",
      targetType: "admin_users",
      targetId: user.id,
      ipAddress: ip,
    });

    return { ok: true };
  } catch (err) {
    console.error("[adminLoginAction] Error:", err);
    return { ok: false, error: "Gagal memproses autentikasi admin." };
  }
}

export async function adminLogoutAction(): Promise<void> {
  await clearAdminSessionCookie();
  redirect("/admin/login");
}

export async function adminUpdateStatusAction(rawInput: {
  registrationId: string;
  status: RegistrationStatus;
  verificationNote?: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "VERIFIKATOR"]);
    const parsed = adminVerifySchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Data verifikasi tidak valid.",
      };
    }

    const reqHeaders = await headers();
    const ip = getClientIpFromHeaders(reqHeaders);

    const [existing] = await db
      .select({ id: registrations.id, regNumber: registrations.regNumber, status: registrations.status })
      .from(registrations)
      .where(
        and(
          eq(registrations.id, parsed.data.registrationId),
          eq(registrations.isDeleted, false)
        )
      )
      .limit(1);

    if (!existing) {
      return { ok: false, error: "Pendaftar tidak ditemukan." };
    }

    await db
      .update(registrations)
      .set({
        status: parsed.data.status,
        verificationNote: parsed.data.verificationNote,
        verifiedBy: admin.sub,
        verifiedAt: new Date(),
        // If moved away from DITERIMA, clear dorm & reregistration safely
        ...(parsed.data.status !== "DITERIMA"
          ? { dormRoomId: null, isReregistered: false, reregisteredAt: null }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(registrations.id, existing.id));

    await recordAuditLog({
      actorId: admin.sub,
      actorRole: admin.role,
      action: "UPDATE_STATUS_PENDAFTAR",
      targetType: "registrations",
      targetId: existing.regNumber,
      metadata: {
        from: existing.status,
        to: parsed.data.status,
        note: parsed.data.verificationNote,
      },
      ipAddress: ip,
    });

    invalidateRegistrationCaches();
    revalidatePath("/admin/pendaftar");
    revalidatePath(`/admin/pendaftar/${existing.id}`);
    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/daftar-ulang");

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal memperbarui status.",
    };
  }
}

export async function adminUpdateRegistrationAction(
  registrationId: string,
  rawInput: PortalUpdateInput
): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "VERIFIKATOR"]);
    const parsed = portalUpdateRegistrationSchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Periksa kembali isian biodata.",
      };
    }

    const [current] = await db
      .select({
        id: registrations.id,
        regNumber: registrations.regNumber,
        academicYearId: registrations.academicYearId,
        gender: registrations.gender,
        dormRoomId: registrations.dormRoomId,
      })
      .from(registrations)
      .where(
        and(
          eq(registrations.id, registrationId),
          eq(registrations.isDeleted, false)
        )
      )
      .limit(1);

    if (!current) {
      return { ok: false, error: "Data pendaftar tidak ditemukan." };
    }

    const data = parsed.data;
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
      return { ok: false, error: "NIK sudah terdaftar pada pendaftar lain." };
    }

    // Clear dorm room if gender changed to enforce Gender-Lock integrity
    const genderChanged = current.gender !== data.gender;

    await db
      .update(registrations)
      .set({
        ...data,
        ...(genderChanged ? { dormRoomId: null } : {}),
        updatedAt: new Date(),
      })
      .where(eq(registrations.id, current.id));

    const reqHeaders = await headers();
    await recordAuditLog({
      actorId: admin.sub,
      actorRole: admin.role,
      action: "EDIT_DATA_PENDAFTAR",
      targetType: "registrations",
      targetId: current.regNumber,
      metadata: { genderChanged },
      ipAddress: getClientIpFromHeaders(reqHeaders),
    });

    invalidateRegistrationCaches();
    revalidatePath("/admin/pendaftar");
    revalidatePath(`/admin/pendaftar/${current.id}`);
    revalidatePath("/admin/daftar-ulang");

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menyimpan data pendaftar.",
    };
  }
}

export async function adminResetSantriPinAction(
  registrationId: string
): Promise<{ ok: boolean; newPin?: string; error?: string }> {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "VERIFIKATOR"]);

    const [reg] = await db
      .select({ id: registrations.id, regNumber: registrations.regNumber })
      .from(registrations)
      .where(
        and(
          eq(registrations.id, registrationId),
          eq(registrations.isDeleted, false)
        )
      )
      .limit(1);

    if (!reg) {
      return { ok: false, error: "Data pendaftar tidak ditemukan." };
    }

    const newPin = generateRandomPin();
    const pinHash = await hashSecret(newPin);

    await db
      .update(registrations)
      .set({ pinHash, updatedAt: new Date() })
      .where(eq(registrations.id, reg.id));

    const reqHeaders = await headers();
    await recordAuditLog({
      actorId: admin.sub,
      actorRole: admin.role,
      action: "RESET_PIN_SANTRI",
      targetType: "registrations",
      targetId: reg.regNumber,
      ipAddress: getClientIpFromHeaders(reqHeaders),
    });

    return { ok: true, newPin };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal mereset PIN.",
    };
  }
}

export async function adminSoftDeleteRegistrationAction(
  registrationId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireSuperAdmin();

    const [reg] = await db
      .select({ id: registrations.id, regNumber: registrations.regNumber })
      .from(registrations)
      .where(eq(registrations.id, registrationId))
      .limit(1);

    if (!reg) {
      return { ok: false, error: "Data pendaftar tidak ditemukan." };
    }

    await db
      .update(registrations)
      .set({
        isDeleted: true,
        dormRoomId: null,
        updatedAt: new Date(),
      })
      .where(eq(registrations.id, reg.id));

    const reqHeaders = await headers();
    await recordAuditLog({
      actorId: admin.sub,
      actorRole: admin.role,
      action: "SOFT_DELETE_PENDAFTAR",
      targetType: "registrations",
      targetId: reg.regNumber,
      ipAddress: getClientIpFromHeaders(reqHeaders),
    });

    invalidateRegistrationCaches();
    revalidatePath("/admin/pendaftar");
    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/daftar-ulang");

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menghapus pendaftar.",
    };
  }
}

export async function adminToggleReregisterAction(
  registrationId: string,
  isReregistered: boolean
): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "VERIFIKATOR"]);

    const [reg] = await db
      .select({
        id: registrations.id,
        regNumber: registrations.regNumber,
        status: registrations.status,
      })
      .from(registrations)
      .where(
        and(
          eq(registrations.id, registrationId),
          eq(registrations.isDeleted, false)
        )
      )
      .limit(1);

    if (!reg) {
      return { ok: false, error: "Pendaftar tidak ditemukan." };
    }
    if (reg.status !== "DITERIMA") {
      return {
        ok: false,
        error: "Hanya santri berstatus Diterima yang bisa ditandai daftar ulang.",
      };
    }

    await db
      .update(registrations)
      .set({
        isReregistered,
        reregisteredAt: isReregistered ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(registrations.id, reg.id));

    const reqHeaders = await headers();
    await recordAuditLog({
      actorId: admin.sub,
      actorRole: admin.role,
      action: isReregistered ? "TANDAI_DAFTAR_ULANG" : "BATAL_DAFTAR_ULANG",
      targetType: "registrations",
      targetId: reg.regNumber,
      ipAddress: getClientIpFromHeaders(reqHeaders),
    });

    invalidateRegistrationCaches();
    revalidatePath("/admin/daftar-ulang");
    revalidatePath("/admin/dashboard");

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal memperbarui status daftar ulang.",
    };
  }
}

export async function adminAssignDormRoomAction(
  registrationId: string,
  dormRoomId: number | null
): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "VERIFIKATOR"]);

    const result = await db.transaction(async (tx) => {
      const [reg] = await tx
        .select({
          id: registrations.id,
          regNumber: registrations.regNumber,
          status: registrations.status,
          gender: registrations.gender,
          dormRoomId: registrations.dormRoomId,
        })
        .from(registrations)
        .where(
          and(
            eq(registrations.id, registrationId),
            eq(registrations.isDeleted, false)
          )
        )
        .for("update")
        .limit(1);

      if (!reg) {
        throw new Error("Data santri tidak ditemukan.");
      }

      if (reg.status !== "DITERIMA") {
        throw new Error("Hanya santri berstatus Diterima yang dapat ditempatkan di kamar.");
      }

      if (dormRoomId === null) {
        await tx
          .update(registrations)
          .set({ dormRoomId: null, updatedAt: new Date() })
          .where(eq(registrations.id, reg.id));
        return { regNumber: reg.regNumber, roomLabel: "Dikosongkan" };
      }

      // Row-level lock on target room prevents concurrent capacity overflow
      const [room] = await tx
        .select()
        .from(dormRooms)
        .where(eq(dormRooms.id, dormRoomId))
        .for("update")
        .limit(1);

      if (!room || !room.isActive) {
        throw new Error("Kamar asrama tidak ditemukan atau sedang nonaktif.");
      }

      if (room.gender !== reg.gender) {
        throw new Error(
          `Gender-Lock: ${room.dormName} Kamar ${room.roomNumber} khusus ${room.gender === "LAKI_LAKI" ? "Putra" : "Putri"}.`
        );
      }

      const [countRow] = await tx
        .select({
          occupied: sql<number>`count(*)::int`,
        })
        .from(registrations)
        .where(
          and(
            eq(registrations.dormRoomId, room.id),
            eq(registrations.isDeleted, false),
            ne(registrations.id, reg.id)
          )
        );

      const occupied = countRow?.occupied ?? 0;
      if (occupied >= room.capacity) {
        throw new Error(
          `Kamar ${room.dormName} - ${room.roomNumber} sudah penuh (${occupied}/${room.capacity}).`
        );
      }

      await tx
        .update(registrations)
        .set({ dormRoomId: room.id, updatedAt: new Date() })
        .where(eq(registrations.id, reg.id));

      return {
        regNumber: reg.regNumber,
        roomLabel: `${room.dormName} - ${room.roomNumber}`,
      };
    });

    const reqHeaders = await headers();
    await recordAuditLog({
      actorId: admin.sub,
      actorRole: admin.role,
      action: "ALOKASI_KAMAR_ASRAMA",
      targetType: "registrations",
      targetId: result.regNumber,
      metadata: { dormRoomId, roomLabel: result.roomLabel },
      ipAddress: getClientIpFromHeaders(reqHeaders),
    });

    revalidatePath("/admin/daftar-ulang");
    revalidatePath("/admin/asrama");

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal mengalokasikan kamar.",
    };
  }
}

export async function adminSaveDormRoomAction(
  roomId: number | null,
  rawInput: {
    dormName: string;
    roomNumber: string;
    gender: "LAKI_LAKI" | "PEREMPUAN";
    capacity: number;
    supervisorName?: string;
    isActive: boolean;
  }
): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireSuperAdmin();
    const parsed = dormRoomSchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Data kamar asrama tidak valid.",
      };
    }

    const reqHeaders = await headers();
    const ip = getClientIpFromHeaders(reqHeaders);

    if (roomId) {
      // Prevent changing gender if room already has occupants
      const [occ] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(registrations)
        .where(
          and(
            eq(registrations.dormRoomId, roomId),
            eq(registrations.isDeleted, false)
          )
        );
      const occupied = occ?.count ?? 0;

      const [existing] = await db
        .select()
        .from(dormRooms)
        .where(eq(dormRooms.id, roomId))
        .limit(1);

      if (!existing) {
        return { ok: false, error: "Kamar asrama tidak ditemukan." };
      }

      if (occupied > 0 && existing.gender !== parsed.data.gender) {
        return {
          ok: false,
          error:
            "Peruntukan gender tidak bisa diubah selama masih ada santri di kamar ini.",
        };
      }

      if (parsed.data.capacity < occupied) {
        return {
          ok: false,
          error: `Kapasitas tidak boleh lebih kecil dari jumlah penghuni saat ini (${occupied}).`,
        };
      }

      await db
        .update(dormRooms)
        .set({
          ...parsed.data,
          updatedAt: new Date(),
        })
        .where(eq(dormRooms.id, roomId));

      await recordAuditLog({
        actorId: admin.sub,
        actorRole: admin.role,
        action: "UPDATE_KAMAR_ASRAMA",
        targetType: "dorm_rooms",
        targetId: String(roomId),
        metadata: parsed.data,
        ipAddress: ip,
      });
    } else {
      const [created] = await db
        .insert(dormRooms)
        .values(parsed.data)
        .returning({ id: dormRooms.id });

      await recordAuditLog({
        actorId: admin.sub,
        actorRole: admin.role,
        action: "TAMBAH_KAMAR_ASRAMA",
        targetType: "dorm_rooms",
        targetId: String(created.id),
        metadata: parsed.data,
        ipAddress: ip,
      });
    }

    revalidatePath("/admin/asrama");
    revalidatePath("/admin/daftar-ulang");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error && err.message.includes("unique")
          ? "Kombinasi nama asrama dan nomor kamar sudah ada."
          : err instanceof Error
            ? err.message
            : "Gagal menyimpan kamar asrama.",
    };
  }
}

export async function adminDeleteDormRoomAction(
  roomId: number
): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireSuperAdmin();

    const [occ] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(registrations)
      .where(
        and(
          eq(registrations.dormRoomId, roomId),
          eq(registrations.isDeleted, false)
        )
      );

    if ((occ?.count ?? 0) > 0) {
      return {
        ok: false,
        error:
          "Kamar tidak bisa dihapus karena masih terisi santri. Pindahkan penghuni terlebih dahulu.",
      };
    }

    await db.delete(dormRooms).where(eq(dormRooms.id, roomId));

    const reqHeaders = await headers();
    await recordAuditLog({
      actorId: admin.sub,
      actorRole: admin.role,
      action: "HAPUS_KAMAR_ASRAMA",
      targetType: "dorm_rooms",
      targetId: String(roomId),
      ipAddress: getClientIpFromHeaders(reqHeaders),
    });

    revalidatePath("/admin/asrama");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menghapus kamar.",
    };
  }
}

export async function adminSaveAcademicYearAction(
  yearId: number | null,
  rawInput: {
    code: string;
    label: string;
    registrationOpen: boolean;
    quotaSmp: number;
    quotaMa: number;
    quotaKuliah: number;
    quotaTakhosus: number;
  }
): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireSuperAdmin();
    const parsed = academicYearSchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Data tahun ajaran tidak valid.",
      };
    }

    const reqHeaders = await headers();
    const ip = getClientIpFromHeaders(reqHeaders);

    if (yearId) {
      await db
        .update(academicYears)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(academicYears.id, yearId));

      await recordAuditLog({
        actorId: admin.sub,
        actorRole: admin.role,
        action: "UPDATE_TAHUN_AJARAN",
        targetType: "academic_years",
        targetId: String(yearId),
        metadata: parsed.data,
        ipAddress: ip,
      });
    } else {
      const [created] = await db
        .insert(academicYears)
        .values({ ...parsed.data, isActive: false, lastSequence: 0 })
        .returning({ id: academicYears.id });

      await recordAuditLog({
        actorId: admin.sub,
        actorRole: admin.role,
        action: "TAMBAH_TAHUN_AJARAN",
        targetType: "academic_years",
        targetId: String(created.id),
        metadata: parsed.data,
        ipAddress: ip,
      });
    }

    invalidateAcademicYearCaches();
    revalidatePath("/admin/tahun-ajaran");
    revalidatePath("/admin/dashboard");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error && err.message.includes("unique")
          ? "Kode tahun ajaran sudah dipakai."
          : err instanceof Error
            ? err.message
            : "Gagal menyimpan tahun ajaran.",
    };
  }
}

export async function adminActivateAcademicYearAction(
  yearId: number
): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireSuperAdmin();

    await db.transaction(async (tx) => {
      await tx
        .update(academicYears)
        .set({ isActive: false, updatedAt: new Date() });
      await tx
        .update(academicYears)
        .set({ isActive: true, updatedAt: new Date() })
        .where(eq(academicYears.id, yearId));
    });

    const reqHeaders = await headers();
    await recordAuditLog({
      actorId: admin.sub,
      actorRole: admin.role,
      action: "AKTIFKAN_TAHUN_AJARAN",
      targetType: "academic_years",
      targetId: String(yearId),
      ipAddress: getClientIpFromHeaders(reqHeaders),
    });

    invalidateAcademicYearCaches();
    revalidatePath("/admin/tahun-ajaran");
    revalidatePath("/admin/dashboard");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal mengaktifkan tahun ajaran.",
    };
  }
}

export async function adminSaveAnnouncementAction(
  id: string | null,
  rawInput: {
    title: string;
    contentText: string;
    isPinned: boolean;
    isPublished: boolean;
    attachmentBlobUrl?: string | null;
    attachmentPathname?: string | null;
    attachmentMime?: string | null;
    removeAttachment?: boolean;
  }
): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireSuperAdmin();
    const parsed = announcementSchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Data pengumuman tidak valid.",
      };
    }

    const reqHeaders = await headers();
    const ip = getClientIpFromHeaders(reqHeaders);

    if (id) {
      const [existing] = await db
        .select()
        .from(announcements)
        .where(eq(announcements.id, id))
        .limit(1);

      if (!existing) {
        return { ok: false, error: "Pengumuman tidak ditemukan." };
      }

      let nextBlobUrl = existing.attachmentBlobUrl;
      let nextBlobPath = existing.attachmentPathname;
      let nextBlobMime = existing.attachmentMime;

      if (rawInput.removeAttachment) {
        if (existing.attachmentBlobUrl) {
          await deleteBlobSafely(existing.attachmentBlobUrl);
        }
        nextBlobUrl = null;
        nextBlobPath = null;
        nextBlobMime = null;
      } else if (
        rawInput.attachmentBlobUrl &&
        rawInput.attachmentBlobUrl !== existing.attachmentBlobUrl
      ) {
        if (existing.attachmentBlobUrl) {
          await deleteBlobSafely(existing.attachmentBlobUrl);
        }
        nextBlobUrl = rawInput.attachmentBlobUrl;
        nextBlobPath = rawInput.attachmentPathname ?? null;
        nextBlobMime = rawInput.attachmentMime ?? null;
      }

      await db
        .update(announcements)
        .set({
          title: parsed.data.title,
          contentText: parsed.data.contentText,
          isPinned: parsed.data.isPinned,
          isPublished: parsed.data.isPublished,
          publishedAt:
            parsed.data.isPublished && !existing.publishedAt
              ? new Date()
              : existing.publishedAt,
          attachmentBlobUrl: nextBlobUrl,
          attachmentPathname: nextBlobPath,
          attachmentMime: nextBlobMime,
          updatedAt: new Date(),
        })
        .where(eq(announcements.id, id));

      await recordAuditLog({
        actorId: admin.sub,
        actorRole: admin.role,
        action: "UPDATE_PENGUMUMAN",
        targetType: "announcements",
        targetId: id,
        metadata: { title: parsed.data.title, isPublished: parsed.data.isPublished },
        ipAddress: ip,
      });
    } else {
      const baseSlug = slugify(parsed.data.title) || "pengumuman";
      const slug = `${baseSlug}-${Date.now().toString(36).slice(-5)}`;

      const [created] = await db
        .insert(announcements)
        .values({
          slug,
          title: parsed.data.title,
          contentText: parsed.data.contentText,
          isPinned: parsed.data.isPinned,
          isPublished: parsed.data.isPublished,
          publishedAt: parsed.data.isPublished ? new Date() : null,
          attachmentBlobUrl: rawInput.attachmentBlobUrl ?? null,
          attachmentPathname: rawInput.attachmentPathname ?? null,
          attachmentMime: rawInput.attachmentMime ?? null,
          authorId: admin.sub,
        })
        .returning({ id: announcements.id });

      await recordAuditLog({
        actorId: admin.sub,
        actorRole: admin.role,
        action: "TAMBAH_PENGUMUMAN",
        targetType: "announcements",
        targetId: created.id,
        metadata: { title: parsed.data.title, isPublished: parsed.data.isPublished },
        ipAddress: ip,
      });
    }

    invalidateAnnouncementCaches();
    revalidatePath("/admin/pengumuman");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menyimpan pengumuman.",
    };
  }
}

export async function adminTogglePinAnnouncementAction(
  id: string,
  isPinned: boolean
): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireSuperAdmin();

    await db
      .update(announcements)
      .set({ isPinned, updatedAt: new Date() })
      .where(eq(announcements.id, id));

    const reqHeaders = await headers();
    await recordAuditLog({
      actorId: admin.sub,
      actorRole: admin.role,
      action: isPinned ? "PIN_PENGUMUMAN" : "UNPIN_PENGUMUMAN",
      targetType: "announcements",
      targetId: id,
      ipAddress: getClientIpFromHeaders(reqHeaders),
    });

    invalidateAnnouncementCaches();
    revalidatePath("/admin/pengumuman");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal mengubah status sematan.",
    };
  }
}

export async function adminDeleteAnnouncementAction(
  id: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireSuperAdmin();

    const [existing] = await db
      .select({
        id: announcements.id,
        title: announcements.title,
        attachmentBlobUrl: announcements.attachmentBlobUrl,
      })
      .from(announcements)
      .where(eq(announcements.id, id))
      .limit(1);

    if (!existing) {
      return { ok: false, error: "Pengumuman tidak ditemukan." };
    }

    await db.delete(announcements).where(eq(announcements.id, id));
    if (existing.attachmentBlobUrl) {
      await deleteBlobSafely(existing.attachmentBlobUrl);
    }

    const reqHeaders = await headers();
    await recordAuditLog({
      actorId: admin.sub,
      actorRole: admin.role,
      action: "HAPUS_PENGUMUMAN",
      targetType: "announcements",
      targetId: id,
      metadata: { title: existing.title },
      ipAddress: getClientIpFromHeaders(reqHeaders),
    });

    invalidateAnnouncementCaches();
    revalidatePath("/admin/pengumuman");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menghapus pengumuman.",
    };
  }
}

export async function adminSaveCmsSettingsAction(
  key: "site_identity" | "landing_content" | "letterhead_pdf" | "contact_wa",
  valueJson: Record<string, unknown>
): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireSuperAdmin();

    await db
      .insert(cmsSettings)
      .values({
        key,
        valueJson,
        updatedBy: admin.sub,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: cmsSettings.key,
        set: {
          valueJson,
          updatedBy: admin.sub,
          updatedAt: new Date(),
        },
      });

    const reqHeaders = await headers();
    await recordAuditLog({
      actorId: admin.sub,
      actorRole: admin.role,
      action: "UPDATE_CMS_SETTINGS",
      targetType: "cms_settings",
      targetId: key,
      ipAddress: getClientIpFromHeaders(reqHeaders),
    });

    invalidateCmsCaches();
    revalidatePath("/admin/cms");
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menyimpan pengaturan CMS.",
    };
  }
}

export async function adminCreateUserAction(rawInput: {
  fullName: string;
  email: string;
  password: string;
  role: AdminRole;
  isActive: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireSuperAdmin();
    const parsed = adminCreateUserSchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Data akun admin tidak valid.",
      };
    }

    const passwordHash = await hashSecret(parsed.data.password);
    const [created] = await db
      .insert(adminUsers)
      .values({
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        passwordHash,
        role: parsed.data.role,
        isActive: parsed.data.isActive,
      })
      .returning({ id: adminUsers.id });

    const reqHeaders = await headers();
    await recordAuditLog({
      actorId: admin.sub,
      actorRole: admin.role,
      action: "TAMBAH_ADMIN_USER",
      targetType: "admin_users",
      targetId: created.id,
      metadata: { email: parsed.data.email, role: parsed.data.role },
      ipAddress: getClientIpFromHeaders(reqHeaders),
    });

    revalidatePath("/admin/users");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error && err.message.includes("unique")
          ? "Alamat email admin sudah terdaftar."
          : err instanceof Error
            ? err.message
            : "Gagal membuat akun admin.",
    };
  }
}

export async function adminUpdateUserAction(rawInput: {
  userId: string;
  fullName: string;
  role: AdminRole;
  isActive: boolean;
  newPassword?: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireSuperAdmin();
    const parsed = adminUpdateUserSchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Data akun admin tidak valid.",
      };
    }

    if (
      parsed.data.userId === admin.sub &&
      (!parsed.data.isActive || parsed.data.role !== "SUPER_ADMIN")
    ) {
      return {
        ok: false,
        error:
          "Anda tidak dapat menonaktifkan atau menurunkan peran akun Super Admin yang sedang Anda pakai.",
      };
    }

    const updatePayload: Partial<typeof adminUsers.$inferInsert> = {
      fullName: parsed.data.fullName,
      role: parsed.data.role,
      isActive: parsed.data.isActive,
      updatedAt: new Date(),
    };

    if (parsed.data.newPassword) {
      updatePayload.passwordHash = await hashSecret(parsed.data.newPassword);
    }

    await db
      .update(adminUsers)
      .set(updatePayload)
      .where(eq(adminUsers.id, parsed.data.userId));

    const reqHeaders = await headers();
    await recordAuditLog({
      actorId: admin.sub,
      actorRole: admin.role,
      action: "UPDATE_ADMIN_USER",
      targetType: "admin_users",
      targetId: parsed.data.userId,
      metadata: {
        role: parsed.data.role,
        isActive: parsed.data.isActive,
        passwordChanged: Boolean(parsed.data.newPassword),
      },
      ipAddress: getClientIpFromHeaders(reqHeaders),
    });

    revalidatePath("/admin/users");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal memperbarui akun admin.",
    };
  }
}

