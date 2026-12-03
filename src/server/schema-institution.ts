import { boolean, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { HomepageCopy, SiteSettings } from "@/content/site-settings";

export const universitySettings = pgTable("university_settings", {
  id:uuid("id").primaryKey(),
  value:jsonb("value").$type<Partial<SiteSettings>>().notNull(),
  updatedAt:timestamp("updated_at",{withTimezone:true}).defaultNow().notNull(),
});

export const websiteSettings = pgTable("website_settings", {
  id:uuid("id").primaryKey().references(()=>universitySettings.id),
  value:jsonb("value").$type<Partial<SiteSettings>>().notNull(),
  updatedAt:timestamp("updated_at",{withTimezone:true}).defaultNow().notNull(),
});

export const navigationItems = pgTable("navigation_items", {
  id:text("id").primaryKey(),
  parentId:text("parent_id"),
  location:text("location",{enum:["main","footer"]}).notNull(),
  label:text("label").notNull(),
  labelBn:text("label_bn").notNull(),
  href:text("href").notNull(),
  position:integer("position").notNull(),
});

export const homepageSections = pgTable("homepage_sections", {
  key:text("key").primaryKey(),
  visible:boolean("visible").notNull(),
  position:integer("position").notNull(),
  copy:jsonb("copy").$type<HomepageCopy>().notNull().default({}),
});

