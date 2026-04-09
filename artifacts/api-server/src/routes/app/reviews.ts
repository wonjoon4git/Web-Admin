import { Router } from "express";
import { db } from "@workspace/db";
import { reviewsTable, reservationsTable, expertServicesTable, shopsTable, usersTable } from "@workspace/db/schema";
import { eq, and, desc, sql, SQL } from "drizzle-orm";
import { requireUserAuth } from "../../middleware/jwt";
import { createNotification } from "../../notificationHelper";
import { maskName } from "../../lib/maskName";

const router = Router();

router.get("/recent", async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 10, 50);
    const category = req.query.category as string | undefined;

    const conditions: SQL[] = [
      eq(shopsTable.isPublic, true),
      sql`${reviewsTable.id} NOT IN (SELECT review_id FROM review_disputes WHERE status = 'HIDDEN')`,
    ];
    if (category) {
      conditions.push(
        sql`EXISTS (
          SELECT 1 FROM ${reservationsTable} res
          JOIN ${expertServicesTable} es
            ON es.expert_id = res.expert_id AND es.title = res.service_title
          WHERE res.id = ${reviewsTable.reservationId}
            AND es.category = ${category}
        )`
      );
    }

    const reviews = await db
      .select({
        id: reviewsTable.id,
        rating: reviewsTable.rating,
        content: reviewsTable.content,
        photos: reviewsTable.photos,
        paidAmount: reviewsTable.paidAmount,
        createdAt: reviewsTable.createdAt,
        userId: reviewsTable.userId,
        shopId: reviewsTable.shopId,
        shopName: shopsTable.name,
        shopCategories: shopsTable.categories,
        expertId: reviewsTable.expertId,
      })
      .from(reviewsTable)
      .innerJoin(shopsTable, eq(reviewsTable.shopId, shopsTable.id))
      .where(and(...conditions))
      .orderBy(desc(reviewsTable.createdAt))
      .limit(limit);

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
        photos: r.photos ?? [],
        paidAmount: r.paidAmount ?? null,
        userName: maskName(r.userId ? (userNames[r.userId] ?? null) : null),
        shopName: r.shopName,
        shopCategories: r.shopCategories,
        createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
        expertId: r.expertId,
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
    const { reservationId, rating, content, photos, paidAmount } = req.body;

    if (!reservationId || !rating) {
      return void res.status(400).json({ error: "예약 ID와 별점은 필수입니다." });
    }

    if (rating < 1 || rating > 5) {
      return void res.status(400).json({ error: "별점은 1~5 범위여야 합니다." });
    }

    const photosArray: string[] = Array.isArray(photos)
      ? photos.filter((p): p is string => typeof p === "string")
      : [];

    const [reservation] = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.id, reservationId), eq(reservationsTable.customerId, userId)));

    if (!reservation) {
      return void res.status(404).json({ error: "예약을 찾을 수 없습니다." });
    }

    if (reservation.status !== "COMPLETED" && reservation.repairStep !== "수선완료") {
      return void res.status(400).json({ error: "완료된 예약에만 리뷰를 작성할 수 있습니다." });
    }

    const [existingReview] = await db.select({ id: reviewsTable.id }).from(reviewsTable)
      .where(and(eq(reviewsTable.reservationId, reservationId), eq(reviewsTable.userId, userId)));
    if (existingReview) {
      return void res.status(409).json({ error: "이미 리뷰를 작성한 예약입니다." });
    }

    const [review] = await db.insert(reviewsTable).values({
      userId,
      shopId: reservation.shopId,
      expertId: reservation.expertId,
      reservationId,
      rating,
      content: content ?? null,
      photos: photosArray.length > 0 ? photosArray : null,
      paidAmount: typeof paidAmount === "number" && paidAmount > 0 ? paidAmount : null,
    }).returning();

    // 전문가 앱 실시간 알림
    if (reservation.expertId) {
      const [userRow] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, userId));
      const userName = userRow?.name ?? "이용자";
      const stars = "★".repeat(rating) + "☆".repeat(5 - rating);
      createNotification({
        expertId: reservation.expertId,
        type: "NEW_REVIEW",
        title: "새 리뷰가 작성됐어요",
        body: `${userName}님 ${stars}${content ? ` · ${content.slice(0, 20)}` : ""}`,
        relatedId: review.id,
      }).catch(console.error);
    }

    res.status(201).json({
      ...review,
      photos: review.photos ?? [],
      createdAt: review.createdAt instanceof Date ? review.createdAt.toISOString() : review.createdAt,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
