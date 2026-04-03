import { Router } from "express";
import { db } from "@workspace/db";
import { notifySignupsTable } from "@workspace/db/schema";
import { desc } from "drizzle-orm";

const router = Router();

router.get("/", async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(notifySignupsTable)
      .orderBy(desc(notifySignupsTable.createdAt));
    return void res.json({ signups: rows, total: rows.length });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
