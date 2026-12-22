# PRD: Sistem Pendaftaran Santri Online (PPDB) & CMS Pondok Pesantren Jamanis

Dokumen ini memuat rancangan penuh aplikasi PPDB dan CMS Pondok Pesantren Jamanis. Struktur dokumen terbagi menjadi dua bagian: Zona Atas sebagai blueprint awal dan Zona Bawah sebagai Master Context yang terus diperbarui setiap kali ada perubahan fitur.

================================================================================
ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)
================================================================================

## 1. Nama Projek & Latar Belakang Masalah

Nama Projek: Sistem Pendaftaran Santri Online (PPDB) & CMS Pondok Pesantren Jamanis.

Pondok Pesantren Jamanis membutuhkan aplikasi web pendaftaran santri baru yang siap dipakai mulai Tahun Ajaran 2026/2027 dan mendukung lintas tahun ajaran berikutnya. Proses pendaftaran manual lewat formulir kertas atau pesan chat sering menimbulkan data ganda, nomor registrasi tidak berurutan, berkas tercecer, dan antrean pertanyaan wali santri soal status verifikasi serta kamar asrama.

Aplikasi ini menggabungkan 6 modul dalam satu repositori Next.js agar wali santri bisa mendaftar dari HP maupun komputer tanpa hambatan layar loading, sementara panitia bisa memverifikasi data, mengatur daftar ulang, membagi kamar asrama, mencetak surat resmi, dan mengelola konten situs dari Panel Admin.

## 2. Peran Pengguna

1. Pengunjung Publik & Calon Santri (Tanpa Login)
   Membaca informasi PPDB, statistik pendaftar live, dan pengumuman resmi. Mengisi formulir pendaftaran gratis 4 tahap, mengunduh bukti pendaftaran PDF beserta kode QR, dan mengecek status pendaftaran memakai Nomor Registrasi atau NIK.

2. Santri Terdaftar (Portal Santri)
   Masuk memakai Email, NIK, atau NISN ditambah PIN 6 digit. Bisa merevisi biodata selama status masih Menunggu Verifikasi atau Perlu Perbaikan, mengunggah atau mengganti berkas susulan, membaca pengumuman, melihat jadwal daftar ulang dan kamar asrama setelah diterima, serta mengunduh Bukti Pendaftaran, Surat Keterangan Diterima, dan Kartu Santri Sementara dalam format PDF.

3. Verifikator (Admin Operasional)
   Masuk ke Panel Admin dengan hak akses terbatas. Bisa membuka dashboard analitik, mencari dan memfilter pendaftar, memeriksa berkas lewat endpoint terproteksi, mengubah status verifikasi disertai catatan, mereset PIN santri, menandai daftar ulang, mengalokasikan kamar asrama dengan aturan Gender-Lock, dan mengekspor daftar pendaftar atau penghuni kamar ke Excel (.xlsx) atau CSV. Verifikator dilarang menghapus pendaftar, mengubah master asrama, mengelola pengumuman, mengubah CMS, mengatur tahun ajaran, atau mengelola akun admin.

4. Super Admin (Akses Penuh)
   Memiliki seluruh kewenangan Verifikator ditambah manajemen master Asrama dan Kamar, manajemen Tahun Ajaran dan kuota, publikasi pengumuman CMS, pengaturan situs dan kop surat PDF, manajemen akun admin (tambah, ubah peran, nonaktifkan), penghapusan lunak (soft delete) pendaftar, dan pemeriksaan Audit Log.

## 3. Arsitektur, Stack & Lingkungan Kerja

Stack utama: Next.js (App Router, TypeScript), Tailwind CSS, Drizzle ORM, Neon PostgreSQL (`@neondatabase/serverless`), Vercel Blob, dan hosting Vercel. Pembuatan PDF memakai `pdf-lib` bersama `qrcode`, sanitasi gambar memakai `sharp`, ekspor spreadsheet memakai `exceljs`, validasi memakai `zod`, hash kredensial memakai `bcryptjs` (minimal 12 rounds), dan sesi memakai token JWT tertandatangani (`jose`) pada cookie HttpOnly. Ikon antarmuka memakai Phosphor Icons (`@phosphor-icons/react`) secara konsisten tanpa emoji struktural.

