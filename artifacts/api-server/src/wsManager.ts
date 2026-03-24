import { WebSocket, WebSocketServer } from "ws";
import type { IncomingMessage } from "http";
import jwt from "jsonwebtoken";
import type { JwtPayload } from "./middleware/jwt.js";

const JWT_SECRET =
  process.env["JWT_SECRET"] ?? "suseonzip_jwt_dev_secret_2026";

const expertConnections = new Map<number, Set<WebSocket>>();

export function createWsServer(server: import("http").Server) {
  const wss = new WebSocketServer({ server, path: "/ws/expert" });

  wss.on("connection", (ws: WebSocket, req: IncomingMessage) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const token = url.searchParams.get("token");

    if (!token) {
      ws.close(4001, "token required");
      return;
    }

    let expertId: number;
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
      if (decoded.role !== "expert") {
        ws.close(4003, "expert only");
        return;
      }
      expertId = decoded.id;
    } catch {
      ws.close(4001, "invalid token");
      return;
    }

    if (!expertConnections.has(expertId)) {
      expertConnections.set(expertId, new Set());
    }
    expertConnections.get(expertId)!.add(ws);

    ws.on("close", () => {
      expertConnections.get(expertId)?.delete(ws);
      if (expertConnections.get(expertId)?.size === 0) {
        expertConnections.delete(expertId);
      }
    });

    ws.on("error", () => {
      expertConnections.get(expertId)?.delete(ws);
    });

    ws.send(JSON.stringify({ type: "CONNECTED", expertId }));
  });

  return wss;
}

export function pushToExpert(
  expertId: number,
  payload: object
) {
  const sockets = expertConnections.get(expertId);
  if (!sockets || sockets.size === 0) return;
  const msg = JSON.stringify(payload);
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(msg);
    }
  }
}
