import { Router } from "express";
import { db } from "@workspace/db";
import { chatRoomsTable, messagesTable, expertsTable, shopsTable, reservationsTable, reviewsTable, usersTable, priceOffersTable } from "@workspace/db/schema";
import { eq, and, desc, asc, notExists, sql, inArray } from "drizzle-orm";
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

router.get("/unread-count", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const result = await db
      .select({ total: sql<number>`coalesce(sum(${chatRoomsTable.userUnreadCount}), 0)` })
      .from(chatRoomsTable)
      .where(eq(chatRoomsTable.userId, userId));
    return void res.json({ count: Number(result[0]?.total ?? 0) });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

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

    const rows = await db.select().from(messagesTable)
      .where(eq(messagesTable.roomId, roomId))
      .orderBy(desc(messagesTable.createdAt))
      .limit(limit);
    const messages = rows.reverse();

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
    const { content, msgType = "TEXT", metadata: reqMetadata } = req.body;

    if (msgType === "IMAGE") {
      if (!content) return void res.status(400).json({ error: "이미지 경로가 필요합니다." });
    } else if (msgType === "QUOTE_REQUEST") {
      if (!content?.trim()) return void res.status(400).json({ error: "내용을 입력해주세요." });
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
      metadata: reqMetadata ?? null,
    }).returning();

    const lastMsgPreview =
      msgType === "IMAGE" ? "[사진]" :
      msgType === "QUOTE_REQUEST" ? `[견적요청] ${(reqMetadata?.serviceTitle as string | undefined) ?? content.trim().slice(0, 20)}` :
      content.trim();

    await db.update(chatRoomsTable).set({
      lastMessage: lastMsgPreview,
      lastMessageAt: new Date(),
      expertUnreadCount: (room.expertUnreadCount ?? 0) + 1,
      updatedAt: new Date(),
    }).where(eq(chatRoomsTable.id, roomId));

    // 전문가 앱 실시간 알림 (이용자가 보낸 메시지일 때만)
    {
      const [userRow] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, userId));
      const userName = userRow?.name ?? "이용자";
      const preview = msgType === "IMAGE" ? "[사진]" : msgType === "QUOTE_REQUEST" ? "[견적요청]" : content.trim().slice(0, 30);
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
    await db.update(messagesTable)
      .set({ isRead: true })
      .where(and(eq(messagesTable.roomId, roomId), eq(messagesTable.senderType, "EXPERT")));
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

/* ─── 견적 상태 조회 (장바구니용) ─── */

