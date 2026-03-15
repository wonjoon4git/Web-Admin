import { Router } from "express";
import { db } from "@workspace/db";
import { reviewsTable, reservationsTable } from "@workspace/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { requireUserAuth } from "../../middleware/jwt";

const router = Router();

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
