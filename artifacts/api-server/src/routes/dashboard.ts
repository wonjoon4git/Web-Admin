import { Router } from "express";
import { db } from "@workspace/db";
import { shopsTable, expertsTable, membershipsTable, reservationsTable, inquiriesTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";

const router = Router();

router.get("/stats", async (req, res) => {
  try {
    const [
      pendingExpertsResult,
      pendingMembershipsResult,
      newReservationsResult,
      openInquiriesResult,
      totalShopsResult,
      publicShopsResult,
      totalExpertsResult,
      approvedExpertsResult,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(expertsTable).where(eq(expertsTable.approvalStatus, "PENDING")),
      db.select({ count: sql<number>`count(*)` }).from(membershipsTable).where(eq(membershipsTable.status, "PENDING")),
      db.select({ count: sql<number>`count(*)` }).from(reservationsTable).where(eq(reservationsTable.status, "PENDING")),
      db.select({ count: sql<number>`count(*)` }).from(inquiriesTable).where(eq(inquiriesTable.status, "OPEN")),
      db.select({ count: sql<number>`count(*)` }).from(shopsTable),
      db.select({ count: sql<number>`count(*)` }).from(shopsTable).where(eq(shopsTable.isPublic, true)),
      db.select({ count: sql<number>`count(*)` }).from(expertsTable),
      db.select({ count: sql<number>`count(*)` }).from(expertsTable).where(eq(expertsTable.approvalStatus, "APPROVED")),
    ]);

    res.json({
      pendingExperts: Number(pendingExpertsResult[0]?.count || 0),
      pendingMemberships: Number(pendingMembershipsResult[0]?.count || 0),
      newReservations: Number(newReservationsResult[0]?.count || 0),
      openInquiries: Number(openInquiriesResult[0]?.count || 0),
      totalShops: Number(totalShopsResult[0]?.count || 0),
      publicShops: Number(publicShopsResult[0]?.count || 0),
      totalExperts: Number(totalExpertsResult[0]?.count || 0),
      approvedExperts: Number(approvedExpertsResult[0]?.count || 0),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