router.get("/quotes", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const raw = req.query.serviceIds as string | undefined;
    if (!raw) return void res.json({ quotes: [] });

    const serviceIds = raw.split(",").map(Number).filter(n => Number.isFinite(n) && n > 0);
    if (serviceIds.length === 0) return void res.json({ quotes: [] });

    const offers = await db.select().from(priceOffersTable)
      .where(and(
        eq(priceOffersTable.userId, userId),
        sql`${priceOffersTable.serviceId} = ANY(ARRAY[${sql.join(serviceIds.map(id => sql`${id}`), sql`, `)}]::integer[])`,
      ))
      .orderBy(desc(priceOffersTable.createdAt));

    const latestByService: Record<number, typeof offers[number]> = {};
    for (const offer of offers) {
      if (offer.serviceId == null) continue;
      if (!latestByService[offer.serviceId]) {
        latestByService[offer.serviceId] = offer;
      }
    }

    // 모든 serviceId의 최근 QUOTE_REQUEST 메시지 조회 (chatRoomId + createdAt)
    type QRInfo = { roomId: number; createdAt: Date };
    const qrInfoMap: Record<number, QRInfo> = {};
    {
      const qrMsgs = await db.select({ roomId: messagesTable.roomId, metadata: messagesTable.metadata, createdAt: messagesTable.createdAt })
        .from(messagesTable)
        .innerJoin(chatRoomsTable, eq(chatRoomsTable.id, messagesTable.roomId))
        .where(and(
          eq(chatRoomsTable.userId, userId),
          eq(messagesTable.msgType, "QUOTE_REQUEST"),
          sql`(${messagesTable.metadata}->>'serviceId')::integer = ANY(ARRAY[${sql.join(serviceIds.map(id => sql`${id}`), sql`, `)}]::integer[])`,
        ))
        .orderBy(desc(messagesTable.createdAt));
      for (const m of qrMsgs) {
        const sid = (m.metadata as { serviceId?: number } | null)?.serviceId;
        if (sid != null && !qrInfoMap[sid]) qrInfoMap[sid] = { roomId: m.roomId, createdAt: m.createdAt };
      }
    }

    const quotes = serviceIds.map(sid => {
      const offer = latestByService[sid];
      const qrInfo = qrInfoMap[sid];

      // 오퍼가 없거나, 새 견적 요청이 오퍼보다 최신이면 → REQUESTED (새 요청)
      if (!offer || (qrInfo && qrInfo.createdAt > offer.createdAt)) {
        return { serviceId: sid, quoteState: "REQUESTED" as const, status: null, amount: null, chatRoomId: qrInfo?.roomId ?? null, offerId: null };
      }

      let quoteState: "REQUESTED" | "NEGOTIATING" | "ACCEPTED" | "EXPIRED";
      if (offer.status === "ACCEPTED") {
        quoteState = "ACCEPTED";
      } else if (offer.status === "REJECTED" || offer.status === "EXPIRED" || offer.status === "CANCELLED") {
        quoteState = "EXPIRED";
      } else if (offer.proposedBy === "EXPERT" || offer.proposedBy === "USER" || (offer.currentRound != null && offer.currentRound > 1)) {
        quoteState = "NEGOTIATING";
      } else {
        quoteState = "REQUESTED";
      }

      const amount = offer.status === "ACCEPTED"
        ? (offer.proposedBy === "USER" ? (offer.userAmount ?? offer.expertAmount) : offer.expertAmount)
        : null;
      return { serviceId: sid, quoteState, status: offer.status, amount, chatRoomId: offer.chatRoomId ?? qrInfo?.roomId ?? null, offerId: offer.id };
    });

    return void res.json({ quotes });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

/* ─── 금액 제안 수락/역제안 (고객측) ─── */

router.patch("/rooms/:roomId/offer/:offerId/accept", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const roomId = Number(req.params.roomId);
    const offerId = Number(req.params.offerId);

    const [room] = await db.select().from(chatRoomsTable)
      .where(and(eq(chatRoomsTable.id, roomId), eq(chatRoomsTable.userId, userId)));
    if (!room) return void res.status(404).json({ error: "채팅방을 찾을 수 없습니다." });

    const [offer] = await db.select().from(priceOffersTable)
      .where(and(eq(priceOffersTable.id, offerId), eq(priceOffersTable.chatRoomId, roomId), eq(priceOffersTable.userId, userId)));
    if (!offer) return void res.status(404).json({ error: "제안을 찾을 수 없습니다." });
    if (offer.status !== "PENDING" || offer.proposedBy !== "EXPERT") return void res.status(400).json({ error: "수락할 수 없는 상태입니다." });

    await db.update(priceOffersTable).set({ status: "ACCEPTED", updatedAt: new Date() })
      .where(eq(priceOffersTable.id, offerId));

    const finalAmount = offer.expertAmount;
    const acceptMeta = {
      offerId: offer.id,
      expertAmount: offer.expertAmount,
      userAmount: offer.userAmount,
      description: offer.description,
      status: "ACCEPTED",
      currentRound: offer.currentRound,
      maxRounds: offer.maxRounds,
      proposedBy: offer.proposedBy,
      serviceId: offer.serviceId ?? null,
    };
    await db.insert(messagesTable).values({
      roomId,
      senderId: userId,
      senderType: "USER",
      content: `금액 수락: ${finalAmount.toLocaleString()}원`,
      msgType: "PRICE_OFFER",
      metadata: acceptMeta,
    });

    await db.update(chatRoomsTable).set({
      lastMessage: `금액 협의 완료: ${finalAmount.toLocaleString()}원`,
      lastMessageAt: new Date(),
      expertUnreadCount: sql`${chatRoomsTable.expertUnreadCount} + 1`,
      updatedAt: new Date(),
    }).where(eq(chatRoomsTable.id, roomId));

    return void res.json({ ok: true, offer: { metadata: acceptMeta } });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/rooms/:roomId/offer/:offerId/counter", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const roomId = Number(req.params.roomId);
    const offerId = Number(req.params.offerId);
    const { amount } = req.body;
    if (!amount || amount <= 0) return void res.status(400).json({ error: "금액을 입력해주세요." });

    const [room] = await db.select().from(chatRoomsTable)
      .where(and(eq(chatRoomsTable.id, roomId), eq(chatRoomsTable.userId, userId)));
    if (!room) return void res.status(404).json({ error: "채팅방을 찾을 수 없습니다." });

    const [offer] = await db.select().from(priceOffersTable)
      .where(and(eq(priceOffersTable.id, offerId), eq(priceOffersTable.chatRoomId, roomId), eq(priceOffersTable.userId, userId)));
    if (!offer) return void res.status(404).json({ error: "제안을 찾을 수 없습니다." });
    if (offer.status !== "PENDING" || offer.proposedBy !== "EXPERT") return void res.status(400).json({ error: "역제안할 수 없는 상태입니다." });
    if (offer.currentRound >= offer.maxRounds) return void res.status(400).json({ error: "더 이상 역제안할 수 없습니다." });

    const nextRound = offer.currentRound + 1;
    await db.update(priceOffersTable).set({
      userAmount: amount,
      proposedBy: "USER",
      currentRound: nextRound,
      updatedAt: new Date(),
    }).where(eq(priceOffersTable.id, offerId));

    const counterMeta = {
      offerId: offer.id,
      expertAmount: offer.expertAmount,
      userAmount: amount,
      description: offer.description,
      status: "PENDING",
      currentRound: nextRound,
      maxRounds: offer.maxRounds,
      proposedBy: "USER",
      serviceId: offer.serviceId ?? null,
    };
    await db.insert(messagesTable).values({
      roomId,
      senderId: userId,
      senderType: "USER",
      content: `금액 역제안: ${amount.toLocaleString()}원`,
      msgType: "PRICE_OFFER",
      metadata: counterMeta,
    });

    await db.update(chatRoomsTable).set({
      lastMessage: `금액 역제안: ${amount.toLocaleString()}원`,
      lastMessageAt: new Date(),
      expertUnreadCount: sql`${chatRoomsTable.expertUnreadCount} + 1`,
      updatedAt: new Date(),
    }).where(eq(chatRoomsTable.id, roomId));

    return void res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/rooms/:roomId/offer/:offerId/reject", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const roomId = Number(req.params.roomId);
    const offerId = Number(req.params.offerId);

    const [room] = await db.select().from(chatRoomsTable)
      .where(and(eq(chatRoomsTable.id, roomId), eq(chatRoomsTable.userId, userId)));
    if (!room) return void res.status(404).json({ error: "채팅방을 찾을 수 없습니다." });

    const [offer] = await db.select().from(priceOffersTable)
      .where(and(eq(priceOffersTable.id, offerId), eq(priceOffersTable.chatRoomId, roomId), eq(priceOffersTable.userId, userId)));
    if (!offer) return void res.status(404).json({ error: "제안을 찾을 수 없습니다." });
    if (offer.status !== "PENDING") return void res.status(400).json({ error: "종료할 수 없는 상태입니다." });

    await db.update(priceOffersTable).set({ status: "REJECTED", updatedAt: new Date() })
      .where(eq(priceOffersTable.id, offerId));

    const expiredMeta = {
      offerId: offer.id,
      expertAmount: offer.expertAmount,
      userAmount: offer.userAmount,
      description: offer.description,
      status: "REJECTED",
      currentRound: offer.currentRound,
      maxRounds: offer.maxRounds,
      proposedBy: offer.proposedBy,
      serviceId: offer.serviceId ?? null,
    };
    await db.insert(messagesTable).values({
      roomId,
      senderId: userId,
      senderType: "USER",
      content: "견적이 거절되었습니다.",
      msgType: "PRICE_OFFER",
      metadata: expiredMeta,
    });

    await db.update(chatRoomsTable).set({
      lastMessage: "견적이 거절되었습니다.",
      lastMessageAt: new Date(),
      expertUnreadCount: sql`${chatRoomsTable.expertUnreadCount} + 1`,
      updatedAt: new Date(),
    }).where(eq(chatRoomsTable.id, roomId));

    return void res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

/* ─── 견적요청 취소 (장바구니 삭제 시) ─── */

router.patch("/rooms/:roomId/quote-cancel", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const roomId = Number(req.params.roomId);
    const { serviceId } = req.body as { serviceId?: number };

    if (!serviceId) return void res.status(400).json({ error: "serviceId가 필요합니다." });

    const [room] = await db.select().from(chatRoomsTable)
      .where(and(eq(chatRoomsTable.id, roomId), eq(chatRoomsTable.userId, userId)));
    if (!room) return void res.status(404).json({ error: "채팅방을 찾을 수 없습니다." });

    // QUOTE_REQUEST 메시지 중 해당 serviceId를 가진 것에 cancelled: true 추가
    const [qrMsg] = await db.select().from(messagesTable)
      .where(and(
        eq(messagesTable.roomId, roomId),
        eq(messagesTable.msgType, "QUOTE_REQUEST"),
        sql`(${messagesTable.metadata}->>'serviceId')::integer = ${serviceId}`,
      ))
      .orderBy(desc(messagesTable.createdAt))
      .limit(1);

    if (qrMsg) {
      const updatedMeta = { ...(qrMsg.metadata as Record<string, unknown> ?? {}), cancelled: true };
      await db.update(messagesTable)
        .set({ metadata: updatedMeta })
        .where(eq(messagesTable.id, qrMsg.id));
    }

    // PENDING 및 ACCEPTED 상태의 견적 제안 취소
    const existingOffers = await db.select({ status: priceOffersTable.status })
      .from(priceOffersTable)
      .where(and(
        eq(priceOffersTable.chatRoomId, roomId),
        eq(priceOffersTable.userId, userId),
        sql`${priceOffersTable.serviceId} = ${serviceId}`,
        sql`${priceOffersTable.status} IN ('PENDING', 'ACCEPTED')`,
      ));

    const hadAccepted = existingOffers.some(o => o.status === "ACCEPTED");

    await db.update(priceOffersTable)
      .set({ status: "CANCELLED", updatedAt: new Date() })
      .where(and(
        eq(priceOffersTable.chatRoomId, roomId),
        eq(priceOffersTable.userId, userId),
        sql`${priceOffersTable.serviceId} = ${serviceId}`,
        sql`${priceOffersTable.status} IN ('PENDING', 'ACCEPTED')`,
      ));

    const cancelMsg = hadAccepted
      ? "이용자가 견적 수락을 취소했습니다."
      : "이용자가 견적 요청을 취소했습니다.";

    // 취소 시스템 메시지 전송
    await db.insert(messagesTable).values({
      roomId,
      senderId: userId,
      senderType: "SYSTEM",
      content: cancelMsg,
      msgType: "SYSTEM",
      metadata: null,
    });

    await db.update(chatRoomsTable).set({
      lastMessage: cancelMsg,
      lastMessageAt: new Date(),
      expertUnreadCount: sql`${chatRoomsTable.expertUnreadCount} + 1`,
      updatedAt: new Date(),
    }).where(eq(chatRoomsTable.id, roomId));

    // 전문가 알림
    createNotification({
      expertId: room.expertId,
      type: "NEW_MESSAGE",
      title: "견적 취소",
      body: cancelMsg,
      relatedId: roomId,
    }).catch(console.error);

    return void res.json({ ok: true, messageId: qrMsg?.id ?? null });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

export default router;

