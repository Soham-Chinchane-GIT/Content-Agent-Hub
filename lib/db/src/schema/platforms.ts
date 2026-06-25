import { pgTable, serial, text, timestamp, integer, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const platformConfigsTable = pgTable("platform_configs", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  platform: text("platform").notNull(),
  contentTypes: json("content_types").notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertPlatformConfigSchema = createInsertSchema(platformConfigsTable).omit({
  id: true,
  createdAt: true,
});

export type InsertPlatformConfig = z.infer<typeof insertPlatformConfigSchema>;
export type PlatformConfig = typeof platformConfigsTable.$inferSelect;
