import { Router } from "express";
import { db } from "@workspace/db";
import { shopsTable, expertsTable, reviewsTable } from "@workspace/db/schema";
import { eq, ilike, or, and, sql, asc, desc } from "drizzle-orm";
import { geocodeAddress } from "../lib/geocode";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const search = req.query.search as string | undefined;
    const category = req.query.category as string | undefined;
    const region = req.query.region as string | undefined;
    const isPublicParam = req.query.isPublic as string | undefined;
    const dateFrom = req.query.dateFrom as string | undefined;
    const dateTo = req.query.dateTo as string | undefined;

    const conditions: any[] = [];

    if (search) {
      conditions.push(or(ilike(shopsTable.name, `%${search}%`), ilike(shopsTable.address, `%${search}%`)));
    }
    if (region) conditions.push(ilike(shopsTable.region, `%${region}%`));
    if (isPublicParam !== undefined && isPublicParam !== "") {
      conditions.push(eq(shopsTable.isPublic, isPublicParam === "true"));
    }
    if (category) {
      conditions.push(sql`${shopsTable.categories} @> ARRAY[${category}]::text[]`);
    }
    if (dateFrom) {
      conditions.push(sql`${shopsTable.createdAt} >= ${new Date(dateFrom)}`);
    }
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      conditions.push(sql`${shopsTable.createdAt} <= ${end}`);
    }

    const sortBy  = req.query.sortBy  as string | undefined;
    const sortDir = req.query.sortDir === "desc" ? "desc" : "asc";

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const avgRatingSubq = db
      .select({ shopId: reviewsTable.shopId, avg: sql<number>`avg(${reviewsTable.rating})`.as("avg_rating") })
      .from(reviewsTable)
      .groupBy(reviewsTable.shopId)
      .as("r");

    if (sortBy === "avgRating") {
      const orderByExpr = sortDir === "desc" ? desc(sql`coalesce(r.avg_rating, 0)`) : asc(sql`coalesce(r.avg_rating, 0)`);
      const [shops, countResult] = await Promise.all([
        db.select({ shop: shopsTable, avgRating: sql<number>`coalesce(r.avg_rating, 0)` })
          .from(shopsTable)
          .leftJoin(avgRatingSubq, eq(shopsTable.id, avgRatingSubq.shopId))
          .where(whereClause)
          .orderBy(orderByExpr)
          .limit(limit)
          .offset(offset),
        db.select({ count: sql`count(*)` }).from(shopsTable).where(whereClause),
      ]);
      const total = Number(countResult[0]?.count || 0);
      res.json({ shops: shops.map((r) => ({ ...fmt(r.shop), averageRating: r.avgRating })), total, page, limit, totalPages: Math.ceil(total / limit) });
      return;
    }

    const sortableColumns: Record<string, ReturnType<typeof sql>> = {
      name:      sql`shops.name`,
      region:    sql`shops.region`,
      isPublic:  sql`shops.is_public`,
      createdAt: sql`shops.created_at`,
    };
    const sortCol      = sortBy && sortableColumns[sortBy] ? sortableColumns[sortBy] : sql`shops.name`;
    const orderByExpr  = sortDir === "desc" ? desc(sortCol) : asc(sortCol);

    const [shops, countResult] = await Promise.all([
      db.select().from(shopsTable).where(whereClause).orderBy(orderByExpr).limit(limit).offset(offset),
      db.select({ count: sql`count(*)` }).from(shopsTable).where(whereClause),
    ]);

    const total = Number(countResult[0]?.count || 0);
    res.json({ shops: shops.map(fmt), total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { name, address, lat, lng, phone, businessHours, categories, tags, isPublic, region, imageUrl } = req.body;
    if (!name || !address) return void res.status(400).json({ error: "name and address are required" });
    let finalLat = lat ?? null;
    let finalLng = lng ?? null;
    if ((!finalLat || !finalLng) && address) {
      const coords = await geocodeAddress(address);
      if (coords) { finalLat = coords.lat; finalLng = coords.lng; }
    }
    const [shop] = await db.insert(shopsTable).values({
      name, address, lat: finalLat, lng: finalLng, phone: phone ?? null,
      businessHours: businessHours ?? null, categories: categories ?? [],
      tags: tags ?? [], isPublic: isPublic ?? false, region: region ?? null, imageUrl: imageUrl ?? null,
    }).returning();
    res.status(201).json(fmt(shop));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:shopId/experts", async (req, res) => {
  try {
    const shopId = Number(req.params.shopId);
    const [shop] = await db.select().from(shopsTable).where(eq(shopsTable.id, shopId));
    if (!shop) return void res.status(404).json({ error: "Shop not found" });

    const experts = await db
      .select()
      .from(expertsTable)
      .where(eq(expertsTable.shopId, shopId))
      .orderBy(asc(expertsTable.name));

    res.json({
      shop: fmt(shop),
      experts: experts.map(e => ({
        id: e.id,
        name: e.name,
        email: e.email,
        phone: e.phone,
        approvalStatus: e.approvalStatus,
        specialties: e.specialties,
        serviceCategories: e.serviceCategories,
        profileImageUrl: e.profileImageUrl,
        createdAt: e.createdAt instanceof Date ? e.createdAt.toISOString() : e.createdAt,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:shopId", async (req, res) => {
  try {
    const shopId = Number(req.params.shopId);
    const [shop] = await db.select().from(shopsTable).where(eq(shopsTable.id, shopId));
    if (!shop) return void res.status(404).json({ error: "Shop not found" });
    res.json(fmt(shop));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/:shopId", async (req, res) => {
  try {
    const shopId = Number(req.params.shopId);
    const { name, address, lat, lng, phone, businessHours, categories, tags, isPublic, region, imageUrl } = req.body;
    let resolvedLat = lat;
    let resolvedLng = lng;
    if (address !== undefined && (!lat && !lng)) {
      const coords = await geocodeAddress(address);
      if (coords) { resolvedLat = coords.lat; resolvedLng = coords.lng; }
    }
    const [shop] = await db.update(shopsTable).set({
      ...(name !== undefined && { name }), ...(address !== undefined && { address }),
      ...(resolvedLat !== undefined && { lat: resolvedLat }), ...(resolvedLng !== undefined && { lng: resolvedLng }),
      ...(phone !== undefined && { phone }), ...(businessHours !== undefined && { businessHours }),
      ...(categories !== undefined && { categories }), ...(tags !== undefined && { tags }),
      ...(isPublic !== undefined && { isPublic }), ...(region !== undefined && { region }),
      ...(imageUrl !== undefined && { imageUrl }), updatedAt: new Date(),
    }).where(eq(shopsTable.id, shopId)).returning();
    if (!shop) return void res.status(404).json({ error: "Shop not found" });
    res.json(fmt(shop));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/:shopId", async (req, res) => {
  try {
    await db.delete(shopsTable).where(eq(shopsTable.id, Number(req.params.shopId)));
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:shopId/images", async (req, res) => {
  try {
    const shopId = Number(req.params.shopId);
    const { imageUrl, galleryImages } = req.body;
    const updateData: any = { updatedAt: new Date() };
    if (imageUrl !== undefined) updateData.imageUrl = imageUrl;
    if (galleryImages !== undefined) updateData.galleryImages = galleryImages;
    const [shop] = await db.update(shopsTable).set(updateData).where(eq(shopsTable.id, shopId)).returning();
    if (!shop) return void res.status(404).json({ error: "Shop not found" });
    res.json(fmt(shop));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:shopId/toggle-public", async (req, res) => {
  try {
    const shopId = Number(req.params.shopId);
    const [current] = await db.select().from(shopsTable).where(eq(shopsTable.id, shopId));
    if (!current) return void res.status(404).json({ error: "Shop not found" });
    const [shop] = await db.update(shopsTable).set({ isPublic: !current.isPublic, updatedAt: new Date() }).where(eq(shopsTable.id, shopId)).returning();
    res.json(fmt(shop));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

function fmt(s: any) {
  return { ...s, createdAt: s.createdAt instanceof Date ? s.createdAt.toISOString() : s.createdAt, updatedAt: s.updatedAt instanceof Date ? s.updatedAt.toISOString() : s.updatedAt };
}

export default router;
