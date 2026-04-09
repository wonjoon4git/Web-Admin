import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

/* ─── JWT_SECRET 환경변수 검증 (암호키 노출 방지)
 *  프로덕션에서는 환경변수 미설정 시 서버 기동 거부 */
const JWT_SECRET = (() => {
  const secret = process.env["JWT_SECRET"];
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("[fatal] JWT_SECRET 환경변수가 설정되지 않았습니다. 프로덕션 서버는 보안 키 없이 기동할 수 없습니다.");
    }
    console.warn("[warn] JWT_SECRET not set — using insecure dev default. NEVER deploy without setting JWT_SECRET.");
    return "suseonzip_jwt_dev_secret_2026";
  }
  return secret;
})();

export interface JwtPayload {
  id: number;
  role: "user" | "expert";
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      appUser?: JwtPayload;
    }
  }
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "30d" });
}

export function optionalAppAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    try {
      const token = header.slice(7);
      const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
      req.appUser = decoded;
    } catch {
      // invalid token — continue without setting appUser
    }
  }
  next();
}

export function requireAppAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return void res.status(401).json({ error: "인증 토큰이 필요합니다." });
  }
  try {
    const token = header.slice(7);
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
    req.appUser = decoded;
    next();
  } catch {
    return void res.status(401).json({ error: "유효하지 않은 토큰입니다." });
  }
}

export function requireUserAuth(req: Request, res: Response, next: NextFunction) {
  requireAppAuth(req, res, () => {
    if (req.appUser?.role !== "user") {
      return void res.status(403).json({ error: "이용자 권한이 필요합니다." });
    }
    next();
  });
}

export function requireExpertAuth(req: Request, res: Response, next: NextFunction) {
  requireAppAuth(req, res, () => {
    if (req.appUser?.role !== "expert") {
      return void res.status(403).json({ error: "전문가 권한이 필요합니다." });
    }
    next();
  });
}
