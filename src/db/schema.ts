import {
  pgTable,
  pgEnum,
  serial,
  bigserial,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  date,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const genderEnum = pgEnum("gender", ["LAKI_LAKI", "PEREMPUAN"]);

export const educationLevelEnum = pgEnum("education_level", [
  "SMP",
  "MA",
  "KULIAH",
  "TAKHOSUS",
]);

export const registrationStatusEnum = pgEnum("registration_status", [
  "MENUNGGU_VERIFIKASI",
  "PERLU_PERBAIKAN",
  "DITERIMA",
  "DITOLAK",
]);

export const docTypeEnum = pgEnum("doc_type", [
  "PAS_FOTO",
  "KK",
  "AKTA_LAHIR",
  "IJAZAH_SKL",
]);

export const adminRoleEnum = pgEnum("admin_role", [
  "SUPER_ADMIN",
  "VERIFIKATOR",
]);

export const academicYears = pgTable("academic_years", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 16 }).notNull().unique(),
  label: varchar("label", { length: 64 }).notNull(),
  isActive: boolean("is_active").notNull().default(false),
  registrationOpen: boolean("registration_open").notNull().default(true),
  quotaSmp: integer("quota_smp").notNull().default(0),
  quotaMa: integer("quota_ma").notNull().default(0),
  quotaKuliah: integer("quota_kuliah").notNull().default(0),
  quotaTakhosus: integer("quota_takhosus").notNull().default(0),
  lastSequence: integer("last_sequence").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const dormRooms = pgTable(
  "dorm_rooms",
  {
    id: serial("id").primaryKey(),
    dormName: varchar("dorm_name", { length: 100 }).notNull(),
    roomNumber: varchar("room_number", { length: 32 }).notNull(),
    gender: genderEnum("gender").notNull(),
    capacity: integer("capacity").notNull(),
    supervisorName: varchar("supervisor_name", { length: 120 }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("dorm_rooms_name_number_uidx").on(
      table.dormName,
      table.roomNumber
    ),
    index("dorm_rooms_gender_active_idx").on(table.gender, table.isActive),
  ]
);

export const adminUsers = pgTable("admin_users", {
  id: uuid("id").defaultRandom().primaryKey(),
  fullName: varchar("full_name", { length: 120 }).notNull(),
  email: varchar("email", { length: 160 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: adminRoleEnum("role").notNull().default("VERIFIKATOR"),
  isActive: boolean("is_active").notNull().default(true),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const registrations = pgTable(
  "registrations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    academicYearId: integer("academic_year_id")
      .notNull()
      .references(() => academicYears.id),
    regNumber: varchar("reg_number", { length: 32 }).notNull().unique(),
    verificationToken: varchar("verification_token", { length: 64 })
      .notNull()
      .unique(),
    pinHash: text("pin_hash").notNull(),
    status: registrationStatusEnum("status")
      .notNull()
      .default("MENUNGGU_VERIFIKASI"),
    verificationNote: text("verification_note"),
    verifiedBy: uuid("verified_by").references(() => adminUsers.id),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),

    isReregistered: boolean("is_reregistered").notNull().default(false),
    reregisteredAt: timestamp("reregistered_at", { withTimezone: true }),
    dormRoomId: integer("dorm_room_id").references(() => dormRooms.id),

    email: varchar("email", { length: 160 }).notNull(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    educationLevel: educationLevelEnum("education_level").notNull(),
    nik: varchar("nik", { length: 16 }).notNull(),
    kkNumber: varchar("kk_number", { length: 16 }).notNull(),
    nisn: varchar("nisn", { length: 10 }),
    gender: genderEnum("gender").notNull(),
    birthPlace: varchar("birth_place", { length: 100 }).notNull(),
    birthDate: date("birth_date").notNull(),
    fullAddress: text("full_address").notNull(),
    phoneWa: varchar("phone_wa", { length: 24 }).notNull(),

    fatherName: varchar("father_name", { length: 160 }).notNull(),
    fatherJob: varchar("father_job", { length: 100 }).notNull(),
    fatherIncome: varchar("father_income", { length: 80 }).notNull(),
    motherName: varchar("mother_name", { length: 160 }).notNull(),
    motherJob: varchar("mother_job", { length: 100 }).notNull(),
    motherIncome: varchar("mother_income", { length: 80 }).notNull(),

    isDeleted: boolean("is_deleted").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("registrations_year_nik_uidx").on(
      table.academicYearId,
      table.nik
    ),
    index("registrations_reg_number_idx").on(table.regNumber),
    index("registrations_verification_token_idx").on(table.verificationToken),
    index("registrations_nik_idx").on(table.nik),
    index("registrations_nisn_idx").on(table.nisn),
    index("registrations_email_idx").on(table.email),
    index("registrations_dorm_room_idx").on(table.dormRoomId),
    index("registrations_filter_composite_idx").on(
      table.academicYearId,
      table.isDeleted,
      table.status,
      table.educationLevel,
      table.gender
    ),
  ]
);

export const registrationDocuments = pgTable(
  "registration_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    docType: docTypeEnum("doc_type").notNull(),
    blobUrl: text("blob_url").notNull(),
    blobPathname: text("blob_pathname").notNull(),
    mimeType: varchar("mime_type", { length: 64 }).notNull(),
    fileSizeBytes: integer("file_size_bytes").notNull(),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("reg_docs_registration_type_uidx").on(
      table.registrationId,
      table.docType
    ),
  ]
);

export const announcements = pgTable(
  "announcements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 180 }).notNull().unique(),
    title: varchar("title", { length: 200 }).notNull(),
    contentText: text("content_text").notNull(),
    isPinned: boolean("is_pinned").notNull().default(false),
    isPublished: boolean("is_published").notNull().default(false),
    attachmentBlobUrl: text("attachment_blob_url"),
    attachmentPathname: text("attachment_pathname"),
    attachmentMime: varchar("attachment_mime", { length: 64 }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => adminUsers.id),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("announcements_published_pinned_idx").on(
      table.isPublished,
      table.isPinned,
      table.publishedAt
    ),
  ]
);

export const cmsSettings = pgTable("cms_settings", {
  id: serial("id").primaryKey(),
  key: varchar("key", { length: 64 }).notNull().unique(),
  valueJson: jsonb("value_json").notNull(),
  updatedBy: uuid("updated_by").references(() => adminUsers.id),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const rateLimits = pgTable("rate_limits", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  identifierKey: varchar("identifier_key", { length: 180 }).notNull().unique(),
  attemptCount: integer("attempt_count").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  windowExpiresAt: timestamp("window_expires_at", {
    withTimezone: true,
  }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => adminUsers.id),
    actorRole: varchar("actor_role", { length: 32 }).notNull(),
    action: varchar("action", { length: 64 }).notNull(),
    targetType: varchar("target_type", { length: 64 }).notNull(),
    targetId: varchar("target_id", { length: 120 }).notNull(),
    metadataJson: jsonb("metadata_json"),
    ipAddress: varchar("ip_address", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("audit_logs_created_at_idx").on(table.createdAt),
    index("audit_logs_actor_idx").on(table.actorId),
  ]
);

export const academicYearsRelations = relations(academicYears, ({ many }) => ({
  registrations: many(registrations),
}));

export const dormRoomsRelations = relations(dormRooms, ({ many }) => ({
  registrations: many(registrations),
}));

export const registrationsRelations = relations(
  registrations,
  ({ one, many }) => ({
    academicYear: one(academicYears, {
      fields: [registrations.academicYearId],
      references: [academicYears.id],
    }),
    dormRoom: one(dormRooms, {
      fields: [registrations.dormRoomId],
      references: [dormRooms.id],
    }),
    verifier: one(adminUsers, {
      fields: [registrations.verifiedBy],
      references: [adminUsers.id],
    }),
    documents: many(registrationDocuments),
  })
);

export const registrationDocumentsRelations = relations(
  registrationDocuments,
  ({ one }) => ({
    registration: one(registrations, {
      fields: [registrationDocuments.registrationId],
      references: [registrations.id],
    }),
  })
);

export const announcementsRelations = relations(announcements, ({ one }) => ({
  author: one(adminUsers, {
    fields: [announcements.authorId],
    references: [adminUsers.id],
  }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  actor: one(adminUsers, {
    fields: [auditLogs.actorId],
    references: [adminUsers.id],
  }),
}));

export type AcademicYear = typeof academicYears.$inferSelect;
export type DormRoom = typeof dormRooms.$inferSelect;
export type AdminUser = typeof adminUsers.$inferSelect;
export type Registration = typeof registrations.$inferSelect;
export type RegistrationDocument = typeof registrationDocuments.$inferSelect;
export type Announcement = typeof announcements.$inferSelect;
export type CmsSetting = typeof cmsSettings.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;

export type Gender = (typeof genderEnum.enumValues)[number];
export type EducationLevel = (typeof educationLevelEnum.enumValues)[number];
export type RegistrationStatus =
  (typeof registrationStatusEnum.enumValues)[number];
export type DocType = (typeof docTypeEnum.enumValues)[number];
export type AdminRole = (typeof adminRoleEnum.enumValues)[number];