### Strategi Performa & Zero Perceived Loading
1. Halaman publik (`/`), detail pengumuman (`/pengumuman/[slug]`), dashboard admin, dan detail pendaftar dirender di sisi server (React Server Components) agar HTML langsung memuat data nyata dari Neon.
2. Statistik landing page, pengaturan CMS, dan pengumuman aktif memakai Next.js server cache (`unstable_cache`) dengan tag cache terpisah. Setiap pendaftaran baru, perubahan status verifikasi, atau pembaruan CMS langsung memanggil `revalidateTag()`.
3. Seluruh angka statistik landing page (Total Pendaftar, Terverifikasi, Diterima, Laki-Laki, Perempuan, SMP, MA, KULIAH, TAKHOSUS) diambil dalam 1 kali query SQL memakai `COUNT(*) FILTER (WHERE ...)` di PostgreSQL Neon.
4. Query daftar memakai column projection (hanya mengambil kolom yang tampil di layar), indexing B-Tree dan composite index, prefetching bawaan `<Link>`, `useTransition` untuk filter dan pagination, serta `useOptimistic` dengan rollback dan toast kustom pada aksi cepat admin.
5. Semua gambar menyertakan dimensi eksplisit (`width`/`height` atau `aspect-ratio`) untuk mencegah pergeseran tata letak (CLS). Gambar hero dimuat eager dengan `fetchPriority="high"`.

