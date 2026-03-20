import { Router } from "express";
import { db } from "@workspace/db";
import { expertsTable, shopsTable, reviewsTable, reservationsTable, usersTable, favoritesTable } from "@workspace/db/schema";
import { eq, ilike, or, and, sql, asc, desc } from "drizzle-orm";

const router = Router();

async function recomputeShopCategories(shopId: number) {
  const experts = await db
    .select({ specialties: expertsTable.specialties })
    .from(expertsTable)
    .where(eq(expertsTable.shopId, shopId));

  const categorySet = new Set<string>();
  for (const e of experts) {
    for (const s of e.specialties ?? []) {
      categorySet.add(s);
    }
  }

  await db
    .update(shopsTable)
    .set({ categories: Array.from(categorySet), updatedAt: new Date() })
    .where(eq(shopsTable.id, shopId));
}

router.get("/", async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const search = req.query.search as string | undefined;
    const status = req.query.status as string | undefined;
    const specialty = req.query.specialty as string | undefined;
    const shopId = req.query.shopId as string | undefined;
    const dateFrom = req.query.dateFrom as string | undefined;
    const dateTo = req.query.dateTo as string | undefined;
    const sortBy = req.query.sortBy as string | undefined;
    const sortDir = req.query.sortDir === "desc" ? "desc" : "asc";

    const conditions = [] as ReturnType<typeof eq>[];

    if (search) {
      conditions.push(
        or(
          ilike(expertsTable.name, `%${search}%`),
          ilike(expertsTable.email, `%${search}%`),
          ilike(expertsTable.phone, `%${search}%`)
        )!
      );
    }

    if (status && ["PENDING", "APPROVED", "REJECTED"].includes(status)) {
      conditions.push(eq(expertsTable.approvalStatus, status));
    }

    if (specialty) {
      conditions.push(sql`${expertsTable.specialties} @> ARRAY[${specialty}]::text[]`);
    }

    if (shopId === "none") {
      conditions.push(sql`${expertsTable.shopId} IS NULL`);
    } else if (shopId && !isNaN(Number(shopId))) {
      conditions.push(eq(expertsTable.shopId, Number(shopId)));
    }

    if (dateFrom) {
      conditions.push(sql`${expertsTable.createdAt} >= ${new Date(dateFrom)}`);
    }
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      conditions.push(sql`${expertsTable.createdAt} <= ${end}`);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const reviewCountExpr = sql<number>`(SELECT COUNT(*)::int FROM reviews WHERE reviews.expert_id = experts.id)`;
    const favoriteCountExpr = sql<number>`(SELECT COUNT(*)::int FROM favorites WHERE favorites.expert_id = experts.id)`;

    const sortableColumns: Record<string, ReturnType<typeof sql>> = {
      name: sql`experts.name`,
      email: sql`experts.email`,
      phone: sql`experts.phone`,
      createdAt: sql`experts.created_at`,
      status: sql`experts.approval_status`,
      shopName: sql`shops.name`,
      reviewCount: reviewCountExpr,
    };

    const sortCol = sortBy && sortableColumns[sortBy] ? sortableColumns[sortBy] : sql`experts.name`;
    const orderByExpr = sortDir === "desc" ? desc(sortCol) : asc(sortCol);

    const [experts, countResult] = await Promise.all([
      db
        .select({
          id: expertsTable.id,
          name: expertsTable.name,
          email: expertsTable.email,
          phone: expertsTable.phone,
          specialties: expertsTable.specialties,
          serviceCategories: expertsTable.serviceCategories,
          shopId: expertsTable.shopId,
          approvalStatus: expertsTable.approvalStatus,
          rejectReason: expertsTable.rejectReason,
          adminMemo: expertsTable.adminMemo,
          createdAt: expertsTable.createdAt,
          updatedAt: expertsTable.updatedAt,
          reviewCount: reviewCountExpr,
          favoriteCount: favoriteCountExpr,
        })
        .from(expertsTable)
        .leftJoin(shopsTable, eq(expertsTable.shopId, shopsTable.id))
        .where(whereClause)
        .orderBy(orderByExpr)
        .limit(limit)
        .offset(offset),
      db.select({ count: sql<number>`count(*)` }).from(expertsTable).where(whereClause),
    ]);

    const total = Number(countResult[0]?.count || 0);
    res.json({
      experts: experts.map(e => ({
        ...e,
        createdAt: e.createdAt instanceof Date ? e.createdAt.toISOString() : e.createdAt,
        updatedAt: e.updatedAt instanceof Date ? e.updatedAt.toISOString() : e.updatedAt,
        reviewCount: Number(e.reviewCount ?? 0),
        favoriteCount: Number(e.favoriteCount ?? 0),
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:expertId", async (req, res) => {
  try {
    const expertId = Number(req.params.expertId);
    const [expert] = await db.select().from(expertsTable).where(eq(expertsTable.id, expertId));
    if (!expert) return void res.status(404).json({ error: "Expert not found" });
    const [favRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(favoritesTable)
      .where(eq(favoritesTable.expertId, expertId));
    res.json({ ...formatExpert(expert), favoriteCount: Number(favRow?.count ?? 0) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:expertId/favorites", async (req, res) => {
  try {
    const expertId = Number(req.params.expertId);
    const rows = await db
      .select({
        id: favoritesTable.id,
        userId: favoritesTable.userId,
        createdAt: favoritesTable.createdAt,
        userName: usersTable.name,
        userEmail: usersTable.email,
        userPhone: usersTable.phone,
      })
      .from(favoritesTable)
      .leftJoin(usersTable, eq(favoritesTable.userId, usersTable.id))
      .where(eq(favoritesTable.expertId, expertId))
      .orderBy(desc(favoritesTable.createdAt));
    res.json({
      count: rows.length,
      users: rows.map(r => ({
        ...r,
        createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
      })),
    });
  } catch (err) { console.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.get("/:expertId/reviews", async (req, res) => {
  try {
    const expertId = Number(req.params.expertId);
    const category = req.query.category as string | undefined;
    const service = req.query.service as string | undefined;

    const conditions: any[] = [eq(reviewsTable.expertId, expertId)];

    if (category) {
      conditions.push(sql`${shopsTable.categories}[1] = ${category}`);
    }
    if (service) {
      conditions.push(eq(reservationsTable.serviceTitle, service));
    }

    const [reviews, countResult] = await Promise.all([
      db.select({
        id: reviewsTable.id,
        userId: reviewsTable.userId,
        shopId: reviewsTable.shopId,
        expertId: reviewsTable.expertId,
        reservationId: reviewsTable.reservationId,
        rating: reviewsTable.rating,
        content: reviewsTable.content,
        photos: reviewsTable.photos,
        createdAt: reviewsTable.createdAt,
        shopName: shopsTable.name,
        shopCategories: shopsTable.categories,
        userName: usersTable.name,
        serviceTitle: reservationsTable.serviceTitle,
      })
        .from(reviewsTable)
        .leftJoin(shopsTable, eq(reviewsTable.shopId, shopsTable.id))
        .leftJoin(usersTable, eq(reviewsTable.userId, usersTable.id))
        .leftJoin(reservationsTable, eq(reviewsTable.reservationId, reservationsTable.id))
        .where(and(...conditions))
        .orderBy(desc(reviewsTable.createdAt))
        .limit(100),
      db.select({ count: sql<number>`count(*)` })
        .from(reviewsTable)
        .leftJoin(shopsTable, eq(reviewsTable.shopId, shopsTable.id))
        .leftJoin(reservationsTable, eq(reviewsTable.reservationId, reservationsTable.id))
        .where(and(...conditions)),
    ]);

    const totalCount = Number(countResult[0]?.count || 0);
    res.json({
      totalCount,
      reviews: reviews.map(r => ({
        ...r,
        category: r.shopCategories?.[0] ?? null,
        shopCategories: undefined,
        createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:expertId/profile", async (req, res) => {
  try {
    const expertId = Number(req.params.expertId);
    const { name, email, phone, password, specialties, serviceCategories } = req.body;
    const updateData: Partial<typeof expertsTable.$inferInsert> & { updatedAt: Date } = { updatedAt: new Date() };
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) updateData.email = email;
    if (phone !== undefined) updateData.phone = phone;
    if (password !== undefined) {
      const bcrypt = await import("bcryptjs");
      updateData.passwordHash = await bcrypt.default.hash(password, 10);
    }
    if (specialties !== undefined) updateData.specialties = specialties;
    if (serviceCategories !== undefined) updateData.serviceCategories = serviceCategories;

    const [expert] = await db.update(expertsTable).set(updateData).where(eq(expertsTable.id, expertId)).returning();
    if (!expert) return void res.status(404).json({ error: "Expert not found" });

    if (specialties !== undefined && expert.shopId) {
      await recomputeShopCategories(expert.shopId);
    }

    res.json(formatExpert(expert));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:expertId/shop", async (req, res) => {
  try {
    const expertId = Number(req.params.expertId);
    const { shopId } = req.body;

    const [before] = await db.select({ shopId: expertsTable.shopId }).from(expertsTable).where(eq(expertsTable.id, expertId));
    const oldShopId = before?.shopId ?? null;
    const newShopId = shopId === null || shopId === undefined ? null : Number(shopId);

    const [expert] = await db
      .update(expertsTable)
      .set({ shopId: newShopId, updatedAt: new Date() })
      .where(eq(expertsTable.id, expertId))
      .returning();
    if (!expert) return void res.status(404).json({ error: "Expert not found" });

    if (oldShopId && oldShopId !== newShopId) {
      await recomputeShopCategories(oldShopId);
    }
    if (newShopId) {
      await recomputeShopCategories(newShopId);
    }

    let shopName: string | null = null;
    if (expert.shopId) {
      const [shop] = await db.select({ name: shopsTable.name }).from(shopsTable).where(eq(shopsTable.id, expert.shopId));
      shopName = shop?.name ?? null;
    }
    res.json({ ...formatExpert(expert), shopName });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:expertId/approve", async (req, res) => {
  try {
    const expertId = Number(req.params.expertId);
    const [expert] = await db.update(expertsTable).set({
      approvalStatus: "APPROVED",
      rejectReason: null,
      updatedAt: new Date(),
    }).where(eq(expertsTable.id, expertId)).returning();
    if (!expert) return void res.status(404).json({ error: "Expert not found" });
    res.json(formatExpert(expert));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:expertId/reject", async (req, res) => {
  try {
    const expertId = Number(req.params.expertId);
    const { reason, adminMemo } = req.body;
    const [expert] = await db.update(expertsTable).set({
      approvalStatus: "REJECTED",
      rejectReason: reason ?? null,
      ...(adminMemo !== undefined && { adminMemo }),
      updatedAt: new Date(),
    }).where(eq(expertsTable.id, expertId)).returning();
    if (!expert) return void res.status(404).json({ error: "Expert not found" });
    res.json(formatExpert(expert));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:expertId/memo", async (req, res) => {
  try {
    const expertId = Number(req.params.expertId);
    const { adminMemo } = req.body;
    const [expert] = await db.update(expertsTable).set({
      adminMemo,
      updatedAt: new Date(),
    }).where(eq(expertsTable.id, expertId)).returning();
    if (!expert) return void res.status(404).json({ error: "Expert not found" });
    res.json(formatExpert(expert));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

function formatExpert(expert: Record<string, unknown>) {
  const { passwordHash: _pw, ...rest } = expert;
  return {
    ...rest,
    createdAt: expert.createdAt instanceof Date ? expert.createdAt.toISOString() : expert.createdAt,
    updatedAt: expert.updatedAt instanceof Date ? expert.updatedAt.toISOString() : expert.updatedAt,
  };
}

export default router;
