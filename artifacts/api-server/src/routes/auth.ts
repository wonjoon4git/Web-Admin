import { Router, Request, Response } from "express";

const router = Router();

declare module "express-session" {
  interface SessionData {
    authenticated: boolean;
    username: string;
  }
}

const ADMIN_USERNAME = process.env["ADMIN_USERNAME"] ?? "admin";
const ADMIN_PASSWORD = process.env["ADMIN_PASSWORD"] ?? "";

router.post("/login", (req: Request, res: Response) => {
  const { username, password } = req.body as { username: string; password: string };

  if (!username || !password) {
    return void res.status(400).json({ error: "아이디와 비밀번호를 입력해주세요." });
  }

  if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
    return void res.status(401).json({ error: "아이디 또는 비밀번호가 올바르지 않습니다." });
  }

  req.session.authenticated = true;
  req.session.username = username;
  req.session.save((err) => {
    if (err) return void res.status(500).json({ error: "세션 저장 실패" });
    res.json({ ok: true, username });
  });
});

router.post("/logout", (req: Request, res: Response) => {
  req.session.destroy((err) => {
    if (err) return void res.status(500).json({ error: "로그아웃 실패" });
    res.clearCookie("connect.sid");
    res.json({ ok: true });
  });
});

router.get("/me", (req: Request, res: Response) => {
  if (req.session.authenticated) {
    res.json({ authenticated: true, username: req.session.username });
  } else {
    res.status(401).json({ authenticated: false });
  }
});

export default router;
