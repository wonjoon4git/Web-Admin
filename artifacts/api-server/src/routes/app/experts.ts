import { Router } from "express";
import { db } from "@workspace/db";
import { expertsTable, expertServicesTable, expertSchedulesTable, reviewsTable, shopsTable, usersTable, favoritesTable, reservationsTable } from "@workspace/db/schema";
import { eq, and, sql, asc, desc, ilike, or, avg, count } from "drizzle-orm";
import { optionalAppAuth, requireUserAuth } from "../../middleware/jwt";
import { maskName } from "../../lib/maskName";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const search = req.query.search as string | undefined;
    const category = req.query.category as string | undefined;
    const shopId = req.query.shopId ? Number(req.query.shopId) : undefined;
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

    if (category) {
      conditions.push(
        sql`EXISTS (SELECT 1 FROM ${expertServicesTable} es2 WHERE es2.expert_id = ${expertsTable.id} AND es2.category = ${category} AND es2.is_active = true)` as any,
      );
    }

    if (shopId) {
      conditions.push(eq(expertsTable.shopId, shopId) as any);
    }

    const experts = await db
      .select({
        id: expertsTable.id,
        name: expertsTable.name,
        specialties: expertsTable.specialties,
        serviceCategories: expertsTable.serviceCategories,
        profileImageUrl: expertsTable.profileImageUrl,
        shopId: expertsTable.shopId,
        careerStartYear: expertsTable.careerStartYear,
        bio: expertsTable.bio,
        createdAt: expertsTable.createdAt,
      })
      .from(expertsTable)
      .where(and(...conditions))
      .orderBy(asc(expertsTable.name))
      .limit(limit);

    if (experts.length === 0) {
      return void res.json({ experts: [] });
    }

    const expertIds = experts.map((e) => e.id);
    const shopIds = [...new Set(experts.map((e) => e.shopId).filter(Boolean))] as number[];

    const [shopResults, reviewStats, serviceTagResults] = await Promise.all([
      shopIds.length > 0
        ? db
            .select({ id: shopsTable.id, name: shopsTable.name, address: shopsTable.address })
            .from(shopsTable)
            .where(sql`${shopsTable.id} IN (${sql.join(shopIds.map((id) => sql`${id}`), sql`, `)})`)
        : Promise.resolve([]),
      db
        .select({
          expertId: reviewsTable.expertId,
          avgRating: sql<number>`ROUND(AVG(${reviewsTable.rating})::numeric, 1)`,
          reviewCount: sql<number>`COUNT(*)`,
        })
        .from(reviewsTable)
        .where(and(
          sql`${reviewsTable.expertId} IN (${sql.join(expertIds.map((id) => sql`${id}`), sql`, `)})`,
          sql`${reviewsTable.id} NOT IN (SELECT review_id FROM review_disputes WHERE status = 'HIDDEN')`,
        ))
        .groupBy(reviewsTable.expertId),
      db
        .select({
          expertId: expertServicesTable.expertId,
          title: expertServicesTable.title,
          category: expertServicesTable.category,
        })
        .from(expertServicesTable)
        .where(
          and(
            sql`${expertServicesTable.expertId} IN (${sql.join(expertIds.map((id) => sql`${id}`), sql`, `)})`,
            eq(expertServicesTable.isActive, true),
            ...(category ? [eq(expertServicesTable.category, category)] : []),
          )
        )
        .orderBy(asc(expertServicesTable.id))
        .limit(expertIds.length * 5),
    ]);

    const shopMap: Record<number, { id: number; name: string; address: string | null }> =
      Object.fromEntries(shopResults.map((s) => [s.id, s]));
    const reviewMap: Record<number, { avgRating: number; reviewCount: number }> =
      Object.fromEntries(
        reviewStats.map((r) => [
          r.expertId as number,
          { avgRating: Number(r.avgRating), reviewCount: Number(r.reviewCount) },
        ])
      );
    const serviceTagMap: Record<number, string[]> = {};
    for (const svc of serviceTagResults) {
      if (!serviceTagMap[svc.expertId as number]) serviceTagMap[svc.expertId as number] = [];
      if (serviceTagMap[svc.expertId as number].length < 4) {
        serviceTagMap[svc.expertId as number].push(svc.title);
      }
    }

    const now = new Date();
    res.json({
      experts: experts.map((e) => {
        const shop = e.shopId ? shopMap[e.shopId] ?? null : null;
        const stats = reviewMap[e.id] ?? { avgRating: null, reviewCount: 0 };
        const careerYears = e.careerStartYear
          ? now.getFullYear() - e.careerStartYear
          : null;
        return {
          id: e.id,
          name: e.name,
          specialties: e.specialties,
          serviceCategories: e.serviceCategories,
          profileImageUrl: e.profileImageUrl,
          shop,
          avgRating: stats.avgRating || null,
          reviewCount: stats.reviewCount,
          serviceTags: serviceTagMap[e.id] ?? [],
          careerYears,
          bio: e.bio ?? null,
        };
      }),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/:expertId", optionalAppAuth, async (req, res) => {
  try {
    const expertId = Number(req.params.expertId);
    const [expert] = await db.select().from(expertsTable)
      .where(and(eq(expertsTable.id, expertId), eq(expertsTable.approvalStatus, "APPROVED")));
    if (!expert) return void res.status(404).json({ error: "전문가를 찾을 수 없습니다." });

    const userId = (req as any).appUser?.id ?? null;

    const [services, reviews, shop, favCountRow, userFavRow, reservationStats] = await Promise.all([
      db.select().from(expertServicesTable)
        .where(and(eq(expertServicesTable.expertId, expertId), eq(expertServicesTable.isActive, true)))
        .orderBy(asc(expertServicesTable.category), asc(expertServicesTable.title)),
      db.select({
        id: reviewsTable.id,
        rating: reviewsTable.rating,
        content: reviewsTable.content,
        userId: reviewsTable.userId,
        createdAt: reviewsTable.createdAt,
        photos: reviewsTable.photos,
        paidAmount: reviewsTable.paidAmount,
      }).from(reviewsTable)
        .where(and(
          eq(reviewsTable.expertId, expertId),
          sql`${reviewsTable.id} NOT IN (SELECT review_id FROM review_disputes WHERE status = 'HIDDEN')`,
        ))
        .orderBy(desc(reviewsTable.createdAt))
        .limit(50),
      expert.shopId
        ? db.select({
            id: shopsTable.id,
            name: shopsTable.name,
            address: shopsTable.address,
            businessHours: shopsTable.businessHours,
            lat: shopsTable.lat,
            lng: shopsTable.lng,
            imageUrl: shopsTable.imageUrl,
          })
            .from(shopsTable).where(eq(shopsTable.id, expert.shopId)).then(r => r[0] ?? null)
        : Promise.resolve(null),
      db.select({ count: sql<number>`count(*)::int` }).from(favoritesTable).where(eq(favoritesTable.expertId, expertId)),
      userId
        ? db.select({ id: favoritesTable.id }).from(favoritesTable).where(and(eq(favoritesTable.expertId, expertId), eq(favoritesTable.userId, userId))).limit(1)
        : Promise.resolve([]),
      db.select({
        serviceTitle: reservationsTable.serviceTitle,
        reservationCount: sql<number>`COUNT(*)::int`,
        avgDays: sql<number | null>`
          ROUND(
            AVG(
              CASE WHEN ${reservationsTable.completionDate} IS NOT NULL AND ${reservationsTable.scheduledAt} IS NOT NULL
                THEN EXTRACT(EPOCH FROM (${reservationsTable.completionDate} - ${reservationsTable.scheduledAt})) / 86400.0
                ELSE NULL
              END
            )::numeric,
            1
          )
        `,
      })
        .from(reservationsTable)
        .where(eq(reservationsTable.expertId, expertId))
        .groupBy(reservationsTable.serviceTitle),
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

    const careerYears = expert.careerStartYear
      ? new Date().getFullYear() - expert.careerStartYear
      : null;

    const reservationStatsMap: Record<string, { reservationCount: number; avgDays: number | null }> =
      Object.fromEntries(
        reservationStats.map(r => [
          r.serviceTitle,
          {
            reservationCount: Number(r.reservationCount),
            avgDays: r.avgDays != null ? Number(r.avgDays) : null,
          },
        ])
      );

    res.json({
      id: expert.id,
      name: expert.name,
      phone: expert.phone,
      profileImageUrl: expert.profileImageUrl,
      specialties: expert.specialties,
      serviceCategories: expert.serviceCategories,
      careerYears,
      bio: expert.bio ?? null,
      businessHoursJson: expert.businessHoursJson ?? null,
      schedulingInterval: expert.schedulingInterval ?? null,
      shop,
      favoriteCount: Number(favCountRow[0]?.count ?? 0),
      isFavorited: userFavRow.length > 0,
      services: services.map(s => {
        const stats = reservationStatsMap[s.title] ?? { reservationCount: 0, avgDays: null };
        return {
          ...s,
          createdAt: s.createdAt instanceof Date ? s.createdAt.toISOString() : s.createdAt,
          updatedAt: s.updatedAt instanceof Date ? s.updatedAt.toISOString() : s.updatedAt,
          reservationCount: stats.reservationCount,
          avgDays: stats.avgDays,
        };
      }),
      reviews: reviews.map(r => ({
        ...r,
        userName: maskName(r.userId ? (userNames[r.userId] ?? null) : null),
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

router.get("/:expertId/schedule/:date", async (req, res) => {
  try {
    const expertId = Number(req.params.expertId);
    const dateKey = req.params.date; // "YYYY-MM-DD"

    const [expert] = await db.select({
      businessHoursJson: expertsTable.businessHoursJson,
      schedulingInterval: expertsTable.schedulingInterval,
    }).from(expertsTable).where(eq(expertsTable.id, expertId));

    if (!expert) return void res.status(404).json({ error: "전문가를 찾을 수 없습니다." });

    const [schedule] = await db.select().from(expertSchedulesTable)
      .where(and(
        eq(expertSchedulesTable.expertId, expertId),
        eq(expertSchedulesTable.date, dateKey),
      ));

    return void res.json({
      businessHoursJson: expert.businessHoursJson ?? null,
      schedulingInterval: expert.schedulingInterval ?? null,
      isHoliday: schedule?.isHoliday ?? false,
      availableSlots: schedule?.availableSlots ?? null,
    });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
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

router.post("/:expertId/favorite", requireUserAuth, async (req, res) => {
  try {
    const appUser = (req as any).appUser;
    if (!appUser) return void res.status(401).json({ error: "로그인이 필요합니다." });
    const userId = appUser.id;
    const expertId = Number(req.params.expertId);

    const [existing] = await db.select({ id: favoritesTable.id })
      .from(favoritesTable)
      .where(and(eq(favoritesTable.userId, userId), eq(favoritesTable.expertId, expertId)))
      .limit(1);

    if (existing) {
      await db.delete(favoritesTable).where(eq(favoritesTable.id, existing.id));
    } else {
      await db.insert(favoritesTable).values({ userId, expertId });
    }

    const [countRow] = await db.select({ count: sql<number>`count(*)::int` })
      .from(favoritesTable).where(eq(favoritesTable.expertId, expertId));

    res.json({ isFavorited: !existing, favoriteCount: Number(countRow?.count ?? 0) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
