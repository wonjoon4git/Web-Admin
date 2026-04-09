import { Router } from "express";
import { db } from "@workspace/db";
import { shopApplicationsTable, notifySignupsTable, shopsTable } from "@workspace/db/schema";
import { and, eq, ilike, or } from "drizzle-orm";
import { geocodeAddress } from "../lib/geocode";

const router = Router();

router.get("/shops", async (req, res) => {
  try {
    const search = (req.query.search as string | undefined) ?? "";
    const searchTrimmed = search.trim();
    const whereClause = searchTrimmed
      ? and(
          eq(shopsTable.isPublic, true),
          or(
            ilike(shopsTable.name, `%${searchTrimmed}%`),
            ilike(shopsTable.address, `%${searchTrimmed}%`),
          ),
        )
      : eq(shopsTable.isPublic, true);
    const shops = await db
      .select({ id: shopsTable.id, name: shopsTable.name, address: shopsTable.address })
      .from(shopsTable)
      .where(whereClause)
      .limit(50);
    return void res.json(shops);
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/shop-apply", async (req, res) => {
  try {
    const { shopName, ownerName, phone, businessPhone, email, address, businessType, message } = req.body as Record<string, string>;

    if (!shopName || !ownerName || !phone || !email || !address) {
      return void res.status(400).json({ error: "필수 항목을 모두 입력해주세요." });
    }

    const [application] = await db.insert(shopApplicationsTable).values({
      shopName,
      ownerName,
      phone,
      businessPhone: businessPhone || null,
      email,
      address,
      businessType: businessType || null,
      message: message || null,
    }).returning();

    return void res.status(201).json({ success: true, id: application.id });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류가 발생했습니다." });
  }
});

router.post("/notify-signup", async (req, res) => {
  try {
    const { email, appType } = req.body as Record<string, string>;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return void res.status(400).json({ error: "유효한 이메일 주소를 입력해주세요." });
    }
    const type = appType === "expert" ? "expert" : "customer";
    await db.insert(notifySignupsTable).values({ email, appType: type });
    return void res.status(201).json({ success: true });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류가 발생했습니다." });
  }
});

/* 주소 → 좌표 변환 (인증 불필요 — 어드민/앱 양쪽에서 사용) */
router.get("/geocode", async (req, res) => {
  const address = String(req.query.address ?? "").trim();
  if (!address) return void res.status(400).json({ error: "address required" });
  const coords = await geocodeAddress(address);
  if (!coords) return void res.status(404).json({ error: "좌표를 찾을 수 없습니다." });
  return void res.json(coords);
});

export default router;
