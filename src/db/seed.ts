import { config } from "dotenv";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";

config({ path: ".env.local" });
config();
import { getDb } from "./index";
import {
  academicYears,
  adminUsers,
  cmsSettings,
  dormRooms,
} from "./schema";
import { DEFAULT_CMS_SETTINGS } from "./defaults";

async function seed() {
  const db = getDb();

  const adminEmail = (
    process.env.SEED_ADMIN_EMAIL || "admin@ppjamanis.id"
  ).trim().toLowerCase();
  const adminPassword =
    process.env.SEED_ADMIN_PASSWORD || "GantiPasswordAman2026!";
  const adminName =
    process.env.SEED_ADMIN_NAME || "Super Admin PP Jamanis";

  let superAdminId: string;
  const existingAdmin = await db
    .select({ id: adminUsers.id })
    .from(adminUsers)
    .where(eq(adminUsers.email, adminEmail))
    .limit(1);

  if (existingAdmin.length === 0) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    const [inserted] = await db
      .insert(adminUsers)
      .values({
        fullName: adminName,
        email: adminEmail,
        passwordHash,
        role: "SUPER_ADMIN",
        isActive: true,
      })
      .returning({ id: adminUsers.id });
    superAdminId = inserted.id;
    console.log(`[seed] Super Admin dibuat: ${adminEmail}`);
  } else {
    superAdminId = existingAdmin[0].id;
    console.log(`[seed] Super Admin sudah tersedia: ${adminEmail}`);
  }

  const existingYear = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(eq(academicYears.code, "2026"))
    .limit(1);

  if (existingYear.length === 0) {
    await db.insert(academicYears).values({
      code: "2026",
      label: "2026/2027",
      isActive: true,
      registrationOpen: true,
      quotaSmp: 120,
      quotaMa: 120,
      quotaKuliah: 60,
      quotaTakhosus: 60,
      lastSequence: 0,
    });
    console.log("[seed] Tahun Ajaran 2026/2027 dibuat sebagai tahun aktif.");
  } else {
    console.log("[seed] Tahun Ajaran 2026/2027 sudah tersedia.");
  }

  const cmsEntries: Array<{ key: string; value: unknown }> = [
    { key: "site_identity", value: DEFAULT_CMS_SETTINGS.siteIdentity },
    { key: "landing_content", value: DEFAULT_CMS_SETTINGS.landingContent },
    { key: "letterhead_pdf", value: DEFAULT_CMS_SETTINGS.letterheadPdf },
    { key: "contact_wa", value: DEFAULT_CMS_SETTINGS.contactWa },
  ];

  for (const entry of cmsEntries) {
    const existing = await db
      .select({ id: cmsSettings.id })
      .from(cmsSettings)
      .where(eq(cmsSettings.key, entry.key))
      .limit(1);

    if (existing.length === 0) {
      await db.insert(cmsSettings).values({
        key: entry.key,
        valueJson: entry.value,
        updatedBy: superAdminId,
      });
      console.log(`[seed] CMS setting '${entry.key}' diinisialisasi.`);
    }
  }

  const existingRooms = await db
    .select({ id: dormRooms.id })
    .from(dormRooms)
    .limit(1);

  if (existingRooms.length === 0) {
    await db.insert(dormRooms).values([
      {
        dormName: "Asrama Putra Al-Falah",
        roomNumber: "A-01",
        gender: "LAKI_LAKI",
        capacity: 12,
        supervisorName: "Ust. Pengurus Putra 1",
        isActive: true,
      },
      {
        dormName: "Asrama Putra Al-Falah",
        roomNumber: "A-02",
        gender: "LAKI_LAKI",
        capacity: 12,
        supervisorName: "Ust. Pengurus Putra 2",
        isActive: true,
      },
      {
        dormName: "Asrama Putri Az-Zahra",
        roomNumber: "B-01",
        gender: "PEREMPUAN",
        capacity: 12,
        supervisorName: "Usth. Pengurus Putri 1",
        isActive: true,
      },
      {
        dormName: "Asrama Putri Az-Zahra",
        roomNumber: "B-02",
        gender: "PEREMPUAN",
        capacity: 12,
        supervisorName: "Usth. Pengurus Putri 2",
        isActive: true,
      },
    ]);
    console.log("[seed] 4 kamar asrama awal (2 Putra, 2 Putri) dibuat.");
  }

  console.log("[seed] Selesai.");
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("[seed] Gagal:", err);
    process.exit(1);
  });

