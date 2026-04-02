import { Router } from "express";
import { db } from "@workspace/db";
import { shopApplicationsTable, notifySignupsTable } from "@workspace/db/schema";

const router = Router();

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

export default router;
