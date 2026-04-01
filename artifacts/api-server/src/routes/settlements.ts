import { Router } from "express";
import { db } from "@workspace/db";
import { reservationsTable, paymentRequestsTable, expertsTable, shopsTable } from "@workspace/db/schema";
import { eq, isNotNull, and, desc } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const rows = await db
      .select({
        paymentId: paymentRequestsTable.id,
        reservationId: paymentRequestsTable.reservationId,
        totalAmount: paymentRequestsTable.totalAmount,
        basePrice: paymentRequestsTable.basePrice,
        extraAmount: paymentRequestsTable.extraAmount,
        extraReason: paymentRequestsTable.extraReason,
        paidAt: paymentRequestsTable.paidAt,
        settlementRequestedAt: paymentRequestsTable.settlementRequestedAt,
        customerName: reservationsTable.customerName,
        serviceTitle: reservationsTable.serviceTitle,
        expertId: reservationsTable.expertId,
        expertName: reservationsTable.expertName,
        shopName: reservationsTable.shopName,
      })
      .from(paymentRequestsTable)
      .innerJoin(reservationsTable, eq(paymentRequestsTable.reservationId, reservationsTable.id))
      .where(
        and(
          eq(paymentRequestsTable.status, "PAID"),
          isNotNull(paymentRequestsTable.settlementRequestedAt),
        )
      )
      .orderBy(desc(paymentRequestsTable.settlementRequestedAt));

    return void res.json({
      settlements: rows.map(r => ({
        ...r,
        paidAt: r.paidAt instanceof Date ? r.paidAt.toISOString() : (r.paidAt ?? null),
        settlementRequestedAt: r.settlementRequestedAt instanceof Date ? r.settlementRequestedAt.toISOString() : r.settlementRequestedAt,
      })),
    });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
