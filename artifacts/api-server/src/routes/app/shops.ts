import { Router } from "express";
import { db } from "@workspace/db";
import { shopsTable, expertsTable, expertServicesTable, reviewsTable } from "@workspace/db/schema";
import { eq, ilike, or, and, sql, asc } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const search = req.query.search as string | undefined;
    const category = req.query.category as string | undefined;
    const region = req.query.region as string | undefined;
    const lat = req.query.lat ? Number(req.query.lat) : undefined;
    const lng = req.query.lng ? Number(req.query.lng) : undefined;
    const radius = req.query.radius ? Number(req.query.radius) : 10;

    const conditions: any[] = [eq(shopsTable.isPublic, true)];

    if (search) {
      conditions.push(or(ilike(shopsTable.name, `%${search}%`), ilike(shopsTable.address, `%${search}%`)));
    }
    if (category) {
      conditions.push(sql`${shopsTable.categories} @> ARRAY[${category}]::text[]`);
    }
    if (region) {
      conditions.push(ilike(shopsTable.region, `%${region}%`));
    }

    const whereClause = and(...conditions);

    let orderClause;
    if (lat !== undefined && lng !== undefined) {
      orderClause = sql`(COALESCE(${shopsTable.lat}, 0) - ${lat})^2 + (COALESCE(${shopsTable.lng}, 0) - ${lng})^2 ASC`;
    } else {
      orderClause = asc(shopsTable.name);
    }

    const [shops, countResult] = await Promise.all([
      db.select().from(shopsTable).where(whereClause).orderBy(orderClause).limit(limit).offset(offset),
      db.select({ count: sql`count(*)` }).from(shopsTable).where(whereClause),
    ]);

    const total = Number(countResult[0]?.count || 0);
    res.json({ shops: shops.map(fmt), total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.get("/:shopId", async (req, res) => {
  try {
    const shopId = Number(req.params.shopId);
    const [shop] = await db.select().from(shopsTable).where(and(eq(shopsTable.id, shopId), eq(shopsTable.isPublic, true)));
    if (!shop) return res.status(404).json({ error: "업장을 찾을 수 없습니다." });

    const experts = await db
      .select()
      .from(expertsTable)
      .where(and(eq(expertsTable.shopId, shopId), eq(expertsTable.approvalStatus, "APPROVED")))
      .orderBy(asc(expertsTable.name));

    res.json({
      ...fmt(shop),
      experts: experts.map(e => ({
        id: e.id,
        name: e.name,
        phone: e.phone,
        profileImageUrl: e.profileImageUrl,
        specialties: e.specialties,
        serviceCategories: e.serviceCategories,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

function fmt(s: any) {
  return {
    ...s,
    createdAt: s.createdAt instanceof Date ? s.createdAt.toISOString() : s.createdAt,
    updatedAt: s.updatedAt instanceof Date ? s.updatedAt.toISOString() : s.updatedAt,
  };
}

export default router;
