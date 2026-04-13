import { Router } from "express";
import { randomUUID } from "crypto";
import { db } from "@workspace/db";
import { usersTable, expertsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { signToken } from "../../middleware/jwt";
import { sendOtpViaDanal, isDanalConfigured } from "../../lib/danal-sms";
import { verifyCertification, isPortOneConfigured } from "../../lib/portone";

const KAKAO_REST_API_KEY =
  process.env.EXPO_PUBLIC_KAKAO_REST_API_KEY ?? process.env.KAKAO_REST_API_KEY ?? "";
const KAKAO_CLIENT_SECRET = process.env.KAKAO_CLIENT_SECRET ?? "";
const NAVER_CLIENT_ID = process.env.NAVER_CLIENT_ID ?? "";
const NAVER_CLIENT_SECRET = process.env.NAVER_CLIENT_SECRET ?? "";

/* ─── JWT_SECRET (암호키 노출 방지: 프로덕션에서 환경변수 필수)
 *  단일 출처 원칙: 값은 middleware/jwt.ts 에서 정의하므로
 *  여기선 동일 env var 참조 (동일 프로세스이므로 실질적으로 공유됨) */
const JWT_SECRET = process.env["JWT_SECRET"] ?? "suseonzip_jwt_dev_secret_2026";

/* ─── 데이터 재사용 방지: 사용된 tempToken jti 블랙리스트 ─── */
const _usedJtis = new Map<string, number>();

function _isJtiBlacklisted(jti: string): boolean {
  const exp = _usedJtis.get(jti);
  if (exp === undefined) return false;
  if (Date.now() > exp) { _usedJtis.delete(jti); return false; }
  return true;
}

function _blacklistJti(jti: string): void {
  if (_usedJtis.size > 500) {
    const now = Date.now();
    for (const [k, e] of _usedJtis) if (now > e) _usedJtis.delete(k);
  }
  _usedJtis.set(jti, Date.now() + 11 * 60 * 1000);
}

/* ─── 파라미터 변조 방지: OTP 인증 완료 phone 서버 추적 ─── */
const _otpVerifiedPhones = new Map<string, number>();

export function markPhoneOtpVerified(phone: string): void {
  _otpVerifiedPhones.set(phone, Date.now() + 5 * 60 * 1000);
}

function _consumePhoneOtpVerified(phone: string): boolean {
  const exp = _otpVerifiedPhones.get(phone);
  _otpVerifiedPhones.delete(phone);
  return exp !== undefined && Date.now() <= exp;
}

/* ─── PortOne 본인인증 완료 추적 (imp_uid → phone + name) ─── */
const _portoneVerified = new Map<string, { phone: string; name: string; expiresAt: number }>();

export function markPortoneVerified(impUid: string, phone: string, name: string): void {
  if (_portoneVerified.size > 500) {
    const now = Date.now();
    for (const [k, v] of _portoneVerified) if (now > v.expiresAt) _portoneVerified.delete(k);
  }
  _portoneVerified.set(impUid, { phone, name, expiresAt: Date.now() + 10 * 60 * 1000 });
}

function _consumePortoneVerified(impUid: string): { phone: string; name: string } | null {
  const data = _portoneVerified.get(impUid);
  _portoneVerified.delete(impUid);
  if (!data || Date.now() > data.expiresAt) return null;
  return { phone: data.phone, name: data.name };
}

const KAKAO_CALLBACK_PATH = "/customer-app/auth/kakao/callback";
const NAVER_CALLBACK_PATH = "/customer-app/auth/naver/callback";

const EXPO_GO_CALLBACK_RE = /^exp:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?\/--\/auth\/(kakao|naver)\/callback$/;

function isValidHttpsCallbackUri(uri: string, path: string): boolean {
  try {
    const parsed = new URL(uri);
    if (parsed.protocol !== "https:") return false;
    if (parsed.pathname !== path) return false;
    return true;
  } catch {
    return false;
  }
}

function isAllowedKakaoRedirectUri(uri: string): boolean {
  if (!uri) return false;
  if (uri === "customer-app://auth/kakao/callback") return true;
  if (EXPO_GO_CALLBACK_RE.test(uri)) return true;
  return isValidHttpsCallbackUri(uri, KAKAO_CALLBACK_PATH);
}

function isAllowedNaverRedirectUri(uri: string): boolean {
  if (!uri) return false;
  if (uri === "customer-app://auth/naver/callback") return true;
  if (EXPO_GO_CALLBACK_RE.test(uri)) return true;
  return isValidHttpsCallbackUri(uri, NAVER_CALLBACK_PATH);
}

interface KakaoTempPayload {
  purpose: "kakao-pending";
  kakaoId: string;
  name: string;
  email: string | null;
}

function signKakaoTempToken(payload: Omit<KakaoTempPayload, "purpose">): string {
  return jwt.sign(
    { purpose: "kakao-pending", ...payload },
    JWT_SECRET,
    { expiresIn: "10m", jwtid: randomUUID() },
  );
}

function verifyKakaoTempToken(token: string): KakaoTempPayload & { jti?: string } {
  const decoded = jwt.verify(token, JWT_SECRET) as KakaoTempPayload & { jti?: string };
  if (decoded.purpose !== "kakao-pending") throw new Error("invalid purpose");
  return decoded;
}

/* ─── In-memory OTP store (dev) ─── */
const otpStore = new Map<string, { code: string; expiresAt: number }>();

function generateOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

const router = Router();

/* ─── GET /check-email: 이메일 중복 확인 (인증 불필요) ─── */
router.get("/check-email", async (req, res) => {
  try {
    const { email } = req.query as { email?: string };
    if (!email || typeof email !== "string") {
      return void res.status(400).json({ error: "email 파라미터가 필요합니다." });
    }
    const normalized = email.trim().toLowerCase();
    const [existing] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.email, normalized));
    return void res.json({ available: !existing });
  } catch (err) {
    console.error("[check-email]", err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/register", async (req, res) => {
  try {
    const { name, email, password, phone, imp_uid, agreedToPrivacy, agreedMarketingSms, agreedMarketingEmail } = req.body;
    if (!name || !email || !password) {
      return void res.status(400).json({ error: "이름, 이메일, 비밀번호는 필수입니다." });
    }
    if (!agreedToPrivacy) {
      return void res.status(400).json({ error: "개인정보 처리방침에 동의해야 합니다." });
    }

    let verifiedPhone: string | null = typeof phone === "string" ? phone.replace(/[^0-9]/g, "") || null : null;

    if (imp_uid) {
      const portoneData = _consumePortoneVerified(imp_uid);
      if (!portoneData) {
        return void res.status(400).json({ error: "본인인증이 만료되었거나 유효하지 않습니다. 다시 인증해주세요." });
      }
      verifiedPhone = portoneData.phone || verifiedPhone;
    }

    const [existing] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.email, email));
    if (existing) {
      return void res.status(409).json({ error: "이미 등록된 이메일입니다." });
    }

    if (verifiedPhone) {
      const [phoneExisting] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.phone, verifiedPhone));
      if (phoneExisting) {
        return void res.status(409).json({ error: "이미 등록된 전화번호입니다." });
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [user] = await db.insert(usersTable).values({
      name,
      email,
      phone: verifiedPhone,
      passwordHash,
      loginMethod: "이메일",
      hasPassword: true,
      agreedMarketingSms: !!agreedMarketingSms,
      agreedMarketingEmail: !!agreedMarketingEmail,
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

/* ─── POST /portone/verify: 아임포트 본인인증 검증 ─── */
router.post("/portone/verify", async (req, res) => {
  try {
    const { imp_uid, merchant_uid } = req.body as { imp_uid?: string; merchant_uid?: string };
    if (!imp_uid) {
      return void res.status(400).json({ error: "imp_uid가 필요합니다." });
    }

    const isDevMode = process.env.NODE_ENV !== "production";
    const isTestUid = imp_uid.startsWith("test_") || imp_uid.startsWith("mock_");

    if (!isPortOneConfigured() || (isDevMode && isTestUid)) {
      if (isDevMode) {
        const mockPhone = "01000000000";
        const mockName  = "테스트사용자";
        markPortoneVerified(imp_uid, mockPhone, mockName);
        return void res.json({ success: true, phone: mockPhone, name: mockName, _dev: true });
      }
      return void res.status(503).json({ error: "본인인증 서비스를 사용할 수 없습니다." });
    }

    const cert = await verifyCertification(imp_uid);
    console.log("[portone/verify] cert:", JSON.stringify(cert));

    if (merchant_uid && cert.merchant_uid !== merchant_uid) {
      return void res.status(400).json({ error: "인증 정보가 일치하지 않습니다." });
    }

    const certAny = cert as Record<string, unknown>;
    const rawPhone = certAny["phone"] ?? certAny["mobile"] ?? certAny["phone_number"]
      ?? certAny["tel_no"] ?? certAny["mobile_no"] ?? certAny["phoneNumber"] ?? "";
    const phone = String(rawPhone).replace(/[^0-9]/g, "");
    if (!phone) {
      console.warn("[portone/verify] ⚠️ Danal이 전화번호를 반환하지 않았습니다. 가맹점 설정에서 전화번호 수집 항목을 활성화하세요. certFields:", Object.keys(certAny));
    }

    if (phone) {
      const [phoneExisting] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.phone, phone));
      if (phoneExisting) {
        return void res.status(409).json({ error: "이미 가입된 전화번호입니다." });
      }
    }

    const certName = cert.name ?? "인증사용자";
    markPortoneVerified(imp_uid, phone, certName);

    return void res.json({ success: true, phone, name: certName });
  } catch (err) {
    console.error("[portone/verify]", err);
    return void res.status(400).json({
      error: err instanceof Error ? err.message : "본인인증 검증에 실패했습니다.",
    });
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
    await db.insert(expertsTable).values({
      name,
      email,
      phone: phone ?? null,
      passwordHash,
      approvalStatus: "PENDING",
      shopId: shopId ? Number(shopId) : null,
    });

    return void res.status(201).json({
      message: "회원가입이 완료되었습니다. 관리자 승인 후 로그인하실 수 있습니다.",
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

router.post("/kakao", async (req, res) => {
  try {
    const { code, redirectUri } = req.body as { code: string; redirectUri: string };
    if (!code || !redirectUri) {
      return void res.status(400).json({ error: "code와 redirectUri는 필수입니다." });
    }
    if (!isAllowedKakaoRedirectUri(redirectUri)) {
      return void res.status(400).json({ error: "허용되지 않은 redirect_uri입니다." });
    }
    if (!KAKAO_REST_API_KEY) {
      return void res.status(500).json({ error: "카카오 로그인 설정이 완료되지 않았습니다." });
    }

    const kakaoTokenParams: Record<string, string> = {
      grant_type: "authorization_code",
      client_id: KAKAO_REST_API_KEY,
      redirect_uri: redirectUri,
      code,
    };
    if (KAKAO_CLIENT_SECRET) kakaoTokenParams.client_secret = KAKAO_CLIENT_SECRET;

    const tokenRes = await fetch("https://kauth.kakao.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
      body: new URLSearchParams(kakaoTokenParams).toString(),
    });
    const tokenData = await tokenRes.json() as { access_token?: string; error?: string; error_description?: string };
    if (!tokenData.access_token) {
      console.error("[/auth/kakao] token exchange failed:", JSON.stringify(tokenData));
      console.error("[/auth/kakao] client_id prefix:", KAKAO_REST_API_KEY.slice(0, 8), "| redirect_uri:", redirectUri);
      const desc = tokenData.error_description ?? tokenData.error ?? "토큰 발급 실패";
      return void res.status(400).json({ error: desc });
    }

    const profileRes = await fetch("https://kapi.kakao.com/v2/user/me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await profileRes.json() as {
      id: number;
      kakao_account?: { email?: string; profile?: { nickname?: string; profile_image_url?: string } };
    };
    const kakaoId = String(profile.id);
    const kakaoName = profile.kakao_account?.profile?.nickname ?? "카카오 사용자";
    const kakaoEmail = profile.kakao_account?.email ?? null;

    const [existing] = await db.select().from(usersTable).where(eq(usersTable.kakaoId, kakaoId));
    if (existing) {
      const token = signToken({ id: existing.id, role: "user", email: existing.email ?? "" });
      return void res.json({
        token,
        user: { id: existing.id, name: existing.name, email: existing.email, phone: existing.phone },
        isNewUser: false,
      });
    }

    const tempToken = signKakaoTempToken({ kakaoId, name: kakaoName, email: kakaoEmail });
    return void res.json({ tempToken, isNewUser: true });
  } catch (err) {
    console.error("[/auth/kakao]", err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

router.post("/kakao/confirm", async (req, res) => {
  try {
    const { tempToken, agreedToPrivacy, phone, imp_uid, agreedMarketingSms, agreedMarketingEmail } = req.body as {
      tempToken: string; agreedToPrivacy: boolean; phone?: string; imp_uid?: string;
      agreedMarketingSms?: boolean; agreedMarketingEmail?: boolean;
    };
    if (!tempToken) {
      return void res.status(400).json({ error: "tempToken은 필수입니다." });
    }
    if (!agreedToPrivacy) {
      return void res.status(400).json({ error: "개인정보 처리방침에 동의해야 합니다." });
    }

    let payload: KakaoTempPayload & { jti?: string };
    try {
      payload = verifyKakaoTempToken(tempToken);
    } catch {
      return void res.status(400).json({ error: "유효하지 않은 임시 토큰입니다." });
    }

    /* 데이터 재사용 방지: 이미 사용된 tempToken 거부 */
    if (payload.jti && _isJtiBlacklisted(payload.jti)) {
      return void res.status(400).json({ error: "이미 사용된 인증 토큰입니다." });
    }

    /* 파라미터 변조 방지: 전화번호 인증 검증 (OTP 또는 PortOne) */
    let verifiedPhone: string | null = null;
    if (imp_uid) {
      const portoneData = _consumePortoneVerified(imp_uid);
      if (!portoneData) {
        return void res.status(400).json({ error: "본인인증이 만료되었거나 유효하지 않습니다. 다시 인증해주세요." });
      }
      verifiedPhone = portoneData.phone;
    } else if (phone) {
      if (!_consumePhoneOtpVerified(phone)) {
        return void res.status(400).json({ error: "휴대폰 인증을 먼저 완료해주세요." });
      }
      verifiedPhone = phone;
    }

    const [existing] = await db.select().from(usersTable).where(eq(usersTable.kakaoId, payload.kakaoId));
    if (existing) {
      if (verifiedPhone) {
        await db.update(usersTable).set({ phone: verifiedPhone }).where(eq(usersTable.id, existing.id));
      }
      if (payload.jti) _blacklistJti(payload.jti);
      const token = signToken({ id: existing.id, role: "user", email: existing.email ?? "" });
      return void res.json({
        token,
        user: { id: existing.id, name: existing.name, email: existing.email, phone: verifiedPhone ?? existing.phone },
      });
    }

    const [newUser] = await db.insert(usersTable).values({
      name: payload.name,
      email: payload.email,
      phone: verifiedPhone ?? null,
      loginMethod: "카카오",
      hasPassword: false,
      kakaoId: payload.kakaoId,
      agreedMarketingSms: !!agreedMarketingSms,
      agreedMarketingEmail: !!agreedMarketingEmail,
    }).returning();

    if (payload.jti) _blacklistJti(payload.jti);
    const token = signToken({ id: newUser.id, role: "user", email: newUser.email ?? "" });
    return void res.status(201).json({
      token,
      user: { id: newUser.id, name: newUser.name, email: newUser.email, phone: newUser.phone },
    });
  } catch (err) {
    console.error("[/auth/kakao/confirm]", err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

/* ─── Naver OAuth URL 생성 ─── */
router.get("/naver-url", (req, res) => {
  const { redirectUri, state } = req.query as { redirectUri?: string; state?: string };
  if (!redirectUri || !state) {
    return void res.status(400).json({ error: "redirectUri와 state는 필수입니다." });
  }
  if (!NAVER_CLIENT_ID) {
    return void res.status(500).json({ error: "네이버 로그인 설정이 완료되지 않았습니다." });
  }
  const url =
    `https://nid.naver.com/oauth2.0/authorize` +
    `?response_type=code` +
    `&client_id=${NAVER_CLIENT_ID}` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&state=${state}`;
  return void res.json({ url });
});

/* ─── Naver OAuth 코드 교환 + 로그인/가입 ─── */
router.post("/naver", async (req, res) => {
  try {
    const { code, state, redirectUri } = req.body as { code: string; state: string; redirectUri: string };
    if (!code || !redirectUri) {
      return void res.status(400).json({ error: "code와 redirectUri는 필수입니다." });
    }
    if (!isAllowedNaverRedirectUri(redirectUri)) {
      return void res.status(400).json({ error: "허용되지 않은 redirect_uri입니다." });
    }
    if (!NAVER_CLIENT_ID || !NAVER_CLIENT_SECRET) {
      return void res.status(500).json({ error: "네이버 로그인 설정이 완료되지 않았습니다." });
    }

    const tokenRes = await fetch(
      `https://nid.naver.com/oauth2.0/token?grant_type=authorization_code` +
      `&client_id=${NAVER_CLIENT_ID}` +
      `&client_secret=${NAVER_CLIENT_SECRET}` +
      `&code=${code}` +
      `&state=${state}`,
      { method: "GET" }
    );
    const tokenData = await tokenRes.json() as { access_token?: string; error?: string; error_description?: string };
    if (!tokenData.access_token) {
      const desc = tokenData.error_description ?? tokenData.error ?? "토큰 발급 실패";
      return void res.status(400).json({ error: desc });
    }

    const profileRes = await fetch("https://openapi.naver.com/v1/nid/me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profileData = await profileRes.json() as {
      resultcode: string;
      message: string;
      response?: { id: string; name?: string; email?: string; mobile?: string };
    };
    if (profileData.resultcode !== "00" || !profileData.response) {
      return void res.status(400).json({ error: "프로필 조회 실패" });
    }

    const naverId = profileData.response.id;
    const naverName = profileData.response.name ?? "네이버 사용자";
    const naverEmail = profileData.response.email ?? null;

    const [existing] = await db.select().from(usersTable).where(eq(usersTable.naverId, naverId));
    if (existing) {
      const token = signToken({ id: existing.id, role: "user", email: existing.email ?? "" });
      return void res.json({
        token,
        user: { id: existing.id, name: existing.name, email: existing.email, phone: existing.phone },
        isNewUser: false,
      });
    }

    const tempToken = signKakaoTempToken({ kakaoId: `naver:${naverId}`, name: naverName, email: naverEmail });
    return void res.json({ tempToken, isNewUser: true });
  } catch (err) {
    console.error("[/auth/naver]", err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

/* ─── Naver 신규 사용자 가입 확정 ─── */
router.post("/naver/confirm", async (req, res) => {
  try {
    const { tempToken, agreedToPrivacy, phone, imp_uid, agreedMarketingSms, agreedMarketingEmail } = req.body as {
      tempToken: string; agreedToPrivacy: boolean; phone?: string; imp_uid?: string;
      agreedMarketingSms?: boolean; agreedMarketingEmail?: boolean;
    };
    if (!tempToken || !agreedToPrivacy) {
      return void res.status(400).json({ error: "tempToken과 약관 동의는 필수입니다." });
    }

    let payload: KakaoTempPayload & { jti?: string };
    try {
      payload = verifyKakaoTempToken(tempToken);
    } catch {
      return void res.status(400).json({ error: "유효하지 않은 임시 토큰입니다." });
    }

    /* 데이터 재사용 방지: 이미 사용된 tempToken 거부 */
    if (payload.jti && _isJtiBlacklisted(payload.jti)) {
      return void res.status(400).json({ error: "이미 사용된 인증 토큰입니다." });
    }

    /* 파라미터 변조 방지: 전화번호 인증 검증 (OTP 또는 PortOne) */
    let verifiedPhone: string | null = null;
    if (imp_uid) {
      const portoneData = _consumePortoneVerified(imp_uid);
      if (!portoneData) {
        return void res.status(400).json({ error: "본인인증이 만료되었거나 유효하지 않습니다. 다시 인증해주세요." });
      }
      verifiedPhone = portoneData.phone;
    } else if (phone) {
      if (!_consumePhoneOtpVerified(phone)) {
        return void res.status(400).json({ error: "휴대폰 인증을 먼저 완료해주세요." });
      }
      verifiedPhone = phone;
    }

    const isNaver = payload.kakaoId.startsWith("naver:");
    const naverId = isNaver ? payload.kakaoId.slice(6) : null;

    const whereClause = isNaver
      ? eq(usersTable.naverId, naverId!)
      : eq(usersTable.kakaoId, payload.kakaoId);

    const [existing] = await db.select().from(usersTable).where(whereClause);
    if (existing) {
      if (verifiedPhone) await db.update(usersTable).set({ phone: verifiedPhone }).where(eq(usersTable.id, existing.id));
      if (payload.jti) _blacklistJti(payload.jti);
      const token = signToken({ id: existing.id, role: "user", email: existing.email ?? "" });
      return void res.json({
        token,
        user: { id: existing.id, name: existing.name, email: existing.email, phone: verifiedPhone ?? existing.phone },
      });
    }

    const [newUser] = await db.insert(usersTable).values({
      name: payload.name,
      email: payload.email,
      phone: verifiedPhone ?? null,
      loginMethod: isNaver ? "네이버" : "카카오",
      hasPassword: false,
      agreedMarketingSms: !!agreedMarketingSms,
      agreedMarketingEmail: !!agreedMarketingEmail,
      ...(isNaver ? { naverId } : { kakaoId: payload.kakaoId }),
    }).returning();

    if (payload.jti) _blacklistJti(payload.jti);
    const token = signToken({ id: newUser.id, role: "user", email: newUser.email ?? "" });
    return void res.status(201).json({
      token,
      user: { id: newUser.id, name: newUser.name, email: newUser.email, phone: newUser.phone },
    });
  } catch (err) {
    console.error("[/auth/naver/confirm]", err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

/* ─── OTP: 발송 ─── */
router.post("/send-otp", async (req, res) => {
  try {
    const { phone, checkDuplicate } = req.body as { phone?: string; checkDuplicate?: boolean };
    if (!phone || !/^01[0-9]{8,9}$/.test(phone)) {
      return void res.status(400).json({ error: "유효한 휴대폰 번호를 입력해주세요." });
    }

    /* 전화번호 중복 체크 (회원가입 시 checkDuplicate=true 전달) */
    if (checkDuplicate) {
      const [existing] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.phone, phone));
      if (existing) {
        return void res.status(409).json({ error: "이미 가입된 휴대폰 번호입니다." });
      }
    }

    const code = generateOtp();
    otpStore.set(phone, { code, expiresAt: Date.now() + 3 * 60 * 1000 });

    if (isDanalConfigured()) {
      /* 다날 SMS API로 실제 인증번호 발송 */
      try {
        await sendOtpViaDanal(phone, code);
        console.log(`[OTP] 다날 SMS 발송 완료 phone=${phone}`);
        /* 운영 환경에서는 devCode 미노출 */
        return void res.json({
          success: true,
          devCode: process.env.NODE_ENV !== "production" ? code : undefined,
        });
      } catch (smsErr) {
        console.error("[OTP] 다날 SMS 발송 실패:", smsErr);
        if (process.env.NODE_ENV !== "production") {
          /* 개발 환경: 다날 실패 시 devCode fallback — 테스트 계속 가능 */
          console.warn("[OTP] 개발 환경 fallback — 실제 SMS 미발송");
          return void res.json({ success: true, devCode: code });
        }
        otpStore.delete(phone);
        const msg = smsErr instanceof Error ? smsErr.message : "SMS 발송에 실패했습니다.";
        return void res.status(500).json({ error: msg });
      }
    } else {
      /* 다날 미설정 시 개발 모드 fallback */
      console.log(`[OTP DEV] phone=${phone} code=${code}`);
      return void res.json({ success: true, devCode: code });
    }
  } catch (err) {
    console.error("[/auth/send-otp]", err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

/* ─── OTP: 검증 + 전화번호 저장 ─── */
router.post("/verify-otp", async (req, res) => {
  try {
    const { phone, code } = req.body as { phone?: string; code?: string };
    if (!phone || !code) {
      return void res.status(400).json({ error: "phone과 code는 필수입니다." });
    }

    const stored = otpStore.get(phone);
    if (!stored) {
      return void res.status(400).json({ error: "인증번호를 먼저 요청해주세요." });
    }
    if (Date.now() > stored.expiresAt) {
      otpStore.delete(phone);
      return void res.status(400).json({ error: "인증번호가 만료되었습니다. 다시 요청해주세요." });
    }
    if (stored.code !== code) {
      return void res.status(400).json({ error: "인증번호가 올바르지 않습니다." });
    }

    otpStore.delete(phone);
    /* 입력정보 일치여부 검증: OTP 인증된 phone을 서버에 기록
     *  이후 confirm / update-phone 단계에서 소비(consume)됨 */
    markPhoneOtpVerified(phone);
    return void res.json({ success: true });
  } catch (err) {
    console.error("[/auth/verify-otp]", err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

/* ─── 전화번호 저장 (이메일 가입 후) ─── */
router.post("/update-phone", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return void res.status(401).json({ error: "인증이 필요합니다." });
    }
    const token = authHeader.slice(7);
    let decoded: { id: number };
    try {
      decoded = jwt.verify(token, JWT_SECRET) as { id: number };
    } catch {
      return void res.status(401).json({ error: "유효하지 않은 토큰입니다." });
    }

    const { phone } = req.body as { phone?: string };
    if (!phone) return void res.status(400).json({ error: "phone은 필수입니다." });

    /* 파라미터 변조 방지: OTP 인증 완료 여부 서버 검증 */
    if (!_consumePhoneOtpVerified(phone)) {
      return void res.status(400).json({ error: "휴대폰 인증을 먼저 완료해주세요." });
    }

    await db.update(usersTable).set({ phone }).where(eq(usersTable.id, decoded.id));
    return void res.json({ success: true });
  } catch (err) {
    console.error("[/auth/update-phone]", err);
    return void res.status(500).json({ error: "서버 오류" });
  }
});

export default router;
