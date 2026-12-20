import crypto from "crypto";
import { eq } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { rateLimits } from "@/db/schema";

export interface RateLimitConfig {
  action: string;
  identifier: string;
  maxAttempts: number;
  windowSeconds: number;
  lockoutSeconds?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

function buildKey(action: string, identifier: string): string {
  const digest = crypto
    .createHash("sha256")
    .update(`${action}:${identifier.toLowerCase().trim()}`)
    .digest("hex")
    .slice(0, 40);
  return `${action}:${digest}`;
}

export async function checkRateLimit(
  config: RateLimitConfig
): Promise<RateLimitResult> {
  if (!isDatabaseConfigured()) {
    return { allowed: true, retryAfterSeconds: 0, remaining: config.maxAttempts };
  }

  const key = buildKey(config.action, config.identifier);
  const now = new Date();

  const [existing] = await db
    .select()
    .from(rateLimits)
    .where(eq(rateLimits.identifierKey, key))
    .limit(1);

  if (!existing) {
    return { allowed: true, retryAfterSeconds: 0, remaining: config.maxAttempts };
  }

  if (existing.lockedUntil && existing.lockedUntil > now) {
    const retryAfterSeconds = Math.ceil(
      (existing.lockedUntil.getTime() - now.getTime()) / 1000
    );
    return { allowed: false, retryAfterSeconds, remaining: 0 };
  }

  if (existing.windowExpiresAt <= now) {
    return { allowed: true, retryAfterSeconds: 0, remaining: config.maxAttempts };
  }

  if (existing.attemptCount >= config.maxAttempts) {
    const retryAfterSeconds = Math.ceil(
      (existing.windowExpiresAt.getTime() - now.getTime()) / 1000
    );
    return { allowed: false, retryAfterSeconds, remaining: 0 };
  }

  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Math.max(0, config.maxAttempts - existing.attemptCount),
  };
}

export async function consumeRateLimit(
  config: RateLimitConfig
): Promise<RateLimitResult> {
  if (!isDatabaseConfigured()) {
    return { allowed: true, retryAfterSeconds: 0, remaining: config.maxAttempts };
  }

  const key = buildKey(config.action, config.identifier);
  const now = new Date();
  const nextWindow = new Date(now.getTime() + config.windowSeconds * 1000);

  const [existing] = await db
    .select()
    .from(rateLimits)
    .where(eq(rateLimits.identifierKey, key))
    .limit(1);

  if (existing?.lockedUntil && existing.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(
        (existing.lockedUntil.getTime() - now.getTime()) / 1000
      ),
      remaining: 0,
    };
  }

  if (!existing || existing.windowExpiresAt <= now) {
    await db
      .insert(rateLimits)
      .values({
        identifierKey: key,
        attemptCount: 1,
        lockedUntil: null,
        windowExpiresAt: nextWindow,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: rateLimits.identifierKey,
        set: {
          attemptCount: 1,
          lockedUntil: null,
          windowExpiresAt: nextWindow,
          updatedAt: now,
        },
      });
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remaining: Math.max(0, config.maxAttempts - 1),
    };
  }

  const newCount = existing.attemptCount + 1;
  const shouldLock = newCount >= config.maxAttempts && config.lockoutSeconds;
  const lockedUntil = shouldLock
    ? new Date(now.getTime() + (config.lockoutSeconds ?? 900) * 1000)
    : null;

  await db
    .update(rateLimits)
    .set({
      attemptCount: newCount,
      lockedUntil,
      updatedAt: now,
    })
    .where(eq(rateLimits.identifierKey, key));

  if (newCount > config.maxAttempts) {
    const until = lockedUntil ?? existing.windowExpiresAt;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((until.getTime() - now.getTime()) / 1000)
      ),
      remaining: 0,
    };
  }

  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Math.max(0, config.maxAttempts - newCount),
  };
}

export async function resetRateLimit(
  action: string,
  identifier: string
): Promise<void> {
  if (!isDatabaseConfigured()) return;
  const key = buildKey(action, identifier);
  await db.delete(rateLimits).where(eq(rateLimits.identifierKey, key));
}

