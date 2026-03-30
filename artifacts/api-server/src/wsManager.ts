import { WebSocket, WebSocketServer } from "ws";
import type { IncomingMessage } from "http";
import type { Response } from "express";
import jwt from "jsonwebtoken";
import type { JwtPayload } from "./middleware/jwt.js";

const JWT_SECRET =
  process.env["JWT_SECRET"] ?? "suseonzip_jwt_dev_secret_2026";

const expertConnections = new Map<number, Set<WebSocket>>();
const expertSseClients = new Map<number, Set<Response>>();
const userSseClients = new Map<number, Set<Response>>();

export function createWsServer(server: import("http").Server) {
  const wss = new WebSocketServer({ server, path: "/api/ws/expert" });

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
  if (sockets && sockets.size > 0) {
    const msg = JSON.stringify(payload);
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(msg);
      }
    }
  }
  pushSseToExpert(expertId, payload);
}

export function addSseClient(expertId: number, res: Response): void {
  if (!expertSseClients.has(expertId)) {
    expertSseClients.set(expertId, new Set());
  }
  expertSseClients.get(expertId)!.add(res);
}

export function removeSseClient(expertId: number, res: Response): void {
  expertSseClients.get(expertId)?.delete(res);
  if (expertSseClients.get(expertId)?.size === 0) {
    expertSseClients.delete(expertId);
  }
}

export function pushSseToExpert(expertId: number, payload: object): void {
  const clients = expertSseClients.get(expertId);
  if (!clients || clients.size === 0) return;
  const data = JSON.stringify(payload);
  for (const res of clients) {
    try {
      res.write(`data: ${data}\n\n`);
    } catch {
      clients.delete(res);
    }
  }
}

export function addUserSseClient(userId: number, res: Response): void {
  if (!userSseClients.has(userId)) {
    userSseClients.set(userId, new Set());
  }
  userSseClients.get(userId)!.add(res);
}

export function removeUserSseClient(userId: number, res: Response): void {
  userSseClients.get(userId)?.delete(res);
  if (userSseClients.get(userId)?.size === 0) {
    userSseClients.delete(userId);
  }
}

export function pushSseToUser(userId: number, payload: object): void {
  const clients = userSseClients.get(userId);
  if (!clients || clients.size === 0) return;
  const data = JSON.stringify(payload);
  for (const res of clients) {
    try {
      res.write(`data: ${data}\n\n`);
    } catch {
      clients.delete(res);
    }
  }
}
