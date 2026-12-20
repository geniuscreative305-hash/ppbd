import { z } from "zod";
import { normalizeIndonesianPhone } from "./formatters";

const educationLevelSchema = z.enum(["SMP", "MA", "KULIAH", "TAKHOSUS"]);
const genderSchema = z.enum(["LAKI_LAKI", "PEREMPUAN"]);
const registrationStatusSchema = z.enum([
  "MENUNGGU_VERIFIKASI",
  "PERLU_PERBAIKAN",
  "DITERIMA",
  "DITOLAK",
]);
const adminRoleSchema = z.enum(["SUPER_ADMIN", "VERIFIKATOR"]);

const indonesianPhoneSchema = z
  .string()
  .trim()
  .min(9, "Nomor HP/WA terlalu pendek.")
  .max(20, "Nomor HP/WA terlalu panjang.")
  .transform((val) => normalizeIndonesianPhone(val))
  .refine(
    (val) => /^628[1-9][0-9]{7,11}$/.test(val),
    "Masukkan nomor HP/WA Indonesia yang valid (contoh: 081234567890)."
  );

const birthDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal lahir tidak valid.")
  .refine((val) => {
    const d = new Date(`${val}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return false;
    const now = new Date();
    const min = new Date("1985-01-01T00:00:00Z");
    return d <= now && d >= min;
  }, "Tanggal lahir harus masuk akal dan tidak di masa depan.");

export const baseRegistrationFields = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Format alamat email tidak valid.")
    .max(160),
  fullName: z
    .string()
    .trim()
    .min(3, "Nama lengkap minimal 3 karakter.")
    .max(160, "Nama lengkap maksimal 160 karakter."),
  educationLevel: educationLevelSchema,
  nik: z
    .string()
    .trim()
    .regex(/^\d{16}$/, "NIK wajib terdiri dari tepat 16 digit angka."),
  kkNumber: z
    .string()
    .trim()
    .regex(/^\d{16}$/, "Nomor KK wajib terdiri dari tepat 16 digit angka."),
  nisn: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  gender: genderSchema,
  birthPlace: z
    .string()
    .trim()
    .min(2, "Tempat lahir wajib diisi.")
    .max(100),
  birthDate: birthDateSchema,
  fullAddress: z
    .string()
    .trim()
    .min(10, "Alamat lengkap minimal 10 karakter.")
    .max(1000),
  phoneWa: indonesianPhoneSchema,
  fatherName: z
    .string()
    .trim()
    .min(2, "Nama ayah wajib diisi.")
    .max(160),
  fatherJob: z
    .string()
    .trim()
    .min(2, "Pekerjaan ayah wajib dipilih atau diisi.")
    .max(100),
  fatherIncome: z
    .string()
    .trim()
    .min(2, "Rentang penghasilan ayah wajib dipilih.")
    .max(80),
  motherName: z
    .string()
    .trim()
    .min(2, "Nama ibu wajib diisi.")
    .max(160),
  motherJob: z
    .string()
    .trim()
    .min(2, "Pekerjaan ibu wajib dipilih atau diisi.")
    .max(100),
  motherIncome: z
    .string()
    .trim()
    .min(2, "Rentang penghasilan ibu wajib dipilih.")
    .max(80),
});

function refineNisn(
  data: { educationLevel: string; nisn: string | null },
  ctx: z.RefinementCtx
) {
  const needsNisn =
    data.educationLevel === "SMP" || data.educationLevel === "MA";

  if (needsNisn && !data.nisn) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["nisn"],
      message: "NISN wajib diisi tepat 10 digit angka untuk jenjang SMP dan MA.",
    });
    return;
  }

  if (data.nisn && !/^\d{10}$/.test(data.nisn)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["nisn"],
      message: "NISN harus terdiri dari tepat 10 digit angka.",
    });
  }
}

export const registrationSubmitSchema = baseRegistrationFields
  .extend({
    declarationAccepted: z.literal(true, {
      errorMap: () => ({
        message: "Anda wajib menyetujui pernyataan keaslian data.",
      }),
    }),
    turnstileToken: z.string().trim().min(1, "Verifikasi keamanan wajib diselesaikan."),
    websiteHp: z.string().optional().default(""),
  })
  .superRefine(refineNisn);

export const portalUpdateRegistrationSchema =
  baseRegistrationFields.superRefine(refineNisn);

export const portalLoginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "Masukkan Email, NIK, atau NISN yang terdaftar.")
    .max(160),
  pin: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "PIN wajib terdiri dari 6 digit angka."),
});

export const statusCheckSchema = z.object({
  query: z
    .string()
    .trim()
    .min(6, "Masukkan Nomor Registrasi atau NIK 16 digit.")
    .max(32),
  turnstileToken: z.string().trim().min(1, "Verifikasi keamanan wajib diselesaikan."),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Format email tidak valid."),
  password: z.string().min(6, "Kata sandi minimal 6 karakter.").max(128),
});

export const adminVerifySchema = z
  .object({
    registrationId: z.string().uuid(),
    status: registrationStatusSchema,
    verificationNote: z
      .string()
      .trim()
      .max(1000)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .superRefine((data, ctx) => {
    if (
      (data.status === "PERLU_PERBAIKAN" || data.status === "DITOLAK") &&
      (!data.verificationNote || data.verificationNote.length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["verificationNote"],
        message:
          "Catatan panitia wajib diisi (minimal 5 karakter) saat memilih Perlu Perbaikan atau Ditolak.",
      });
    }
  });

export const dormRoomSchema = z.object({
  dormName: z.string().trim().min(2, "Nama asrama wajib diisi.").max(100),
  roomNumber: z.string().trim().min(1, "Nomor kamar wajib diisi.").max(32),
  gender: genderSchema,
  capacity: z.coerce
    .number()
    .int()
    .min(1, "Kapasitas minimal 1 santri.")
    .max(200, "Kapasitas maksimal 200 santri."),
  supervisorName: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  isActive: z.boolean().default(true),
});

export const academicYearSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{4}$/, "Kode tahun ajaran wajib 4 digit angka (contoh: 2026)."),
  label: z
    .string()
    .trim()
    .min(4, "Label tahun ajaran wajib diisi (contoh: 2026/2027).")
    .max(64),
  registrationOpen: z.boolean().default(true),
  quotaSmp: z.coerce.number().int().min(0).max(5000).default(0),
  quotaMa: z.coerce.number().int().min(0).max(5000).default(0),
  quotaKuliah: z.coerce.number().int().min(0).max(5000).default(0),
  quotaTakhosus: z.coerce.number().int().min(0).max(5000).default(0),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(5, "Judul minimal 5 karakter.").max(200),
  contentText: z
    .string()
    .trim()
    .min(10, "Isi pengumuman minimal 10 karakter.")
    .max(20000),
  isPinned: z.boolean().default(false),
  isPublished: z.boolean().default(false),
});

export const adminCreateUserSchema = z.object({
  fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter.").max(120),
  email: z.string().trim().toLowerCase().email("Format email tidak valid.").max(160),
  password: z
    .string()
    .min(8, "Kata sandi minimal 8 karakter.")
    .max(128),
  role: adminRoleSchema,
  isActive: z.boolean().default(true),
});

export const adminUpdateUserSchema = z.object({
  userId: z.string().uuid(),
  fullName: z.string().trim().min(3).max(120),
  role: adminRoleSchema,
  isActive: z.boolean(),
  newPassword: z
    .string()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .refine(
      (v) => !v || v.length >= 8,
      "Kata sandi baru minimal 8 karakter."
    ),
});

export type RegistrationSubmitInput = z.infer<typeof registrationSubmitSchema>;
export type PortalUpdateInput = z.infer<typeof portalUpdateRegistrationSchema>;