### Pengaturan Lingkungan & Fallback Pengembangan
Seluruh kredensial disimpan di `.env.local` (terdaftar di `.gitignore`) dan Vercel Environment Variables tanpa prefix `NEXT_PUBLIC_`, kecuali `NEXT_PUBLIC_TURNSTILE_SITE_KEY` yang memang publik:
- `DATABASE_URL` (Neon PostgreSQL)
- `BLOB_READ_WRITE_TOKEN` (Vercel Blob)
- `AUTH_SECRET` (minimal 32 byte acak untuk tanda tangan JWT sesi dan token unggah)
- `TURNSTILE_SECRET_KEY` dan `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (di lingkungan development lokal, jika variabel belum diisi, sistem memakai test key resmi Cloudflare Turnstile agar pengujian lokal tetap jalan; di produksi wajib terisi nyata)
- `SEED_ADMIN_EMAIL` dan `SEED_ADMIN_PASSWORD` (untuk seeder Super Admin awal yang idempoten)

## 4. Alur Kerja Aplikasi (User Flow)

### Alur A: Pendaftaran Santri Baru (`/daftar`)
1. Calon santri membuka `/daftar`. Jika tahun ajaran aktif sedang menutup pendaftaran (`registration_open = false`), halaman menampilkan informasi penutupan resmi beserta kontak WA panitia dari CMS.
2. Pengisian berjalan dalam 4 tahap (Data Diri & Akademik, Data Orang Tua, Upload Berkas Opsional, Review & Konfirmasi). Draf isian teks tersimpan sementara di `sessionStorage` dan dihapus otomatis begitu pendaftaran berhasil agar NIK dan No KK aman saat mendaftar di perangkat bersama.
3. Di Tahap 4, calon santri menyetujui pernyataan keaslian data dan menyelesaikan verifikasi Cloudflare Turnstile (ditambah field honeypot tersembunyi).
4. Saat klik Kirim Pendaftaran, server menjalankan transaksi atomik untuk menerbitkan Nomor Registrasi `PPJ-TAHUN-XXXX`, membuat `verification_token` acak 32+ karakter, membuat PIN 6 digit acak kriptografis (disimpan sebagai hash bcrypt), dan mengembalikan token unggah sementara berdurasi 15 menit yang terikat ke `registration_id`.
5. Jika calon santri memilih berkas opsional pada Tahap 3, client langsung mengunggah file satu per satu ke `/api/upload` memakai token unggah sementara tersebut. Pola dua langkah ini memastikan setiap request tetap di bawah batas 2 MB sehingga aman dari batas payload 4,5 MB Vercel Functions, sekaligus tetap melewati pemeriksaan magic bytes dan re-encode `sharp` di server. Jika ada satu berkas gagal diunggah, pendaftaran tetap tercatat sah dan santri bisa mengunggah ulang berkas tersebut lewat Portal Santri.
6. Layar sukses menampilkan Nomor Registrasi, PIN 6 digit beserta peringatan penyimpanan, tombol Unduh Bukti Pendaftaran PDF, dan tombol Konfirmasi WhatsApp ke nomor panitia CMS.

### Alur B: Cek Status Publik (`/cek-status`)
Pengunjung memasukkan Nomor Registrasi atau NIK dan melewati Turnstile + rate limiter. Sistem hanya menampilkan Nomor Registrasi, Nama Lengkap yang disamarkan sebagian (contoh: `A**** F****`), Tingkatan Pendidikan, Tanggal Daftar (WIB), Status Verifikasi, dan catatan singkat panitia. No KK, alamat, nomor WA, penghasilan orang tua, dan tautan berkas disembunyikan penuh.

### Alur C: Portal Santri (`/portal` dan `/portal/dashboard`)
Santri masuk memakai (Email, NIK, atau NISN) + PIN 6 digit. Tersedia tautan Lupa PIN menuju WhatsApp panitia agar admin melakukan Reset PIN. Di dashboard, santri bisa melihat status live, catatan perbaikan, pengumuman, melakukan revisi biodata (terkunci otomatis saat status Diterima atau Ditolak), mengelola berkas opsional (file lama otomatis dihapus dari Vercel Blob saat diganti), memantau daftar ulang serta kamar asrama setelah diterima, dan mengunduh 3 jenis PDF: Bukti Pendaftaran (selalu aktif), Surat Keterangan Diterima (aktif saat DITERIMA), dan Kartu Santri Sementara (aktif saat DITERIMA).

### Alur D: Verifikasi Keaslian Dokumen (`/verifikasi/[token]`)
Pemindaian QR Code pada Bukti Pendaftaran atau Surat Keterangan Diterima membuka halaman verifikasi publik berbasis `verification_token` acak. Halaman ini hanya menampilkan keabsahan dokumen (Nomor Registrasi, inisial/nama sesuai aturan privasi, Tingkatan, Tahun Ajaran, Status Resmi) tanpa membocorkan data keluarga.

### Alur E: Operasional Panel Admin (`/admin`)
Admin masuk di `/admin/login`. Dashboard menampilkan metrik real-time, progres verifikasi, progres daftar ulang, rasio jenis kelamin, sebaran tingkatan terhadap kuota (dengan penanda peringatan bila kuota tingkatan tercapai, sementara pendaftaran tetap buka sampai panitia menutupnya), dan tren harian. Manajemen Pendaftar menyediakan pencarian dan filter murni di server, detail pendaftar, preview berkas lewat `/api/documents/[id]`, verifikasi status dengan catatan wajib saat Perlu Perbaikan atau Ditolak, Reset PIN sekali tampil, edit data, soft delete (khusus Super Admin), dan ekspor Excel/CSV. Modul Daftar Ulang dan Asrama memisahkan master kamar (khusus Super Admin) dengan penandaan daftar ulang serta penempatan kamar ber-Gender-Lock atomik (Super Admin dan Verifikator).

## 5. Desain Basis Data (Neon PostgreSQL + Drizzle ORM)

Seluruh perubahan skema dijalankan lewat migrasi non-destruktif Drizzle Kit. Semua timestamp disimpan dalam `timestamptz` (UTC) dan diformat ke `Asia/Jakarta` (WIB) di lapisan tampilan.

1. `academic_years`
   Kolom: `id` (serial PK), `code` (varchar unik, contoh `2026`), `label` (varchar, contoh `2026/2027`), `is_active` (boolean default false), `registration_open` (boolean default true), `quota_smp` (int default 0), `quota_ma` (int default 0), `quota_kuliah` (int default 0), `quota_takhosus` (int default 0), `last_sequence` (int default 0), `created_at`, `updated_at`.

2. `dorm_rooms`
   Kolom: `id` (serial PK), `dorm_name` (varchar), `room_number` (varchar), `gender` (enum `LAKI_LAKI`, `PEREMPUAN`), `capacity` (int), `supervisor_name` (varchar nullable), `is_active` (boolean default true), `created_at`, `updated_at`.
   Constraint: Unique `(dorm_name, room_number)`.

3. `admin_users`
   Kolom: `id` (uuid PK defaultRandom), `full_name` (varchar), `email` (varchar unik), `password_hash` (text), `role` (enum `SUPER_ADMIN`, `VERIFIKATOR`), `is_active` (boolean default true), `last_login_at` (timestamptz nullable), `created_at`, `updated_at`.

4. `registrations`
   Kolom identitas sistem: `id` (uuid PK defaultRandom), `academic_year_id` (int FK ke `academic_years`), `reg_number` (varchar unik), `verification_token` (varchar unik min 32 char), `pin_hash` (text), `status` (enum `MENUNGGU_VERIFIKASI`, `PERLU_PERBAIKAN`, `DITERIMA`, `DITOLAK`), `verification_note` (text nullable), `verified_by` (uuid FK ke `admin_users` nullable), `verified_at` (timestamptz nullable).
   Kolom daftar ulang & asrama: `is_reregistered` (boolean default false), `reregistered_at` (timestamptz nullable), `dorm_room_id` (int FK ke `dorm_rooms` nullable).
   Kolom biodata santri: `email` (varchar), `full_name` (varchar), `education_level` (enum `SMP`, `MA`, `KULIAH`, `TAKHOSUS`), `nik` (varchar 16), `kk_number` (varchar 16), `nisn` (varchar 10 nullable), `gender` (enum `LAKI_LAKI`, `PEREMPUAN`), `birth_place` (varchar), `birth_date` (date), `full_address` (text), `phone_wa` (varchar).
   Kolom orang tua: `father_name` (varchar), `father_job` (varchar), `father_income` (varchar), `mother_name` (varchar), `mother_job` (varchar), `mother_income` (varchar).
   Kolom metadata: `is_deleted` (boolean default false), `created_at` (timestamptz), `updated_at` (timestamptz).
   Constraint & Index: Unique `(academic_year_id, nik)`; index pada `reg_number`, `verification_token`, `nik`, `nisn`, `email`, `dorm_room_id`, serta composite index `(academic_year_id, is_deleted, status, education_level, gender)`.

5. `registration_documents`
   Kolom: `id` (uuid PK defaultRandom), `registration_id` (uuid FK ke `registrations` onDelete cascade), `doc_type` (enum `PAS_FOTO`, `KK`, `AKTA_LAHIR`, `IJAZAH_SKL`), `blob_url` (text), `blob_pathname` (text), `mime_type` (varchar), `file_size_bytes` (int), `uploaded_at` (timestamptz).
   Constraint: Unique `(registration_id, doc_type)`.

6. `announcements`
   Kolom: `id` (uuid PK defaultRandom), `slug` (varchar unik), `title` (varchar), `content_text` (text terstruktur aman), `is_pinned` (boolean default false), `is_published` (boolean default false), `attachment_blob_url` (text nullable), `attachment_pathname` (text nullable), `attachment_mime` (varchar nullable), `author_id` (uuid FK ke `admin_users`), `published_at` (timestamptz nullable), `created_at`, `updated_at`.

7. `cms_settings`
   Kolom: `id` (serial PK), `key` (varchar unik), `value_json` (jsonb), `updated_by` (uuid FK ke `admin_users` nullable), `updated_at` (timestamptz).
   Kunci standar CMS: `site_identity`, `landing_content`, `letterhead_pdf`, `contact_wa`.

8. `rate_limits`
   Kolom: `id` (bigserial PK), `identifier_key` (varchar unik), `attempt_count` (int default 0), `locked_until` (timestamptz nullable), `window_expires_at` (timestamptz), `updated_at` (timestamptz).

9. `audit_logs`
   Kolom: `id` (bigserial PK), `actor_id` (uuid FK ke `admin_users`), `actor_role` (varchar), `action` (varchar), `target_type` (varchar), `target_id` (varchar), `metadata_json` (jsonb), `ip_address` (varchar), `created_at` (timestamptz).

## 6. Aturan Validasi, Logika Bisnis & Keamanan Berlapis

### Validasi Input Formulir
1. NIK dan No KK wajib tepat 16 digit angka. NIK dicek unik pada `academic_year_id` aktif (hanya untuk baris dengan `is_deleted = false`).
2. NISN wajib tepat 10 digit angka untuk pilihan `SMP` dan `MA`. Untuk `KULIAH` dan `TAKHOSUS`, NISN opsional; jika diisi tetap wajib tepat 10 digit angka.
3. No HP/WA divalidasi nomor telepon Indonesia dan dinormalisasi otomatis ke format `628...`.
4. Tanggal lahir memakai input tanggal terpisah dari tempat lahir dan tidak boleh berada di masa depan.
5. Pekerjaan Ayah/Ibu menyediakan daftar standar plus opsi Tidak Bekerja, Ibu Rumah Tangga (untuk Ibu), Almarhum/Almarhumah, dan Lainnya. Penghasilan Ayah/Ibu memakai dropdown rentang standar (Tidak Berpenghasilan, Kurang dari Rp 1.000.000, Rp 1.000.000 - Rp 2.500.000, Rp 2.500.000 - Rp 5.000.000, Lebih dari Rp 5.000.000).
6. Saat admin mengubah status ke `PERLU_PERBAIKAN` atau `DITOLAK`, kolom `verification_note` wajib diisi.

### Transaksi Atomik Anti Race-Condition
1. Penerbitan Nomor Registrasi memakai `db.transaction()` dengan `SELECT ... FOR UPDATE` pada baris `academic_years` aktif, menaikkan `last_sequence` sebesar 1, lalu membentuk format `PPJ-{code}-{padded4}` (contoh: `PPJ-2026-0001`).
2. Penempatan kamar asrama memakai `db.transaction()` dengan `SELECT ... FOR UPDATE` pada baris `dorm_rooms` tujuan, memverifikasi `dorm_rooms.gender === registration.gender`, memverifikasi `registration.status === 'DITERIMA'`, dan menghitung jumlah penghuni aktif saat ini di kamar tersebut agar tidak pernah melampaui `capacity`.

### Pengamanan File Upload & Proteksi Dokumen
1. Whitelist MIME ketat: `image/jpeg`, `image/png`, dan `application/pdf` (Pas Foto hanya `image/jpeg` dan `image/png`). File `.svg`, `.html`, `.js`, `.php`, `.exe`, `.sh`, dan `.zip` ditolak total.
2. Server memeriksa magic bytes aktual pada buffer file (JPEG `FF D8 FF`, PNG `89 50 4E 47`, PDF `%PDF-`) tanpa mempercayai ekstensi atau header browser.
3. Setiap gambar JPEG/PNG diproses ulang lewat `sharp` untuk membuang metadata EXIF serta payload tersembunyi, dibatasi maksimal 2 MB per berkas, dan disimpan dengan nama UUID acak.
4. Penggantian berkas santri atau penghapusan lampiran pengumuman otomatis memanggil `del()` pada URL/pathname Vercel Blob lama.
5. URL mentah Vercel Blob dokumen santri tidak pernah dikirim ke halaman publik. Akses berkas wajib melalui `/api/documents/[id]` yang mengecek sesi kepemilikan santri atau sesi admin aktif, lalu mengirim header `X-Content-Type-Options: nosniff` dan `Content-Disposition` aman.

### Autentikasi, RBAC, Rate Limit & HTTP Headers
1. Sesi admin berlaku 8 jam dan sesi santri berlaku 2 jam dalam cookie `HttpOnly`, `Secure` (di produksi), `SameSite=Lax`.
2. Pemeriksaan RBAC berlaku ganda: di Next.js middleware (`src/proxy.ts` / `src/middleware.ts` sesuai versi Next.js terpasang) dan diverifikasi ulang di setiap Server Action serta Route Handler.
3. Rate limiter persisten pada tabel `rate_limits` diterapkan pada login admin, login santri, cek status publik, dan submit pendaftaran. Kegagalan login 5 kali berturut-turut memicu lockout 15 menit. Pesan error login dibuat seragam agar tidak membocorkan keberadaan email, NIK, atau NISN.
4. Security headers dipasang di `next.config.ts`: Content-Security-Policy (CSP), Strict-Transport-Security (HSTS), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, dan `Permissions-Policy`.
5. Dilarang memakai `dangerouslySetInnerHTML`. Pemeriksaan Origin diterapkan pada Route Handler mutasi.

## 7. Rencana Antarmuka, Arah Desain & Responsif Mobile (Android/iOS)

### Arah Visual & Token Desain
1. Dial Visual: ENERGY 2, RHYTHM 2, MOTION 1 (transisi fungsional 150-200ms tanpa animasi berlebihan; berhenti otomatis saat `prefers-reduced-motion: reduce`).
2. Tema default Mode Terang (Light Mode) untuk keterbacaan formulir panjang di luar ruangan:
   - Primer lembaga: Hijau Zamrud Tua (`#0F5132`, hover `#0B3D26`)
   - Permukaan sekunder: Hijau Daun Lembut (`#E8F3EE`)
   - Aksen status penting: Emas Hangat (`#B45309`, latar lembut `#FEF3C7`)
   - Latar utama: Putih Hangat (`#FAF9F6`), permukaan kartu `#FFFFFF`, batas halus `#E4E4E7`
   - Teks utama: Arang Gelap (`#18181B`), teks sekunder `#52525B` (kontras memenuhi WCAG AA minimal 4.5:1)
