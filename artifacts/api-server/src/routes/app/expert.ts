import { Router } from "express";
import { db } from "@workspace/db";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { randomUUID } from "crypto";
import { ObjectStorageService } from "../../lib/objectStorage";
import { geocodeAddress } from "../../lib/geocode";

import {
  expertsTable, shopsTable, reservationsTable, inquiriesTable,
  expertServicesTable, membershipsTable, chatRoomsTable, messagesTable,
  expertSchedulesTable, reviewDisputesTable, reviewsTable, usersTable,
  serviceTemplatesTable, expertNotificationsTable, priceOffersTable,
  paymentRequestsTable, careerVerificationRequestsTable,
} from "@workspace/db/schema";

import { eq, and, sql, asc, desc, not } from "drizzle-orm";
import { requireExpertAuth } from "../../middleware/jwt";
import { addSseClient, removeSseClient } from "../../wsManager";
import { createUserNotification } from "../../notificationHelper";
import { maskName } from "../../lib/maskName";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = Router();

router.use(requireExpertAuth);

/* 어드민이 설정한 서비스 템플릿 목록 — 카테고리별 그룹 반환 */
router.get("/service-templates", async (_req, res) => {
  try {
    const templates = await db
      .select({
        id: serviceTemplatesTable.id,
        category: serviceTemplatesTable.category,
        title: serviceTemplatesTable.title,
        guideText: serviceTemplatesTable.guideText,
      })
      .from(serviceTemplatesTable)
      .where(eq(serviceTemplatesTable.isActive, true))
      .orderBy(asc(serviceTemplatesTable.category), asc(serviceTemplatesTable.id));

    const map: Record<string, Array<{ id: number; title: string; guideText: string | null }>> = {};
    for (const t of templates) {
      if (!map[t.category]) map[t.category] = [];
      map[t.category].push({ id: t.id, title: t.title, guideText: t.guideText ?? null });
    }

    const categories = Object.keys(map).map((name) => ({
      name,
      templates: map[name],
    }));

    return void res.json({ categories });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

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
      careerStartYear: expert.careerStartYear ?? null,
      bio: expert.bio ?? null,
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

    const [pendingCount, inProgressCount, completedCount] = await Promise.all([
      db.select({ count: sql`count(*)` }).from(reservationsTable)
        .where(and(eq(reservationsTable.expertId, expertId), eq(reservationsTable.status, "PENDING"))),
      db.select({ count: sql`count(*)` }).from(reservationsTable)
        .where(and(eq(reservationsTable.expertId, expertId), eq(reservationsTable.status, "CONFIRMED"))),
      db.select({ count: sql`count(*)` }).from(reservationsTable)
        .where(and(eq(reservationsTable.expertId, expertId), eq(reservationsTable.status, "COMPLETED"))),
    ]);

    res.json({
      pendingCount: Number(pendingCount[0]?.count || 0),
      inProgressCount: Number(inProgressCount[0]?.count || 0),
      completedCount: Number(completedCount[0]?.count || 0),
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

    const reservationIds = reservations.map(r => r.id);
    let paymentStatusMap: Record<number, string | null> = {};
    if (reservationIds.length > 0) {
      const paymentRows = await db.select({
        reservationId: paymentRequestsTable.reservationId,
        status: paymentRequestsTable.status,
        id: paymentRequestsTable.id,
      }).from(paymentRequestsTable)
        .where(sql`${paymentRequestsTable.reservationId} IN (${sql.join(reservationIds.map(id => sql`${id}`), sql`, `)})`)
        .orderBy(desc(paymentRequestsTable.id));

      for (const row of paymentRows) {
        if (!(row.reservationId in paymentStatusMap)) {
          const s = row.status;
          paymentStatusMap[row.reservationId] = (s === "CANCELLED" || s === "REFUNDED") ? null : s;
        }
      }
    }

    const total = Number(countResult[0]?.count || 0);
    res.json({
      reservations: reservations.map(r => ({
        ...fmtRes(r as unknown as Record<string, unknown>),
        paymentRequestStatus: paymentStatusMap[r.id] ?? null,
      })),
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

router.get("/reservations/:reservationId", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const reservationId = Number(req.params.reservationId);
    const [reservation] = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.id, reservationId), eq(reservationsTable.expertId, expertId)));
    if (!reservation) return void res.status(404).json({ error: "예약을 찾을 수 없습니다." });
    let customerPhone: string | null = null;
    if (reservation.customerId) {
      const [user] = await db.select({ phone: usersTable.phone }).from(usersTable)
        .where(eq(usersTable.id, reservation.customerId));
      customerPhone = user?.phone ?? null;
    }
    const paymentRows = await db.select().from(paymentRequestsTable)
      .where(eq(paymentRequestsTable.reservationId, reservationId))
      .orderBy(desc(paymentRequestsTable.id))
      .limit(1);
    const latestPayment = paymentRows[0] ?? null;
    const activePayment = latestPayment && latestPayment.status !== "CANCELLED" && latestPayment.status !== "REFUNDED"
      ? latestPayment : null;
    res.json({
      ...fmtRes(reservation as unknown as Record<string, unknown>),
      customerPhone,
      paymentRequest: activePayment ? fmtPayment(activePayment) : null,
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
        let [chatRoom] = await db.select().from(chatRoomsTable)
          .where(and(
            eq(chatRoomsTable.userId, reservation.customerId),
            eq(chatRoomsTable.expertId, expertId)
          ));
        if (!chatRoom) {
          const [newRoom] = await db.insert(chatRoomsTable).values({
            userId: reservation.customerId,
            expertId,
            userUnreadCount: 0,
            expertUnreadCount: 0,
          }).returning();
          chatRoom = newRoom;
        }
        const content = status === "CONFIRMED"
          ? "[알림] 예약이 확정되었습니다."
          : "[알림] 전문가에 의해 예약이 취소되었습니다.";
        await db.insert(messagesTable).values({
          roomId: chatRoom.id,
          senderId: null,
          senderType: "SYSTEM",
          content,
          msgType: "NOTIFICATION",
          metadata: { reservationId: reservation.id, actionLabel: "예약 상세보기" },
        });
        await db.update(chatRoomsTable).set({
          lastMessage: content,
          lastMessageAt: new Date(),
          userUnreadCount: sql`${chatRoomsTable.userUnreadCount} + 1`,
          updatedAt: new Date(),
        }).where(eq(chatRoomsTable.id, chatRoom.id));
      } catch (chatErr) {
        console.error("채팅 알림 전송 실패:", chatErr);
      }
    }

    // 이용자 알림 (예약 확정/취소)
    if ((status === "CONFIRMED" || status === "CANCELLED") && reservation.customerId) {
      createUserNotification({
        userId: reservation.customerId,
        type: status === "CONFIRMED" ? "RESERVATION_CONFIRMED" : "RESERVATION_CANCELED",
        title: status === "CONFIRMED" ? "예약이 확정되었습니다" : "예약이 취소되었습니다",
        body: status === "CONFIRMED"
          ? `${reservation.serviceTitle} 예약이 확정되었습니다.`
          : `${reservation.serviceTitle} 예약이 취소되었습니다.`,
        relatedId: reservationId,
      }).catch(console.error);
    }

    return void res.json(fmtRes(updated));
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
    const { category, title, description, priceMin, priceMax, priceType, options, estimatedDuration, imageUrl, isActive } = req.body;

    if (!category || !title || priceMin === undefined || priceMax === undefined) {
      return void res.status(400).json({ error: "카테고리, 서비스명, 최소/최대 가격은 필수입니다." });
    }

    const resolvedPriceType: string = priceType === "QUOTE" ? "QUOTE" : "FIXED";

    if (resolvedPriceType === "FIXED" && priceMin > priceMax) {
      return void res.status(400).json({ error: "최소 가격이 최대 가격보다 클 수 없습니다." });
    }

    const [service] = await db.insert(expertServicesTable).values({
      expertId,
      category,
      title,
      description: description ?? null,
      priceMin,
      priceMax,
      priceType: resolvedPriceType,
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
    const { category, title, description, priceMin, priceMax, priceType, options, estimatedDuration, imageUrl, isActive } = req.body;

    const [existing] = await db.select().from(expertServicesTable)
      .where(and(eq(expertServicesTable.id, serviceId), eq(expertServicesTable.expertId, expertId)));
    if (!existing) {
      return void res.status(404).json({ error: "서비스를 찾을 수 없습니다." });
    }

    const resolvedPriceType: string = priceType === "QUOTE" ? "QUOTE" : (priceType === "FIXED" ? "FIXED" : existing.priceType ?? "FIXED");
    const newMin = priceMin ?? existing.priceMin;
    const newMax = priceMax ?? existing.priceMax;
    if (resolvedPriceType === "FIXED" && newMin > newMax) {
      return void res.status(400).json({ error: "최소 가격이 최대 가격보다 클 수 없습니다." });
    }

    const updateData: Partial<typeof expertServicesTable.$inferInsert> & { updatedAt: Date } = { updatedAt: new Date() };
    if (category !== undefined) updateData.category = category;
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (priceMin !== undefined) updateData.priceMin = priceMin;
    if (priceMax !== undefined) updateData.priceMax = priceMax;
    if (priceType !== undefined) updateData.priceType = resolvedPriceType;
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

router.patch("/profile", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const { careerStartYear, bio, profileImageUrl, specialties, serviceCategories } = req.body;
    if (bio !== undefined && typeof bio === 'string' && bio.length > 100) {
      return void res.status(400).json({ error: "소개글은 100자를 초과할 수 없습니다." });
    }
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (careerStartYear !== undefined) updateData.careerStartYear = careerStartYear;
    if (bio !== undefined) updateData.bio = bio;
    if (profileImageUrl !== undefined) updateData.profileImageUrl = profileImageUrl;
    if (Array.isArray(specialties)) updateData.specialties = specialties;
    if (Array.isArray(serviceCategories)) updateData.serviceCategories = serviceCategories;
    const [updated] = await db.update(expertsTable).set(updateData).where(eq(expertsTable.id, expertId)).returning();
    if (!updated) return void res.status(404).json({ error: "전문가를 찾을 수 없습니다." });

    /* 전문분야 변경 시 소속 수선집 카테고리 재계산 */
    if (Array.isArray(specialties) && updated.shopId) {
      const shopExperts = await db.select({ specialties: expertsTable.specialties })
        .from(expertsTable).where(eq(expertsTable.shopId, updated.shopId));
      const catSet = new Set<string>();
      for (const e of shopExperts) for (const s of e.specialties ?? []) catSet.add(s);
      await db.update(shopsTable).set({ categories: Array.from(catSet), updatedAt: new Date() })
        .where(eq(shopsTable.id, updated.shopId));
    }

    return void res.json({
      careerStartYear: updated.careerStartYear,
      bio: updated.bio,
      profileImageUrl: updated.profileImageUrl,
      specialties: updated.specialties,
      serviceCategories: updated.serviceCategories,
    });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/push-token", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const { pushToken } = req.body;
    if (!pushToken || typeof pushToken !== "string") {
      return void res.status(400).json({ error: "pushToken이 필요합니다." });
    }
    await db.update(expertsTable).set({ pushToken, updatedAt: new Date() }).where(eq(expertsTable.id, expertId));
    return void res.json({ success: true });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/schedule/:date", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const { date } = req.params;
    const [schedule] = await db.select().from(expertSchedulesTable)
      .where(and(eq(expertSchedulesTable.expertId, expertId), eq(expertSchedulesTable.date, date)));
    if (!schedule) {
      const [expert] = await db.select({ schedulingInterval: expertsTable.schedulingInterval, businessHoursJson: expertsTable.businessHoursJson })
        .from(expertsTable).where(eq(expertsTable.id, expertId));
      return void res.json({ date, isHoliday: false, availableSlots: null, defaultConfig: expert });
    }
    res.json({ ...schedule, createdAt: schedule.createdAt.toISOString(), updatedAt: schedule.updatedAt.toISOString() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/schedule/:date", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const { date } = req.params;
    const { isHoliday, availableSlots } = req.body;
    const [existing] = await db.select().from(expertSchedulesTable)
      .where(and(eq(expertSchedulesTable.expertId, expertId), eq(expertSchedulesTable.date, date)));
    if (existing) {
      const updateData: Record<string, unknown> = { updatedAt: new Date() };
      if (isHoliday !== undefined) updateData.isHoliday = isHoliday;
      if (availableSlots !== undefined) updateData.availableSlots = availableSlots;
      const [updated] = await db.update(expertSchedulesTable).set(updateData)
        .where(eq(expertSchedulesTable.id, existing.id)).returning();
      return void res.json(updated);
    }
    const [created] = await db.insert(expertSchedulesTable).values({
      expertId, date, isHoliday: isHoliday ?? false, availableSlots: availableSlots ?? null,
    }).returning();
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/business-hours", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const [expert] = await db.select({ schedulingInterval: expertsTable.schedulingInterval, businessHoursJson: expertsTable.businessHoursJson, shopId: expertsTable.shopId })
      .from(expertsTable).where(eq(expertsTable.id, expertId));
    if (!expert) return void res.status(404).json({ error: "전문가를 찾을 수 없습니다." });
    let shop = null;
    if (expert.shopId) {
      const [s] = await db.select({ id: shopsTable.id, name: shopsTable.name, address: shopsTable.address, lat: shopsTable.lat, lng: shopsTable.lng }).from(shopsTable).where(eq(shopsTable.id, expert.shopId));
      if (s) {
        shop = s;
        /* lat/lng 없으면 지오코딩 후 저장 (응답 전에 완료) */
        if (s.lat == null || s.lng == null) {
          const coords = await geocodeAddress(s.address);
          if (coords) {
            await db.update(shopsTable).set({ lat: coords.lat, lng: coords.lng, updatedAt: new Date() }).where(eq(shopsTable.id, s.id));
            shop = { ...s, lat: coords.lat, lng: coords.lng };
          }
        }
      }
    }
    res.json({ schedulingInterval: expert.schedulingInterval, businessHoursJson: expert.businessHoursJson, shop });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/business-hours", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const { schedulingInterval, businessHoursJson } = req.body;
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (schedulingInterval !== undefined) updateData.schedulingInterval = schedulingInterval;
    if (businessHoursJson !== undefined) updateData.businessHoursJson = businessHoursJson;
    const [updated] = await db.update(expertsTable).set(updateData).where(eq(expertsTable.id, expertId)).returning();
    if (!updated) return void res.status(404).json({ error: "전문가를 찾을 수 없습니다." });
    res.json({ schedulingInterval: updated.schedulingInterval, businessHoursJson: updated.businessHoursJson });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});


router.patch("/shop", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const { name, address } = req.body as { name?: string; address?: string };
    if (!name?.trim() || !address?.trim()) {
      return void res.status(400).json({ error: "가게 이름과 주소는 필수입니다." });
    }
    const [expert] = await db.select({ shopId: expertsTable.shopId }).from(expertsTable).where(eq(expertsTable.id, expertId));
    if (!expert) return void res.status(404).json({ error: "전문가를 찾을 수 없습니다." });

    const coords = await geocodeAddress(address.trim());
    const latLng = coords ? { lat: coords.lat, lng: coords.lng } : {};

    if (expert.shopId) {
      const [updated] = await db.update(shopsTable)
        .set({ name: name.trim(), address: address.trim(), ...latLng, updatedAt: new Date() })
        .where(eq(shopsTable.id, expert.shopId))
        .returning();
      return void res.json({ id: updated.id, name: updated.name, address: updated.address, lat: updated.lat, lng: updated.lng });
    } else {
      const [created] = await db.insert(shopsTable)
        .values({ name: name.trim(), address: address.trim(), ...latLng })
        .returning();
      await db.update(expertsTable).set({ shopId: created.id, updatedAt: new Date() }).where(eq(expertsTable.id, expertId));
      return void res.json({ id: created.id, name: created.name, address: created.address, lat: created.lat, lng: created.lng });
    }
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/reviews", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const reviews = await db.select({
      id: reviewsTable.id, rating: reviewsTable.rating, content: reviewsTable.content,
      photos: reviewsTable.photos, createdAt: reviewsTable.createdAt,
      userId: reviewsTable.userId, reservationId: reviewsTable.reservationId,
      userName: usersTable.name,
      serviceTitle: reservationsTable.serviceTitle,
    }).from(reviewsTable)
      .leftJoin(usersTable, eq(reviewsTable.userId, usersTable.id))
      .leftJoin(reservationsTable, eq(reviewsTable.reservationId, reservationsTable.id))
      .where(eq(reviewsTable.expertId, expertId))
      .orderBy(desc(reviewsTable.createdAt));
    const disputeMap: Record<number, string> = {};
    if (reviews.length > 0) {
      const disputes = await db
        .select({ reviewId: reviewDisputesTable.reviewId, status: reviewDisputesTable.status })
        .from(reviewDisputesTable)
        .where(eq(reviewDisputesTable.expertId, expertId));
      for (const d of disputes) disputeMap[d.reviewId] = d.status;
    }
    res.json({
      reviews: reviews.map(r => ({
        ...r,
        userName: maskName(r.userName),
        createdAt: r.createdAt.toISOString(),
        hasDispute: r.id in disputeMap,
        disputeStatus: disputeMap[r.id] ?? null,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/reviews/:reviewId/dispute", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const reviewId = Number(req.params.reviewId);
    const { title, content, photos } = req.body;
    if (!title?.trim() || !content?.trim()) return void res.status(400).json({ error: "제목과 내용은 필수입니다." });
    const [review] = await db.select().from(reviewsTable).where(and(eq(reviewsTable.id, reviewId), eq(reviewsTable.expertId, expertId)));
    if (!review) return void res.status(404).json({ error: "리뷰를 찾을 수 없습니다." });
    const [existing] = await db.select().from(reviewDisputesTable)
      .where(and(eq(reviewDisputesTable.reviewId, reviewId), eq(reviewDisputesTable.expertId, expertId)));
    if (existing) return void res.status(409).json({ error: "이미 검토 요청이 접수되었습니다." });
    const [dispute] = await db.insert(reviewDisputesTable).values({
      reviewId, expertId, title: title.trim(), content: content.trim(), photos: photos ?? [],
    }).returning();
    res.status(201).json(dispute);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/reservations/:reservationId/completion-date", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const reservationId = Number(req.params.reservationId);
    const { completionDate } = req.body;
    if (!completionDate) return void res.status(400).json({ error: "완료 예정일이 필요합니다." });
    const [reservation] = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.id, reservationId), eq(reservationsTable.expertId, expertId)));
    if (!reservation) return void res.status(404).json({ error: "예약을 찾을 수 없습니다." });
    const [updated] = await db.update(reservationsTable).set({ completionDate: new Date(completionDate), updatedAt: new Date() })
      .where(eq(reservationsTable.id, reservationId)).returning();
    res.json(fmtRes(updated as unknown as Record<string, unknown>));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/reservations/:reservationId/repair-step", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const reservationId = Number(req.params.reservationId);
    const { repairStep } = req.body;
    const validSteps = ["방문전", "수거완료", "수리중", "수거대기", "수선완료"];
    if (!repairStep || !validSteps.includes(repairStep)) return void res.status(400).json({ error: "유효하지 않은 단계입니다." });
    const [reservation] = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.id, reservationId), eq(reservationsTable.expertId, expertId)));
    if (!reservation) return void res.status(404).json({ error: "예약을 찾을 수 없습니다." });

    // 수거완료 → 다음 단계 전환 시 결제 완료 여부 확인 (결제 요청 미발송 포함 차단)
    if (reservation.repairStep === "수거완료" && repairStep !== "수거완료" && repairStep !== "방문전") {
      const [payment] = await db.select({ status: paymentRequestsTable.status })
        .from(paymentRequestsTable)
        .where(eq(paymentRequestsTable.reservationId, reservationId))
        .limit(1);
      if (!payment || (payment.status !== "PAID" && payment.status !== "RELEASED")) {
        return void res.status(400).json({ error: "결제 요청 후 이용자 결제가 완료되어야 다음 단계로 진행할 수 있습니다." });
      }
    }

    const updateData: Partial<typeof reservationsTable.$inferInsert> & { updatedAt: Date } = {
      repairStep,
      updatedAt: new Date(),
    };
    if (repairStep === "수선완료") {
      updateData.status = "COMPLETED";
    }

    const [updated] = await db.update(reservationsTable).set(updateData)
      .where(eq(reservationsTable.id, reservationId)).returning();

    // 단계 변경 시 고객에게 채팅 알림
    if (reservation.customerId) {
      try {
        let [chatRoom] = await db.select().from(chatRoomsTable)
          .where(and(
            eq(chatRoomsTable.userId, reservation.customerId),
            eq(chatRoomsTable.expertId, expertId)
          ));
        // 채팅방이 없으면 자동 생성
        if (!chatRoom) {
          const [newRoom] = await db.insert(chatRoomsTable).values({
            userId: reservation.customerId,
            expertId,
            userUnreadCount: 0,
            expertUnreadCount: 0,
          }).returning();
          chatRoom = newRoom;
        }
        const STEP_LABELS: Record<string, string> = {
          방문전: "방문전",
          수거완료: "수거완료",
          수리중: "수리중",
          수거대기: "수거 대기",
          수선완료: "수선완료",
        };
        const label = STEP_LABELS[repairStep] ?? repairStep;
        const content = `[알림] 수선 진행 단계가 '${label}'(으)로 변경되었습니다.`;
        await db.insert(messagesTable).values({
          roomId: chatRoom.id,
          senderId: null,
          senderType: "SYSTEM",
          content,
          msgType: "NOTIFICATION",
          metadata: { reservationId: reservation.id, repairStep, actionLabel: "예약 상세보기" },
        });
        await db.update(chatRoomsTable).set({
          lastMessage: content,
          lastMessageAt: new Date(),
          userUnreadCount: sql`${chatRoomsTable.userUnreadCount} + 1`,
          updatedAt: new Date(),
        }).where(eq(chatRoomsTable.id, chatRoom.id));
      } catch (chatErr) {
        console.error("채팅 알림 전송 실패:", chatErr);
      }
    }

    // 이용자 알림 (수선 단계 변경)
    if (reservation.customerId) {
      const notifType = repairStep === "수선완료" ? "REPAIR_COMPLETED" as const : "REPAIR_STEP_CHANGED" as const;
      const STEP_DISPLAY: Record<string, string> = { 방문전: "방문전", 수거완료: "수거완료", 수리중: "수리중", 수거대기: "수거 대기", 수선완료: "수선완료" };
      createUserNotification({
        userId: reservation.customerId,
        type: notifType,
        title: repairStep === "수선완료" ? "수선이 완료되었습니다" : "수선 진행 상황 업데이트",
        body: repairStep === "수선완료"
          ? `${reservation.serviceTitle} 수선이 완료되었습니다.`
          : `수선 진행 단계가 '${STEP_DISPLAY[repairStep] ?? repairStep}'(으)로 변경되었습니다.`,
        relatedId: reservationId,
      }).catch(console.error);
    }

    return void res.json(fmtRes(updated as unknown as Record<string, unknown>));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/reservations/:reservationId/payment-request", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const reservationId = Number(req.params.reservationId);
    const { extraAmount, extraReason } = req.body as { extraAmount?: number; extraReason?: string };

    const [reservation] = await db.select().from(reservationsTable)
      .where(eq(reservationsTable.id, reservationId));
    if (!reservation) return void res.status(404).json({ error: "예약을 찾을 수 없습니다." });
    if (reservation.expertId !== expertId) {
      return void res.status(403).json({ error: "해당 예약에 접근 권한이 없습니다." });
    }

    if (reservation.repairStep !== "수거완료") {
      return void res.status(400).json({ error: "수거완료 단계에서만 결제를 요청할 수 있습니다." });
    }

    let basePrice: number | null = reservation.totalPrice;
    if (basePrice == null) {
      const items = reservation.serviceItems as Array<{ name: string; price: number }> | null;
      if (items && items.length > 0) {
        basePrice = items.reduce((s, i) => s + (i.price ?? 0), 0);
      }
    }
    if (basePrice == null) return void res.status(400).json({ error: "예약 금액이 없어 결제를 요청할 수 없습니다." });

    const extra = extraAmount != null ? Number(extraAmount) : 0;
    if (!Number.isInteger(extra) || extra < 0) {
      return void res.status(400).json({ error: "추가 금액은 0 이상의 정수여야 합니다." });
    }

    const totalAmount = basePrice + extra;

    // 기존 결제 요청 확인: 활성 상태면 409, 취소됐으면 재사용(UPDATE)
    const [existingPayment] = await db.select()
      .from(paymentRequestsTable)
      .where(eq(paymentRequestsTable.reservationId, reservationId))
      .limit(1);

    if (existingPayment && ["PENDING", "PAID", "RELEASED"].includes(existingPayment.status)) {
      return void res.status(409).json({ error: "이미 결제 요청이 존재합니다." });
    }

    let payment: typeof paymentRequestsTable.$inferSelect;
    if (existingPayment) {
      // CANCELLED / REFUNDED → 기존 행을 PENDING으로 업데이트
      const [updated] = await db.update(paymentRequestsTable)
        .set({
          basePrice,
          extraAmount: extra > 0 ? extra : null,
          extraReason: (extraReason && extra > 0) ? extraReason : null,
          totalAmount,
          status: "PENDING",
          requestedAt: new Date(),
          paidAt: null,
          releasedAt: null,
          cancelledAt: null,
          settlementRequestedAt: null,
        })
        .where(eq(paymentRequestsTable.id, existingPayment.id))
        .returning();
      payment = updated;
    } else {
      const [inserted] = await db.insert(paymentRequestsTable).values({
        reservationId,
        basePrice,
        extraAmount: extra > 0 ? extra : null,
        extraReason: (extraReason && extra > 0) ? extraReason : null,
        totalAmount,
        status: "PENDING",
      }).returning();
      payment = inserted;
    }

    // 이용자 알림 (결제 요청)
    if (reservation.customerId) {
      createUserNotification({
        userId: reservation.customerId,
        type: "PAYMENT_REQUESTED",
        title: "결제 요청이 도착했습니다",
        body: `${reservation.serviceTitle} 수선에 대한 결제 ${totalAmount.toLocaleString()}원을 요청합니다.`,
        relatedId: reservationId,
      }).catch(console.error);
    }

    return void res.status(201).json({ paymentRequest: payment });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/reservations/:reservationId/settlement-request", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const reservationId = Number(req.params.reservationId);

    const [reservation] = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.id, reservationId), eq(reservationsTable.expertId, expertId)));
    if (!reservation) return void res.status(404).json({ error: "예약을 찾을 수 없습니다." });
    if (reservation.status !== "COMPLETED") {
      return void res.status(400).json({ error: "수선완료 상태에서만 정산을 신청할 수 있습니다." });
    }

    const [payment] = await db.select().from(paymentRequestsTable)
      .where(eq(paymentRequestsTable.reservationId, reservationId))
      .limit(1);
    if (!payment) return void res.status(404).json({ error: "결제 정보가 없습니다." });
    if (payment.status !== "PAID") {
      return void res.status(400).json({ error: "결제완료 상태에서만 정산을 신청할 수 있습니다." });
    }
    if (payment.settlementRequestedAt) {
      return void res.status(409).json({ error: "이미 정산 신청이 완료되었습니다." });
    }

    const [updated] = await db.update(paymentRequestsTable)
      .set({ settlementRequestedAt: new Date() })
      .where(eq(paymentRequestsTable.id, payment.id))
      .returning();

    return void res.json({ paymentRequest: updated });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.delete("/reservations/:reservationId/payment-request", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const reservationId = Number(req.params.reservationId);

    const [reservation] = await db.select({ id: reservationsTable.id })
      .from(reservationsTable)
      .where(and(eq(reservationsTable.id, reservationId), eq(reservationsTable.expertId, expertId)));
    if (!reservation) return void res.status(404).json({ error: "예약을 찾을 수 없습니다." });

    const [payment] = await db.select().from(paymentRequestsTable)
      .where(eq(paymentRequestsTable.reservationId, reservationId))
      .orderBy(desc(paymentRequestsTable.id))
      .limit(1);
    if (!payment) return void res.status(404).json({ error: "결제 요청이 없습니다." });
    if (payment.status !== "PENDING") {
      return void res.status(409).json({ error: "결제 대기 상태의 요청만 취소할 수 있습니다." });
    }

    const [cancelled] = await db.update(paymentRequestsTable)
      .set({ status: "CANCELLED", cancelledAt: new Date() })
      .where(eq(paymentRequestsTable.id, payment.id))
      .returning();

    return void res.json({ paymentRequest: cancelled });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/chat/rooms", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const rooms = await db.select().from(chatRoomsTable)
      .where(eq(chatRoomsTable.expertId, expertId))
      .orderBy(desc(chatRoomsTable.lastMessageAt));
    const userIds = rooms.map(r => r.userId).filter(Boolean);
    const userNameMap: Record<number, string> = {};
    if (userIds.length > 0) {
      const users = await db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable)
        .where(sql`${usersTable.id} IN (${sql.join(userIds.map(id => sql`${id}`), sql`, `)})`);
      for (const u of users) userNameMap[u.id] = u.name;
    }
    return void res.json({
      chatRooms: rooms.map(r => ({
        id: r.id, userId: r.userId, expertId: r.expertId,
        lastMessage: r.lastMessage, lastMessageAt: r.lastMessageAt instanceof Date ? r.lastMessageAt.toISOString() : r.lastMessageAt,
        expertUnreadCount: r.expertUnreadCount, userUnreadCount: r.userUnreadCount,
        createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
        userName: userNameMap[r.userId] ?? null,
      })),
    });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/chat/rooms/:roomId/messages", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const roomId = Number(req.params.roomId);
    const limit = Number(req.query.limit) || 100;
    const [room] = await db.select().from(chatRoomsTable)
      .where(and(eq(chatRoomsTable.id, roomId), eq(chatRoomsTable.expertId, expertId)));
    if (!room) return void res.status(404).json({ error: "채팅방을 찾을 수 없습니다." });
    await db.update(chatRoomsTable).set({ expertUnreadCount: 0 }).where(eq(chatRoomsTable.id, roomId));
    const messages = await db.select().from(messagesTable)
      .where(eq(messagesTable.roomId, roomId))
      .orderBy(asc(messagesTable.createdAt))
      .limit(limit);
    const [user] = await db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable).where(eq(usersTable.id, room.userId));
    const roomReservations = await db.select({ id: reservationsTable.id }).from(reservationsTable)
      .where(and(eq(reservationsTable.customerId, room.userId), eq(reservationsTable.expertId, expertId)))
      .orderBy(desc(reservationsTable.createdAt));
    return void res.json({
      room: { ...room, userName: user?.name ?? null, reservationId: roomReservations[0]?.id ?? null, reservationCount: roomReservations.length, createdAt: room.createdAt.toISOString(), updatedAt: room.updatedAt.toISOString(), lastMessageAt: room.lastMessageAt instanceof Date ? room.lastMessageAt.toISOString() : room.lastMessageAt },
      messages: messages.map(m => ({ ...m, createdAt: m.createdAt.toISOString() })),
    });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/chat/rooms/:roomId/reservations", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const roomId = Number(req.params.roomId);
    const [room] = await db.select().from(chatRoomsTable)
      .where(and(eq(chatRoomsTable.id, roomId), eq(chatRoomsTable.expertId, expertId)));
    if (!room) return void res.status(404).json({ error: "채팅방을 찾을 수 없습니다." });
    const reservations = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.customerId, room.userId), eq(reservationsTable.expertId, expertId)))
      .orderBy(desc(reservationsTable.createdAt));
    return void res.json({ reservations: reservations.map(fmtRes) });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/chat/rooms/:roomId/messages", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const roomId = Number(req.params.roomId);
    const { content, msgType = "TEXT" } = req.body;
    if (msgType !== "IMAGE" && !content?.trim()) return void res.status(400).json({ error: "내용을 입력해주세요." });
    const [room] = await db.select().from(chatRoomsTable)
      .where(and(eq(chatRoomsTable.id, roomId), eq(chatRoomsTable.expertId, expertId)));
    if (!room) return void res.status(404).json({ error: "채팅방을 찾을 수 없습니다." });
    const [message] = await db.insert(messagesTable).values({
      roomId, senderId: expertId, senderType: "EXPERT",
      content: msgType === "IMAGE" ? content : content.trim(), msgType,
    }).returning();
    await db.update(chatRoomsTable).set({
      lastMessage: msgType === "IMAGE" ? "[사진]" : content.trim(),
      lastMessageAt: new Date(),
      userUnreadCount: sql`${chatRoomsTable.userUnreadCount} + 1`,
      updatedAt: new Date(),
    }).where(eq(chatRoomsTable.id, roomId));
    res.status(201).json({ ...message, createdAt: message.createdAt.toISOString() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/chat/rooms/:roomId/read", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const roomId = Number(req.params.roomId);
    const [room] = await db.select().from(chatRoomsTable)
      .where(and(eq(chatRoomsTable.id, roomId), eq(chatRoomsTable.expertId, expertId)));
    if (!room) return void res.status(404).json({ error: "채팅방을 찾을 수 없습니다." });
    await db.update(chatRoomsTable).set({ expertUnreadCount: 0 }).where(eq(chatRoomsTable.id, roomId));
    await db.update(messagesTable)
      .set({ isRead: true })
      .where(and(eq(messagesTable.roomId, roomId), eq(messagesTable.senderType, "USER")));
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

/* ─── 금액 제안 API (전문가측) ─── */

router.post("/chat/rooms/:roomId/offer", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const roomId = Number(req.params.roomId);
    const { amount, description, serviceId } = req.body;
    if (!amount || amount <= 0) return void res.status(400).json({ error: "금액을 입력해주세요." });

    const [room] = await db.select().from(chatRoomsTable)
      .where(and(eq(chatRoomsTable.id, roomId), eq(chatRoomsTable.expertId, expertId)));
    if (!room) return void res.status(404).json({ error: "채팅방을 찾을 수 없습니다." });

    const existingOffer = await db.select({ id: priceOffersTable.id, status: priceOffersTable.status })
      .from(priceOffersTable)
      .where(and(
        eq(priceOffersTable.chatRoomId, roomId),
        eq(priceOffersTable.expertId, expertId),
        eq(priceOffersTable.status, "PENDING"),
      ))
      .limit(1);
    if (existingOffer.length > 0) return void res.status(409).json({ error: "이미 대기 중인 견적이 있습니다. 이용자의 응답을 기다려주세요." });

    let resolvedServiceId: number | null = (serviceId && Number.isFinite(Number(serviceId))) ? Number(serviceId) : null;

    if (resolvedServiceId !== null) {
      const [svc] = await db.select({ id: expertServicesTable.id })
        .from(expertServicesTable)
        .where(and(
          eq(expertServicesTable.id, resolvedServiceId),
          eq(expertServicesTable.expertId, expertId),
        ));
      if (!svc) {
        resolvedServiceId = null;
      }
    }

    const offerMeta = {
      offerId: 0,
      expertAmount: amount,
      userAmount: null as number | null,
      description: description ?? null,
      status: "PENDING",
      currentRound: 1,
      maxRounds: 3,
      proposedBy: "EXPERT",
      serviceId: resolvedServiceId,
    };

    const [message] = await db.insert(messagesTable).values({
      roomId,
      senderId: expertId,
      senderType: "EXPERT",
      content: `금액 제안: ${amount.toLocaleString()}원`,
      msgType: "PRICE_OFFER",
      metadata: offerMeta,
    }).returning();

    const [offer] = await db.insert(priceOffersTable).values({
      chatRoomId: roomId,
      expertId,
      userId: room.userId,
      serviceId: resolvedServiceId,
      status: "PENDING",
      expertAmount: amount,
      currentRound: 1,
      maxRounds: 3,
      proposedBy: "EXPERT",
      description: description ?? null,
      messageId: message.id,
    }).returning();

    await db.update(messagesTable).set({
      metadata: { ...offerMeta, offerId: offer.id },
    }).where(eq(messagesTable.id, message.id));

    await db.update(chatRoomsTable).set({
      lastMessage: `금액 제안: ${amount.toLocaleString()}원`,
      lastMessageAt: new Date(),
      userUnreadCount: sql`${chatRoomsTable.userUnreadCount} + 1`,
      updatedAt: new Date(),
    }).where(eq(chatRoomsTable.id, roomId));

    return void res.status(201).json({ ...message, metadata: { ...offerMeta, offerId: offer.id }, createdAt: message.createdAt.toISOString() });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/chat/rooms/:roomId/offer/:offerId/accept", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const roomId = Number(req.params.roomId);
    const offerId = Number(req.params.offerId);

    const [room] = await db.select().from(chatRoomsTable)
      .where(and(eq(chatRoomsTable.id, roomId), eq(chatRoomsTable.expertId, expertId)));
    if (!room) return void res.status(404).json({ error: "채팅방을 찾을 수 없습니다." });

    const [offer] = await db.select().from(priceOffersTable)
      .where(and(eq(priceOffersTable.id, offerId), eq(priceOffersTable.chatRoomId, roomId), eq(priceOffersTable.expertId, expertId)));
    if (!offer) return void res.status(404).json({ error: "제안을 찾을 수 없습니다." });
    if (offer.status !== "PENDING" || offer.proposedBy !== "USER") return void res.status(400).json({ error: "수락할 수 없는 상태입니다." });

    const [updated] = await db.update(priceOffersTable).set({ status: "ACCEPTED", updatedAt: new Date() })
      .where(eq(priceOffersTable.id, offerId)).returning();

    const finalAmount = offer.userAmount ?? offer.expertAmount;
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
    const [acceptMsg] = await db.insert(messagesTable).values({
      roomId,
      senderId: expertId,
      senderType: "EXPERT",
      content: `금액 수락: ${finalAmount.toLocaleString()}원`,
      msgType: "PRICE_OFFER",
      metadata: acceptMeta,
    }).returning();

    await db.update(chatRoomsTable).set({
      lastMessage: `금액 협의 완료: ${finalAmount.toLocaleString()}원`,
      lastMessageAt: new Date(),
      userUnreadCount: sql`${chatRoomsTable.userUnreadCount} + 1`,
      updatedAt: new Date(),
    }).where(eq(chatRoomsTable.id, roomId));

    return void res.json({ ...updated, acceptMessage: { ...acceptMsg, createdAt: acceptMsg.createdAt.toISOString() } });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/chat/rooms/:roomId/offer/:offerId/counter", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const roomId = Number(req.params.roomId);
    const offerId = Number(req.params.offerId);
    const { amount } = req.body;
    if (!amount || amount <= 0) return void res.status(400).json({ error: "금액을 입력해주세요." });

    const [room] = await db.select().from(chatRoomsTable)
      .where(and(eq(chatRoomsTable.id, roomId), eq(chatRoomsTable.expertId, expertId)));
    if (!room) return void res.status(404).json({ error: "채팅방을 찾을 수 없습니다." });

    const [offer] = await db.select().from(priceOffersTable)
      .where(and(eq(priceOffersTable.id, offerId), eq(priceOffersTable.chatRoomId, roomId), eq(priceOffersTable.expertId, expertId)));
    if (!offer) return void res.status(404).json({ error: "제안을 찾을 수 없습니다." });
    if (offer.status !== "PENDING" || offer.proposedBy !== "USER") return void res.status(400).json({ error: "역제안할 수 없는 상태입니다." });
    if (offer.currentRound >= offer.maxRounds) return void res.status(400).json({ error: "더 이상 역제안할 수 없습니다." });

    const newRound = offer.currentRound + 1;
    const [updated] = await db.update(priceOffersTable).set({
      expertAmount: amount,
      currentRound: newRound,
      proposedBy: "EXPERT",
      updatedAt: new Date(),
    }).where(eq(priceOffersTable.id, offerId)).returning();

    const counterMeta = {
      offerId: offer.id,
      expertAmount: amount,
      userAmount: offer.userAmount,
      description: offer.description,
      status: "PENDING",
      currentRound: newRound,
      maxRounds: offer.maxRounds,
      proposedBy: "EXPERT",
      serviceId: offer.serviceId ?? null,
    };
    await db.insert(messagesTable).values({
      roomId,
      senderId: expertId,
      senderType: "EXPERT",
      content: `금액 역제안: ${amount.toLocaleString()}원`,
      msgType: "PRICE_OFFER",
      metadata: counterMeta,
    });

    await db.update(chatRoomsTable).set({
      lastMessage: `금액 역제안: ${amount.toLocaleString()}원`,
      lastMessageAt: new Date(),
      userUnreadCount: sql`${chatRoomsTable.userUnreadCount} + 1`,
      updatedAt: new Date(),
    }).where(eq(chatRoomsTable.id, roomId));

    return void res.json(updated);
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/chat/rooms/:roomId/offer/:offerId/reject", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const roomId = Number(req.params.roomId);
    const offerId = Number(req.params.offerId);

    const [room] = await db.select().from(chatRoomsTable)
      .where(and(eq(chatRoomsTable.id, roomId), eq(chatRoomsTable.expertId, expertId)));
    if (!room) return void res.status(404).json({ error: "채팅방을 찾을 수 없습니다." });

    const [offer] = await db.select().from(priceOffersTable)
      .where(and(eq(priceOffersTable.id, offerId), eq(priceOffersTable.chatRoomId, roomId), eq(priceOffersTable.expertId, expertId)));
    if (!offer) return void res.status(404).json({ error: "제안을 찾을 수 없습니다." });
    if (offer.status !== "PENDING") return void res.status(400).json({ error: "종료할 수 없는 상태입니다." });

    const [updated] = await db.update(priceOffersTable).set({ status: "EXPIRED", updatedAt: new Date() })
      .where(eq(priceOffersTable.id, offerId)).returning();

    const expiredMeta = {
      offerId: offer.id,
      expertAmount: offer.expertAmount,
      userAmount: offer.userAmount,
      description: offer.description,
      status: "EXPIRED",
      currentRound: offer.currentRound,
      maxRounds: offer.maxRounds,
      proposedBy: offer.proposedBy,
      serviceId: offer.serviceId ?? null,
    };
    await db.insert(messagesTable).values({
      roomId,
      senderId: expertId,
      senderType: "EXPERT",
      content: "금액 협상이 종료되었습니다.",
      msgType: "PRICE_OFFER",
      metadata: expiredMeta,
    });

    await db.update(chatRoomsTable).set({
      lastMessage: "금액 협상이 종료되었습니다.",
      lastMessageAt: new Date(),
      userUnreadCount: sql`${chatRoomsTable.userUnreadCount} + 1`,
      updatedAt: new Date(),
    }).where(eq(chatRoomsTable.id, roomId));

    return void res.json(updated);
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

const UPLOADS_DIR = path.join(__dirname, "../../../uploads");
const objectStorageService = new ObjectStorageService();

function getRequestOrigin(req: import("express").Request): string {
  const proto = (req.headers["x-forwarded-proto"] as string) || "https";
  const host = (req.headers["x-forwarded-host"] as string) || (req.headers.host as string) || "localhost";
  return `${proto}://${host}`;
}

router.post("/upload", async (req, res) => {
  try {
    const { data, mimeType } = req.body as { data: string; mimeType: string };
    if (!data || !mimeType) return void res.status(400).json({ error: "data, mimeType 필수" });
    const buffer = Buffer.from(data, "base64");
    try {
      const objectPath = await objectStorageService.saveBufferToObjectStorage(buffer, mimeType, "uploads");
      const origin = getRequestOrigin(req);
      return void res.json({ url: `${origin}/api/storage${objectPath}` });
    } catch {
      const ext = mimeType.split("/")[1]?.replace("jpeg", "jpg") ?? "bin";
      const filename = `${randomUUID()}.${ext}`;
      if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
      const domain = process.env["REPLIT_DEV_DOMAIN"] ?? "localhost";
      return void res.json({ url: `https://${domain}/api/uploads/${filename}` });
    }
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "업로드 실패" });
  }
});

router.put("/reservations/:reservationId/repair-result", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const reservationId = Number(req.params.reservationId);
    const { content, imageUrls } = req.body as { content: string; imageUrls: string[] };
    const [reservation] = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.id, reservationId), eq(reservationsTable.expertId, expertId)));
    if (!reservation) return void res.status(404).json({ error: "예약을 찾을 수 없습니다." });
    const [updated] = await db.update(reservationsTable)
      .set({ repairContent: content, repairImageUrls: imageUrls ?? [], updatedAt: new Date() })
      .where(eq(reservationsTable.id, reservationId))
      .returning();
    return void res.json(fmtRes(updated as unknown as Record<string, unknown>));
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

