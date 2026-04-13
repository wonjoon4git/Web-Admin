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
import { PORTONE_IMP_KEY } from "./lib/portone";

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

/* ─── PortOne 본인인증 페이지 ─── */
app.get("/api/certification", (req, res) => {
  const { merchant_uid, callback_uri } = req.query as { merchant_uid?: string; callback_uri?: string };
  if (!merchant_uid || !callback_uri) {
    return void res.status(400).send("merchant_uid와 callback_uri가 필요합니다.");
  }

  const safeCallbackUri = callback_uri;
  const impKey = PORTONE_IMP_KEY;

  const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>수선집 본인인증</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Noto Sans KR', sans-serif;
      background: linear-gradient(135deg, #0D8F55 0%, #2DB25E 100%);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .card {
      background: white;
      border-radius: 20px;
      padding: 48px 40px;
      max-width: 360px;
      width: 90%;
      text-align: center;
      box-shadow: 0 20px 60px rgba(0,0,0,0.15);
    }
    .logo {
      background: #2DB25E;
      border-radius: 16px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 20px;
      padding: 12px 16px;
      font-size: 15px;
      font-weight: 900;
      color: white;
      letter-spacing: -0.5px;
    }
    h1 { font-size: 22px; font-weight: 800; color: #111827; margin-bottom: 8px; }
    p { font-size: 14px; color: #6B7280; line-height: 1.6; margin-bottom: 32px; }
    .spinner {
      width: 40px;
      height: 40px;
      border: 3px solid #E5E7EB;
      border-top-color: #2DB25E;
      border-radius: 50%;
      margin: 0 auto 16px;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .status { font-size: 14px; color: #2DB25E; font-weight: 600; }
    .error-btn {
      margin-top: 24px;
      padding: 12px 24px;
      background: #F3F4F6;
      color: #374151;
      border: none;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      display: none;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="logo">수선집</div>
    <h1>수선집 본인인증</h1>
    <p>다날을 통해 본인인증을 진행합니다.<br>잠시만 기다려주세요.</p>
    <div class="spinner" id="spinner"></div>
    <div class="status" id="status">인증 창을 불러오는 중...</div>
    <button class="error-btn" id="retryBtn" onclick="startCert()">다시 시도</button>
  </div>

  <script src="https://cdn.iamport.kr/js/iamport.payment-1.2.0.js"></script>
  <script>
    var MERCHANT_UID = ${JSON.stringify(merchant_uid)};
    var CALLBACK_URI = ${JSON.stringify(safeCallbackUri)};
    var IMP_KEY = ${JSON.stringify(impKey)};

    function updateStatus(msg, isError) {
      document.getElementById('status').textContent = msg;
      document.getElementById('status').style.color = isError ? '#EF4444' : '#2DB25E';
      document.getElementById('spinner').style.display = isError ? 'none' : 'block';
      document.getElementById('retryBtn').style.display = isError ? 'block' : 'none';
    }

    function buildRedirect(params) {
      var url = CALLBACK_URI;
      var sep = CALLBACK_URI.indexOf('?') >= 0 ? '&' : '?';
      var parts = [];
      for (var k in params) {
        parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(params[k]));
      }
      return url + sep + parts.join('&');
    }

    function startCert() {
      if (!IMP_KEY) {
        updateStatus('본인인증 서비스 설정이 필요합니다.', true);
        return;
      }
      updateStatus('인증 창을 불러오는 중...');
      try {
        IMP.init(IMP_KEY);
        IMP.certification({
          merchant_uid: MERCHANT_UID,
          company: '수선집',
          popup: false,
          m_redirect_url: CALLBACK_URI,
        }, function(rsp) {
          if (rsp.success) {
            updateStatus('인증 완료! 잠시만 기다려주세요...');
            location.href = buildRedirect({
              imp_uid: rsp.imp_uid,
              merchant_uid: rsp.merchant_uid,
              success: 'true',
            });
          } else {
            var msg = rsp.error_msg || '인증에 실패했습니다.';
            if (msg.indexOf('cancel') >= 0 || msg.indexOf('취소') >= 0) {
              location.href = buildRedirect({ success: 'false', error_msg: '인증이 취소되었습니다.' });
            } else {
              updateStatus(msg, true);
              setTimeout(function() {
                location.href = buildRedirect({ success: 'false', error_msg: encodeURIComponent(msg) });
              }, 2000);
            }
          }
        });
      } catch(e) {
        updateStatus('인증 초기화 실패: ' + e.message, true);
      }
    }

    window.addEventListener('load', function() {
      setTimeout(startCert, 300);
    });
  </script>
</body>
</html>`;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(html);
});

app.use("/api", storageRouter);
app.use("/api", router);

export default app;
