import { pgTable, serial, text, timestamp, integer, real, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const assetsTable = pgTable("assets", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  jobId: integer("job_id"),
  platform: text("platform").notNull(),
  contentType: text("content_type").notNull(),
  status: text("status").notNull().default("generating"),
  textContent: text("text_content"),
  fileUrl: text("file_url"),
  thumbnailUrl: text("thumbnail_url"),
  promptUsed: text("prompt_used"),
  qualityScore: real("quality_score"),
  qualityFeedback: text("quality_feedback"),
  widthPx: integer("width_px"),
  heightPx: integer("height_px"),
  durationSecs: real("duration_secs"),
  rejectionReason: text("rejection_reason"),
  metadata: json("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertAssetSchema = createInsertSchema(assetsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  status: true,
});

export type InsertAsset = z.infer<typeof insertAssetSchema>;
export type Asset = typeof assetsTable.$inferSelect;