3. Tipografi: Plus Jakarta Sans (via `next/font/google`) untuk judul dan UI, dengan `tabular-nums` pada angka statistik, tabel, dan kode registrasi. Ukuran judul memakai CSS `clamp()`.
4. Radius bertingkat: `8px` untuk tombol dan input, `12px` untuk kartu, `16px` untuk modal dan panel utama. Bayangan tipis hanya untuk elevasi modal, dropdown, dan bilah navigasi melayang.
5. Slot aset CMS memakai placeholder eksplisit (`[LOGO PP JAMANIS]`, wordmark resmi, `[BANNER RESMI PESANTREN]`) tanpa logo buatan, testimoni fiktif, atau statistik tiruan.
6. Komposisi bervariasi pada Landing Page: Hero asimetris dengan ringkasan aksi utama, blok statistik (kartu metrik 3 kolom, perbandingan jenis kelamin visual, dan rincian progres tingkatan), alur pendaftaran berbentuk linimasa adaptif, pengumuman berbentuk daftar editorial, serta FAQ berbentuk akordeon.

### Standar Android, iOS & Aksesibilitas
1. Meta viewport menyertakan `viewport-fit=cover` tanpa `user-scalable=no` atau `maximum-scale=1`. Sticky header, bottom navigation bar, dan modal memakai `env(safe-area-inset-top)` dan `env(safe-area-inset-bottom)`.
2. Tinggi layar memakai `min-h-dvh` atau `auto` (dilarang `100vh` statis).
3. Seluruh `input`, `select`, dan `textarea` memakai ukuran font minimal `16px` di layar mobile untuk mencegah auto-zoom Safari iOS. Atribut `inputMode="numeric"` dipasang pada NIK, No KK, NISN, No HP/WA, dan PIN 6 digit; `inputMode="email"` pada Email.
4. Seluruh elemen interaktif memiliki area sentuh minimal `44x44px` dengan jarak minimal `8px`, dukungan tap penuh dengan state `:active`, serta `min-w-0` agar nol overflow horizontal.
5. Navigasi adaptif: Desktop memakai header ringkas (Beranda, Statistik, Pengumuman, Cek Status, Portal Santri, tombol Daftar Santri). Mobile publik memakai header maks 56px + Bottom Navigation Bar permanen 4 menu (Beranda, Daftar, Cek Status, Portal) dengan padding bawah konten yang memperhitungkan safe area. Mobile admin memakai header + tombol Menu yang membuka drawer samping (bisa ditutup klik luar atau tombol Escape).
6. Tabel admin (Pendaftar, Daftar Ulang, Asrama, User, Audit Log) otomatis berubah menjadi daftar kartu vertikal pada layar mobile tanpa scroll samping paksa.
7. Semantik HTML lengkap (`<html lang="id">`, satu `<h1>` per halaman, landmark jelas, label terlihat, `aria-label` tombol ikon, Empty State, Loading State, Error State, serta modal/toast kustom pengganti `alert()`/`confirm()`).

