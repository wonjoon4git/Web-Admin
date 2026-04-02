import { Router } from "express";
import { db } from "@workspace/db";
import { shopApplicationsTable } from "@workspace/db/schema";
import { eq, desc, sql } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const { status } = req.query as { status?: string };
    const query = db.select().from(shopApplicationsTable).orderBy(desc(shopApplicationsTable.createdAt));
    const applications = status
      ? await db.select().from(shopApplicationsTable).where(eq(shopApplicationsTable.status, status)).orderBy(desc(shopApplicationsTable.createdAt))
      : await query;
    const totalResult = await db.select({ count: sql<number>`count(*)` }).from(shopApplicationsTable);
    return void res.json({ applications, total: Number(totalResult[0]?.count || 0) });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const id = Number(req.params["id"]);
    const { status, adminMemo } = req.body as { status?: string; adminMemo?: string };
    const updateData: Partial<typeof shopApplicationsTable.$inferInsert> & { updatedAt: Date } = { updatedAt: new Date() };
    if (status) updateData.status = status;
    if (adminMemo !== undefined) updateData.adminMemo = adminMemo;
    const [updated] = await db.update(shopApplicationsTable).set(updateData).where(eq(shopApplicationsTable.id, id)).returning();
    if (!updated) return void res.status(404).json({ error: "Not found" });
    return void res.json(updated);
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
