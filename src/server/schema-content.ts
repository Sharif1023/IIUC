import { boolean, customType, foreignKey, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { publicationStatuses, type PublicationSeo, type RichTextBlock } from "@/content/editorial";
import { content, users } from "./schema";

export const mediaTypes = ["image", "document", "video"] as const;
const date = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const bytea = customType<{ data: Buffer; driverData: Uint8Array }>({
  dataType: () => "bytea",
  toDriver: value => value,
  fromDriver: value => Buffer.from(value),
});

export const publicationRevisions = pgTable("cms_revisions", {
  contentId: uuid("content_id").notNull().references(() => content.id),
  number: integer("number").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  body: text("body").notNull(),
  meta: jsonb("meta").$type<Record<string, string>>().notNull(),
  richText: jsonb("rich_text").$type<RichTextBlock[]>().notNull(),
  seo: jsonb("seo").$type<PublicationSeo>().notNull(),
  authorId: uuid("author_id").references(() => users.id),
  createdAt: date("created_at").defaultNow().notNull(),
}, table => [primaryKey({ columns: [table.contentId, table.number] })]);

export const publicationWorkflows = pgTable("cms_workflows", {
  contentId: uuid("content_id").primaryKey().references(() => content.id),
  status: text("status", { enum: publicationStatuses }).notNull(),
  currentRevision: integer("current_revision").notNull(),
  activeRevision: integer("active_revision"),
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  scheduledAt: date("scheduled_at"),
  expiresAt: date("expires_at"),
  scheduledExpiry: date("scheduled_expiry"),
  deletedAt: date("deleted_at"),
  updatedAt: date("updated_at").defaultNow().notNull(),
}, table => [
  foreignKey({columns:[table.contentId,table.currentRevision],foreignColumns:[publicationRevisions.contentId,publicationRevisions.number]}),
  foreignKey({columns:[table.contentId,table.activeRevision],foreignColumns:[publicationRevisions.contentId,publicationRevisions.number]}),
  index("cms_scheduled_due").on(table.status, table.scheduledAt),
  index("cms_expiring_due").on(table.expiresAt),
]);

export const publicationTransitions = pgTable("cms_transitions", {
  id: uuid("id").primaryKey(),
  contentId: uuid("content_id").notNull().references(() => content.id),
  revision: integer("revision").notNull(),
  previousStatus: text("previous_status", { enum: publicationStatuses }).notNull(),
  status: text("status", { enum: publicationStatuses }).notNull(),
  action: text("action").notNull(),
  note: text("note").notNull(),
  actorId: uuid("actor_id").references(() => users.id),
  createdAt: date("created_at").defaultNow().notNull(),
}, table => [
  foreignKey({columns:[table.contentId,table.revision],foreignColumns:[publicationRevisions.contentId,publicationRevisions.number]}),
  index("cms_transition_timeline").on(table.contentId, table.createdAt),
]);

export const mediaFiles = pgTable("cms_media", {
  id: uuid("id").primaryKey(),
  filename: text("filename").notNull(),
  type: text("type", { enum: mediaTypes }).notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  alt: text("alt").notNull(),
  category: text("category").notNull(),
  data: bytea("data"),
  videoUrl: text("video_url"),
  createdBy: uuid("created_by").notNull().references(() => users.id),
  createdAt: date("created_at").defaultNow().notNull(),
  updatedAt: date("updated_at").defaultNow().notNull(),
  deleted: boolean("deleted").default(false).notNull(),
}, table => [index("cms_media_category").on(table.deleted, table.type, table.category)]);

export const publicationMedia = pgTable("cms_revision_media", {
  contentId: uuid("content_id").notNull(),
  revision: integer("revision").notNull(),
  mediaId: uuid("media_id").notNull().references(() => mediaFiles.id),
}, table => [
  primaryKey({columns:[table.contentId,table.revision,table.mediaId]}),
  foreignKey({columns:[table.contentId,table.revision],foreignColumns:[publicationRevisions.contentId,publicationRevisions.number]}),
  index("cms_media_usage").on(table.mediaId),
]);