### Daftar Halaman & Endpoint
Halaman Publik & Portal (`src/app/(public)/`):
- `/` (Landing Page RSC)
- `/daftar` (Formulir Multi-Step 4 Tahap + Layar Sukses)
- `/cek-status` (Cek Status Publik tersamar)
- `/pengumuman/[slug]` (Detail Pengumuman)
- `/verifikasi/[token]` (Verifikasi Keaslian QR Dokumen)
- `/portal` (Login Santri Opsi B)
- `/portal/dashboard` (Dashboard Portal Santri)

Halaman Panel Admin (`src/app/admin/`):
- `/admin/login`
- `/admin/dashboard`
- `/admin/pendaftar` dan `/admin/pendaftar/[id]`
- `/admin/daftar-ulang`
- `/admin/asrama`
- `/admin/tahun-ajaran`
- `/admin/pengumuman`
- `/admin/cms`
- `/admin/users`
- `/admin/audit-log`

API Route Handlers (`src/app/api/`):
- `POST /api/upload` (unggah dokumen santri & lampiran pengumuman dengan magic bytes + sharp)
- `GET /api/documents/[id]` (preview/unduh dokumen santri terproteksi sesi)
- `GET /api/pdf/bukti/[id]` (Bukti Pendaftaran PDF + QR)
- `GET /api/pdf/surat-diterima/[id]` (Surat Keterangan Diterima PDF + kop CMS + QR)
- `GET /api/pdf/kartu-santri/[id]` (Kartu Santri Sementara PDF + foto/inisial + QR)
- `GET /api/export/pendaftar` (Ekspor Excel `.xlsx` / CSV sesuai filter aktif)
- `GET /api/export/asrama` (Ekspor penghuni per kamar ke Excel `.xlsx` / CSV)

