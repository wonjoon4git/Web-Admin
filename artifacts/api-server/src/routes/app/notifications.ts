import { Router } from "express";
import { db } from "@workspace/db";
import { chatRoomsTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";
import { requireUserAuth } from "../../middleware/jwt";

const router = Router();

router.get("/unread-count", requireUserAuth, async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const [row] = await db
      .select({ total: sql<number>`coalesce(sum(${chatRoomsTable.userUnreadCount}), 0)` })
      .from(chatRoomsTable)
      .where(eq(chatRoomsTable.userId, userId));
    res.json({ count: Number(row?.total ?? 0) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/mark-read", requireUserAuth, async (req, res) => {
  try {
    const userId = req.appUser!.id;
    await db
      .update(chatRoomsTable)
      .set({ userUnreadCount: 0 })
      .where(eq(chatRoomsTable.userId, userId));
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
