const http = require("http");
const { spawn, execSync } = require("child_process");
const net = require("net");
const fs = require("fs");

const PORT = parseInt(process.env.PORT || "23710", 10);
const EXPO_PORT = PORT + 100;
const BASE_PATH = "/customer-app";

function findPidsOnPort(port) {
  const pids = new Set();
  try {
    const tcp = fs.readFileSync("/proc/net/tcp", "utf8");
    const hexPort = port.toString(16).toUpperCase().padStart(4, "0");
    for (const line of tcp.split("\n").slice(1)) {
      const cols = line.trim().split(/\s+/);
      if (!cols[1]) continue;
      const localPort = cols[1].split(":")[1];
      if (localPort === hexPort) {
        const inode = cols[9];
        if (inode && inode !== "0") {
          try {
            const fds = fs.readdirSync("/proc");
            for (const pid of fds) {
              if (!/^\d+$/.test(pid)) continue;
              try {
                const fdDir = `/proc/${pid}/fd`;
                const links = fs.readdirSync(fdDir);
                for (const fd of links) {
                  try {
                    const target = fs.readlinkSync(`${fdDir}/${fd}`);
                    if (target.includes(`socket:[${inode}]`)) {
                      pids.add(parseInt(pid));
                    }
                  } catch (_) {}
                }
              } catch (_) {}
            }
          } catch (_) {}
        }
      }
    }
  } catch (_) {}

  if (pids.size === 0) {
    for (const cmd of ["lsof", "fuser", "ss"]) {
      try {
        let out = "";
        if (cmd === "lsof") {
          out = execSync(`lsof -ti:${port} 2>/dev/null`, { encoding: "utf8" });
        } else if (cmd === "fuser") {
          out = execSync(`fuser ${port}/tcp 2>/dev/null`, { encoding: "utf8" });
        } else if (cmd === "ss") {
          out = execSync(`ss -tlnp sport = :${port} 2>/dev/null`, { encoding: "utf8" });
          const pidMatch = out.match(/pid=(\d+)/g);
          if (pidMatch) {
            pidMatch.forEach((m) => pids.add(parseInt(m.replace("pid=", ""))));
          }
          continue;
        }
        out.trim().split(/[\s,]+/).filter(Boolean).forEach((p) => {
          const n = parseInt(p);
          if (n > 0) pids.add(n);
        });
        if (pids.size > 0) break;
      } catch (_) {}
    }
  }

  return [...pids];
}

function killPortHolder(port) {
  const pids = findPidsOnPort(port);
  for (const pid of pids) {
    if (pid !== process.pid) {
      try {
        process.kill(pid, "SIGKILL");
        console.log(`Killed stale process ${pid} on port ${port}`);
      } catch (_) {}
    }
  }
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(false));
    s.once("listening", () => { s.close(); resolve(true); });
    s.listen(port, "0.0.0.0");
  });
}

async function ensurePortFree(port) {
  if (await isPortFree(port)) return;
  console.log(`Port ${port} in use, attempting cleanup...`);
  killPortHolder(port);
  for (let i = 0; i < 5; i++) {
    await new Promise((r) => setTimeout(r, 500));
    if (await isPortFree(port)) {
      console.log(`Port ${port} is now free`);
      return;
    }
  }
  console.warn(`Warning: Port ${port} may still be occupied, attempting to start anyway`);
}

async function start() {
  await ensurePortFree(PORT);
  await ensurePortFree(EXPO_PORT);

  const expoEnv = { ...process.env, CI: "1", PORT: String(EXPO_PORT) };
  delete expoEnv.npm_lifecycle_event;

  const expo = spawn(
    "pnpm",
    ["exec", "expo", "start", "--web", "--localhost", "--port", String(EXPO_PORT)],
    { stdio: "inherit", env: expoEnv }
  );

  expo.on("exit", (code) => {
    console.error(`Expo exited with code ${code}`);
    process.exit(code || 1);
  });

  function proxyRequest(req, res) {
    const proxyReq = http.request(
      {
        hostname: "localhost",
        port: EXPO_PORT,
        path: req.url,
        method: req.method,
        headers: {
          ...req.headers,
          host: `localhost:${EXPO_PORT}`,
          "accept-encoding": "identity",
        },
      },
      (proxyRes) => {
        const ct = proxyRes.headers["content-type"] || "";
        if (ct.includes("text/html")) {
          let body = "";
          proxyRes.on("data", (chunk) => (body += chunk));
          proxyRes.on("end", () => {
            body = body.replace(
              /src="\/(?!customer-app\/)([^"]+)"/g,
              `src="${BASE_PATH}/$1"`
            );
            const hdrs = { ...proxyRes.headers };
            hdrs["content-length"] = Buffer.byteLength(body);
            delete hdrs["content-encoding"];
            res.writeHead(proxyRes.statusCode, hdrs);
            res.end(body);
          });
        } else {
          res.writeHead(proxyRes.statusCode, proxyRes.headers);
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
    const proxyReq = http.request({
      hostname: "localhost",
      port: EXPO_PORT,
      path: req.url,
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
}

start().catch((err) => {
  console.error("Failed to start dev proxy:", err.message);
  process.exit(1);
});
