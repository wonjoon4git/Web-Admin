const http = require("http");
const { spawn } = require("child_process");

const PORT = parseInt(process.env.PORT || "23710", 10);
const EXPO_PORT = PORT + 100;
const BASE_PATH = "/customer-app";
const BUST = Date.now();
const DOMAIN = process.env.REPLIT_DEV_DOMAIN || "localhost";
const NATIVE_URL = `exp://${DOMAIN}${BASE_PATH}`;

// QR 코드 출력
try {
  const qrcode = require("qrcode-terminal");
  console.log(`\n📱 Expo Go 연결 URL: ${NATIVE_URL}\n`);
  qrcode.generate(NATIVE_URL, { small: true });
  console.log(`\n위 QR코드를 Expo Go(Android) 또는 카메라 앱(iOS)으로 스캔하세요.\n`);
} catch (e) {
  console.log(`\n📱 Expo Go 연결 URL: ${NATIVE_URL}\n`);
}

const expoEnv = {
  ...process.env,
  PORT: String(EXPO_PORT),
  EXPO_SKIP_MANIFEST_VALIDATION_CHECK: "1",
  EXPO_NO_DOCTOR: "1",
  EXPO_OFFLINE: "1",
};
delete expoEnv.CI;
delete expoEnv.npm_lifecycle_event;

const expo = spawn(
  "pnpm",
  ["exec", "expo", "start", "--port", String(EXPO_PORT), "--clear"],
  { stdio: "inherit", env: expoEnv }
);

expo.on("exit", (code) => {
  console.error(`Expo exited with code ${code}`);
  process.exit(code || 1);
});

function stripBase(url) {
  if (url.startsWith(BASE_PATH)) {
    const stripped = url.slice(BASE_PATH.length);
    return stripped || "/";
  }
  return url;
}

function proxyRequest(req, res) {
  const targetUrl = stripBase(req.url);

  const fwdHeaders = { ...req.headers, host: `localhost:${EXPO_PORT}` };
  delete fwdHeaders["origin"];
  delete fwdHeaders["referer"];

  const proxyReq = http.request(
    {
      hostname: "localhost",
      port: EXPO_PORT,
      path: targetUrl,
      method: req.method,
      headers: fwdHeaders,
    },
    (proxyRes) => {
      const ct = proxyRes.headers["content-type"] || "";
      if (ct.includes("text/html")) {
        let body = "";
        proxyRes.on("data", (chunk) => (body += chunk));
        proxyRes.on("end", () => {
          body = body.replace(
            /src="\/([^"]+)"/g,
            `src="${BASE_PATH}/$1"`
          );

          const mobileViewportCss = `<style>
html{background-color:#000!important;height:100%;}
body{background-color:#000!important;margin:0;padding:0;height:100%;display:flex;align-items:center;justify-content:center;}
#root{width:393px!important;max-width:393px!important;height:852px!important;flex-shrink:0;background-color:#fff;position:relative;overflow:hidden;}
</style>`;

          const patchScript = `<script>
(function(){
  var B="${BASE_PATH}";
  var p=window.location.pathname;
  if(p===B||p.startsWith(B+"/")){
    var rest=p.slice(B.length)||"/";
    window.history.replaceState(null,"",rest+window.location.search+window.location.hash);
  }
  var origPush=window.history.pushState.bind(window.history);
  var origReplace=window.history.replaceState.bind(window.history);
  function fix(url){
    if(typeof url!=="string")return url;
    if(url.startsWith("/")&&!url.startsWith(B+"/")){return B+url;}
    return url;
  }
  window.history.pushState=function(s,t,u){return origPush(s,t,fix(u));};
  window.history.replaceState=function(s,t,u){return origReplace(s,t,fix(u));};
})();
</script>`;
          body = body.replace("<head>", "<head>" + mobileViewportCss + patchScript);
          // 번들 URL에 캐시 버스터 추가 (매 재시작마다 새 URL)
          body = body.replace(/(src|href)="([^"]+\.(?:js|bundle)[^"]*)"/g, (match, attr, url) => {
            const sep = url.includes("?") ? "&" : "?";
            return `${attr}="${url}${sep}_bust=${BUST}"`;
          });

          const hdrs = { ...proxyRes.headers };
          hdrs["content-length"] = Buffer.byteLength(body);
          hdrs["cache-control"] = "no-store, no-cache, must-revalidate";
          delete hdrs["content-encoding"];
          res.writeHead(proxyRes.statusCode, hdrs);
          res.end(body);
        });
      } else {
        const hdrs2 = { ...proxyRes.headers, "cache-control": "no-store, no-cache, must-revalidate" };
        res.writeHead(proxyRes.statusCode, hdrs2);
        proxyRes.pipe(res);
      }
    }
  );

  proxyReq.on("error", (err) => {
    if (err.code === "ECONNREFUSED") {
      res.writeHead(503);
      res.end("Expo dev server starting...");
    } else {
      res.writeHead(502);
      res.end("Proxy error: " + err.message);
    }
  });

  req.pipe(proxyReq);
}

const server = http.createServer(proxyRequest);

server.on("upgrade", (req, socket, head) => {
  const targetUrl = stripBase(req.url);
  const proxyReq = http.request({
    hostname: "localhost",
    port: EXPO_PORT,
    path: targetUrl,
    method: req.method,
    headers: { ...req.headers, host: `localhost:${EXPO_PORT}` },
  });

  proxyReq.on("upgrade", (proxyRes, proxySocket, proxyHead) => {
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\n` +
        Object.entries(proxyRes.headers)
          .map(([k, v]) => `${k}: ${v}`)
          .join("\r\n") +
        "\r\n\r\n"
    );
    if (proxyHead.length) socket.write(proxyHead);
    proxySocket.pipe(socket);
    socket.pipe(proxySocket);
  });

  proxyReq.on("error", () => socket.end());
  proxyReq.end();
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(
    `Dev proxy: :${PORT}${BASE_PATH}/* → Expo :${EXPO_PORT}/*`
  );
});

process.on("SIGTERM", () => {
  expo.kill("SIGTERM");
  server.close();
});
process.on("SIGINT", () => {
  expo.kill("SIGINT");
  server.close();
});
