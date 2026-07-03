import { pgTable, serial, integer, text, timestamp, jsonb, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { sql } from "drizzle-orm";

export interface CanvasData {
  keyPartners: string;
  keyActivities: string;
  keyResources: string;
  valuePropositions: string;
  customerRelationships: string;
  channels: string;
  customerSegments: string;
  costStructure: string;
  revenueStreams: string;
}

export const MODEL_OPTIONS = [
  { id: "claude-sonnet-4-6", label: "Claude Sonnet 4.6", provider: "anthropic" },
  { id: "claude-haiku-4-5", label: "Claude Haiku 4.5", provider: "anthropic" },
] as const;

export type ModelId = (typeof MODEL_OPTIONS)[number]["id"];

export const workflows = pgTable("workflows", {
  id: serial("id").primaryKey(),
  sessionId: text("session_id").notNull().default(""),
  title: text("title").notNull(),
  workflowName: text("workflow_name").notNull().default(""),
  companyUrl: text("company_url").default(""),
  selectedModel: text("selected_model").notNull().default("claude-sonnet-4-6"),
  currentStep: integer("current_step").notNull().default(1),
  canvasData: jsonb("canvas_data").$type<CanvasData>(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  workflowId: integer("workflow_id").notNull().references(() => workflows.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  content: text("content").notNull(),
  step: integer("step").notNull().default(1),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Hybrid intelligence session — tracks per-session behaviour signals
// used to adapt scaffold level, trust mode, and long-term grounding.
export const hiSessions = pgTable("hi_sessions", {
  id: text("id").primaryKey(),
  workflowCount: integer("workflow_count").notNull().default(0),
  avgTurnsPerStep: real("avg_turns_per_step").notNull().default(5.0),
  trustMode: text("trust_mode").notNull().default("collaborative"),
  scaffoldLevel: text("scaffold_level").notNull().default("detailed"),
  sessionContext: text("session_context").notNull().default(""),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export type HiSession = typeof hiSessions.$inferSelect;
export type InsertHiSession = z.infer<ReturnType<typeof createInsertSchema<typeof hiSessions>>>;

export const insertWorkflowSchema = createInsertSchema(workflows).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
});

export type Workflow = typeof workflows.$inferSelect;
export type InsertWorkflow = z.infer<typeof insertWorkflowSchema>;
export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
