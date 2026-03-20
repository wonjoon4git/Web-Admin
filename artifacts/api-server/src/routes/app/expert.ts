import { Router } from "express";
import { db } from "@workspace/db";
import {
  expertsTable, shopsTable, reservationsTable, inquiriesTable,
  expertServicesTable, membershipsTable, chatRoomsTable, messagesTable
} from "@workspace/db/schema";
import { eq, and, sql, asc, desc, gte, lte } from "drizzle-orm";
import { requireExpertAuth } from "../../middleware/jwt";

const router = Router();

router.use(requireExpertAuth);

router.get("/me", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const [expert] = await db.select().from(expertsTable).where(eq(expertsTable.id, expertId));
    if (!expert) return void res.status(404).json({ error: "전문가를 찾을 수 없습니다." });

    let shop = null;
    if (expert.shopId) {
      const [s] = await db.select().from(shopsTable).where(eq(shopsTable.id, expert.shopId));
      if (s) shop = { id: s.id, name: s.name, address: s.address, phone: s.phone };
    }

    const memberships = await db.select({
      id: membershipsTable.id,
      shopId: membershipsTable.shopId,
      status: membershipsTable.status,
    }).from(membershipsTable).where(eq(membershipsTable.expertId, expertId));

    let memberShops: Array<{ membershipId: number; shopId: number; shopName: string | null; status: string }> = [];
    if (memberships.length > 0) {
      const shopIds = memberships.map(m => m.shopId);
      const shopRows = await db.select({ id: shopsTable.id, name: shopsTable.name })
        .from(shopsTable)
        .where(sql`${shopsTable.id} IN (${sql.join(shopIds.map(id => sql`${id}`), sql`, `)})`);
      const shopMap = Object.fromEntries(shopRows.map(s => [s.id, s.name]));
      memberShops = memberships.map(m => ({
        membershipId: m.id,
        shopId: m.shopId,
        shopName: shopMap[m.shopId] ?? null,
        status: m.status,
      }));
    }

    res.json({
      id: expert.id,
      name: expert.name,
      email: expert.email,
      phone: expert.phone,
      approvalStatus: expert.approvalStatus,
      rejectReason: expert.rejectReason,
      profileImageUrl: expert.profileImageUrl,
      specialties: expert.specialties,
      serviceCategories: expert.serviceCategories,
      shop,
      memberships: memberShops,
      createdAt: expert.createdAt instanceof Date ? expert.createdAt.toISOString() : expert.createdAt,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/dashboard", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [todayReservations, newReservations, pendingInquiries] = await Promise.all([
      db.select({ count: sql`count(*)` }).from(reservationsTable)
        .where(and(
          eq(reservationsTable.expertId, expertId),
          gte(reservationsTable.scheduledAt, today),
          lte(reservationsTable.scheduledAt, tomorrow),
        )),
      db.select({ count: sql`count(*)` }).from(reservationsTable)
        .where(and(
          eq(reservationsTable.expertId, expertId),
          eq(reservationsTable.status, "PENDING"),
        )),
      db.select({ count: sql`count(*)` }).from(inquiriesTable)
        .where(and(
          eq(inquiriesTable.targetId, expertId),
          eq(inquiriesTable.targetType, "EXPERT"),
          eq(inquiriesTable.status, "OPEN"),
        )),
    ]);

    res.json({
      todayReservations: Number(todayReservations[0]?.count || 0),
      newReservations: Number(newReservations[0]?.count || 0),
      pendingInquiries: Number(pendingInquiries[0]?.count || 0),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/reservations", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const status = req.query.status as string | undefined;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const conditions = [eq(reservationsTable.expertId, expertId)] as ReturnType<typeof eq>[];
    if (status) {
      conditions.push(eq(reservationsTable.status, status));
    }

    const whereClause = and(...conditions);
    const [reservations, countResult] = await Promise.all([
      db.select().from(reservationsTable).where(whereClause).orderBy(desc(reservationsTable.createdAt)).limit(limit).offset(offset),
      db.select({ count: sql`count(*)` }).from(reservationsTable).where(whereClause),
    ]);

    const total = Number(countResult[0]?.count || 0);
    res.json({
      reservations: reservations.map(fmtRes),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/reservations/:reservationId/status", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const reservationId = Number(req.params.reservationId);
    const { status, memo } = req.body;

    const validStatuses = ["CONFIRMED", "COMPLETED", "CANCELLED", "CHANGE_REQUESTED"];
    if (!status || !validStatuses.includes(status)) {
      return void res.status(400).json({ error: "유효하지 않은 상태입니다." });
    }

    const [reservation] = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.id, reservationId), eq(reservationsTable.expertId, expertId)));

    if (!reservation) {
      return void res.status(404).json({ error: "예약을 찾을 수 없습니다." });
    }

    const updateData: Partial<typeof reservationsTable.$inferInsert> & { updatedAt: Date } = { status, updatedAt: new Date() };
    if (memo !== undefined) {
      updateData.adminMemo = memo;
    }

    const [updated] = await db.update(reservationsTable)
      .set(updateData)
      .where(eq(reservationsTable.id, reservationId))
      .returning();

    // 예약 확정/취소 시 고객에게 채팅 알림 메시지 전송
    if ((status === "CONFIRMED" || status === "CANCELLED") && reservation.customerId) {
      try {
        const [chatRoom] = await db.select().from(chatRoomsTable)
          .where(and(
            eq(chatRoomsTable.userId, reservation.customerId),
            eq(chatRoomsTable.expertId, expertId)
          ));
        if (chatRoom) {
          const content = status === "CONFIRMED"
            ? "[알림] 예약이 확정되었습니다."
            : "[알림] 전문가에 의해 예약이 취소되었습니다.";
          await db.insert(messagesTable).values({
            roomId: chatRoom.id,
            senderId: null,
            senderType: "SYSTEM",
            content,
            msgType: "NOTIFICATION",
            metadata: { reservationId: reservation.id },
          });
          await db.update(chatRoomsTable).set({
            lastMessage: content,
            lastMessageAt: new Date(),
            userUnreadCount: sql`${chatRoomsTable.userUnreadCount} + 1`,
            updatedAt: new Date(),
          }).where(eq(chatRoomsTable.id, chatRoom.id));
        }
      } catch (chatErr) {
        console.error("채팅 알림 전송 실패:", chatErr);
      }
    }

    res.json(fmtRes(updated));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/services", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const services = await db.select().from(expertServicesTable)
      .where(eq(expertServicesTable.expertId, expertId))
      .orderBy(asc(expertServicesTable.category), asc(expertServicesTable.title));

    res.json({
      services: services.map(s => ({
        ...s,
        createdAt: s.createdAt instanceof Date ? s.createdAt.toISOString() : s.createdAt,
        updatedAt: s.updatedAt instanceof Date ? s.updatedAt.toISOString() : s.updatedAt,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/services", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const { category, title, description, priceMin, priceMax, options, estimatedDuration, imageUrl, isActive } = req.body;

    if (!category || !title || priceMin === undefined || priceMax === undefined) {
      return void res.status(400).json({ error: "카테고리, 서비스명, 최소/최대 가격은 필수입니다." });
    }

    if (priceMin > priceMax) {
      return void res.status(400).json({ error: "최소 가격이 최대 가격보다 클 수 없습니다." });
    }

    const [service] = await db.insert(expertServicesTable).values({
      expertId,
      category,
      title,
      description: description ?? null,
      priceMin,
      priceMax,
      options: options ?? null,
      estimatedDuration: estimatedDuration ?? null,
      imageUrl: imageUrl ?? null,
      ...(typeof isActive === "boolean" ? { isActive } : {}),
    }).returning();

    res.status(201).json({
      ...service,
      createdAt: service.createdAt instanceof Date ? service.createdAt.toISOString() : service.createdAt,
      updatedAt: service.updatedAt instanceof Date ? service.updatedAt.toISOString() : service.updatedAt,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/services/:serviceId", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const serviceId = Number(req.params.serviceId);
    const { category, title, description, priceMin, priceMax, options, estimatedDuration, imageUrl, isActive } = req.body;

    const [existing] = await db.select().from(expertServicesTable)
      .where(and(eq(expertServicesTable.id, serviceId), eq(expertServicesTable.expertId, expertId)));
    if (!existing) {
      return void res.status(404).json({ error: "서비스를 찾을 수 없습니다." });
    }

    const newMin = priceMin ?? existing.priceMin;
    const newMax = priceMax ?? existing.priceMax;
    if (newMin > newMax) {
      return void res.status(400).json({ error: "최소 가격이 최대 가격보다 클 수 없습니다." });
    }

    const updateData: Partial<typeof expertServicesTable.$inferInsert> & { updatedAt: Date } = { updatedAt: new Date() };
    if (category !== undefined) updateData.category = category;
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (priceMin !== undefined) updateData.priceMin = priceMin;
    if (priceMax !== undefined) updateData.priceMax = priceMax;
    if (options !== undefined) updateData.options = options;
    if (estimatedDuration !== undefined) updateData.estimatedDuration = estimatedDuration;
    if (imageUrl !== undefined) updateData.imageUrl = imageUrl;
    if (isActive !== undefined) updateData.isActive = isActive;

    const [updated] = await db.update(expertServicesTable)
      .set(updateData)
      .where(eq(expertServicesTable.id, serviceId))
      .returning();

    res.json({
      ...updated,
      createdAt: updated.createdAt instanceof Date ? updated.createdAt.toISOString() : updated.createdAt,
      updatedAt: updated.updatedAt instanceof Date ? updated.updatedAt.toISOString() : updated.updatedAt,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.delete("/services/:serviceId", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const serviceId = Number(req.params.serviceId);

    const [existing] = await db.select().from(expertServicesTable)
      .where(and(eq(expertServicesTable.id, serviceId), eq(expertServicesTable.expertId, expertId)));
    if (!existing) {
      return void res.status(404).json({ error: "서비스를 찾을 수 없습니다." });
    }

    await db.delete(expertServicesTable).where(eq(expertServicesTable.id, serviceId));
    res.status(204).send();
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

export default router;