/* ── 경력 인증 신청 엔드포인트 ── */

router.get("/career-verification/status", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const [latest] = await db
      .select()
      .from(careerVerificationRequestsTable)
      .where(eq(careerVerificationRequestsTable.expertId, expertId))
      .orderBy(desc(careerVerificationRequestsTable.createdAt))
      .limit(1);
    if (!latest) return void res.json({ status: null, request: null });
    return void res.json({
      status: latest.status,
      request: {
        id: latest.id,
        businessLicenseImageUrl: latest.businessLicenseImageUrl,
        status: latest.status,
        reviewedCareerStartYear: latest.reviewedCareerStartYear,
        rejectionReason: latest.rejectionReason,
        createdAt: latest.createdAt instanceof Date ? latest.createdAt.toISOString() : latest.createdAt,
        updatedAt: latest.updatedAt instanceof Date ? latest.updatedAt.toISOString() : latest.updatedAt,
      },
    });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/career-verification/upload", async (req, res) => {
  try {
    const { data, mimeType } = req.body as { data: string; mimeType: string };
    if (!data || !mimeType) return void res.status(400).json({ error: "data, mimeType 필수" });
    const buffer = Buffer.from(data, "base64");
    try {
      const objectPath = await objectStorageService.saveBufferToObjectStorage(buffer, mimeType, "career-verifications");
      const origin = getRequestOrigin(req);
      return void res.json({ url: `${origin}/api/storage${objectPath}` });
    } catch {
      const ext = mimeType.split("/")[1]?.replace("jpeg", "jpg") ?? "bin";
      const filename = `career-${randomUUID()}.${ext}`;
      if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
      const domain = process.env["REPLIT_DEV_DOMAIN"] ?? "localhost";
      return void res.json({ url: `https://${domain}/api/uploads/${filename}` });
    }
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "업로드 실패" });
  }
});

