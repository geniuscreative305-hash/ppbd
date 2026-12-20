CREATE TYPE "public"."admin_role" AS ENUM('SUPER_ADMIN', 'VERIFIKATOR');--> statement-breakpoint
CREATE TYPE "public"."doc_type" AS ENUM('PAS_FOTO', 'KK', 'AKTA_LAHIR', 'IJAZAH_SKL');--> statement-breakpoint
CREATE TYPE "public"."education_level" AS ENUM('SMP', 'MA', 'KULIAH', 'TAKHOSUS');--> statement-breakpoint
CREATE TYPE "public"."gender" AS ENUM('LAKI_LAKI', 'PEREMPUAN');--> statement-breakpoint
CREATE TYPE "public"."registration_status" AS ENUM('MENUNGGU_VERIFIKASI', 'PERLU_PERBAIKAN', 'DITERIMA', 'DITOLAK');--> statement-breakpoint
CREATE TABLE "academic_years" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(16) NOT NULL,
	"label" varchar(64) NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"registration_open" boolean DEFAULT true NOT NULL,
	"quota_smp" integer DEFAULT 0 NOT NULL,
	"quota_ma" integer DEFAULT 0 NOT NULL,
	"quota_kuliah" integer DEFAULT 0 NOT NULL,
	"quota_takhosus" integer DEFAULT 0 NOT NULL,
	"last_sequence" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "academic_years_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "admin_users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"full_name" varchar(120) NOT NULL,
	"email" varchar(160) NOT NULL,
	"password_hash" text NOT NULL,
	"role" "admin_role" DEFAULT 'VERIFIKATOR' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admin_users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "announcements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(180) NOT NULL,
	"title" varchar(200) NOT NULL,
	"content_text" text NOT NULL,
	"is_pinned" boolean DEFAULT false NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"attachment_blob_url" text,
	"attachment_pathname" text,
	"attachment_mime" varchar(64),
	"author_id" uuid NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "announcements_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"actor_id" uuid NOT NULL,
	"actor_role" varchar(32) NOT NULL,
	"action" varchar(64) NOT NULL,
	"target_type" varchar(64) NOT NULL,
	"target_id" varchar(120) NOT NULL,
	"metadata_json" jsonb,
	"ip_address" varchar(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cms_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" varchar(64) NOT NULL,
	"value_json" jsonb NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cms_settings_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "dorm_rooms" (
	"id" serial PRIMARY KEY NOT NULL,
	"dorm_name" varchar(100) NOT NULL,
	"room_number" varchar(32) NOT NULL,
	"gender" "gender" NOT NULL,
	"capacity" integer NOT NULL,
	"supervisor_name" varchar(120),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"identifier_key" varchar(180) NOT NULL,
	"attempt_count" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"window_expires_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rate_limits_identifier_key_unique" UNIQUE("identifier_key")
);
--> statement-breakpoint
CREATE TABLE "registration_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registration_id" uuid NOT NULL,
	"doc_type" "doc_type" NOT NULL,
	"blob_url" text NOT NULL,
	"blob_pathname" text NOT NULL,
	"mime_type" varchar(64) NOT NULL,
	"file_size_bytes" integer NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "registrations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"academic_year_id" integer NOT NULL,
	"reg_number" varchar(32) NOT NULL,
	"verification_token" varchar(64) NOT NULL,
	"pin_hash" text NOT NULL,
	"status" "registration_status" DEFAULT 'MENUNGGU_VERIFIKASI' NOT NULL,
	"verification_note" text,
	"verified_by" uuid,
	"verified_at" timestamp with time zone,
	"is_reregistered" boolean DEFAULT false NOT NULL,
	"reregistered_at" timestamp with time zone,
	"dorm_room_id" integer,
	"email" varchar(160) NOT NULL,
	"full_name" varchar(160) NOT NULL,
	"education_level" "education_level" NOT NULL,
	"nik" varchar(16) NOT NULL,
	"kk_number" varchar(16) NOT NULL,
	"nisn" varchar(10),
	"gender" "gender" NOT NULL,
	"birth_place" varchar(100) NOT NULL,
	"birth_date" date NOT NULL,
	"full_address" text NOT NULL,
	"phone_wa" varchar(24) NOT NULL,
	"father_name" varchar(160) NOT NULL,
	"father_job" varchar(100) NOT NULL,
	"father_income" varchar(80) NOT NULL,
	"mother_name" varchar(160) NOT NULL,
	"mother_job" varchar(100) NOT NULL,
	"mother_income" varchar(80) NOT NULL,
	"is_deleted" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "registrations_reg_number_unique" UNIQUE("reg_number"),
	CONSTRAINT "registrations_verification_token_unique" UNIQUE("verification_token")
);
--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_author_id_admin_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."admin_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_admin_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."admin_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cms_settings" ADD CONSTRAINT "cms_settings_updated_by_admin_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."admin_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registration_documents" ADD CONSTRAINT "registration_documents_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_academic_year_id_academic_years_id_fk" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_verified_by_admin_users_id_fk" FOREIGN KEY ("verified_by") REFERENCES "public"."admin_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_dorm_room_id_dorm_rooms_id_fk" FOREIGN KEY ("dorm_room_id") REFERENCES "public"."dorm_rooms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "announcements_published_pinned_idx" ON "announcements" USING btree ("is_published","is_pinned","published_at");--> statement-breakpoint
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "audit_logs_actor_idx" ON "audit_logs" USING btree ("actor_id");--> statement-breakpoint
CREATE UNIQUE INDEX "dorm_rooms_name_number_uidx" ON "dorm_rooms" USING btree ("dorm_name","room_number");--> statement-breakpoint
CREATE INDEX "dorm_rooms_gender_active_idx" ON "dorm_rooms" USING btree ("gender","is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "reg_docs_registration_type_uidx" ON "registration_documents" USING btree ("registration_id","doc_type");--> statement-breakpoint
CREATE UNIQUE INDEX "registrations_year_nik_uidx" ON "registrations" USING btree ("academic_year_id","nik");--> statement-breakpoint
CREATE INDEX "registrations_reg_number_idx" ON "registrations" USING btree ("reg_number");--> statement-breakpoint
CREATE INDEX "registrations_verification_token_idx" ON "registrations" USING btree ("verification_token");--> statement-breakpoint
CREATE INDEX "registrations_nik_idx" ON "registrations" USING btree ("nik");--> statement-breakpoint
CREATE INDEX "registrations_nisn_idx" ON "registrations" USING btree ("nisn");--> statement-breakpoint
CREATE INDEX "registrations_email_idx" ON "registrations" USING btree ("email");--> statement-breakpoint
CREATE INDEX "registrations_dorm_room_idx" ON "registrations" USING btree ("dorm_room_id");--> statement-breakpoint
CREATE INDEX "registrations_filter_composite_idx" ON "registrations" USING btree ("academic_year_id","is_deleted","status","education_level","gender");