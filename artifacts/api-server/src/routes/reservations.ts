import { Router } from "express";
import { db } from "@workspace/db";
import { reservationsTable } from "@workspace/db/schema";
import { eq, ilike, or, and, sql, asc, desc, gte, lte } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const page   = Number(req.query.page)  || 1;
    const limit  = Number(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const search   = req.query.search   as string | undefined;
    const status   = req.query.status   as string | undefined;
    const dateFrom = req.query.dateFrom as string | undefined;
    const dateTo   = req.query.dateTo   as string | undefined;

    const conditions: any[] = [];

    if (status && ["PENDING","CONFIRMED","COMPLETED","CANCELLED"].includes(status)) {
      conditions.push(eq(reservationsTable.status, status));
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

    const sortBy  = req.query.sortBy  as string | undefined;
    const sortDir = req.query.sortDir === "asc" ? "asc" : "desc";

    const sortableColumns: Record<string, ReturnType<typeof sql>> = {
      status:      sql`reservations.status`,
      scheduledAt: sql`reservations.scheduled_at`,
      createdAt:   sql`reservations.created_at`,
    };
    const sortCol     = sortBy && sortableColumns[sortBy] ? sortableColumns[sortBy] : sql`reservations.created_at`;
    const orderByExpr = sortDir === "asc" ? asc(sortCol) : desc(sortCol);

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [reservations, countResult] = await Promise.all([
      db.select().from(reservationsTable).where(whereClause).orderBy(orderByExpr).limit(limit).offset(offset),
      db.select({ count: sql<number>`count(*)` }).from(reservationsTable).where(whereClause),
    ]);

    const total = Number(countResult[0]?.count || 0);
    res.json({ reservations: reservations.map(fmt), total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:reservationId", async (req, res) => {
  try {
    const [r] = await db.select().from(reservationsTable).where(eq(reservationsTable.id, Number(req.params.reservationId)));
    if (!r) return void res.status(404).json({ error: "Reservation not found" });
    res.json(fmt(r));
  } catch (err) { console.error(err); res.status(500).json({ error: "Internal server error" }); }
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
