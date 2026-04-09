import { Router } from "express";
import { db } from "@workspace/db";
import { shopsTable, expertsTable, expertServicesTable, reviewsTable, usersTable, favoritesTable } from "@workspace/db/schema";
import { eq, ilike, or, and, sql, asc, desc } from "drizzle-orm";
import { maskName } from "../../lib/maskName";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const search = req.query.search as string | undefined;
    const category = req.query.category as string | undefined;
    const region = req.query.region as string | undefined;
    const lat = req.query.lat ? Number(req.query.lat) : undefined;
    const lng = req.query.lng ? Number(req.query.lng) : undefined;
    const radius = req.query.radius ? Number(req.query.radius) : 10;
    // Accept one or more service titles: ?services=기장수선&services=지퍼수선
    const servicesParam = req.query.services;
    const services: string[] = servicesParam
      ? (Array.isArray(servicesParam) ? servicesParam : [servicesParam]) as string[]
      : [];

    const conditions = [eq(shopsTable.isPublic, true)] as ReturnType<typeof eq>[];

    if (search) {
      conditions.push(or(ilike(shopsTable.name, `%${search}%`), ilike(shopsTable.address, `%${search}%`))!);
    }
    if (category) {
      conditions.push(
        sql`${shopsTable.id} IN (
          SELECT DISTINCT e.shop_id
          FROM experts e
          JOIN expert_services es ON es.expert_id = e.id
          WHERE e.approval_status = 'APPROVED'
            AND es.is_active = true
            AND es.category = ${category}
        )`
      );
    }
    if (region) {
      conditions.push(ilike(shopsTable.region, `%${region}%`));
    }

    if (lat !== undefined && lng !== undefined && radius) {
      conditions.push(
        sql`(COALESCE(${shopsTable.lat}, 0) - ${lat})^2 + (COALESCE(${shopsTable.lng}, 0) - ${lng})^2 <= ${(radius / 111.0) * (radius / 111.0)}`
      );
    }

    // Filter by expert service titles: only shops that have at least one approved expert
    // offering ALL of the requested services
    if (services.length > 0) {
      for (const serviceTitle of services) {
        conditions.push(
          sql`${shopsTable.id} IN (
            SELECT DISTINCT e.shop_id
            FROM experts e
            JOIN expert_services es ON es.expert_id = e.id
            WHERE e.approval_status = 'APPROVED'
              AND es.is_active = true
              AND es.title = ${serviceTitle}
          )`
        );
      }
    }

    const whereClause = and(...conditions);

    const sortBy = req.query.sortBy as string | undefined;
    const sortDir = req.query.sortDir === "desc" ? "desc" : "asc";

    let orderClause: ReturnType<typeof asc> | ReturnType<typeof sql>;
    if (lat !== undefined && lng !== undefined) {
      orderClause = sql`(COALESCE(${shopsTable.lat}, 0) - ${lat})^2 + (COALESCE(${shopsTable.lng}, 0) - ${lng})^2 ASC`;
    } else if (sortBy === "avgRating") {
      orderClause = sortDir === "desc"
        ? sql`COALESCE(avg_r.avg_rating, 0) DESC`
        : sql`COALESCE(avg_r.avg_rating, 0) ASC`;
    } else if (sortBy === "createdAt") {
      orderClause = sortDir === "desc" ? desc(shopsTable.createdAt) : asc(shopsTable.createdAt);
    } else if (sortBy === "name") {
      orderClause = sortDir === "desc" ? desc(shopsTable.name) : asc(shopsTable.name);
    } else {
      orderClause = asc(shopsTable.name);
    }

    const avgRatingSubq = db
      .select({ shopId: reviewsTable.shopId, avgRating: sql<number>`ROUND(AVG(${reviewsTable.rating})::numeric, 1)`.as("avg_rating") })
      .from(reviewsTable)
      .groupBy(reviewsTable.shopId)
      .as("avg_r");

    const [shops, countResult] = await Promise.all([
      sortBy === "avgRating"
        ? db.select({ shop: shopsTable, avgRating: sql<number>`COALESCE(avg_r.avg_rating, 0)` })
            .from(shopsTable)
            .leftJoin(avgRatingSubq, eq(shopsTable.id, avgRatingSubq.shopId))
            .where(whereClause)
            .orderBy(orderClause)
            .limit(limit)
            .offset(offset)
        : db.select().from(shopsTable).where(whereClause).orderBy(orderClause).limit(limit).offset(offset),
      db.select({ count: sql`count(*)` }).from(shopsTable).where(whereClause),
    ]);

    const rawShops = sortBy === "avgRating"
      ? (shops as { shop: typeof shopsTable.$inferSelect; avgRating: number }[]).map(r => r.shop)
      : (shops as (typeof shopsTable.$inferSelect)[]);

    const shopIds = rawShops.map(s => s.id);
    let reviewStats: Record<number, { avg: number; count: number }> = {};
    let serviceTagMap: Record<number, string[]> = {};
    let favCountMap: Record<number, number> = {};
    if (shopIds.length > 0) {
      const idList = sql.join(shopIds.map(id => sql`${id}`), sql`, `);
      const [stats, svcTags, favCounts] = await Promise.all([
        db
          .select({
            shopId: reviewsTable.shopId,
            avg: sql<number>`ROUND(AVG(${reviewsTable.rating})::numeric, 1)`,
            count: sql<number>`COUNT(*)::int`,
          })
          .from(reviewsTable)
          .where(and(
            sql`${reviewsTable.shopId} IN (${idList})`,
            sql`${reviewsTable.id} NOT IN (SELECT review_id FROM review_disputes WHERE status = 'HIDDEN')`,
          ))
          .groupBy(reviewsTable.shopId),
        category
          ? db
              .select({
                shopId: expertsTable.shopId,
                title: expertServicesTable.title,
              })
              .from(expertServicesTable)
              .innerJoin(expertsTable, eq(expertServicesTable.expertId, expertsTable.id))
              .where(
                and(
                  sql`${expertsTable.shopId} IN (${idList})`,
                  eq(expertServicesTable.category, category),
                  eq(expertServicesTable.isActive, true),
                  eq(expertsTable.approvalStatus, "APPROVED"),
                )
              )
              .orderBy(asc(expertServicesTable.id))
          : Promise.resolve([]),
        db
          .select({
            shopId: favoritesTable.shopId,
            cnt: sql<number>`COUNT(*)::int`,
          })
          .from(favoritesTable)
          .where(sql`${favoritesTable.shopId} IN (${idList})`)
          .groupBy(favoritesTable.shopId),
      ]);

      for (const s of stats) {
        if (s.shopId != null) {
          reviewStats[s.shopId] = { avg: Number(s.avg), count: Number(s.count) };
        }
      }
      for (const row of svcTags) {
        if (row.shopId == null) continue;
        if (!serviceTagMap[row.shopId]) serviceTagMap[row.shopId] = [];
        const seen = new Set(serviceTagMap[row.shopId]);
        if (!seen.has(row.title) && serviceTagMap[row.shopId].length < 4) {
          serviceTagMap[row.shopId].push(row.title);
        }
      }
      for (const f of favCounts) {
        if (f.shopId != null) favCountMap[f.shopId] = Number(f.cnt);
      }
    }

    const total = Number(countResult[0]?.count || 0);
    res.json({
      shops: rawShops.map(s => ({
        ...fmt(s),
        averageRating: reviewStats[s.id]?.avg ?? 0,
        reviewCount: reviewStats[s.id]?.count ?? 0,
        favoriteCount: favCountMap[s.id] ?? 0,
        serviceTags: serviceTagMap[s.id] ?? [],
      })),
      total, page, limit, totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/:shopId", async (req, res) => {
  try {
    const shopId = Number(req.params.shopId);
    const [shop] = await db.select().from(shopsTable).where(and(eq(shopsTable.id, shopId), eq(shopsTable.isPublic, true)));
    if (!shop) return void res.status(404).json({ error: "업장을 찾을 수 없습니다." });

    const [experts, reviewStat, favStat] = await Promise.all([
      db.select().from(expertsTable)
        .where(and(eq(expertsTable.shopId, shopId), eq(expertsTable.approvalStatus, "APPROVED")))
        .orderBy(asc(expertsTable.name)),
      db.select({
        avg: sql<number>`ROUND(AVG(${reviewsTable.rating})::numeric, 1)`,
        count: sql<number>`count(*)`,
      }).from(reviewsTable).where(and(
        eq(reviewsTable.shopId, shopId),
        sql`${reviewsTable.id} NOT IN (SELECT review_id FROM review_disputes WHERE status = 'HIDDEN')`,
      )),
      db.select({ cnt: sql<number>`count(*)` })
        .from(favoritesTable).where(eq(favoritesTable.shopId, shopId)),
    ]);

    const avgRating = Number(reviewStat[0]?.avg ?? 0);
    const reviewCount = Number(reviewStat[0]?.count ?? 0);
    const favoriteCount = Number(favStat[0]?.cnt ?? 0);

    /* 전문가별 리뷰 통계 */
    const expertIds = experts.map(e => e.id);
    let expertReviewMap: Record<number, { avg: number; count: number }> = {};
    if (expertIds.length > 0) {
      const idList = sql.join(expertIds.map(id => sql`${id}`), sql`, `);
      const expertStats = await db.select({
        expertId: reviewsTable.expertId,
        avg: sql<number>`ROUND(AVG(${reviewsTable.rating})::numeric, 1)`,
        count: sql<number>`COUNT(*)::int`,
      }).from(reviewsTable)
        .where(sql`${reviewsTable.expertId} IN (${idList}) AND ${reviewsTable.id} NOT IN (SELECT review_id FROM review_disputes WHERE status = 'HIDDEN')`)
        .groupBy(reviewsTable.expertId);
      for (const s of expertStats) {
        if (s.expertId != null) expertReviewMap[s.expertId] = { avg: Number(s.avg), count: Number(s.count) };
      }
    }

    const currentYear = new Date().getFullYear();

    res.json({
      shop: {
        id: shop.id,
        name: shop.name,
        address: shop.address,
        phone: shop.phone ?? "",
        operatingHours: shop.businessHours ?? "",
        imageUrl: shop.imageUrl,
        galleryImages: shop.galleryImages ?? [],
        categories: shop.categories,
        tags: shop.tags,
        lat: shop.lat,
        lng: shop.lng,
        rating: avgRating,
        reviewCount,
        favoriteCount,
        experts: experts.map(e => ({
          id: e.id,
          name: e.name,
          phone: e.phone,
          profileImageUrl: e.profileImageUrl,
          specialties: e.specialties,
          serviceCategories: e.serviceCategories,
          bio: e.bio ?? null,
          careerYears: e.careerStartYear ? currentYear - e.careerStartYear : null,
          rating: expertReviewMap[e.id]?.avg ?? 0,
          reviewCount: expertReviewMap[e.id]?.count ?? 0,
        })),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

function fmt(s: Record<string, unknown>) {
  return {
    ...s,
    createdAt: s.createdAt instanceof Date ? s.createdAt.toISOString() : s.createdAt,
    updatedAt: s.updatedAt instanceof Date ? s.updatedAt.toISOString() : s.updatedAt,
  };
}

router.get("/:shopId/reviews", async (req, res) => {
  try {
    const shopId = Number(req.params.shopId);
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const [shop] = await db.select({ id: shopsTable.id }).from(shopsTable)
      .where(and(eq(shopsTable.id, shopId), eq(shopsTable.isPublic, true)));
    if (!shop) return void res.status(404).json({ error: "업장을 찾을 수 없습니다." });

    const hiddenFilter = sql`${reviewsTable.id} NOT IN (SELECT review_id FROM review_disputes WHERE status = 'HIDDEN')`;
    const whereClause = and(eq(reviewsTable.shopId, shopId), hiddenFilter);
    const [reviews, countResult] = await Promise.all([
      db.select().from(reviewsTable).where(whereClause)
        .orderBy(desc(reviewsTable.createdAt)).limit(limit).offset(offset),
      db.select({ count: sql`count(*)` }).from(reviewsTable).where(whereClause),
    ]);

    const userIds = reviews.map(r => r.userId).filter(Boolean) as number[];
    let userNames: Record<number, string> = {};
    if (userIds.length > 0) {
      const users = await db.select({ id: usersTable.id, name: usersTable.name })
        .from(usersTable)
        .where(sql`${usersTable.id} IN (${sql.join(userIds.map(id => sql`${id}`), sql`, `)})`);
      userNames = Object.fromEntries(users.map(u => [u.id, u.name]));
    }

    const total = Number(countResult[0]?.count || 0);
    res.json({
      reviews: reviews.map(r => ({
        id: r.id,
        rating: r.rating,
        content: r.content,
        photos: r.photos ?? [],
        userName: maskName(r.userId ? (userNames[r.userId] ?? null) : null),
        createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
      })),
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

export default router;
