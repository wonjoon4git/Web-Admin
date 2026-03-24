import { Router } from "express";
import { db } from "@workspace/db";
import { chatRoomsTable, messagesTable, expertsTable, shopsTable, reservationsTable, reviewsTable, usersTable } from "@workspace/db/schema";
import { eq, and, desc, asc, notExists } from "drizzle-orm";
import { requireUserAuth } from "../../middleware/jwt";
import { createNotification } from "../../notificationHelper";

const router = Router();

router.use(requireUserAuth);

function fmtRoom(r: Record<string, unknown>) {
  return {
    ...r,
    lastMessageAt: r.lastMessageAt instanceof Date ? r.lastMessageAt.toISOString() : r.lastMessageAt,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
    updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : r.updatedAt,
  };
}

function fmtMsg(m: Record<string, unknown>) {
  return {
    ...m,
    createdAt: m.createdAt instanceof Date ? m.createdAt.toISOString() : m.createdAt,
  };
}

router.get("/rooms", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const rooms = await db.select().from(chatRoomsTable)
      .where(eq(chatRoomsTable.userId, userId))
      .orderBy(desc(chatRoomsTable.lastMessageAt));

    const expertIds = rooms.map(r => r.expertId).filter(Boolean);
    let expertPhotoMap: Record<number, string | null> = {};
    if (expertIds.length > 0) {
      const experts = await db.select({ id: expertsTable.id, profileImageUrl: expertsTable.profileImageUrl })
        .from(expertsTable)
        .where(eq(expertsTable.id, expertIds[0]));
      for (const e of experts) expertPhotoMap[e.id] = e.profileImageUrl ?? null;
    }

    res.json({
      chatRooms: rooms.map(r => ({
        ...fmtRoom(r as Record<string, unknown>),
        expertProfileImageUrl: expertPhotoMap[r.expertId] ?? null,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/rooms", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const { expertId } = req.body;
    if (!expertId) return void res.status(400).json({ error: "expertId 필요" });

    const [existing] = await db.select().from(chatRoomsTable)
      .where(and(eq(chatRoomsTable.userId, userId), eq(chatRoomsTable.expertId, expertId)));
    if (existing) return void res.json(fmtRoom(existing as Record<string, unknown>));

    const [expert] = await db.select({ name: expertsTable.name, shopId: expertsTable.shopId })
      .from(expertsTable).where(eq(expertsTable.id, expertId));
    if (!expert) return void res.status(404).json({ error: "전문가를 찾을 수 없습니다." });

    let shopName: string | null = null;
    if (expert.shopId) {
      const [shop] = await db.select({ name: shopsTable.name }).from(shopsTable).where(eq(shopsTable.id, expert.shopId));
      shopName = shop?.name ?? null;
    }

    const [room] = await db.insert(chatRoomsTable).values({
      userId,
      expertId,
      expertName: expert.name,
      shopId: expert.shopId ?? null,
      shopName,
    }).returning();

    res.status(201).json(fmtRoom(room as Record<string, unknown>));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/rooms/:roomId/messages", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const roomId = Number(req.params.roomId);
    const limit = Number(req.query.limit) || 50;

    const [room] = await db.select().from(chatRoomsTable)
      .where(and(eq(chatRoomsTable.id, roomId), eq(chatRoomsTable.userId, userId)));
    if (!room) return void res.status(404).json({ error: "채팅방을 찾을 수 없습니다." });

    const messages = await db.select().from(messagesTable)
      .where(eq(messagesTable.roomId, roomId))
      .orderBy(asc(messagesTable.createdAt))
      .limit(limit);

    // 읽음 처리는 명시적 PATCH /read 엔드포인트에서만 수행

    // 리뷰 미작성 COMPLETED 예약 확인
    const [pendingReviewRes] = await db
      .select({ id: reservationsTable.id })
      .from(reservationsTable)
      .where(and(
        eq(reservationsTable.customerId, userId),
        eq(reservationsTable.expertId, room.expertId),
        eq(reservationsTable.status, "COMPLETED"),
        notExists(
          db.select({ r: reviewsTable.id }).from(reviewsTable)
            .where(eq(reviewsTable.reservationId, reservationsTable.id))
        )
      ))
      .limit(1);

    res.json({
      room: fmtRoom(room as Record<string, unknown>),
      messages: messages.map(m => fmtMsg(m as Record<string, unknown>)),
      pendingReview: pendingReviewRes ? { reservationId: pendingReviewRes.id } : null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/rooms/:roomId/messages", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const roomId = Number(req.params.roomId);
    const { content, msgType = "TEXT" } = req.body;

    if (msgType === "IMAGE") {
      if (!content) return void res.status(400).json({ error: "이미지 경로가 필요합니다." });
    } else {
      if (!content?.trim()) return void res.status(400).json({ error: "내용을 입력해주세요." });
    }

    const [room] = await db.select().from(chatRoomsTable)
      .where(and(eq(chatRoomsTable.id, roomId), eq(chatRoomsTable.userId, userId)));
    if (!room) return void res.status(404).json({ error: "채팅방을 찾을 수 없습니다." });

    const [message] = await db.insert(messagesTable).values({
      roomId,
      senderId: userId,
      senderType: "USER",
      content: msgType === "IMAGE" ? content : content.trim(),
      msgType,
    }).returning();

    await db.update(chatRoomsTable).set({
      lastMessage: msgType === "IMAGE" ? "[사진]" : content.trim(),
      lastMessageAt: new Date(),
      expertUnreadCount: (room.expertUnreadCount ?? 0) + 1,
      updatedAt: new Date(),
    }).where(eq(chatRoomsTable.id, roomId));

    // 전문가 앱 실시간 알림 (이용자가 보낸 메시지일 때만)
    {
      const [userRow] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, userId));
      const userName = userRow?.name ?? "이용자";
      const preview = msgType === "IMAGE" ? "[사진]" : content.trim().slice(0, 30);
      createNotification({
        expertId: room.expertId,
        type: "NEW_MESSAGE",
        title: `${userName}`,
        body: preview,
        relatedId: roomId,
      }).catch(console.error);
    }

    res.status(201).json(fmtMsg(message as Record<string, unknown>));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/rooms/:roomId/read", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const roomId = Number(req.params.roomId);
    const [room] = await db.select().from(chatRoomsTable)
      .where(and(eq(chatRoomsTable.id, roomId), eq(chatRoomsTable.userId, userId)));
    if (!room) return void res.status(404).json({ error: "채팅방을 찾을 수 없습니다." });
    await db.update(chatRoomsTable).set({ userUnreadCount: 0 }).where(eq(chatRoomsTable.id, roomId));
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
