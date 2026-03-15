import express, { type Express } from "express";
import cors from "cors";
import session from "express-session";
import router from "./routes";
import authRouter from "./routes/auth";
import appRouter from "./routes/app";

const app: Express = express();

app.use(cors({
  origin: true,
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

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

app.use("/api/auth", authRouter);
app.use("/api/app", appRouter);
app.use("/api", router);

export default app;
