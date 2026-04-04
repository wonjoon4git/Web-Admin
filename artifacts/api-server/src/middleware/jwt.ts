import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env["JWT_SECRET"] ?? (() => {
  console.warn("[warn] JWT_SECRET not set — using default secret. Set JWT_SECRET in production for proper security.");
  return "suseonzip_jwt_dev_secret_2026";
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
