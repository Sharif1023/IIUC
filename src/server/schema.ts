import { boolean, integer, jsonb, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

export const roles = ["applicant", "student", "teacher", "department", "admin", "exam", "finance", "hr", "library", "superadmin"] as const;
export type Role = (typeof roles)[number];
export const statuses = ["draft", "submitted", "approved", "declined"] as const;
export type ApplicationStatus = (typeof statuses)[number];
const time = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
export const users = pgTable("users", {
  id: uuid("id").primaryKey(), name: text("name").notNull(), email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(), role: text("role", { enum: roles }).notNull(),
  demo: boolean("demo").notNull().default(false), createdAt: time("created_at").defaultNow().notNull(),
});
export const sessions = pgTable("sessions", {
  digest: text("digest").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: time("expires_at").notNull(),
});
export const content = pgTable("content_items", {
  id: uuid("id").primaryKey(), slug: text("slug").notNull().unique(), kind: text("kind").notNull(),
  title: text("title").notNull(), description: text("description").notNull(), body: text("body").notNull(),
  meta: jsonb("meta").$type<Record<string,string>>().notNull(), published: boolean("published").notNull().default(false),
});
export type ContentItem = typeof content.$inferSelect;
export const applications = pgTable("applications", {
  id: uuid("id").primaryKey(), applicantId: uuid("applicant_id").notNull().references(() => users.id),
  programSlug: text("program_slug").notNull().references(() => content.slug), statement: text("statement").notNull(),
  status: text("status", { enum: statuses }).notNull(), createdAt: time("created_at").defaultNow().notNull(),
  updatedAt: time("updated_at").defaultNow().notNull(),
}, (table) => [unique().on(table.applicantId, table.programSlug)]);
export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey(), userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(), body: text("body").notNull(), read: boolean("read").notNull().default(false),
  createdAt: time("created_at").defaultNow().notNull(),
});
export const subscribers = pgTable("newsletter_subscribers", {
  email: text("email").primaryKey(), createdAt: time("created_at").defaultNow().notNull(),
});
export const audit = pgTable("audit_events", {
  id: uuid("id").primaryKey(), actorId: uuid("actor_id").notNull().references(() => users.id),
  action: text("action").notNull(), resourceId: uuid("resource_id").notNull(), createdAt: time("created_at").defaultNow().notNull(),
});
export const attempts = pgTable("login_attempts", {
  bucket: text("bucket").notNull(), window: integer("window_id").notNull(), count: integer("count").notNull(),
}, (table) => [primaryKey({ columns: [table.bucket, table.window] })]);

export const recruitmentApplications = pgTable("recruitment_applications", {
  id: uuid("id").primaryKey(),
  vacancySlug: text("vacancy_slug").notNull().references(() => content.slug),
  applicantName: text("applicant_name").notNull(),
  email: text("email").notNull(),
  statement: text("statement").notNull(),
  createdAt: time("created_at").defaultNow().notNull(),
}, table => [unique().on(table.vacancySlug, table.email)]);

export const publicCertificates = pgTable("public_certificates", {
  reference: text("reference").primaryKey(),
  award: text("award").notNull(),
  issuedOn: text("issued_on").notNull(),
  status: text("status", { enum: ["valid", "revoked"] }).notNull(),
  demo: boolean("demo").notNull().default(false),
});

