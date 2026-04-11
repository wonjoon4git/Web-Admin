import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const expertsTable = pgTable("experts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  approvalStatus: text("approval_status").notNull().default("PENDING"),
  adminMemo: text("admin_memo"),
  rejectReason: text("reject_reason"),
  profileImageUrl: text("profile_image_url"),
  specialties: text("specialties").array().notNull().default([]),
  pushToken: text("push_token"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertExpertSchema = createInsertSchema(expertsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertExpert = z.infer<typeof insertExpertSchema>;
export type Expert = typeof expertsTable.$inferSelect;
