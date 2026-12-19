import { WebSocketServer } from "ws";
import * as messageHandler from "./messageHandler.js";
import * as roomManager from "./roomManager.js";
import * as documentManager from "./documentManager.js";

export function initWebSocketServer(server) {
  const wss = new WebSocketServer({ server });

  wss.on("connection", (ws) => {
    console.log("New WebSocket Client Connected");

    ws.on("error", (err) => {
      console.error("WebSocket error:", err);
    });

    ws.on("close", async () => {
      const docId = ws.documentId;
      const roomCode = roomManager.leaveRoom(ws);

      if (docId !== undefined && docId !== null) {
        await documentManager.releaseDocumentIfEmpty(docId);
      }
      if (roomCode) {
        documentManager.broadcastRoomPresence(roomCode);
      }
      console.log("WebSocket Client Disconnected");
    });

    ws.on("message", async (rawData) => {
      try {
        const data = JSON.parse(rawData);
        const handler = messageHandler.handlers[data.type];

        if (handler) {
          await handler(ws, data.payload);
        } else {
          console.error(`Unknown message type: ${data.type}`);
        }
      } catch (err) {
        console.error("WebSocket message error:", err);
      }
    });
  });

  return wss;
}
