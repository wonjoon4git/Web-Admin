import express, { type Express } from "express";
import cors from "cors";
import session from "express-session";
import path from "path";
import { fileURLToPath } from "url";
import router from "./routes";
import authRouter from "./routes/auth";
import appRouter from "./routes/app";
import publicRouter from "./routes/public";
import storageRouter from "./routes/storage";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app: Express = express();

/* ─── 프록시 신뢰 설정 (Replit / reverse-proxy)
 *  X-Forwarded-Proto 헤더를 올바르게 읽기 위해 필요 */
app.set("trust proxy", 1);

/* ─── HTTPS 강제 (안전한 통신 프로토콜 사용)
 *  프로덕션 환경에서 HTTP 요청 거부 */
app.use((req, res, next) => {
  if (process.env.NODE_ENV === "production" && !req.secure) {
    return void res.status(403).json({ error: "보안 연결(HTTPS)이 필요합니다." });
  }
  next();
});

app.use(cors({
  origin: true,
  credentials: true,
}));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

const SESSION_SECRET = process.env["SESSION_SECRET"] ?? (() => {
  const fallback = require("crypto").randomBytes(32).toString("hex");
  console.warn("[warn] SESSION_SECRET not set — using a random secret. Sessions will be invalidated on restart. Set SESSION_SECRET in production.");
  return fallback;
})();

app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 24 * 60 * 60 * 1000,
  },
}));

app.use("/api/uploads", express.static(path.join(__dirname, "../uploads")));
app.use("/api/auth", authRouter);
app.use("/api/app", appRouter);
app.use("/api/public", publicRouter);
app.use("/api", storageRouter);
app.use("/api", router);

export default app;
