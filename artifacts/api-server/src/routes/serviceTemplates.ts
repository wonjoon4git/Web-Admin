import { Router } from "express";
import { db } from "@workspace/db";
import { serviceTemplatesTable } from "@workspace/db/schema";
import { eq, and, sql } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const category = req.query.category as string | undefined;
    const isActiveParam = req.query.isActive as string | undefined;

    const conditions: any[] = [];
    if (category) conditions.push(eq(serviceTemplatesTable.category, category));
    if (isActiveParam !== undefined && isActiveParam !== "") {
      conditions.push(eq(serviceTemplatesTable.isActive, isActiveParam === "true"));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const templates = await db.select().from(serviceTemplatesTable).where(whereClause).orderBy(sql`${serviceTemplatesTable.category} asc, ${serviceTemplatesTable.title} asc`);
    const total = templates.length;

    res.json({ templates: templates.map(fmt), total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { category, title, guideText, isActive } = req.body;
    if (!category || !title) return void res.status(400).json({ error: "category and title are required" });

    const [template] = await db.insert(serviceTemplatesTable).values({
      category,
      title,
      guideText: guideText ?? null,
      isActive: isActive ?? true,
    }).returning();
    res.status(201).json(fmt(template));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/:templateId", async (req, res) => {
  try {
    const templateId = Number(req.params.templateId);
    const { category, title, guideText, isActive } = req.body;

    const [template] = await db.update(serviceTemplatesTable).set({
      ...(category !== undefined && { category }),
      ...(title !== undefined && { title }),
      ...(guideText !== undefined && { guideText }),
      ...(isActive !== undefined && { isActive }),
      updatedAt: new Date(),
    }).where(eq(serviceTemplatesTable.id, templateId)).returning();

    if (!template) return void res.status(404).json({ error: "Template not found" });
    res.json(fmt(template));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/:templateId", async (req, res) => {
  try {
    const templateId = Number(req.params.templateId);
    await db.delete(serviceTemplatesTable).where(eq(serviceTemplatesTable.id, templateId));
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:templateId/toggle-active", async (req, res) => {
  try {
    const templateId = Number(req.params.templateId);
    const [current] = await db.select().from(serviceTemplatesTable).where(eq(serviceTemplatesTable.id, templateId));
    if (!current) return void res.status(404).json({ error: "Template not found" });
    const [template] = await db.update(serviceTemplatesTable).set({
      isActive: !current.isActive,
      updatedAt: new Date(),
    }).where(eq(serviceTemplatesTable.id, templateId)).returning();
    res.json(fmt(template));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

function fmt(t: any) {
  return {
    ...t,
    createdAt: t.createdAt instanceof Date ? t.createdAt.toISOString() : t.createdAt,
    updatedAt: t.updatedAt instanceof Date ? t.updatedAt.toISOString() : t.updatedAt,
  };
}

export default router;
