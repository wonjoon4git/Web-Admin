import { Router } from "express";
import { db } from "@workspace/db";
import { shopApplicationsTable, notifySignupsTable, shopsTable, paymentRequestsTable, reservationsTable } from "@workspace/db/schema";
import { and, eq, ilike, or } from "drizzle-orm";
import { geocodeAddress } from "../lib/geocode";
import { createNotification } from "../notificationHelper";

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

/* 토스 결제 성공 리다이렉트 — Toss가 브라우저를 여기로 보냄 (서버 사이드 confirm) */
router.get("/toss/success", async (req, res) => {
  const { paymentKey, orderId, amount } = req.query as Record<string, string>;

  const proto = (req.get("x-forwarded-proto") || req.protocol).split(",")[0].trim();
  const host = req.get("x-forwarded-host") || req.get("host") || "";
  const appBase = `${proto}://${host}/customer-app`;
  const resultBase = `${appBase}/payment/result`;

  if (!paymentKey || !orderId || !amount) {
    return void res.redirect(`${resultBase}?success=0&error=${encodeURIComponent("결제 정보가 올바르지 않습니다.")}`);
  }

  try {
    const secretKey = process.env.TOSS_SECRET_KEY ?? "";
    const encoded = Buffer.from(`${secretKey}:`).toString("base64");

    const tossRes = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
      method: "POST",
      headers: { Authorization: `Basic ${encoded}`, "Content-Type": "application/json" },
      body: JSON.stringify({ paymentKey, orderId, amount: Number(amount) }),
      signal: AbortSignal.timeout(15000),
    });

    const tossData = await tossRes.json() as Record<string, unknown>;

    if (!tossRes.ok) {
      console.error("[Toss success redirect] confirm error", tossData);
      const msg = (tossData.message as string) ?? "토스 결제 검증 실패";
      return void res.redirect(`${resultBase}?success=0&error=${encodeURIComponent(msg)}`);
    }

    const [payment] = await db.select().from(paymentRequestsTable)
      .where(eq(paymentRequestsTable.tossOrderId, orderId));

    if (!payment) {
      return void res.redirect(`${resultBase}?success=0&error=${encodeURIComponent("결제 요청을 찾을 수 없습니다.")}`);
    }

    if (payment.status === "PAID") {
      return void res.redirect(`${resultBase}?success=1&reservationId=${payment.reservationId}`);
    }

    const [paid] = await db.update(paymentRequestsTable)
      .set({ status: "PAID", tossPaymentKey: paymentKey, paidAt: new Date() })
      .where(eq(paymentRequestsTable.id, payment.id))
      .returning();

    const [reservation] = await db.select().from(reservationsTable)
      .where(eq(reservationsTable.id, payment.reservationId));
    if (reservation?.expertId) {
      createNotification({
        expertId: reservation.expertId,
        type: "PAYMENT_COMPLETED",
        title: "결제가 완료되었습니다",
        body: `${reservation.customerName}님이 결제를 완료했습니다. (${paid.totalAmount.toLocaleString()}원)`,
        relatedId: reservation.id,
      }).catch(console.error);
    }

    console.log("[Toss success redirect] PAID reservationId:", payment.reservationId);
    return void res.redirect(`${resultBase}?success=1&reservationId=${payment.reservationId}`);
  } catch (err) {
    console.error("[Toss success redirect] error", err);
    return void res.redirect(`${resultBase}?success=0&error=${encodeURIComponent("서버 오류가 발생했습니다.")}`);
  }
});

/* 토스 결제 실패 리다이렉트 */
router.get("/toss/fail", async (req, res) => {
  const { message, code } = req.query as Record<string, string>;
  const proto = (req.get("x-forwarded-proto") || req.protocol).split(",")[0].trim();
  const host = req.get("x-forwarded-host") || req.get("host") || "";
  const resultBase = `${proto}://${host}/customer-app/payment/result`;
  const errMsg = message ?? "결제가 취소됐거나 실패했습니다.";
  return void res.redirect(`${resultBase}?success=0&error=${encodeURIComponent(errMsg)}&code=${encodeURIComponent(code ?? "")}`);
});

/* 토스페이먼츠 결제 확인 (Toss → 서버 검증 → DB 업데이트) */
router.post("/toss/confirm", async (req, res) => {
  try {
    const { paymentKey, orderId, amount } = req.body as {
      paymentKey?: string;
      orderId?: string;
      amount?: number;
    };

    if (!paymentKey || !orderId || amount == null) {
      return void res.status(400).json({ error: "paymentKey, orderId, amount 은 필수입니다." });
    }

    const secretKey = process.env.TOSS_SECRET_KEY ?? "";
    const encoded = Buffer.from(`${secretKey}:`).toString("base64");

    const tossRes = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
      method: "POST",
      headers: {
        Authorization: `Basic ${encoded}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ paymentKey, orderId, amount }),
    });

    const tossData = await tossRes.json() as Record<string, unknown>;

    if (!tossRes.ok) {
      console.error("[Toss confirm error]", tossData);
      return void res.status(400).json({
        error: (tossData.message as string) ?? "토스 결제 검증에 실패했습니다.",
        code: tossData.code,
      });
    }

    // orderId로 payment_request 찾기
    const [payment] = await db.select().from(paymentRequestsTable)
      .where(eq(paymentRequestsTable.tossOrderId, orderId));

    if (!payment) {
      return void res.status(404).json({ error: "결제 요청을 찾을 수 없습니다." });
    }

    if (payment.totalAmount !== amount) {
      return void res.status(400).json({ error: "결제 금액이 일치하지 않습니다." });
    }

    if (payment.status === "PAID") {
      return void res.json({ success: true, reservationId: payment.reservationId });
    }

    if (payment.status !== "PENDING") {
      return void res.status(409).json({ error: `결제할 수 없는 상태입니다. (현재 상태: ${payment.status})` });
    }

    const [paid] = await db.update(paymentRequestsTable)
      .set({ status: "PAID", tossPaymentKey: paymentKey, paidAt: new Date() })
      .where(eq(paymentRequestsTable.id, payment.id))
      .returning();

    // 전문가 알림
    const [reservation] = await db.select().from(reservationsTable)
      .where(eq(reservationsTable.id, payment.reservationId));
    if (reservation?.expertId) {
      createNotification({
        expertId: reservation.expertId,
        type: "PAYMENT_COMPLETED",
        title: "결제가 완료되었습니다",
        body: `${reservation.customerName}님이 결제를 완료했습니다. (${paid.totalAmount.toLocaleString()}원)`,
        relatedId: reservation.id,
      }).catch(console.error);
    }

    return void res.json({ success: true, reservationId: payment.reservationId });
  } catch (err) {
    console.error("[Toss confirm]", err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
