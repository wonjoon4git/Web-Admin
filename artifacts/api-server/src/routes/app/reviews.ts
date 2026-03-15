import { Router } from "express";
import { db } from "@workspace/db";
import { reviewsTable, reservationsTable, shopsTable, usersTable } from "@workspace/db/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import { requireUserAuth } from "../../middleware/jwt";

const router = Router();

router.get("/recent", async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 10, 50);
    const category = req.query.category as string | undefined;

    const conditions: ReturnType<typeof eq>[] = [];
    if (category) {
      conditions.push(sql`${shopsTable.categories} @> ARRAY[${category}]::text[]` as any);
    }

    const baseQuery = db
      .select({
        id: reviewsTable.id,
        rating: reviewsTable.rating,
        content: reviewsTable.content,
        createdAt: reviewsTable.createdAt,
        userId: reviewsTable.userId,
        shopId: reviewsTable.shopId,
        shopName: shopsTable.name,
        shopCategories: shopsTable.categories,
      })
      .from(reviewsTable)
      .innerJoin(shopsTable, eq(reviewsTable.shopId, shopsTable.id));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const reviews = whereClause
      ? await baseQuery.where(whereClause).orderBy(desc(reviewsTable.createdAt)).limit(limit)
      : await baseQuery.orderBy(desc(reviewsTable.createdAt)).limit(limit);

    const userIds = reviews.map(r => r.userId).filter(Boolean) as number[];
    let userNames: Record<number, string> = {};
    if (userIds.length > 0) {
      const users = await db.select({ id: usersTable.id, name: usersTable.name })
        .from(usersTable)
        .where(sql`${usersTable.id} IN (${sql.join(userIds.map(id => sql`${id}`), sql`, `)})`);
      userNames = Object.fromEntries(users.map(u => [u.id, u.name]));
    }

    res.json({
      reviews: reviews.map(r => ({
        id: r.id,
        rating: r.rating,
        content: r.content,
        userName: r.userId ? (userNames[r.userId] ?? "익명") : "익명",
        shopName: r.shopName,
        shopCategories: r.shopCategories,
        createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/", requireUserAuth, async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const { reservationId, rating, content } = req.body;

    if (!reservationId || !rating) {
      return res.status(400).json({ error: "예약 ID와 별점은 필수입니다." });
    }

    if (rating < 1 || rating > 5) {
      return res.status(400).json({ error: "별점은 1~5 범위여야 합니다." });
    }

    const [reservation] = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.id, reservationId), eq(reservationsTable.customerId, userId)));

    if (!reservation) {
      return res.status(404).json({ error: "예약을 찾을 수 없습니다." });
    }

    if (reservation.status !== "COMPLETED") {
      return res.status(400).json({ error: "완료된 예약에만 리뷰를 작성할 수 있습니다." });
    }

    const [existingReview] = await db.select({ id: reviewsTable.id }).from(reviewsTable)
      .where(and(eq(reviewsTable.reservationId, reservationId), eq(reviewsTable.userId, userId)));
    if (existingReview) {
      return res.status(409).json({ error: "이미 리뷰를 작성한 예약입니다." });
    }

    const [review] = await db.insert(reviewsTable).values({
      userId,
      shopId: reservation.shopId,
      expertId: reservation.expertId,
      reservationId,
      rating,
      content: content ?? null,
    }).returning();

    res.status(201).json({
      ...review,
      createdAt: review.createdAt instanceof Date ? review.createdAt.toISOString() : review.createdAt,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
