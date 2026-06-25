import { pgTable, serial, text, timestamp, integer, varchar, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const projectsTable = pgTable("projects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  productName: text("product_name").notNull(),
  productDescription: text("product_description").notNull(),
  websiteUrl: text("website_url"),
  industry: text("industry").notNull(),
  targetAudience: text("target_audience").notNull(),
  country: text("country").notNull(),
  language: text("language").notNull(),
  brandTone: text("brand_tone").notNull(),
  marketingGoal: text("marketing_goal").notNull(),
  imageStyle: text("image_style"),
  videoStyle: text("video_style"),
  productImageUrl: text("product_image_url"),
  logoUrl: text("logo_url"),
  brandAssetUrl: text("brand_asset_url"),
  status: text("status").notNull().default("draft"),
  campaignBrief: json("campaign_brief"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertProjectSchema = createInsertSchema(projectsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  status: true,
  campaignBrief: true,
});

export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projectsTable.$inferSelect;
