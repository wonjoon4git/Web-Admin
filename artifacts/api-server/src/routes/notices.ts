import { Router } from "express";
import { db } from "@workspace/db";
import { noticesTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";

const router = Router();

router.get("/", async (_req, res) => {
  try {
    const rows = await db.select().from(noticesTable).orderBy(desc(noticesTable.createdAt));
    return void res.json({ notices: rows.map(r => ({
      ...r,
      createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
    })) });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { title, content, isPublished } = req.body as { title?: string; content?: string; isPublished?: boolean };
    if (!title || typeof title !== "string" || !title.trim()) {
      return void res.status(400).json({ error: "제목을 입력하세요." });
    }
    if (!content || typeof content !== "string" || !content.trim()) {
      return void res.status(400).json({ error: "내용을 입력하세요." });
    }
    const [row] = await db.insert(noticesTable).values({
      title: title.trim(),
      content: content.trim(),
      isPublished: typeof isPublished === "boolean" ? isPublished : true,
    }).returning();
    return void res.status(201).json({ notice: { ...row, createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt } });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return void res.status(400).json({ error: "잘못된 ID" });

    const { title, content, isPublished } = req.body as { title?: string; content?: string; isPublished?: boolean };
    const updates: Partial<typeof noticesTable.$inferInsert> = {};
    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim()) return void res.status(400).json({ error: "제목을 입력하세요." });
      updates.title = title.trim();
    }
    if (content !== undefined) {
      if (typeof content !== "string" || !content.trim()) return void res.status(400).json({ error: "내용을 입력하세요." });
      updates.content = content.trim();
    }
    if (typeof isPublished === "boolean") {
      updates.isPublished = isPublished;
    }
    if (Object.keys(updates).length === 0) return void res.status(400).json({ error: "변경할 필드가 없습니다." });

    const [row] = await db.update(noticesTable).set({ ...updates, updatedAt: new Date() }).where(eq(noticesTable.id, id)).returning();
    if (!row) return void res.status(404).json({ error: "공지를 찾을 수 없습니다." });
    return void res.json({ notice: { ...row, createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt } });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return void res.status(400).json({ error: "잘못된 ID" });
    const [row] = await db.delete(noticesTable).where(eq(noticesTable.id, id)).returning();
    if (!row) return void res.status(404).json({ error: "공지를 찾을 수 없습니다." });
    return void res.json({ success: true });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
