import { Router } from "express";
import { db } from "@workspace/db";
import { reservationsTable, usersTable, expertsTable, shopsTable, chatRoomsTable, messagesTable, priceOffersTable, paymentRequestsTable } from "@workspace/db/schema";
import { eq, and, sql, desc } from "drizzle-orm";
import { requireUserAuth } from "../../middleware/jwt";
import { createNotification } from "../../notificationHelper";

function fmtScheduledAt(d: Date): string {
  const days = ["일", "월", "화", "수", "목", "금", "토"];
  const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  const month = kst.getUTCMonth() + 1;
  const day = kst.getUTCDate();
  const dayName = days[kst.getUTCDay()];
  const hours = kst.getUTCHours();
  const minutes = kst.getUTCMinutes();
  const ampm = hours < 12 ? "오전" : "오후";
  const h = hours % 12 || 12;
  const minStr = minutes > 0 ? ` ${minutes}분` : "";
  return `${month}월 ${day}일(${dayName}) ${ampm} ${h}시${minStr}`;
}

const router = Router();

router.post("/", requireUserAuth, async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const { expertId, shopId, serviceTitle, serviceItems, scheduledAt, note, photos, totalPrice, offerId } = req.body;

    if (!expertId || !serviceTitle || !scheduledAt) {
      return void res.status(400).json({ error: "전문가, 서비스, 예약 날짜는 필수입니다." });
    }

    const [user] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, userId));
    if (!user) return void res.status(404).json({ error: "이용자를 찾을 수 없습니다." });

    const [expert] = await db.select({ name: expertsTable.name, shopId: expertsTable.shopId, approvalStatus: expertsTable.approvalStatus })
      .from(expertsTable).where(eq(expertsTable.id, expertId));
    if (!expert) {
      return void res.status(400).json({ error: "존재하지 않는 전문가입니다." });
    }
    if (expert.approvalStatus !== "APPROVED") {
      return void res.status(400).json({ error: "승인된 전문가만 예약할 수 있습니다." });
    }

    const scheduledDate = new Date(scheduledAt);
    if (isNaN(scheduledDate.getTime())) {
      return void res.status(400).json({ error: "유효하지 않은 날짜입니다." });
    }

    let shopName: string | null = null;
    const resolvedShopId = shopId ?? expert.shopId ?? null;
    if (resolvedShopId) {
      const [shop] = await db.select({ name: shopsTable.name }).from(shopsTable).where(eq(shopsTable.id, resolvedShopId));
      shopName = shop?.name ?? null;
    }

    let resolvedTotalPrice: number | null = (totalPrice && Number.isFinite(Number(totalPrice))) ? Number(totalPrice) : null;

    if (offerId && Number.isFinite(Number(offerId))) {
      const [acceptedOffer] = await db.select({ expertAmount: priceOffersTable.expertAmount, status: priceOffersTable.status })
        .from(priceOffersTable)
        .where(and(
          eq(priceOffersTable.id, Number(offerId)),
          eq(priceOffersTable.userId, userId),
          eq(priceOffersTable.expertId, expertId),
          eq(priceOffersTable.status, "ACCEPTED"),
        ));
      if (acceptedOffer?.expertAmount != null && resolvedTotalPrice === null) {
        resolvedTotalPrice = acceptedOffer.expertAmount;
      }
    }

    const [reservation] = await db.insert(reservationsTable).values({
      customerId: userId,
      customerName: user.name,
      expertId,
      expertName: expert?.name ?? null,
      shopId: resolvedShopId,
      shopName,
      serviceTitle,
      serviceItems: Array.isArray(serviceItems) ? serviceItems : null,
      status: "PENDING",
      scheduledAt: scheduledDate,
      adminMemo: note ?? null,
      totalPrice: resolvedTotalPrice,
    }).returning();

    // 채팅방 자동 생성 + 예약 신청 알림 메시지
    try {
      const [existingRoom] = await db.select().from(chatRoomsTable)
        .where(and(eq(chatRoomsTable.userId, userId), eq(chatRoomsTable.expertId, expertId)));

      let chatRoom = existingRoom;
      const notifContent = `[알림] 방문 예약 신청이 완료되었습니다.\n일정 : ${fmtScheduledAt(scheduledDate)}`;

      if (!chatRoom) {
        const [newRoom] = await db.insert(chatRoomsTable).values({
          userId,
          expertId,
          expertName: expert.name ?? null,
          shopId: resolvedShopId,
          shopName,
          lastMessage: notifContent,
          lastMessageAt: new Date(),
        }).returning();
        chatRoom = newRoom;
      }

      await db.insert(messagesTable).values({
        roomId: chatRoom.id,
        senderId: null,
        senderType: "SYSTEM",
        content: notifContent,
        msgType: "NOTIFICATION",
        metadata: { reservationId: reservation.id, actionLabel: "예약 상세보기" },
      });

      await db.update(chatRoomsTable).set({
        lastMessage: notifContent,
        lastMessageAt: new Date(),
        userUnreadCount: sql`${chatRoomsTable.userUnreadCount} + 1`,
        expertUnreadCount: sql`${chatRoomsTable.expertUnreadCount} + 1`,
        updatedAt: new Date(),
      }).where(eq(chatRoomsTable.id, chatRoom.id));
    } catch (chatErr) {
      console.error("채팅 알림 생성 실패:", chatErr);
    }

    // 전문가 앱 실시간 알림
    if (reservation.expertId) {
      createNotification({
        expertId: reservation.expertId,
        type: "NEW_RESERVATION",
        title: "새 예약 요청",
        body: `${user.name}님이 ${serviceTitle} 예약을 요청했습니다.`,
        relatedId: reservation.id,
      }).catch(console.error);
    }

    res.status(201).json(fmtRes(reservation));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/:reservationId", requireUserAuth, async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const reservationId = Number(req.params.reservationId);

    const [reservation] = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.id, reservationId), eq(reservationsTable.customerId, userId)));
    if (!reservation) return void res.status(404).json({ error: "예약을 찾을 수 없습니다." });

    let expertProfileImageUrl: string | null = null;
    let expertPhone: string | null = null;
    let shopAddress: string | null = null;
    let shopPhone: string | null = null;

    if (reservation.expertId) {
      const [expert] = await db.select({ profileImageUrl: expertsTable.profileImageUrl, phone: expertsTable.phone })
        .from(expertsTable).where(eq(expertsTable.id, reservation.expertId));
      expertProfileImageUrl = expert?.profileImageUrl ?? null;
      expertPhone = expert?.phone ?? null;
    }
    if (reservation.shopId) {
      const [shop] = await db.select({ address: shopsTable.address, phone: shopsTable.phone })
        .from(shopsTable).where(eq(shopsTable.id, reservation.shopId));
      shopAddress = shop?.address ?? null;
      shopPhone = shop?.phone ?? null;
    }

    const [customer] = await db.select({ name: usersTable.name, phone: usersTable.phone })
      .from(usersTable).where(eq(usersTable.id, userId));

    const paymentRows = await db.select().from(paymentRequestsTable)
      .where(eq(paymentRequestsTable.reservationId, reservationId))
      .orderBy(desc(paymentRequestsTable.id))
      .limit(1);
    const latestPayment = paymentRows[0] ?? null;
    const activePayment = latestPayment && latestPayment.status !== "CANCELLED" && latestPayment.status !== "REFUNDED"
      ? latestPayment : null;

    res.json({
      reservation: {
        ...fmtRes(reservation),
        expertProfileImageUrl,
        expertPhone,
        shopAddress,
        shopPhone,
        customerPhone: customer?.phone ?? null,
        paymentRequest: activePayment ? fmtPayment(activePayment) : null,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

/* 결제 준비: tossOrderId 발급 후 반환 */
router.post("/:reservationId/payment/prepare", requireUserAuth, async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const reservationId = Number(req.params.reservationId);

    const [reservation] = await db.select().from(reservationsTable)
      .where(eq(reservationsTable.id, reservationId));
    if (!reservation) return void res.status(404).json({ error: "예약을 찾을 수 없습니다." });
    if (reservation.customerId !== userId) {
      return void res.status(403).json({ error: "해당 예약에 접근 권한이 없습니다." });
    }

    const paymentRows = await db.select().from(paymentRequestsTable)
      .where(eq(paymentRequestsTable.reservationId, reservationId))
      .orderBy(desc(paymentRequestsTable.id))
      .limit(1);
    const payment = paymentRows[0];
    if (!payment) return void res.status(404).json({ error: "결제 요청이 없습니다." });
    if (payment.status !== "PENDING") {
      return void res.status(409).json({ error: "결제 대기 상태의 요청만 결제할 수 있습니다." });
    }

    // 이미 tossOrderId가 있으면 재사용
    let tossOrderId = payment.tossOrderId;
    if (!tossOrderId) {
      tossOrderId = `order-${reservationId}-${Date.now()}`;
      await db.update(paymentRequestsTable)
        .set({ tossOrderId })
        .where(eq(paymentRequestsTable.id, payment.id));
    }

    const clientKey = process.env.EXPO_PUBLIC_TOSS_CLIENT_KEY ?? "";
    const orderName = reservation.serviceTitle ?? "수선 서비스";

    return void res.json({
      tossOrderId,
      amount: payment.totalAmount,
      orderName,
      clientKey,
    });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/:reservationId/payment/pay", requireUserAuth, async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const reservationId = Number(req.params.reservationId);

    const [reservation] = await db.select().from(reservationsTable)
      .where(eq(reservationsTable.id, reservationId));
    if (!reservation) return void res.status(404).json({ error: "예약을 찾을 수 없습니다." });
    if (reservation.customerId !== userId) {
      return void res.status(403).json({ error: "해당 예약에 접근 권한이 없습니다." });
    }

    const paymentRows = await db.select().from(paymentRequestsTable)
      .where(eq(paymentRequestsTable.reservationId, reservationId))
      .orderBy(desc(paymentRequestsTable.id))
      .limit(1);
    const payment = paymentRows[0];
    if (!payment) return void res.status(404).json({ error: "결제 요청이 없습니다." });
    if (payment.status !== "PENDING") {
      return void res.status(409).json({ error: "결제 대기 상태의 요청만 결제할 수 있습니다." });
    }

    const [paid] = await db.update(paymentRequestsTable)
      .set({ status: "PAID", paidAt: new Date() })
      .where(eq(paymentRequestsTable.id, payment.id))
      .returning();

    // 전문가 알림 (결제 완료)
    if (reservation.expertId) {
      createNotification({
        expertId: reservation.expertId,
        type: "PAYMENT_COMPLETED",
        title: "결제가 완료되었습니다",
        body: `${reservation.customerName}님이 결제를 완료했습니다. (${paid.totalAmount.toLocaleString()}원)`,
        relatedId: reservationId,
      }).catch(console.error);
    }

    return void res.json({ paymentRequest: fmtPayment(paid) });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/:reservationId/cancel", requireUserAuth, async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const reservationId = Number(req.params.reservationId);

    const [reservation] = await db.select().from(reservationsTable)
      .where(eq(reservationsTable.id, reservationId));

    if (!reservation) {
      return void res.status(404).json({ error: "예약을 찾을 수 없습니다." });
    }
    if (reservation.customerId !== userId) {
      return void res.status(403).json({ error: "해당 예약에 접근 권한이 없습니다." });
    }

    if (reservation.status === "COMPLETED" || reservation.status === "CANCELLED") {
      return void res.status(400).json({ error: "이미 완료되었거나 취소된 예약입니다." });
    }

    const paidPayment = await db.select().from(paymentRequestsTable)
      .where(and(
        eq(paymentRequestsTable.reservationId, reservationId),
        sql`${paymentRequestsTable.status} IN ('PAID', 'RELEASED')`,
      ))
      .limit(1);
    if (paidPayment.length > 0) {
      return void res.status(403).json({ error: "결제 완료된 예약은 취소할 수 없습니다. 고객센터에 문의해주세요." });
    }

    const [updated] = await db.update(reservationsTable)
      .set({ status: "CANCELLED", updatedAt: new Date() })
      .where(eq(reservationsTable.id, reservationId))
      .returning();

    // 채팅 취소 알림
    try {
      const [chatRoom] = reservation.expertId !== null
        ? await db.select().from(chatRoomsTable)
          .where(and(eq(chatRoomsTable.userId, userId), eq(chatRoomsTable.expertId, reservation.expertId)))
        : [];

      if (chatRoom) {
        const cancelMsg = "[알림] 방문 예약 취소가 완료되었습니다.";
        await db.insert(messagesTable).values({
          roomId: chatRoom.id,
          senderId: null,
          senderType: "SYSTEM",
          content: cancelMsg,
          msgType: "NOTIFICATION",
          metadata: { reservationId, actionLabel: "예약 상세보기" },
        });
        await db.update(chatRoomsTable).set({
          lastMessage: cancelMsg,
          lastMessageAt: new Date(),
          expertUnreadCount: (chatRoom.expertUnreadCount ?? 0) + 1,
          updatedAt: new Date(),
        }).where(eq(chatRoomsTable.id, chatRoom.id));
      }
    } catch (chatErr) {
      console.error("취소 알림 생성 실패:", chatErr);
    }

    // 전문가 앱 실시간 알림
    if (reservation.expertId) {
      createNotification({
        expertId: reservation.expertId,
        type: "RESERVATION_CANCELED",
        title: "예약 취소",
        body: `${reservation.customerName}님이 ${reservation.serviceTitle} 예약을 취소했습니다.`,
        relatedId: reservationId,
      }).catch(console.error);
    }

    res.json(fmtRes(updated));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

function fmtRes(r: Record<string, unknown>) {
  return {
    ...r,
    scheduledAt: r.scheduledAt instanceof Date ? r.scheduledAt.toISOString() : r.scheduledAt,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
    updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : r.updatedAt,
  };
}

function fmtPayment(p: typeof paymentRequestsTable.$inferSelect) {
  return {
    id: p.id,
    reservationId: p.reservationId,
    basePrice: p.basePrice,
    extraAmount: p.extraAmount ?? null,
    extraReason: p.extraReason ?? null,
    totalAmount: p.totalAmount,
    status: p.status,
    tossOrderId: p.tossOrderId ?? null,
    requestedAt: p.requestedAt instanceof Date ? p.requestedAt.toISOString() : p.requestedAt,
    paidAt: p.paidAt instanceof Date ? p.paidAt.toISOString() : (p.paidAt ?? null),
    releasedAt: p.releasedAt instanceof Date ? p.releasedAt.toISOString() : (p.releasedAt ?? null),
    cancelledAt: p.cancelledAt instanceof Date ? p.cancelledAt.toISOString() : (p.cancelledAt ?? null),
  };
}

export default router;
