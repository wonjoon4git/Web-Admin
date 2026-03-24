import { Router } from "express";
import { db } from "@workspace/db";
import { shopsTable, expertsTable, reservationsTable, inquiriesTable, usersTable } from "@workspace/db/schema";
import { eq, sql, gte } from "drizzle-orm";
import { reviewDisputesTable } from "@workspace/db/schema";

const router = Router();

router.get("/stats", async (req, res) => {
  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const [
      pendingExpertsResult,
      newReservationsResult,
      openInquiriesResult,
      pendingDisputesResult,
      totalShopsResult,
      publicShopsResult,
      totalExpertsResult,
      approvedExpertsResult,
      totalUsersResult,
      newUsersResult,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(expertsTable).where(eq(expertsTable.approvalStatus, "PENDING")),
      db.select({ count: sql<number>`count(*)` }).from(reservationsTable).where(eq(reservationsTable.status, "PENDING")),
      db.select({ count: sql<number>`count(*)` }).from(inquiriesTable).where(eq(inquiriesTable.status, "OPEN")),
      db.select({ count: sql<number>`count(*)` }).from(reviewDisputesTable).where(eq(reviewDisputesTable.status, "PENDING")),
      db.select({ count: sql<number>`count(*)` }).from(shopsTable),
      db.select({ count: sql<number>`count(*)` }).from(shopsTable).where(eq(shopsTable.isPublic, true)),
      db.select({ count: sql<number>`count(*)` }).from(expertsTable),
      db.select({ count: sql<number>`count(*)` }).from(expertsTable).where(eq(expertsTable.approvalStatus, "APPROVED")),
      db.select({ count: sql<number>`count(*)` }).from(usersTable),
      db.select({ count: sql<number>`count(*)` }).from(usersTable).where(gte(usersTable.createdAt, sevenDaysAgo)),
    ]);

    res.json({
      pendingExperts: Number(pendingExpertsResult[0]?.count || 0),
      newReservations: Number(newReservationsResult[0]?.count || 0),
      openInquiries: Number(openInquiriesResult[0]?.count || 0),
      pendingDisputes: Number(pendingDisputesResult[0]?.count || 0),
      totalShops: Number(totalShopsResult[0]?.count || 0),
      publicShops: Number(publicShopsResult[0]?.count || 0),
      totalExperts: Number(totalExpertsResult[0]?.count || 0),
      approvedExperts: Number(approvedExpertsResult[0]?.count || 0),
      totalUsers: Number(totalUsersResult[0]?.count || 0),
      newUsers: Number(newUsersResult[0]?.count || 0),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