## 8. Kriteria Pengujian

1. Build TypeScript (`npm run build`) dan pemeriksaan tipe (`npx tsc --noEmit`) lulus tanpa error.
2. Seeder (`npm run db:seed`) berjalan idempoten (aman dijalankan ulang tanpa menggandakan Super Admin, Tahun Ajaran 2026/2027, atau CMS default).
3. Alur pendaftaran 4 tahap berhasil membuat Nomor Registrasi berurutan `PPJ-2026-0001`, menyimpan hash PIN, menolak NIK ganda di tahun ajaran sama, mewajibkan NISN untuk SMP/MA dan mengizinkan kosong untuk KULIAH/TAKHOSUS, serta mengunggah berkas satu per satu lewat `/api/upload` dengan tolakan otomatis untuk file `.svg`/`.html`/file palsu.
4. Cek Status Publik hanya menampilkan nama tersamar (`A**** F****`) dan status tanpa data pribadi sensitif.
5. Portal Santri bisa login dengan Email/NIK/NISN + PIN 6 digit, mengedit biodata saat status Menunggu/Perlu Perbaikan, mengunci edit saat status Diterima/Ditolak, mengganti berkas, dan mengunduh 3 PDF yang QR-nya valid di `/verifikasi/[token]`.
6. Panel Admin menegakkan RBAC ketat: akun VERIFIKATOR ditolak (403/redirect) saat mencoba akses manajemen user, CMS, pengumuman, tahun ajaran, master asrama, atau soft delete pendaftar.
7. Penempatan kamar asrama menolak penempatan lintas gender (Gender-Lock) dan menolak kamar penuh secara atomik.
8. Tampilan mobile (375px) bebas horizontal overflow, input minimal 16px, target sentuh minimal 44px, dan tabel admin berubah menjadi daftar kartu.

