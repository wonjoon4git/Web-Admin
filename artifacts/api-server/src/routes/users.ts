import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, reviewsTable, reservationsTable, shopsTable, expertsTable, favoritesTable } from "@workspace/db/schema";
import { eq, ilike, or, and, sql, asc, desc, gte, lte } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const search      = req.query.search      as string | undefined;
    const loginMethod = req.query.loginMethod as string | undefined;
    const hasPassword = req.query.hasPassword as string | undefined;
    const dateFrom    = req.query.dateFrom    as string | undefined;
    const dateTo      = req.query.dateTo      as string | undefined;
    const marketing   = req.query.marketing   as string | undefined;

    const conditions: any[] = [];

    if (search) {
      conditions.push(or(
        ilike(usersTable.name,  `%${search}%`),
        ilike(usersTable.email, `%${search}%`),
        ilike(usersTable.phone, `%${search}%`),
      ));
    }
    if (loginMethod) conditions.push(eq(usersTable.loginMethod, loginMethod));
    if (hasPassword === "true")  conditions.push(eq(usersTable.hasPassword, true));
    if (hasPassword === "false") conditions.push(eq(usersTable.hasPassword, false));
    if (dateFrom) conditions.push(gte(usersTable.createdAt, new Date(dateFrom)));
    if (dateTo)   { const d = new Date(dateTo); d.setHours(23,59,59,999); conditions.push(lte(usersTable.createdAt, d)); }
    if (marketing === "sms")   conditions.push(eq(usersTable.agreedMarketingSms, true));
    if (marketing === "email") conditions.push(eq(usersTable.agreedMarketingEmail, true));
    if (marketing === "both")  { conditions.push(eq(usersTable.agreedMarketingSms, true)); conditions.push(eq(usersTable.agreedMarketingEmail, true)); }

    const sortBy  = req.query.sortBy  as string | undefined;
    const sortDir = req.query.sortDir === "desc" ? "desc" : "asc";

    const sortableColumns: Record<string, ReturnType<typeof sql>> = {
      name:        sql`users.name`,
      email:       sql`users.email`,
      phone:       sql`users.phone`,
      loginMethod: sql`users.login_method`,
      createdAt:   sql`users.created_at`,
    };
    const sortCol     = sortBy && sortableColumns[sortBy] ? sortableColumns[sortBy] : sql`users.created_at`;
    const orderByExpr = sortDir === "asc" ? asc(sortCol) : desc(sortCol);

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [users, countResult] = await Promise.all([
      db.select().from(usersTable).where(whereClause).orderBy(orderByExpr).limit(limit).offset(offset),
      db.select({ count: sql<number>`count(*)` }).from(usersTable).where(whereClause),
    ]);

    const total = Number(countResult[0]?.count || 0);
    res.json({ users: users.map(formatUser), total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:userId", async (req, res) => {
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, Number(req.params.userId)));
    if (!user) return void res.status(404).json({ error: "User not found" });
    res.json(formatUser(user));
  } catch (err) { console.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.get("/:userId/reservations", async (req, res) => {
  try {
    const reservations = await db.select().from(reservationsTable)
      .where(eq(reservationsTable.customerId, Number(req.params.userId)))
      .orderBy(desc(reservationsTable.createdAt)).limit(50);
    res.json(reservations.map(r => ({
      ...r,
      createdAt:   r.createdAt   instanceof Date ? r.createdAt.toISOString()   : r.createdAt,
      scheduledAt: r.scheduledAt instanceof Date ? r.scheduledAt.toISOString() : r.scheduledAt,
    })));
  } catch (err) { console.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.get("/:userId/reviews", async (req, res) => {
  try {
    const reviews = await db.select({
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
      expertName: expertsTable.name,
      serviceTitle: reservationsTable.serviceTitle,
    })
      .from(reviewsTable)
      .leftJoin(shopsTable, eq(reviewsTable.shopId, shopsTable.id))
      .leftJoin(expertsTable, eq(reviewsTable.expertId, expertsTable.id))
      .leftJoin(reservationsTable, eq(reviewsTable.reservationId, reservationsTable.id))
      .where(eq(reviewsTable.userId, Number(req.params.userId)))
      .orderBy(desc(reviewsTable.createdAt)).limit(50);
    res.json(reviews.map(r => ({
      ...r,
      category: r.shopCategories?.[0] ?? null,
      shopCategories: undefined,
      createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
    })));
  } catch (err) { console.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.get("/:userId/favorites", async (req, res) => {
  try {
    const userId = Number(req.params.userId);
    const rows = await db
      .select({
        id: favoritesTable.id,
        expertId: favoritesTable.expertId,
        shopId: favoritesTable.shopId,
        createdAt: favoritesTable.createdAt,
        expertName: expertsTable.name,
        expertProfileImageUrl: expertsTable.profileImageUrl,
        expertSpecialties: expertsTable.specialties,
        shopName: shopsTable.name,
      })
      .from(favoritesTable)
      .leftJoin(expertsTable, eq(favoritesTable.expertId, expertsTable.id))
      .leftJoin(shopsTable, eq(favoritesTable.shopId, shopsTable.id))
      .where(eq(favoritesTable.userId, userId))
      .orderBy(desc(favoritesTable.createdAt));
    res.json(rows.map(r => ({
      ...r,
      createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
    })));
  } catch (err) { console.error(err); res.status(500).json({ error: "Internal server error" }); }
});

function formatUser(u: any) {
  /* 불필요한 중요정보 평문 노출 방지:
   *  내부 식별자 및 비밀번호 해시는 응답에서 제거 */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { passwordHash, kakaoId, naverId, ...safe } = u;
  return {
    ...safe,
    createdAt: safe.createdAt instanceof Date ? safe.createdAt.toISOString() : safe.createdAt,
    updatedAt: safe.updatedAt instanceof Date ? safe.updatedAt.toISOString() : safe.updatedAt,
  };
}

export default router;
