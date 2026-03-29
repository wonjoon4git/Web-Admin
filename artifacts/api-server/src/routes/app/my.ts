import { Router } from "express";
import { db } from "@workspace/db";
import { reservationsTable, favoritesTable, reviewsTable, shopsTable, expertsTable, usersTable, expertServicesTable, userAddressesTable, paymentRequestsTable } from "@workspace/db/schema";
import { eq, and, sql, desc, asc } from "drizzle-orm";
import { requireUserAuth } from "../../middleware/jwt";

const router = Router();

router.use(requireUserAuth);

router.get("/reservations", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const status = req.query.status as string | undefined;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 50;
    const offset = (page - 1) * limit;

    const conditions = [eq(reservationsTable.customerId, userId)] as ReturnType<typeof eq>[];
    if (status) {
      conditions.push(eq(reservationsTable.status, status));
    }

    const whereClause = and(...conditions);

    const [reservations, countResult] = await Promise.all([
      db.select().from(reservationsTable).where(whereClause).orderBy(desc(reservationsTable.createdAt)).limit(limit).offset(offset),
      db.select({ count: sql`count(*)` }).from(reservationsTable).where(whereClause),
    ]);

    const expertIds = reservations.map(r => r.expertId).filter(Boolean) as number[];
    const shopIds = reservations.map(r => r.shopId).filter(Boolean) as number[];
    const reservationIds = reservations.map(r => r.id);
    let expertMap: Record<number, { profileImageUrl: string | null; phone: string | null }> = {};
    let shopMap: Record<number, { phone: string | null; address: string }> = {};
    let reviewedReservationIds = new Set<number>();

    const fetchPromises: Promise<void>[] = [];

    if (expertIds.length > 0) {
      fetchPromises.push(
        db.select({ id: expertsTable.id, profileImageUrl: expertsTable.profileImageUrl, phone: expertsTable.phone })
          .from(expertsTable)
          .where(sql`${expertsTable.id} IN (${sql.join(expertIds.map(id => sql`${id}`), sql`, `)})`)
          .then(experts => { for (const e of experts) expertMap[e.id] = { profileImageUrl: e.profileImageUrl ?? null, phone: e.phone ?? null }; })
      );
    }
    if (shopIds.length > 0) {
      fetchPromises.push(
        db.select({ id: shopsTable.id, phone: shopsTable.phone, address: shopsTable.address })
          .from(shopsTable)
          .where(sql`${shopsTable.id} IN (${sql.join(shopIds.map(id => sql`${id}`), sql`, `)})`)
          .then(shops => { for (const s of shops) shopMap[s.id] = { phone: s.phone ?? null, address: s.address }; })
      );
    }
    if (reservationIds.length > 0) {
      fetchPromises.push(
        db.select({ reservationId: reviewsTable.reservationId })
          .from(reviewsTable)
          .where(sql`${reviewsTable.reservationId} IN (${sql.join(reservationIds.map(id => sql`${id}`), sql`, `)})`)
          .then(rows => { for (const row of rows) if (row.reservationId != null) reviewedReservationIds.add(row.reservationId); })
      );
    }

    let paymentStatusMap: Record<number, string | null> = {};
    if (reservationIds.length > 0) {
      fetchPromises.push(
        db.select({
          reservationId: paymentRequestsTable.reservationId,
          status: paymentRequestsTable.status,
          id: paymentRequestsTable.id,
        }).from(paymentRequestsTable)
          .where(sql`${paymentRequestsTable.reservationId} IN (${sql.join(reservationIds.map(id => sql`${id}`), sql`, `)})`)
          .orderBy(desc(paymentRequestsTable.id))
          .then(rows => {
            for (const row of rows) {
              if (!(row.reservationId in paymentStatusMap)) {
                const s = row.status;
                paymentStatusMap[row.reservationId] = (s === "CANCELLED" || s === "REFUNDED") ? null : s;
              }
            }
          })
      );
    }

    await Promise.all(fetchPromises);

    const total = Number(countResult[0]?.count || 0);
    res.json({
      reservations: reservations.map(r => ({
        ...fmtRes(r),
        expertProfileImageUrl: r.expertId ? expertMap[r.expertId]?.profileImageUrl ?? null : null,
        expertPhone: r.expertId ? expertMap[r.expertId]?.phone ?? null : null,
        shopAddress: r.shopId ? shopMap[r.shopId]?.address ?? null : null,
        shopPhone: r.shopId ? shopMap[r.shopId]?.phone ?? null : null,
        hasReview: reviewedReservationIds.has(r.id),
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

router.get("/favorites", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const favorites = await db.select().from(favoritesTable)
      .where(eq(favoritesTable.userId, userId))
      .orderBy(desc(favoritesTable.createdAt));

    const shopIds = favorites.map(f => f.shopId).filter(Boolean) as number[];
    const expertIds = favorites.map(f => f.expertId).filter(Boolean) as number[];

    type ShopInfo = {
      id: number; name: string; address: string | null; region: string | null;
      imageUrl: string | null; galleryImages: string[]; categories: string[]; lat: number | null; lng: number | null;
      rating: number; reviewCount: number; serviceTags: string[];
    };
    let shops: Record<number, ShopInfo> = {};
    let experts: Record<number, { id: number; name: string; profileImageUrl: string | null; specialties: string[] }> = {};

    if (shopIds.length > 0) {
      const idList = sql.join(shopIds.map(id => sql`${id}`), sql`, `);
      const [shopRows, reviewStats, svcTagRows] = await Promise.all([
        db.select().from(shopsTable).where(sql`${shopsTable.id} IN (${idList})`),
        db.select({
          shopId: reviewsTable.shopId,
          avg: sql<number>`ROUND(AVG(${reviewsTable.rating})::numeric, 1)`,
          count: sql<number>`COUNT(*)::int`,
        }).from(reviewsTable).where(sql`${reviewsTable.shopId} IN (${idList})`).groupBy(reviewsTable.shopId),
        db.select({ shopId: expertsTable.shopId, title: expertServicesTable.title })
          .from(expertServicesTable)
          .innerJoin(expertsTable, eq(expertServicesTable.expertId, expertsTable.id))
          .where(and(
            sql`${expertsTable.shopId} IN (${sql.join(shopIds.map(id => sql`${id}`), sql`, `)})`,
            eq(expertServicesTable.isActive, true),
            eq(expertsTable.approvalStatus, "APPROVED"),
          ))
          .orderBy(asc(expertServicesTable.id)),
      ]);

      const ratingMap: Record<number, { avg: number; count: number }> = {};
      for (const s of reviewStats) {
        if (s.shopId != null) ratingMap[s.shopId] = { avg: Number(s.avg), count: Number(s.count) };
      }
      const tagMap: Record<number, string[]> = {};
      for (const row of svcTagRows) {
        if (!row.shopId) continue;
        if (!tagMap[row.shopId]) tagMap[row.shopId] = [];
        const seen = new Set(tagMap[row.shopId]);
        if (!seen.has(row.title) && tagMap[row.shopId].length < 4) tagMap[row.shopId].push(row.title);
      }

      shops = Object.fromEntries(shopRows.map(s => [s.id, {
        id: s.id, name: s.name, address: s.address ?? null, region: s.region ?? null,
        imageUrl: s.imageUrl ?? null, galleryImages: s.galleryImages ?? [], categories: s.categories ?? [],
        lat: s.lat ?? null, lng: s.lng ?? null,
        rating: ratingMap[s.id]?.avg ?? 0,
        reviewCount: ratingMap[s.id]?.count ?? 0,
        serviceTags: tagMap[s.id] ?? [],
      }]));
    }

    if (expertIds.length > 0) {
      const expertRows = await db.select().from(expertsTable)
        .where(sql`${expertsTable.id} IN (${sql.join(expertIds.map(id => sql`${id}`), sql`, `)})`);
      experts = Object.fromEntries(expertRows.map(e => [e.id, { id: e.id, name: e.name, profileImageUrl: e.profileImageUrl, specialties: e.specialties }]));
    }

    res.json({
      favorites: favorites.map(f => ({
        id: f.id,
        shopId: f.shopId,
        expertId: f.expertId,
        shop: f.shopId ? shops[f.shopId] ?? null : null,
        expert: f.expertId ? experts[f.expertId] ?? null : null,
        createdAt: f.createdAt instanceof Date ? f.createdAt.toISOString() : f.createdAt,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/reviews", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const rows = await db
      .select({
        id: reviewsTable.id,
        rating: reviewsTable.rating,
        content: reviewsTable.content,
        photos: reviewsTable.photos,
        createdAt: reviewsTable.createdAt,
        shopId: reviewsTable.shopId,
        expertId: reviewsTable.expertId,
        reservationId: reviewsTable.reservationId,
        shopName: shopsTable.name,
        expertName: expertsTable.name,
        expertProfileImageUrl: expertsTable.profileImageUrl,
      })
      .from(reviewsTable)
      .leftJoin(shopsTable, eq(reviewsTable.shopId, shopsTable.id))
      .leftJoin(expertsTable, eq(reviewsTable.expertId, expertsTable.id))
      .where(eq(reviewsTable.userId, userId))
      .orderBy(desc(reviewsTable.createdAt));

    res.json({
      reviews: rows.map((r) => ({
        ...r,
        createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
      })),
      total: rows.length,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/addresses", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const rows = await db.select().from(userAddressesTable)
      .where(eq(userAddressesTable.userId, userId))
      .orderBy(asc(userAddressesTable.createdAt));
    res.json({ addresses: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/addresses", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const { label, address, detailAddress, lat, lng } = req.body;
    if (!label?.trim() || !address?.trim()) {
      return void res.status(400).json({ error: "주소명과 주소는 필수입니다." });
    }
    const existing = await db.select().from(userAddressesTable).where(eq(userAddressesTable.userId, userId));
    const shouldBePrimary = existing.length === 0;
    const [row] = await db.insert(userAddressesTable).values({
      userId,
      label: label.trim(),
      address: address.trim(),
      detailAddress: detailAddress?.trim() || null,
      lat: lat != null ? Number(lat) : null,
      lng: lng != null ? Number(lng) : null,
      isPrimary: shouldBePrimary,
    }).returning();
    res.status(201).json({ address: row });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/addresses/:addressId", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const addressId = Number(req.params.addressId);
    const { label, detailAddress } = req.body;
    if (!label?.trim()) return void res.status(400).json({ error: "주소명은 필수입니다." });
    const [row] = await db.update(userAddressesTable)
      .set({ label: label.trim(), detailAddress: detailAddress?.trim() || null })
      .where(and(eq(userAddressesTable.id, addressId), eq(userAddressesTable.userId, userId)))
      .returning();
    if (!row) return void res.status(404).json({ error: "주소를 찾을 수 없습니다." });
    res.json({ address: row });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/addresses/:addressId/primary", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const addressId = Number(req.params.addressId);
    const [target] = await db.select().from(userAddressesTable)
      .where(and(eq(userAddressesTable.id, addressId), eq(userAddressesTable.userId, userId)));
    if (!target) return void res.status(404).json({ error: "주소를 찾을 수 없습니다." });
    await db.update(userAddressesTable).set({ isPrimary: false }).where(eq(userAddressesTable.userId, userId));
    await db.update(userAddressesTable).set({ isPrimary: true }).where(eq(userAddressesTable.id, addressId));
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.delete("/addresses/:addressId", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const addressId = Number(req.params.addressId);
    await db.delete(userAddressesTable)
      .where(and(eq(userAddressesTable.id, addressId), eq(userAddressesTable.userId, userId)));
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.patch("/profile", async (req, res) => {
  try {
    const userId = req.appUser!.id;
    const { name, profileImageUrl } = req.body as { name?: string; profileImageUrl?: string };
    const updates: Record<string, unknown> = {};
    if (name !== undefined) updates.name = name.trim();
    if (profileImageUrl !== undefined) updates.profileImageUrl = profileImageUrl;
    if (Object.keys(updates).length === 0) {
      res.status(400).json({ error: "변경사항 없음" });
      return;
    }
    const [updated] = await db.update(usersTable).set(updates).where(eq(usersTable.id, userId)).returning();
    res.json({ user: { id: updated.id, name: updated.name, email: updated.email } });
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
