import { Router } from "express";
import { db } from "@workspace/db";
import { inquiriesTable } from "@workspace/db/schema";
import { eq, ilike, or, and, sql, asc, desc, gte, lte } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const page   = Number(req.query.page)  || 1;
    const limit  = Number(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const search   = req.query.search   as string | undefined;
    const status   = req.query.status   as string | undefined;
    const type     = req.query.type     as string | undefined;
    const dateFrom = req.query.dateFrom as string | undefined;
    const dateTo   = req.query.dateTo   as string | undefined;

    const conditions: any[] = [];

    if (status && ["OPEN","RESOLVED"].includes(status)) conditions.push(eq(inquiriesTable.status, status));
    if (type   && ["INQUIRY","REPORT"].includes(type))   conditions.push(eq(inquiriesTable.type,   type));

    if (search) {
      conditions.push(or(
        ilike(inquiriesTable.title,        `%${search}%`),
        ilike(inquiriesTable.content,      `%${search}%`),
        ilike(inquiriesTable.reporterName, `%${search}%`),
      ));
    }

    if (dateFrom) conditions.push(gte(inquiriesTable.createdAt, new Date(dateFrom)));
    if (dateTo)   { const d = new Date(dateTo); d.setHours(23,59,59,999); conditions.push(lte(inquiriesTable.createdAt, d)); }

    const sortBy  = req.query.sortBy  as string | undefined;
    const sortDir = req.query.sortDir === "asc" ? "asc" : "desc";

    const sortableColumns: Record<string, ReturnType<typeof sql>> = {
      type:         sql`inquiries.type`,
      status:       sql`inquiries.status`,
      reporterName: sql`inquiries.reporter_name`,
      createdAt:    sql`inquiries.created_at`,
    };
    const sortCol     = sortBy && sortableColumns[sortBy] ? sortableColumns[sortBy] : sql`inquiries.created_at`;
    const orderByExpr = sortDir === "asc" ? asc(sortCol) : desc(sortCol);

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [inquiries, countResult] = await Promise.all([
      db.select().from(inquiriesTable).where(whereClause).orderBy(orderByExpr).limit(limit).offset(offset),
      db.select({ count: sql<number>`count(*)` }).from(inquiriesTable).where(whereClause),
    ]);

    const total = Number(countResult[0]?.count || 0);
    res.json({ inquiries: inquiries.map(fmt), total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:inquiryId", async (req, res) => {
  try {
    const [i] = await db.select().from(inquiriesTable).where(eq(inquiriesTable.id, Number(req.params.inquiryId)));
    if (!i) return void res.status(404).json({ error: "Inquiry not found" });
    res.json(fmt(i));
  } catch (err) { console.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.patch("/:inquiryId/resolve", async (req, res) => {
  try {
    const { adminMemo } = req.body;
    const [i] = await db.update(inquiriesTable).set({
      status: "RESOLVED",
      ...(adminMemo !== undefined && { adminMemo }),
      updatedAt: new Date(),
    }).where(eq(inquiriesTable.id, Number(req.params.inquiryId))).returning();
    if (!i) return void res.status(404).json({ error: "Inquiry not found" });
    res.json(fmt(i));
  } catch (err) { console.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.patch("/:inquiryId/memo", async (req, res) => {
  try {
    const { adminMemo } = req.body;
    const [i] = await db.update(inquiriesTable).set({ adminMemo, updatedAt: new Date() })
      .where(eq(inquiriesTable.id, Number(req.params.inquiryId))).returning();
    if (!i) return void res.status(404).json({ error: "Inquiry not found" });
    res.json(fmt(i));
  } catch (err) { console.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.patch("/:inquiryId/reply", async (req, res) => {
  try {
    const { adminReply } = req.body;
    const [i] = await db.update(inquiriesTable).set({ adminReply, updatedAt: new Date() })
      .where(eq(inquiriesTable.id, Number(req.params.inquiryId))).returning();
    if (!i) return void res.status(404).json({ error: "Inquiry not found" });
    res.json(fmt(i));
  } catch (err) { console.error(err); res.status(500).json({ error: "Internal server error" }); }
});

function fmt(i: any) {
  return {
    ...i,
    createdAt: i.createdAt instanceof Date ? i.createdAt.toISOString() : i.createdAt,
    updatedAt: i.updatedAt instanceof Date ? i.updatedAt.toISOString() : i.updatedAt,
  };
}

export default router;
