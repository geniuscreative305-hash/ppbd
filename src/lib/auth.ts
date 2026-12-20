import crypto from "crypto";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { AdminRole } from "@/db/schema";

export const ADMIN_COOKIE_NAME = "ppj_admin_session";
export const SANTRI_COOKIE_NAME = "ppj_santri_session";

const ADMIN_TTL_SECONDS = 8 * 60 * 60; // 8 hours
const SANTRI_TTL_SECONDS = 2 * 60 * 60; // 2 hours
const UPLOAD_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "AUTH_SECRET wajib diisi minimal 32 karakter di lingkungan produksi."
      );
    }
    return new TextEncoder().encode(
      "local-development-fallback-secret-ppj-2026-change-me"
    );
  }
  return new TextEncoder().encode(secret);
}

export interface AdminSessionPayload {
  sub: string;
  email: string;
  fullName: string;
  role: AdminRole;
  kind: "admin";
}

export interface SantriSessionPayload {
  sub: string; // registration.id
  regNumber: string;
  kind: "santri";
}

export interface UploadTokenPayload {
  sub: string; // registration.id
  kind: "registration_upload";
}

export function generateRandomPin(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function generateVerificationToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

export async function hashSecret(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifySecret(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function signAdminToken(payload: Omit<AdminSessionPayload, "kind">): Promise<string> {
  return new SignJWT({ ...payload, kind: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${ADMIN_TTL_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifyAdminToken(token: string): Promise<AdminSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      payload.kind !== "admin" ||
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.fullName !== "string" ||
      (payload.role !== "SUPER_ADMIN" && payload.role !== "VERIFIKATOR")
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      fullName: payload.fullName,
      role: payload.role,
      kind: "admin",
    };
  } catch {
    return null;
  }
}

export async function signSantriToken(
  payload: Omit<SantriSessionPayload, "kind">
): Promise<string> {
  return new SignJWT({ ...payload, kind: "santri" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SANTRI_TTL_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySantriToken(token: string): Promise<SantriSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      payload.kind !== "santri" ||
      typeof payload.sub !== "string" ||
      typeof payload.regNumber !== "string"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      regNumber: payload.regNumber,
      kind: "santri",
    };
  } catch {
    return null;
  }
}

export async function createUploadToken(registrationId: string): Promise<string> {
  return new SignJWT({ sub: registrationId, kind: "registration_upload" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${UPLOAD_TOKEN_TTL_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifyUploadToken(token: string): Promise<UploadTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      payload.kind !== "registration_upload" ||
      typeof payload.sub !== "string"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      kind: "registration_upload",
    };
  } catch {
    return null;
  }
}

export async function setAdminSessionCookie(
  payload: Omit<AdminSessionPayload, "kind">
): Promise<void> {
  const token = await signAdminToken(payload);
  const store = await cookies();
  store.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_TTL_SECONDS,
  });
}

export async function clearAdminSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function setSantriSessionCookie(
  payload: Omit<SantriSessionPayload, "kind">
): Promise<void> {
  const token = await signSantriToken(payload);
  const store = await cookies();
  store.set(SANTRI_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SANTRI_TTL_SECONDS,
  });
}

export async function clearSantriSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SANTRI_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyAdminToken(token);
}

export async function getSantriSession(): Promise<SantriSessionPayload | null> {
  const store = await cookies();
  const token = store.get(SANTRI_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySantriToken(token);
}

