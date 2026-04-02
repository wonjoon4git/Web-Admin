import { Router } from "express";
import { db } from "@workspace/db";
import { shopApplicationsTable, shopsTable } from "@workspace/db/schema";
import { eq, desc, sql } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const { status } = req.query as { status?: string };
    const applications = status
      ? await db.select().from(shopApplicationsTable).where(eq(shopApplicationsTable.status, status)).orderBy(desc(shopApplicationsTable.createdAt))
      : await db.select().from(shopApplicationsTable).orderBy(desc(shopApplicationsTable.createdAt));
    const totalResult = await db.select({ count: sql<number>`count(*)` }).from(shopApplicationsTable);
    return void res.json({ applications, total: Number(totalResult[0]?.count || 0) });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:id/review", async (req, res) => {
  try {
    const id = Number(req.params["id"]);
    const { adminMemo } = req.body as { adminMemo?: string };

    const [existing] = await db.select().from(shopApplicationsTable).where(eq(shopApplicationsTable.id, id));
    if (!existing) return void res.status(404).json({ error: "Not found" });

    const [updated] = await db.update(shopApplicationsTable)
      .set({ status: "REVIEWED", adminMemo: adminMemo ?? null, updatedAt: new Date() })
      .where(eq(shopApplicationsTable.id, id))
      .returning();

    if (existing.status !== "REVIEWED") {
      await db.insert(shopsTable).values({
        name: existing.shopName,
        address: existing.address,
        phone: existing.businessPhone ?? existing.phone,
        isPublic: false,
      });
    }

    return void res.json(updated);
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:id/reject", async (req, res) => {
  try {
    const id = Number(req.params["id"]);
    const { adminMemo } = req.body as { adminMemo?: string };
    const [updated] = await db.update(shopApplicationsTable)
      .set({ status: "REJECTED", adminMemo: adminMemo ?? null, updatedAt: new Date() })
      .where(eq(shopApplicationsTable.id, id))
      .returning();
    if (!updated) return void res.status(404).json({ error: "Not found" });
    return void res.json(updated);
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const id = Number(req.params["id"]);
    const { adminMemo } = req.body as { adminMemo?: string };
    const [updated] = await db.update(shopApplicationsTable)
      .set({ adminMemo: adminMemo ?? null, updatedAt: new Date() })
      .where(eq(shopApplicationsTable.id, id))
      .returning();
    if (!updated) return void res.status(404).json({ error: "Not found" });
    return void res.json(updated);
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
