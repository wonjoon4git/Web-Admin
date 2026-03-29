import { Router } from "express";
import { db } from "@workspace/db";
import {
  expertServicesTable,
  expertsTable,
  shopsTable,
  reviewsTable,
} from "@workspace/db/schema";
import { eq, and, sql } from "drizzle-orm";

const router = Router();

router.get("/:serviceId", async (req, res) => {
  try {
    const serviceId = Number(req.params.serviceId);
    if (!serviceId) return void res.status(400).json({ error: "잘못된 요청" });

    const [service] = await db
      .select()
      .from(expertServicesTable)
      .where(
        and(
          eq(expertServicesTable.id, serviceId),
          eq(expertServicesTable.isActive, true),
        )
      );

    if (!service) return void res.status(404).json({ error: "서비스를 찾을 수 없습니다." });

    const [expert] = await db
      .select({
        id: expertsTable.id,
        name: expertsTable.name,
        profileImageUrl: expertsTable.profileImageUrl,
        shopId: expertsTable.shopId,
      })
      .from(expertsTable)
      .where(eq(expertsTable.id, service.expertId));

    const shop = expert?.shopId
      ? await db
          .select({ id: shopsTable.id, name: shopsTable.name })
          .from(shopsTable)
          .where(eq(shopsTable.id, expert.shopId))
          .then((r) => r[0] ?? null)
      : null;

    const reviewStats = await db
      .select({
        count: sql<number>`COUNT(*)::int`,
        avg: sql<number>`ROUND(AVG(${reviewsTable.rating})::numeric, 1)`,
      })
      .from(reviewsTable)
      .where(eq(reviewsTable.expertId, service.expertId))
      .then((r) => r[0] ?? { count: 0, avg: null });

    const options: { title: string; price: number; description: string }[] =
      Array.isArray(service.options)
        ? (service.options as any[]).map((o: any) => ({
            title: o.title ?? "추가 옵션",
            price: Number(o.price ?? 0),
            description: o.description ?? "",
          }))
        : [];

    res.json({
      id: service.id,
      expertId: service.expertId,
      category: service.category,
      title: service.title,
      description: service.description,
      priceMin: service.priceMin,
      priceMax: service.priceMax,
      priceType: service.priceType ?? "FIXED",
      imageUrl: service.imageUrl,
      estimatedDuration: service.estimatedDuration,
      options,
      expert: expert
        ? {
            id: expert.id,
            name: expert.name,
            profileImageUrl: expert.profileImageUrl,
          }
        : null,
      shop: shop ? { id: shop.id, name: shop.name } : null,
      reviewCount: Number(reviewStats.count),
      avgRating: reviewStats.avg ? Number(reviewStats.avg) : null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
