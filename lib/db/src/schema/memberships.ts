import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { expertsTable } from "./experts.js";
import { shopsTable } from "./shops.js";

export const membershipsTable = pgTable("memberships", {
  id: serial("id").primaryKey(),
  expertId: integer("expert_id").notNull().references(() => expertsTable.id),
  shopId: integer("shop_id").notNull().references(() => shopsTable.id),
  status: text("status").notNull().default("PENDING"),
  rejectReason: text("reject_reason"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertMembershipSchema = createInsertSchema(membershipsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertMembership = z.infer<typeof insertMembershipSchema>;
export type Membership = typeof membershipsTable.$inferSelect;
