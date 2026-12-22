import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const materialsTable = pgTable("school_materials", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  section: text("section").notNull(),
  mediaType: text("media_type").notNull(),
  objectPath: text("object_path"),
  externalUrl: text("external_url"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertMaterialSchema = createInsertSchema(materialsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertMaterial = z.infer<typeof insertMaterialSchema>;
export type SchoolMaterial = typeof materialsTable.$inferSelect;
