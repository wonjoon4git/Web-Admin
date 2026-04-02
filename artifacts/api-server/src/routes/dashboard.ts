import { Router } from "express";
import { db } from "@workspace/db";
import { shopsTable, expertsTable, reservationsTable, inquiriesTable, usersTable, paymentRequestsTable, shopApplicationsTable } from "@workspace/db/schema";
import { eq, sql, gte, or, and, isNotNull } from "drizzle-orm";
import { reviewDisputesTable } from "@workspace/db/schema";

const router = Router();

router.get("/stats", async (req, res) => {
  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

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
      monthlyRevenueResult,
      escrowHeldResult,
      totalReleasedResult,
      pendingSettlementsResult,
      pendingApplicationsResult,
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
      db.select({ total: sql<number>`coalesce(sum(total_amount), 0)` }).from(paymentRequestsTable)
        .where(and(or(eq(paymentRequestsTable.status, "PAID"), eq(paymentRequestsTable.status, "RELEASED")), gte(paymentRequestsTable.paidAt, monthStart))),
      db.select({ total: sql<number>`coalesce(sum(total_amount), 0)` }).from(paymentRequestsTable)
        .where(eq(paymentRequestsTable.status, "PAID")),
      db.select({ total: sql<number>`coalesce(sum(total_amount), 0)` }).from(paymentRequestsTable)
        .where(eq(paymentRequestsTable.status, "RELEASED")),
      db.select({ count: sql<number>`count(*)` }).from(paymentRequestsTable)
        .where(and(eq(paymentRequestsTable.status, "PAID"), isNotNull(paymentRequestsTable.settlementRequestedAt))),
      db.select({ count: sql<number>`count(*)` }).from(shopApplicationsTable)
        .where(eq(shopApplicationsTable.status, "PENDING")),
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
      monthlyRevenue: Number(monthlyRevenueResult[0]?.total || 0),
      escrowHeld: Number(escrowHeldResult[0]?.total || 0),
      totalReleased: Number(totalReleasedResult[0]?.total || 0),
      pendingSettlements: Number(pendingSettlementsResult[0]?.count || 0),
      pendingApplications: Number(pendingApplicationsResult[0]?.count || 0),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
