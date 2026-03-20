import { Router } from "express";
import { db } from "@workspace/db";
import { favoritesTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";
import { requireUserAuth } from "../../middleware/jwt";

const router = Router();

router.use(requireUserAuth);

router.get("/check/shop/:shopId", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const shopId = Number(req.params.shopId);
    const [fav] = await db
      .select({ id: favoritesTable.id })
      .from(favoritesTable)
      .where(and(eq(favoritesTable.userId, userId), eq(favoritesTable.shopId, shopId)));
    res.json({ isFavorite: !!fav, favoriteId: fav?.id ?? null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const { shopId, expertId } = req.body;

    if (!shopId && !expertId) {
      return void res.status(400).json({ error: "업장 또는 전문가 ID가 필요합니다." });
    }
    if (shopId && expertId) {
      return void res.status(400).json({ error: "업장과 전문가 중 하나만 선택해주세요." });
    }

    const conditions = [eq(favoritesTable.userId, userId)] as ReturnType<typeof eq>[];
    if (shopId) conditions.push(eq(favoritesTable.shopId, shopId));
    if (expertId) conditions.push(eq(favoritesTable.expertId, expertId));

    const [existing] = await db.select({ id: favoritesTable.id }).from(favoritesTable).where(and(...conditions));
    if (existing) {
      return void res.status(409).json({ error: "이미 찜한 항목입니다." });
    }

    const [favorite] = await db.insert(favoritesTable).values({
      userId,
      shopId: shopId ?? null,
      expertId: expertId ?? null,
    }).returning();

    res.status(201).json({
      ...favorite,
      createdAt: favorite.createdAt instanceof Date ? favorite.createdAt.toISOString() : favorite.createdAt,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.delete("/:favoriteId", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const favoriteId = Number(req.params.favoriteId);

    const [fav] = await db.select().from(favoritesTable)
      .where(and(eq(favoritesTable.id, favoriteId), eq(favoritesTable.userId, userId)));

    if (!fav) {
      return void res.status(404).json({ error: "찜 항목을 찾을 수 없습니다." });
    }

    await db.delete(favoritesTable).where(eq(favoritesTable.id, favoriteId));
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
