import { Router } from "express";
import { db } from "@workspace/db";
import { reservationsTable, paymentRequestsTable } from "@workspace/db/schema";
import { eq, ilike, or, and, sql, asc, desc, gte, lte, isNull } from "drizzle-orm";

const router = Router();

const VALID_STEPS = ["방문전", "수거완료", "수리중", "수거대기", "수선완료"];

router.get("/", async (req, res) => {
  try {
    const page   = Number(req.query.page)  || 1;
    const limit  = Number(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const search        = req.query.search        as string | undefined;
    const status        = req.query.status        as string | undefined;
    const repairStep    = req.query.repairStep    as string | undefined;
    const dateFrom      = req.query.dateFrom      as string | undefined;
    const dateTo        = req.query.dateTo        as string | undefined;
    const paymentStatus = req.query.paymentStatus as string | undefined;

    const conditions: any[] = [];

    if (status && ["PENDING","CONFIRMED","COMPLETED","CANCELLED"].includes(status)) {
      conditions.push(eq(reservationsTable.status, status));
    }

    if (repairStep && VALID_STEPS.includes(repairStep)) {
      if (repairStep === "방문전") {
        conditions.push(or(isNull(reservationsTable.repairStep), eq(reservationsTable.repairStep, "방문전")));
      } else {
        conditions.push(eq(reservationsTable.repairStep, repairStep));
      }
      if (!status) {
        if (repairStep === "수선완료") {
          conditions.push(eq(reservationsTable.status, "COMPLETED"));
        } else {
          conditions.push(eq(reservationsTable.status, "CONFIRMED"));
        }
      }
    }

    if (search) {
      conditions.push(or(
        ilike(reservationsTable.customerName, `%${search}%`),
        ilike(reservationsTable.expertName,   `%${search}%`),
        ilike(reservationsTable.shopName,     `%${search}%`),
        ilike(reservationsTable.serviceTitle, `%${search}%`),
      ));
    }

    if (dateFrom) conditions.push(gte(reservationsTable.scheduledAt, new Date(dateFrom)));
    if (dateTo)   { const d = new Date(dateTo); d.setHours(23,59,59,999); conditions.push(lte(reservationsTable.scheduledAt, d)); }

    if (paymentStatus === "NONE") {
      conditions.push(sql`NOT EXISTS (SELECT 1 FROM payment_requests WHERE payment_requests.reservation_id = reservations.id)`);
    } else if (paymentStatus && ["PENDING","PAID","RELEASED","CANCELLED","REFUNDED"].includes(paymentStatus)) {
      conditions.push(sql`EXISTS (SELECT 1 FROM payment_requests WHERE payment_requests.reservation_id = reservations.id AND payment_requests.status = ${paymentStatus})`);
    }

    const sortBy  = req.query.sortBy  as string | undefined;
    const sortDir = req.query.sortDir === "asc" ? "asc" : "desc";

    const STEP_ORDER = sql`CASE reservations.repair_step WHEN '방문전' THEN 2 WHEN '수거완료' THEN 3 WHEN '수리중' THEN 4 WHEN '수거대기' THEN 5 WHEN '수선완료' THEN 6 ELSE CASE reservations.status WHEN 'PENDING' THEN 1 WHEN 'CANCELLED' THEN 7 ELSE 2 END END`;

    const sortableColumns: Record<string, ReturnType<typeof sql>> = {
      status:      sql`reservations.status`,
      scheduledAt: sql`reservations.scheduled_at`,
      createdAt:   sql`reservations.created_at`,
      stepOrder:   STEP_ORDER,
    };
    const sortCol     = sortBy && sortableColumns[sortBy] ? sortableColumns[sortBy] : sql`reservations.created_at`;
    const orderByExpr = sortDir === "asc" ? asc(sortCol) : desc(sortCol);

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [reservations, countResult] = await Promise.all([
      db.select().from(reservationsTable).where(whereClause).orderBy(orderByExpr).limit(limit).offset(offset),
      db.select({ count: sql<number>`count(*)` }).from(reservationsTable).where(whereClause),
    ]);

    const reservationIds = reservations.map(r => r.id);
    type PaymentInfo = { status: string | null; totalAmount: number | null };
    let paymentMap: Record<number, PaymentInfo> = {};
    if (reservationIds.length > 0) {
      const paymentRows = await db.select({
        reservationId: paymentRequestsTable.reservationId,
        status: paymentRequestsTable.status,
        id: paymentRequestsTable.id,
        totalAmount: paymentRequestsTable.totalAmount,
      }).from(paymentRequestsTable)
        .where(sql`${paymentRequestsTable.reservationId} IN (${sql.join(reservationIds.map(id => sql`${id}`), sql`, `)})`)
        .orderBy(desc(paymentRequestsTable.id));
      for (const row of paymentRows) {
        if (!(row.reservationId in paymentMap)) {
          const s = row.status;
          paymentMap[row.reservationId] = {
            status: (s === "CANCELLED" || s === "REFUNDED") ? null : s,
            totalAmount: row.totalAmount ?? null,
          };
        }
      }
    }

    const total = Number(countResult[0]?.count || 0);
    res.json({
      reservations: reservations.map(r => ({
        ...fmt(r),
        paymentRequestStatus: paymentMap[r.id]?.status ?? null,
        paymentTotalAmount: paymentMap[r.id]?.totalAmount ?? null,
      })),
      total, page, limit, totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:reservationId", async (req, res) => {
  try {
    const id = Number(req.params.reservationId);
    const [r] = await db.select().from(reservationsTable).where(eq(reservationsTable.id, id));
    if (!r) return void res.status(404).json({ error: "Reservation not found" });

    const [payment] = await db.select().from(paymentRequestsTable).where(eq(paymentRequestsTable.reservationId, id));
    const paymentRequest = payment
      ? {
          id: payment.id,
          status: payment.status,
          basePrice: payment.basePrice,
          extraAmount: payment.extraAmount,
          extraReason: payment.extraReason,
          totalAmount: payment.totalAmount,
          requestedAt: payment.requestedAt instanceof Date ? payment.requestedAt.toISOString() : payment.requestedAt,
          paidAt: payment.paidAt instanceof Date ? payment.paidAt.toISOString() : (payment.paidAt ?? null),
          releasedAt: payment.releasedAt instanceof Date ? payment.releasedAt.toISOString() : (payment.releasedAt ?? null),
          cancelledAt: payment.cancelledAt instanceof Date ? payment.cancelledAt.toISOString() : (payment.cancelledAt ?? null),
        }
      : null;

    return void res.json({ ...fmt(r), paymentRequest });
  } catch (err) { console.error(err); return void res.status(500).json({ error: "Internal server error" }); }
});

router.patch("/:reservationId/payment/release", async (req, res) => {
  try {
    const reservationId = Number(req.params.reservationId);

    const [payment] = await db.select().from(paymentRequestsTable)
      .where(eq(paymentRequestsTable.reservationId, reservationId))
      .limit(1);

    if (!payment) return void res.status(404).json({ error: "결제 정보가 없습니다." });
    if (payment.status !== "PAID") {
      return void res.status(400).json({ error: "결제완료(PAID) 상태에서만 정산 승인이 가능합니다." });
    }
    if (!payment.settlementRequestedAt) {
      return void res.status(400).json({ error: "전문가가 정산 신청을 먼저 해야 합니다." });
    }

    const [updated] = await db.update(paymentRequestsTable)
      .set({ status: "RELEASED", releasedAt: new Date() })
      .where(eq(paymentRequestsTable.id, payment.id))
      .returning();

    return void res.json({ paymentRequest: updated });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "Internal server error" });
  }
});

function fmt(r: any) {
  return {
    ...r,
    scheduledAt: r.scheduledAt instanceof Date ? r.scheduledAt.toISOString() : r.scheduledAt,
    createdAt:   r.createdAt   instanceof Date ? r.createdAt.toISOString()   : r.createdAt,
    updatedAt:   r.updatedAt   instanceof Date ? r.updatedAt.toISOString()   : r.updatedAt,
  };
}

export default router;