router.post("/career-verification", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const { businessLicenseImageUrl } = req.body as { businessLicenseImageUrl: string };
    if (!businessLicenseImageUrl) return void res.status(400).json({ error: "사업자등록증 이미지 URL 필수" });

    // 이미 대기 중인 신청이 있으면 중복 신청 불가
    const [pending] = await db
      .select({ id: careerVerificationRequestsTable.id })
      .from(careerVerificationRequestsTable)
      .where(and(
        eq(careerVerificationRequestsTable.expertId, expertId),
        eq(careerVerificationRequestsTable.status, "pending")
      ))
      .limit(1);
    if (pending) return void res.status(409).json({ error: "이미 심사 중인 신청이 있습니다." });

    const [created] = await db
      .insert(careerVerificationRequestsTable)
      .values({ expertId, businessLicenseImageUrl, status: "pending" })
      .returning();
    return void res.status(201).json({
      id: created.id,
      status: created.status,
      createdAt: created.createdAt instanceof Date ? created.createdAt.toISOString() : created.createdAt,
    });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

function fmtRes(r: Record<string, unknown>) {
  return {
    ...r,
    scheduledAt: r.scheduledAt instanceof Date ? r.scheduledAt.toISOString() : r.scheduledAt,
    completionDate: r.completionDate instanceof Date ? r.completionDate.toISOString() : r.completionDate,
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
    requestedAt: p.requestedAt instanceof Date ? p.requestedAt.toISOString() : p.requestedAt,
    paidAt: p.paidAt instanceof Date ? p.paidAt.toISOString() : (p.paidAt ?? null),
    settlementRequestedAt: p.settlementRequestedAt instanceof Date ? p.settlementRequestedAt.toISOString() : (p.settlementRequestedAt ?? null),
    releasedAt: p.releasedAt instanceof Date ? p.releasedAt.toISOString() : (p.releasedAt ?? null),
    cancelledAt: p.cancelledAt instanceof Date ? p.cancelledAt.toISOString() : (p.cancelledAt ?? null),
  };
}

/* ====== 알림 ====== */

router.get("/notifications/stream", (req, res) => {
  const expertId = req.appUser!.id;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  addSseClient(expertId, res);
  res.write(`data: ${JSON.stringify({ type: "CONNECTED", expertId })}\n\n`);

  const heartbeat = setInterval(() => {
    res.write(": heartbeat\n\n");
  }, 25000);

  req.on("close", () => {
    clearInterval(heartbeat);
    removeSseClient(expertId, res);
  });
});

router.get("/notifications", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const page = Number(req.query.page) || 1;
    const limit = Math.min(Number(req.query.limit) || 30, 100);
    const offset = (page - 1) * limit;

    const [notifications, countResult] = await Promise.all([
      db
        .select()
        .from(expertNotificationsTable)
        .where(eq(expertNotificationsTable.expertId, expertId))
        .orderBy(desc(expertNotificationsTable.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(expertNotificationsTable)
        .where(eq(expertNotificationsTable.expertId, expertId)),
    ]);

    res.json({
      notifications: notifications.map((n) => ({
        ...n,
        createdAt: n.createdAt instanceof Date ? n.createdAt.toISOString() : n.createdAt,
      })),
      total: Number(countResult[0]?.count ?? 0),
      page,
      limit,
    });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/notifications/unread-count", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const [result] = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(expertNotificationsTable)
      .where(
        and(
          eq(expertNotificationsTable.expertId, expertId),
          not(eq(expertNotificationsTable.isRead, true))
        )
      );
    return void res.json({ count: Number(result?.count ?? 0) });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/notifications/read-all", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    await db
      .update(expertNotificationsTable)
      .set({ isRead: true })
      .where(
        and(
          eq(expertNotificationsTable.expertId, expertId),
          not(eq(expertNotificationsTable.isRead, true))
        )
      );
    return void res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/notifications/:id/read", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const id = Number(req.params.id);
    await db
      .update(expertNotificationsTable)
      .set({ isRead: true })
      .where(
        and(
          eq(expertNotificationsTable.id, id),
          eq(expertNotificationsTable.expertId, expertId)
        )
      );
    return void res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.delete("/notifications/:id", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const id = Number(req.params.id);
    await db
      .delete(expertNotificationsTable)
      .where(
        and(
          eq(expertNotificationsTable.id, id),
          eq(expertNotificationsTable.expertId, expertId)
        )
      );
    return void res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

/* ─── 문의 내역 조회 ─── */
router.get("/inquiries", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const list = await db
      .select()
      .from(inquiriesTable)
      .where(and(eq(inquiriesTable.reporterId, expertId), eq(inquiriesTable.type, "INQUIRY")))
      .orderBy(desc(inquiriesTable.createdAt));
    return void res.json({ inquiries: list });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

/* ─── 문의하기 ─── */
router.post("/inquiries", async (req, res) => {
  try {
    const expertId = req.appUser!.id;
    const expert = await db.select({ name: expertsTable.name }).from(expertsTable).where(eq(expertsTable.id, expertId)).then(r => r[0]);
    const { title, content } = req.body as { title: string; content: string };
    if (!title?.trim() || !content?.trim()) return void res.status(400).json({ error: "제목과 내용을 입력해주세요." });
    const [inq] = await db.insert(inquiriesTable).values({
      type: "INQUIRY",
      status: "OPEN",
      title: title.trim(),
      content: content.trim(),
      reporterId: expertId,
      reporterName: expert?.name ?? "전문가",
    }).returning();
    return void res.status(201).json(inq);
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
