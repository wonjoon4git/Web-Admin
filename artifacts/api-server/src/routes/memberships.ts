import { Router } from "express";
import { db } from "@workspace/db";
import { membershipsTable, expertsTable, shopsTable } from "@workspace/db/schema";
import { eq, ilike, or, and, sql } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const status = req.query.status as string | undefined;
    const search = req.query.search as string | undefined;

    const conditions: any[] = [];

    if (status && ["PENDING", "APPROVED", "REJECTED"].includes(status)) {
      conditions.push(eq(membershipsTable.status, status));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [rows, countResult] = await Promise.all([
      db.select({
        membership: membershipsTable,
        expert: expertsTable,
        shop: shopsTable,
      }).from(membershipsTable)
        .leftJoin(expertsTable, eq(membershipsTable.expertId, expertsTable.id))
        .leftJoin(shopsTable, eq(membershipsTable.shopId, shopsTable.id))
        .where(whereClause)
        .orderBy(sql`${membershipsTable.createdAt} desc`)
        .limit(limit)
        .offset(offset),
      db.select({ count: sql<number>`count(*)` }).from(membershipsTable).where(whereClause),
    ]);

    let memberships = rows.map(r => formatMembership(r));

    if (search) {
      memberships = memberships.filter(m =>
        m.expert?.name?.toLowerCase().includes(search.toLowerCase()) ||
        m.shop?.name?.toLowerCase().includes(search.toLowerCase())
      );
    }

    const total = Number(countResult[0]?.count || 0);
    res.json({
      memberships,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:membershipId/approve", async (req, res) => {
  try {
    const membershipId = Number(req.params.membershipId);
    const [membership] = await db.update(membershipsTable).set({
      status: "APPROVED",
      updatedAt: new Date(),
    }).where(eq(membershipsTable.id, membershipId)).returning();
    if (!membership) return void res.status(404).json({ error: "Membership not found" });

    const [expert] = await db.select().from(expertsTable).where(eq(expertsTable.id, membership.expertId));
    const [shop] = await db.select().from(shopsTable).where(eq(shopsTable.id, membership.shopId));
    res.json(formatMembership({ membership, expert: expert ?? null, shop: shop ?? null }));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:membershipId/reject", async (req, res) => {
  try {
    const membershipId = Number(req.params.membershipId);
    const { reason } = req.body;
    const [membership] = await db.update(membershipsTable).set({
      status: "REJECTED",
      rejectReason: reason ?? null,
      updatedAt: new Date(),
    }).where(eq(membershipsTable.id, membershipId)).returning();
    if (!membership) return void res.status(404).json({ error: "Membership not found" });

    const [expert] = await db.select().from(expertsTable).where(eq(expertsTable.id, membership.expertId));
    const [shop] = await db.select().from(shopsTable).where(eq(shopsTable.id, membership.shopId));
    res.json(formatMembership({ membership, expert: expert ?? null, shop: shop ?? null }));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

function formatMembership({ membership, expert, shop }: any) {
  const fmt = (v: any) => v instanceof Date ? v.toISOString() : v;
  const fmtExpert = (e: any) => e ? { ...e, createdAt: fmt(e.createdAt), updatedAt: fmt(e.updatedAt) } : null;
  const fmtShop = (s: any) => s ? { ...s, createdAt: fmt(s.createdAt), updatedAt: fmt(s.updatedAt) } : null;
  return {
    ...membership,
    createdAt: fmt(membership.createdAt),
    updatedAt: fmt(membership.updatedAt),
    expert: fmtExpert(expert),
    shop: fmtShop(shop),
  };
}

export default router;