================================================================================
ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)
================================================================================

### Status Arsitektur & Lingkungan Aktif
- Fase saat ini: Implementasi penuh 6 modul selesai, `npx tsc --noEmit` dan `npm run build` (Next.js 16.5.3 Turbopack) lulus tanpa galat.
- Stack aktif: Next.js 16.5.3 App Router (`src/proxy.ts` RBAC gate), React 19, Tailwind CSS v4, Drizzle ORM 0.45, Neon PostgreSQL (`@neondatabase/serverless`), Vercel Blob v3, `pdf-lib`, `qrcode`, `sharp`, `exceljs`, `zod`, `bcryptjs`, `jose`, `@phosphor-icons/react`.
- Hosting target: Vercel.

### Skema Tabel Database Terkini
- `academic_years`, `dorm_rooms`, `admin_users`, `registrations`, `registration_documents`, `announcements`, `cms_settings`, `rate_limits`, `audit_logs`.

### Logika Bisnis & Keputusan Teknis Aktif
1. Pola unggah berkas pendaftaran memakai alur 2 langkah: submit biodata dulu (menghasilkan nomor registrasi atomik + token unggah sementara 15 menit), lalu tiap file opsional diunggah terpisah <= 2 MB ke `/api/upload` agar aman di bawah batas payload 4,5 MB Vercel Functions.
2. Draf sementara formulir `/daftar` disimpan di `sessionStorage` dan dibersihkan otomatis saat submit selesai untuk menjaga privasi NIK/No KK di perangkat bersama.
3. Kredensial cloud disiapkan lewat template `.env.example` / `.env.local` dengan fallback Cloudflare Turnstile official test keys di lingkungan development lokal.
4. Kuota per tingkatan bersifat informatif: saat jumlah pendaftar mencapai kuota, admin menerima peringatan visual dan formulir tetap buka sampai panitia menutupnya secara manual.

