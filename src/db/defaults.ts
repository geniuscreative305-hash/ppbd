export interface SiteIdentityCms {
  institutionName: string;
  shortName: string;
  tagline: string;
  address: string;
  logoUrl: string | null;
  bannerUrl: string | null;
}

export interface FlowStepItem {
  step: string;
  title: string;
  description: string;
}

export interface ScheduleItem {
  wave: string;
  period: string;
  note: string;
}

export interface RequirementItem {
  title: string;
  detail: string;
  optional: boolean;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface LandingContentCms {
  heroTitle: string;
  heroSubtitle: string;
  closedNotice: string;
  flowSteps: FlowStepItem[];
  schedules: ScheduleItem[];
  requirements: RequirementItem[];
  faqs: FaqItem[];
}

export interface LetterheadPdfCms {
  headerLine1: string;
  headerLine2: string;
  headerAddress: string;
  signerTitle: string;
  signerName: string;
  signerNip: string;
  cityName: string;
  signatureUrl: string | null;
  letterheadImageUrl: string | null;
  cardLogoUrl: string | null;
}

export interface ContactWaCms {
  committeeName: string;
  whatsappNumber: string;
  officeHours: string;
}

export interface AllCmsSettings {
  siteIdentity: SiteIdentityCms;
  landingContent: LandingContentCms;
  letterheadPdf: LetterheadPdfCms;
  contactWa: ContactWaCms;
}

export const DEFAULT_CMS_SETTINGS: AllCmsSettings = {
  siteIdentity: {
    institutionName: "Pondok Pesantren Jamanis",
    shortName: "PP Jamanis",
    tagline: "Penerimaan Santri Baru Online",
    address: "Jamanis, Kabupaten Tasikmalaya, Jawa Barat",
    logoUrl: null,
    bannerUrl: null,
  },
  landingContent: {
    heroTitle: "Pendaftaran Santri Baru Pondok Pesantren Jamanis",
    heroSubtitle:
      "Isi formulir pendaftaran secara daring tanpa biaya, pantau hasil verifikasi panitia, dan unduh bukti pendaftaran langsung dari perangkat Anda.",
    closedNotice:
      "Pendaftaran santri baru untuk tahun ajaran aktif sedang ditutup sementara. Hubungi panitia melalui WhatsApp resmi untuk informasi gelombang berikutnya.",
    flowSteps: [
      {
        step: "01",
        title: "Isi Formulir Daring",
        description:
          "Lengkapi data kependudukan santri dan orang tua sesuai Kartu Keluarga. Unggah berkas bisa dilakukan saat daftar atau menyusul di Portal Santri.",
      },
      {
        step: "02",
        title: "Simpan Nomor Registrasi & PIN",
        description:
          "Sistem menerbitkan Nomor Registrasi dan PIN 6 digit begitu formulir terkirim. Unduh Bukti Pendaftaran PDF untuk arsip wali santri.",
      },
      {
        step: "03",
        title: "Verifikasi Berkas oleh Panitia",
        description:
          "Panitia memeriksa kecocokan data kependudukan. Jika ada bagian yang perlu dibetulkan, santri bisa memperbaikinya langsung lewat Portal Santri.",
      },
      {
        step: "04",
        title: "Pengumuman, Daftar Ulang & Kamar Asrama",
        description:
          "Santri yang dinyatakan diterima bisa mengunduh Surat Keterangan Diterima, Kartu Santri Sementara, serta melihat kamar asrama setelah daftar ulang.",
      },
    ],
    schedules: [
      {
        wave: "Gelombang 1",
        period: "Januari - Maret 2026",
        note: "Pendaftaran online, verifikasi administrasi, dan penetapan kelulusan tahap awal.",
      },
      {
        wave: "Gelombang 2",
        period: "April - Juni 2026",
        note: "Pendaftaran lanjutan, verifikasi berkas susulan, dan penempatan kamar asrama.",
      },
      {
        wave: "Daftar Ulang & Kedatangan",
        period: "Juli 2026",
        note: "Konfirmasi kehadiran di sekretariat pondok dan serah terima kamar asrama.",
      },
    ],
    requirements: [
      {
        title: "Pas Foto Santri",
        detail: "Format JPG atau PNG, latar belakang polos, ukuran maksimal 2 MB.",
        optional: true,
      },
      {
        title: "Kartu Keluarga (KK)",
        detail: "Scan atau foto jelas format JPG, PNG, atau PDF, ukuran maksimal 2 MB.",
        optional: true,
      },
      {
        title: "Akta Kelahiran",
        detail: "Scan atau foto jelas format JPG, PNG, atau PDF, ukuran maksimal 2 MB.",
        optional: true,
      },
      {
        title: "Ijazah atau SKL Terakhir",
        detail: "Dapat disusulkan lewat Portal Santri apabila belum diterbitkan sekolah asal.",
        optional: true,
      },
    ],
    faqs: [
      {
        question: "Apakah pendaftaran santri baru di PP Jamanis dikenakan biaya?",
        answer:
          "Pendaftaran online melalui laman ini tidak dipungut biaya. Informasi perlengkapan pesantren disampaikan langsung oleh panitia saat jadwal daftar ulang.",
      },
      {
        question: "Apakah berkas seperti KK dan Ijazah wajib diunggah saat mendaftar?",
        answer:
          "Tidak wajib saat pengisian awal. Anda tetap bisa mengirim formulir tanpa melampirkan berkas, lalu menyusulkannya kapan saja lewat Portal Santri memakai Nomor Registrasi, NIK, atau Email beserta PIN 6 digit.",
      },
      {
        question: "Bagaimana jika pendaftar jenjang Kuliah atau Takhosus lupa NISN?",
        answer:
          "Kolom NISN bersifat wajib bagi pendaftar SMP dan MA. Untuk pendaftar KULIAH dan TAKHOSUS, kolom NISN boleh dikosongkan apabila belum memiliki atau lupa nomornya.",
      },
      {
        question: "Bagaimana cara mengatasi lupa PIN 6 digit untuk masuk Portal Santri?",
        answer:
          "Klik tombol Hubungi Panitia di halaman masuk Portal Santri. Panitia akan memverifikasi identitas wali santri dan menerbitkan PIN baru untuk Anda.",
      },
    ],
  },
  letterheadPdf: {
    headerLine1: "YAYASAN PONDOK PESANTREN JAMANIS",
    headerLine2: "PANITIA PENERIMAAN SANTRI BARU (PPDB)",
    headerAddress: "Jamanis, Kabupaten Tasikmalaya, Jawa Barat",
    signerTitle: "Ketua Panitia PPDB",
    signerName: "[NAMA KETUA PANITIA PPDB]",
    signerNip: "",
    cityName: "Tasikmalaya",
    signatureUrl: null,
    letterheadImageUrl: null,
    cardLogoUrl: null,
  },
  contactWa: {
    committeeName: "Panitia PPDB PP Jamanis",
    whatsappNumber: "6281200000000",
    officeHours: "Senin - Sabtu, 08.00 - 16.00 WIB",
  },
};

