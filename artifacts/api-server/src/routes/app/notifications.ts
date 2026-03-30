import { Router } from "express";
import { db } from "@workspace/db";
import { userNotificationsTable } from "@workspace/db/schema";
import { eq, sql, desc, and } from "drizzle-orm";
import { requireUserAuth } from "../../middleware/jwt";
import { addUserSseClient, removeUserSseClient } from "../../wsManager.js";
import jwt from "jsonwebtoken";
import type { JwtPayload } from "../../middleware/jwt.js";

const JWT_SECRET = process.env["JWT_SECRET"] ?? "suseonzip_jwt_dev_secret_2026";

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

router.get("/stream", (req, res) => {
  // Accept token via Authorization header OR ?token= query param (for EventSource on web)
  let userId: number | null = null;
  try {
    const headerToken = req.headers.authorization?.startsWith("Bearer ")
      ? req.headers.authorization.slice(7)
      : (req.query.token as string | undefined);
    if (!headerToken) {
      res.status(401).end();
      return;
    }
    const decoded = jwt.verify(headerToken, JWT_SECRET) as JwtPayload;
    if (decoded.role !== "user") {
      res.status(403).end();
      return;
    }
    userId = decoded.id;
  } catch {
    res.status(401).end();
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  addUserSseClient(userId!, res);
  res.write(`data: ${JSON.stringify({ type: "CONNECTED", userId })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(": heartbeat\n\n");
    } catch {
      clearInterval(heartbeat);
    }
  }, 30000);

  req.on("close", () => {
    clearInterval(heartbeat);
    removeUserSseClient(userId!, res);
  });
});

export default router;
