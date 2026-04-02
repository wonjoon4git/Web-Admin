import express, { type Express } from "express";
import cors from "cors";
import session from "express-session";
import path from "path";
import { fileURLToPath } from "url";
import router from "./routes";
import authRouter from "./routes/auth";
import appRouter from "./routes/app";
import publicRouter from "./routes/public";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app: Express = express();

app.use(cors({
  origin: true,
  credentials: true,
}));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

const SESSION_SECRET = process.env["SESSION_SECRET"]
  ?? (process.env["NODE_ENV"] === "production" ? (() => { throw new Error("SESSION_SECRET must be set in production"); })() : "fallback_dev_secret");

app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: false,
    sameSite: "lax",
    maxAge: 24 * 60 * 60 * 1000,
  },
}));

app.use("/api/uploads", express.static(path.join(__dirname, "../uploads")));
app.use("/api/auth", authRouter);
app.use("/api/app", appRouter);
app.use("/api/public", publicRouter);
app.use("/api", router);

export default app;
