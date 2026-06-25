import { pgTable, serial, text, timestamp, integer, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const generationJobsTable = pgTable("generation_jobs", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  status: text("status").notNull().default("queued"),
  progress: integer("progress").notNull().default(0),
  currentAgent: text("current_agent"),
  agentLog: json("agent_log").notNull().default([]),
  errorMessage: text("error_message"),
  totalAssets: integer("total_assets").notNull().default(0),
  completedAssets: integer("completed_assets").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertGenerationJobSchema = createInsertSchema(generationJobsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  progress: true,
  agentLog: true,
  totalAssets: true,
  completedAssets: true,
});

export type InsertGenerationJob = z.infer<typeof insertGenerationJobSchema>;
export type GenerationJob = typeof generationJobsTable.$inferSelect;
