import { db, isDatabaseConfigured } from "@/db";
import { auditLogs, type AdminRole } from "@/db/schema";

export interface AuditEntryInput {
  actorId: string;
  actorRole: AdminRole;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, unknown>;
  ipAddress: string;
}

export async function recordAuditLog(entry: AuditEntryInput): Promise<void> {
  if (!isDatabaseConfigured()) return;
  try {
    await db.insert(auditLogs).values({
      actorId: entry.actorId,
      actorRole: entry.actorRole,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      metadataJson: entry.metadata ?? null,
      ipAddress: entry.ipAddress.slice(0, 64),
    });
  } catch (err) {
    console.error("[audit] Gagal menyimpan log:", err);
  }
}

