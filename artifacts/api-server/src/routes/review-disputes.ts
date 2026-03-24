import { Router } from "express";
import { db } from "@workspace/db";
import {
  reviewDisputesTable, reviewsTable, expertsTable, usersTable,
} from "@workspace/db/schema";
import { eq, desc, ilike, or, and, sql } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const page   = Number(req.query.page)  || 1;
    const limit  = Number(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const search = req.query.search as string | undefined;
    const status = req.query.status as string | undefined;

    const conditions: ReturnType<typeof eq>[] = [];
    if (status && ["PENDING", "REVIEWED", "RESOLVED"].includes(status)) {
      conditions.push(eq(reviewDisputesTable.status, status));
    }

    const rows = await db
      .select({
        id: reviewDisputesTable.id,
        title: reviewDisputesTable.title,
        content: reviewDisputesTable.content,
        photos: reviewDisputesTable.photos,
        status: reviewDisputesTable.status,
        createdAt: reviewDisputesTable.createdAt,
        reviewId: reviewDisputesTable.reviewId,
        expertId: reviewDisputesTable.expertId,
        reviewRating: reviewsTable.rating,
        reviewContent: reviewsTable.content,
        reviewCreatedAt: reviewsTable.createdAt,
        expertName: expertsTable.name,
        expertEmail: expertsTable.email,
        customerName: usersTable.name,
      })
      .from(reviewDisputesTable)
      .leftJoin(reviewsTable, eq(reviewDisputesTable.reviewId, reviewsTable.id))
      .leftJoin(expertsTable, eq(reviewDisputesTable.expertId, expertsTable.id))
      .leftJoin(usersTable, eq(reviewsTable.userId, usersTable.id))
      .where(
        conditions.length > 0
          ? and(...conditions)
          : undefined
      )
      .orderBy(desc(reviewDisputesTable.createdAt))
      .limit(limit)
      .offset(offset);

    const filteredRows = search
      ? rows.filter(r =>
          r.title?.toLowerCase().includes(search.toLowerCase()) ||
          r.expertName?.toLowerCase().includes(search.toLowerCase()) ||
          r.expertEmail?.toLowerCase().includes(search.toLowerCase())
        )
      : rows;

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(reviewDisputesTable)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    return void res.json({
      disputes: filteredRows.map(r => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        reviewCreatedAt: r.reviewCreatedAt ? r.reviewCreatedAt.toISOString() : null,
      })),
      total: Number(count),
      page,
      limit,
    });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/:id/status", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;
    if (!["PENDING", "REVIEWED", "RESOLVED"].includes(status)) {
      return void res.status(400).json({ error: "유효하지 않은 상태값입니다." });
    }
    const [updated] = await db
      .update(reviewDisputesTable)
      .set({ status, updatedAt: new Date() })
      .where(eq(reviewDisputesTable.id, id))
      .returning();
    if (!updated) return void res.status(404).json({ error: "검토요청을 찾을 수 없습니다." });
    return void res.json(updated);
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
