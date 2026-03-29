import { Router } from "express";
import { db } from "@workspace/db";
import { chatRoomsTable, userNotificationsTable } from "@workspace/db/schema";
import { eq, sql, desc, and } from "drizzle-orm";
import { requireUserAuth } from "../../middleware/jwt";

const router = Router();

router.get("/unread-count", requireUserAuth, async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const [row] = await db
      .select({ total: sql<number>`count(*)` })
      .from(userNotificationsTable)
      .where(and(eq(userNotificationsTable.userId, userId), eq(userNotificationsTable.isRead, false)));
    return void res.json({ count: Number(row?.total ?? 0) });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/mark-read", requireUserAuth, async (req, res) => {
  try {
    const userId = req.appUser!.id;
    await db
      .update(chatRoomsTable)
      .set({ userUnreadCount: 0 })
      .where(eq(chatRoomsTable.userId, userId));
    return void res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/list", requireUserAuth, async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    const offset = Number(req.query.offset) || 0;

    const items = await db
      .select()
      .from(userNotificationsTable)
      .where(eq(userNotificationsTable.userId, userId))
      .orderBy(desc(userNotificationsTable.createdAt))
      .limit(limit)
      .offset(offset);

    return void res.json({
      notifications: items.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        body: n.body,
        relatedId: n.relatedId,
        isRead: n.isRead,
        createdAt: n.createdAt instanceof Date ? n.createdAt.toISOString() : n.createdAt,
      })),
    });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/read-all", requireUserAuth, async (req, res) => {
  try {
    const userId = req.appUser!.id;
    await db
      .update(userNotificationsTable)
      .set({ isRead: true })
      .where(eq(userNotificationsTable.userId, userId));
    return void res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/:id/read", requireUserAuth, async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const id = Number(req.params.id);
    const [updated] = await db
      .update(userNotificationsTable)
      .set({ isRead: true })
      .where(sql`${userNotificationsTable.id} = ${id} AND ${userNotificationsTable.userId} = ${userId}`)
      .returning();
    if (!updated) return void res.status(404).json({ error: "알림을 찾을 수 없습니다." });
    return void res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.delete("/:id", requireUserAuth, async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const id = Number(req.params.id);
    await db
      .delete(userNotificationsTable)
      .where(sql`${userNotificationsTable.id} = ${id} AND ${userNotificationsTable.userId} = ${userId}`);
    return void res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
