import { Router } from "express";
import { db } from "@workspace/db";
import { reservationsTable, favoritesTable, reviewsTable, shopsTable, expertsTable, usersTable } from "@workspace/db/schema";
import { eq, and, sql, desc } from "drizzle-orm";
import { requireUserAuth } from "../../middleware/jwt";

const router = Router();

router.use(requireUserAuth);

router.get("/reservations", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const status = req.query.status as string | undefined;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const conditions = [eq(reservationsTable.customerId, userId)] as ReturnType<typeof eq>[];
    if (status) {
      conditions.push(eq(reservationsTable.status, status));
    }

    const whereClause = and(...conditions);

    const [reservations, countResult] = await Promise.all([
      db.select().from(reservationsTable).where(whereClause).orderBy(desc(reservationsTable.createdAt)).limit(limit).offset(offset),
      db.select({ count: sql`count(*)` }).from(reservationsTable).where(whereClause),
    ]);

    const total = Number(countResult[0]?.count || 0);
    res.json({
      reservations: reservations.map(fmtRes),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/favorites", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const favorites = await db.select().from(favoritesTable)
      .where(eq(favoritesTable.userId, userId))
      .orderBy(desc(favoritesTable.createdAt));

    const shopIds = favorites.map(f => f.shopId).filter(Boolean) as number[];
    const expertIds = favorites.map(f => f.expertId).filter(Boolean) as number[];

    let shops: Record<number, { id: number; name: string; address: string; imageUrl: string | null; categories: string[] }> = {};
    let experts: Record<number, { id: number; name: string; profileImageUrl: string | null; specialties: string[] }> = {};

    if (shopIds.length > 0) {
      const shopRows = await db.select().from(shopsTable)
        .where(sql`${shopsTable.id} IN (${sql.join(shopIds.map(id => sql`${id}`), sql`, `)})`);
      shops = Object.fromEntries(shopRows.map(s => [s.id, { id: s.id, name: s.name, address: s.address, imageUrl: s.imageUrl, categories: s.categories }]));
    }
    if (expertIds.length > 0) {
      const expertRows = await db.select().from(expertsTable)
        .where(sql`${expertsTable.id} IN (${sql.join(expertIds.map(id => sql`${id}`), sql`, `)})`);
      experts = Object.fromEntries(expertRows.map(e => [e.id, { id: e.id, name: e.name, profileImageUrl: e.profileImageUrl, specialties: e.specialties }]));
    }

    res.json({
      favorites: favorites.map(f => ({
        id: f.id,
        shopId: f.shopId,
        expertId: f.expertId,
        shop: f.shopId ? shops[f.shopId] ?? null : null,
        expert: f.expertId ? experts[f.expertId] ?? null : null,
        createdAt: f.createdAt instanceof Date ? f.createdAt.toISOString() : f.createdAt,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/reviews", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const reviews = await db.select().from(reviewsTable)
      .where(eq(reviewsTable.userId, userId))
      .orderBy(desc(reviewsTable.createdAt));

    res.json({
      reviews: reviews.map(r => ({
        ...r,
        createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

function fmtRes(r: Record<string, unknown>) {
  return {
    ...r,
    scheduledAt: r.scheduledAt instanceof Date ? r.scheduledAt.toISOString() : r.scheduledAt,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
    updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : r.updatedAt,
  };
}

export default router;
