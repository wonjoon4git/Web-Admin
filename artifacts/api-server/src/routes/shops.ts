import { Router } from "express";
import { db } from "@workspace/db";
import { shopsTable } from "@workspace/db/schema";
import { eq, ilike, or, and, sql } from "drizzle-orm";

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

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [shops, countResult] = await Promise.all([
      db.select().from(shopsTable).where(whereClause).orderBy(sql`${shopsTable.createdAt} desc`).limit(limit).offset(offset),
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
    if (!name || !address) return res.status(400).json({ error: "name and address are required" });
    const [shop] = await db.insert(shopsTable).values({
      name, address, lat: lat ?? null, lng: lng ?? null, phone: phone ?? null,
      businessHours: businessHours ?? null, categories: categories ?? [],
      tags: tags ?? [], isPublic: isPublic ?? false, region: region ?? null, imageUrl: imageUrl ?? null,
    }).returning();
    res.status(201).json(fmt(shop));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:shopId", async (req, res) => {
  try {
    const shopId = Number(req.params.shopId);
    const [shop] = await db.select().from(shopsTable).where(eq(shopsTable.id, shopId));
    if (!shop) return res.status(404).json({ error: "Shop not found" });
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
    const [shop] = await db.update(shopsTable).set({
      ...(name !== undefined && { name }), ...(address !== undefined && { address }),
      ...(lat !== undefined && { lat }), ...(lng !== undefined && { lng }),
      ...(phone !== undefined && { phone }), ...(businessHours !== undefined && { businessHours }),
      ...(categories !== undefined && { categories }), ...(tags !== undefined && { tags }),
      ...(isPublic !== undefined && { isPublic }), ...(region !== undefined && { region }),
      ...(imageUrl !== undefined && { imageUrl }), updatedAt: new Date(),
    }).where(eq(shopsTable.id, shopId)).returning();
    if (!shop) return res.status(404).json({ error: "Shop not found" });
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

router.patch("/:shopId/toggle-public", async (req, res) => {
  try {
    const shopId = Number(req.params.shopId);
    const [current] = await db.select().from(shopsTable).where(eq(shopsTable.id, shopId));
    if (!current) return res.status(404).json({ error: "Shop not found" });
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
