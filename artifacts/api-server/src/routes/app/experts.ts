import { Router } from "express";
import { db } from "@workspace/db";
import { expertsTable, expertServicesTable, reviewsTable, shopsTable, usersTable } from "@workspace/db/schema";
import { eq, and, sql, asc, desc, ilike, or } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const search = req.query.search as string | undefined;
    const limit = Math.min(Number(req.query.limit) || 20, 50);

    const conditions = [eq(expertsTable.approvalStatus, "APPROVED")] as ReturnType<typeof eq>[];

    if (search) {
      conditions.push(
        or(
          ilike(expertsTable.name, `%${search}%`),
          sql`EXISTS (SELECT 1 FROM ${shopsTable} WHERE ${shopsTable.id} = ${expertsTable.shopId} AND ${ilike(shopsTable.name, `%${search}%`)})`,
        )!,
      );
    }

    const experts = await db
      .select({
        id: expertsTable.id,
        name: expertsTable.name,
        specialties: expertsTable.specialties,
        profileImageUrl: expertsTable.profileImageUrl,
        shopId: expertsTable.shopId,
      })
      .from(expertsTable)
      .where(and(...conditions))
      .orderBy(asc(expertsTable.name))
      .limit(limit);

    const shopIds = [...new Set(experts.map((e) => e.shopId).filter(Boolean))] as number[];
    let shopMap: Record<number, { id: number; name: string }> = {};
    if (shopIds.length > 0) {
      const shops = await db
        .select({ id: shopsTable.id, name: shopsTable.name })
        .from(shopsTable)
        .where(sql`${shopsTable.id} IN (${sql.join(shopIds.map((id) => sql`${id}`), sql`, `)})`);
      shopMap = Object.fromEntries(shops.map((s) => [s.id, s]));
    }

    res.json({
      experts: experts.map((e) => ({
        id: e.id,
        name: e.name,
        specialties: e.specialties,
        profileImageUrl: e.profileImageUrl,
        shop: e.shopId && shopMap[e.shopId] ? shopMap[e.shopId] : null,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/:expertId", async (req, res) => {
  try {
    const expertId = Number(req.params.expertId);
    const [expert] = await db.select().from(expertsTable)
      .where(and(eq(expertsTable.id, expertId), eq(expertsTable.approvalStatus, "APPROVED")));
    if (!expert) return res.status(404).json({ error: "전문가를 찾을 수 없습니다." });

    const [services, reviews, shop] = await Promise.all([
      db.select().from(expertServicesTable)
        .where(and(eq(expertServicesTable.expertId, expertId), eq(expertServicesTable.isActive, true)))
        .orderBy(asc(expertServicesTable.category), asc(expertServicesTable.title)),
      db.select({
        id: reviewsTable.id,
        rating: reviewsTable.rating,
        content: reviewsTable.content,
        userId: reviewsTable.userId,
        createdAt: reviewsTable.createdAt,
      }).from(reviewsTable)
        .where(eq(reviewsTable.expertId, expertId))
        .orderBy(desc(reviewsTable.createdAt))
        .limit(50),
      expert.shopId
        ? db.select({ id: shopsTable.id, name: shopsTable.name, address: shopsTable.address })
            .from(shopsTable).where(eq(shopsTable.id, expert.shopId)).then(r => r[0] ?? null)
        : Promise.resolve(null),
    ]);

    const reviewUserIds = reviews.map(r => r.userId).filter(Boolean) as number[];
    let userNames: Record<number, string> = {};
    if (reviewUserIds.length > 0) {
      const users = await db.select({ id: usersTable.id, name: usersTable.name })
        .from(usersTable)
        .where(sql`${usersTable.id} IN (${sql.join(reviewUserIds.map(id => sql`${id}`), sql`, `)})`);
      userNames = Object.fromEntries(users.map(u => [u.id, u.name]));
    }

    const avgRating = reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : null;

    res.json({
      id: expert.id,
      name: expert.name,
      phone: expert.phone,
      profileImageUrl: expert.profileImageUrl,
      specialties: expert.specialties,
      serviceCategories: expert.serviceCategories,
      shop,
      services: services.map(s => ({
        ...s,
        createdAt: s.createdAt instanceof Date ? s.createdAt.toISOString() : s.createdAt,
        updatedAt: s.updatedAt instanceof Date ? s.updatedAt.toISOString() : s.updatedAt,
      })),
      reviews: reviews.map(r => ({
        ...r,
        userName: r.userId ? (userNames[r.userId] ?? "익명") : "익명",
        createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
      })),
      reviewCount: reviews.length,
      avgRating: avgRating ? Math.round(avgRating * 10) / 10 : null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/:expertId/services", async (req, res) => {
  try {
    const expertId = Number(req.params.expertId);
    const services = await db.select().from(expertServicesTable)
      .where(and(eq(expertServicesTable.expertId, expertId), eq(expertServicesTable.isActive, true)))
      .orderBy(asc(expertServicesTable.category), asc(expertServicesTable.title));

    res.json({
      services: services.map(s => ({
        ...s,
        createdAt: s.createdAt instanceof Date ? s.createdAt.toISOString() : s.createdAt,
        updatedAt: s.updatedAt instanceof Date ? s.updatedAt.toISOString() : s.updatedAt,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
