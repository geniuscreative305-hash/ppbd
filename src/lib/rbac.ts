import { and, eq } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { adminUsers, registrations, type AdminRole } from "@/db/schema";
import {
  getAdminSession,
  getSantriSession,
  type AdminSessionPayload,
  type SantriSessionPayload,
} from "./auth";

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function requireAdminSession(
  allowedRoles: AdminRole[] = ["SUPER_ADMIN", "VERIFIKATOR"]
): Promise<AdminSessionPayload> {
  const session = await getAdminSession();
  if (!session) {
    throw new AuthError("Sesi admin tidak ditemukan. Silakan masuk kembali.", 401);
  }

  if (!isDatabaseConfigured()) {
    throw new AuthError("Konfigurasi database belum tersedia.", 503);
  }

  const [user] = await db
    .select({
      id: adminUsers.id,
      email: adminUsers.email,
      fullName: adminUsers.fullName,
      role: adminUsers.role,
      isActive: adminUsers.isActive,
    })
    .from(adminUsers)
    .where(eq(adminUsers.id, session.sub))
    .limit(1);

  if (!user || !user.isActive) {
    throw new AuthError("Akun admin tidak aktif atau sudah dicabut.", 401);
  }

  if (!allowedRoles.includes(user.role)) {
    throw new AuthError("Akses ditolak. Fitur ini khusus Super Admin.", 403);
  }

  return {
    sub: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    kind: "admin",
  };
}

export async function requireSuperAdmin(): Promise<AdminSessionPayload> {
  return requireAdminSession(["SUPER_ADMIN"]);
}

export async function requireSantriSession(): Promise<SantriSessionPayload> {
  const session = await getSantriSession();
  if (!session) {
    throw new AuthError("Sesi portal santri berakhir. Silakan masuk kembali.", 401);
  }

  if (!isDatabaseConfigured()) {
    throw new AuthError("Konfigurasi database belum tersedia.", 503);
  }

  const [reg] = await db
    .select({ id: registrations.id, regNumber: registrations.regNumber })
    .from(registrations)
    .where(
      and(eq(registrations.id, session.sub), eq(registrations.isDeleted, false))
    )
    .limit(1);

  if (!reg) {
    throw new AuthError("Data pendaftaran tidak ditemukan.", 401);
  }

  return {
    sub: reg.id,
    regNumber: reg.regNumber,
    kind: "santri",
  };
}

export function verifyRequestOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!host) return false;

  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

