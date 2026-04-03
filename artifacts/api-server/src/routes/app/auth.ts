import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, expertsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { signToken } from "../../middleware/jwt";

const router = Router();

router.post("/register", async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!name || !email || !password) {
      return void res.status(400).json({ error: "이름, 이메일, 비밀번호는 필수입니다." });
    }

    const [existing] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.email, email));
    if (existing) {
      return void res.status(409).json({ error: "이미 등록된 이메일입니다." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [user] = await db.insert(usersTable).values({
      name,
      email,
      phone: phone ?? null,
      passwordHash,
      loginMethod: "이메일",
      hasPassword: true,
    }).returning();

    const token = signToken({ id: user.id, role: "user", email: user.email! });
    res.status(201).json({
      token,
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return void res.status(400).json({ error: "이메일과 비밀번호를 입력해주세요." });
    }

    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email));
    if (!user || !user.passwordHash) {
      return void res.status(401).json({ error: "이메일 또는 비밀번호가 올바르지 않습니다." });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return void res.status(401).json({ error: "이메일 또는 비밀번호가 올바르지 않습니다." });
    }

    const token = signToken({ id: user.id, role: "user", email: user.email! });
    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/expert/register", async (req, res) => {
  try {
    const { name, email, phone, password, shopId } = req.body as { name: string; email: string; phone?: string; password: string; shopId?: number };
    if (!name || !email || !password) {
      return void res.status(400).json({ error: "이름, 이메일, 비밀번호는 필수입니다." });
    }

    const [existing] = await db.select({ id: expertsTable.id }).from(expertsTable).where(eq(expertsTable.email, email));
    if (existing) {
      return void res.status(409).json({ error: "이미 등록된 이메일입니다." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [expert] = await db.insert(expertsTable).values({
      name,
      email,
      phone: phone ?? null,
      passwordHash,
      approvalStatus: "PENDING",
      shopId: shopId ? Number(shopId) : null,
    }).returning();

    const token = signToken({ id: expert.id, role: "expert", email: expert.email });
    return void res.status(201).json({
      token,
      expert: {
        id: expert.id,
        name: expert.name,
        email: expert.email,
        phone: expert.phone,
        approvalStatus: expert.approvalStatus,
      },
    });
  } catch (err) {
    console.error(err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/expert/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return void res.status(400).json({ error: "이메일과 비밀번호를 입력해주세요." });
    }

    const [expert] = await db.select().from(expertsTable).where(eq(expertsTable.email, email));
    if (!expert || !expert.passwordHash) {
      return void res.status(401).json({ error: "이메일 또는 비밀번호가 올바르지 않습니다." });
    }

    const isHashed = expert.passwordHash.startsWith("$2");
    let valid: boolean;
    if (isHashed) {
      valid = await bcrypt.compare(password, expert.passwordHash);
    } else {
      valid = expert.passwordHash === password;
      if (valid) {
        const hashed = await bcrypt.hash(password, 10);
        await db.update(expertsTable).set({ passwordHash: hashed }).where(eq(expertsTable.id, expert.id));
      }
    }

    if (!valid) {
      return void res.status(401).json({ error: "이메일 또는 비밀번호가 올바르지 않습니다." });
    }

    if (expert.approvalStatus === "PENDING") {
      return void res.status(403).json({
        error: "관리자 승인 대기 중입니다. 승인 완료 후 이용하실 수 있습니다.",
        code: "PENDING_APPROVAL",
      });
    }
    if (expert.approvalStatus === "REJECTED") {
      return void res.status(403).json({
        error: "가입이 반려되었습니다. 자세한 내용은 관리자에게 문의해주세요.",
        code: "REJECTED",
      });
    }

    const token = signToken({ id: expert.id, role: "expert", email: expert.email });
    res.json({
      token,
      expert: {
        id: expert.id,
        name: expert.name,
        email: expert.email,
        phone: expert.phone,
        approvalStatus: expert.approvalStatus,
        profileImageUrl: expert.profileImageUrl,
        specialties: expert.specialties,
        serviceCategories: expert.serviceCategories,
        shopId: expert.shopId,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
