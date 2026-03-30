import { Router } from "express";
import { db } from "@workspace/db";
import { noticesTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const rows = await db.select().from(noticesTable)
      .where(eq(noticesTable.isPublished, true))
      .orderBy(desc(noticesTable.createdAt));
    res.json({ notices: rows.map(r => ({
      ...r,
      createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
    })) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const [row] = await db.select().from(noticesTable)
      .where(eq(noticesTable.id, Number(req.params.id)));
    if (!row || !row.isPublished) return void res.status(404).json({ error: "공지를 찾을 수 없습니다." });
    return void res.json({ notice: { ...row, createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt } });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
