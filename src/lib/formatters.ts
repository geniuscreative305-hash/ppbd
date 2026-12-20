import type {
  DocType,
  EducationLevel,
  Gender,
  RegistrationStatus,
} from "@/db/schema";

export const EDUCATION_LEVELS: EducationLevel[] = [
  "SMP",
  "MA",
  "KULIAH",
  "TAKHOSUS",
];

export const EDUCATION_LEVEL_LABELS: Record<EducationLevel, string> = {
  SMP: "SMP (Sekolah Menengah Pertama)",
  MA: "MA (Madrasah Aliyah)",
  KULIAH: "Kuliah / Mahasiswa",
  TAKHOSUS: "Takhosus / Salafiyah",
};

export const EDUCATION_LEVEL_SHORT: Record<EducationLevel, string> = {
  SMP: "SMP",
  MA: "MA",
  KULIAH: "KULIAH",
  TAKHOSUS: "TAKHOSUS",
};

export const GENDER_LABELS: Record<Gender, string> = {
  LAKI_LAKI: "Laki-Laki",
  PEREMPUAN: "Perempuan",
};

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  PAS_FOTO: "Pas Foto Santri",
  KK: "Kartu Keluarga (KK)",
  AKTA_LAHIR: "Akta Kelahiran",
  IJAZAH_SKL: "Ijazah / SKL Terakhir",
};

export const STATUS_META: Record<
  RegistrationStatus,
  { label: string; bgClass: string; textClass: string; borderClass: string }
> = {
  MENUNGGU_VERIFIKASI: {
    label: "Menunggu Verifikasi",
    bgClass: "bg-amber-50",
    textClass: "text-amber-800",
    borderClass: "border-amber-200",
  },
  PERLU_PERBAIKAN: {
    label: "Perlu Perbaikan",
    bgClass: "bg-orange-50",
    textClass: "text-orange-800",
    borderClass: "border-orange-200",
  },
  DITERIMA: {
    label: "Diterima",
    bgClass: "bg-[#E8F3EE]",
    textClass: "text-[#0F5132]",
    borderClass: "border-[#B7DFC8]",
  },
  DITOLAK: {
    label: "Ditolak",
    bgClass: "bg-red-50",
    textClass: "text-red-800",
    borderClass: "border-red-200",
  },
};

export const FATHER_JOB_OPTIONS = [
  "Petani / Pekebun",
  "Wiraswasta / Pedagang",
  "Karyawan Swasta",
  "Buruh Harian",
  "PNS / TNI / Polri",
  "Guru / Ustadz / Dosen",
  "Sopir / Jasa Transportasi",
  "Pensiunan",
  "Tidak Bekerja",
  "Almarhum",
  "Lainnya",
] as const;

export const MOTHER_JOB_OPTIONS = [
  "Ibu Rumah Tangga",
  "Wiraswasta / Pedagang",
  "Petani / Pekebun",
  "Karyawan Swasta",
  "Guru / Ustadzah / Dosen",
  "PNS / ASN",
  "Buruh Harian",
  "Tidak Bekerja",
  "Almarhumah",
  "Lainnya",
] as const;

export const INCOME_RANGE_OPTIONS = [
  "Tidak Berpenghasilan",
  "Kurang dari Rp 1.000.000",
  "Rp 1.000.000 - Rp 2.500.000",
  "Rp 2.500.000 - Rp 5.000.000",
  "Lebih dari Rp 5.000.000",
] as const;

export function formatWibDateTime(input: Date | string | null | undefined): string {
  if (!input) return "-";
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "-";

  const formatted = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);

  return `${formatted} WIB`;
}

export function formatWibDate(input: Date | string | null | undefined): string {
  if (!input) return "-";
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(d);
}

export function formatBirthDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "-";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return dateStr;
  const [, year, month, day] = match;
  const months = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ];
  const monthIdx = Number(month) - 1;
  if (monthIdx < 0 || monthIdx > 11) return dateStr;
  return `${Number(day)} ${months[monthIdx]} ${year}`;
}

export function maskFullName(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return "***";

  return parts
    .map((word) => {
      if (word.length <= 1) return "*";
      if (word.length === 2) return `${word[0]}*`;
      const visible = word.slice(0, 1);
      const stars = "*".repeat(Math.min(Math.max(word.length - 1, 3), 5));
      return `${visible}${stars}`;
    })
    .join(" ");
}

export function normalizeIndonesianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("62")) {
    return digits;
  }
  if (digits.startsWith("8")) {
    return `62${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizeIndonesianPhone(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 140);
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "S";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getClientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "127.0.0.1";
}

