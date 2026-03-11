import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const inquiriesTable = pgTable("inquiries", {
  id: serial("id").primaryKey(),
  type: text("type").notNull().default("INQUIRY"),
  status: text("status").notNull().default("OPEN"),
  title: text("title").notNull(),
  content: text("content").notNull(),
  reporterId: integer("reporter_id"),
  reporterName: text("reporter_name"),
  targetType: text("target_type"),
  targetId: integer("target_id"),
  adminMemo: text("admin_memo"),
  relatedReservationId: integer("related_reservation_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertInquirySchema = createInsertSchema(inquiriesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertInquiry = z.infer<typeof insertInquirySchema>;
export type Inquiry = typeof inquiriesTable.$inferSelect;