### Log Pembaruan Resmi
- 2026-12-20: Inisialisasi `ZettBOT.md` dan penyusunan blueprint awal `prd.md` setelah konfirmasi keputusan teknis unggah 2 langkah, fallback env lokal, dan kebijakan kuota.
- 2026-12-20: Implementasi lengkap 6 modul PPDB & CMS (Landing Page RSC, Formulir 4 Tahap + 2-Step Upload, Cek Status tersamar, Portal Santri + 3 PDF QR, Verifikasi Dokumen QR, dan Panel Admin RBAC lengkap), lulus `tsc --noEmit` dan `npm run build`.
- 2026-12-20: Konfigurasi `drizzle.config.ts` dan `src/db/seed.ts` diperbarui untuk memuat `.env.local` terlebih dahulu (dengan fallback `.env`) agar migrasi dan seeder langsung membaca `DATABASE_URL` lokal.
- 2026-12-20: Tautan `/admin/login` dihapus dari menu mobile & footer publik; ditambahkan rute pintu masuk panitia `/portalppdb` dan `/prtalppdb` ke `/admin`; serta penguatan visual publik (Hero Zamrud Tua bermotif geometris halus, seksi statistik `#F3EFE6`, seksi alur `#E8F3EE`, pita header sub-halaman, dan footer Zamrud Gelap `#0B3D26`).
- 2026-12-20: Penambahan `generateMetadata()` dinamis di `src/app/layout.tsx` untuk Favicon tab browser & OpenGraph preview WhatsApp (`og:image`, `og:title`, `og:description`) dari logo CMS, sinkronisasi logo di `AdminShell` dan kartu Hero, serta `revalidatePath("/", "layout")` saat menyimpan CMS.
- 2026-12-22: Penambahan fitur upload **Gambar Kop Surat** (`letterheadImageUrl`) dan **Logo Kartu Santri** (`cardLogoUrl`, dengan fallback ke Logo Resmi Pesantren) pada `/admin/cms` tab Kop Surat PDF serta rendering otomatis di `src/lib/pdf-generator.ts`.
- 2026-12-22: Perbaikan `src/lib/pdf-generator.ts`: menghapus kotak latar putih di belakang logo Kartu Santri dan menyesuaikan layout kop surat gambar pada kertas A4 (`margin 28pt`, tanpa pita hijau atas & garis ganda tambahan).

