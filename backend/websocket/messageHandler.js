import * as roomManager from "./roomManager.js";
import * as documentManager from "./documentManager.js";
import * as roomService from "../services/roomService.js";
import { WebSocket } from "ws";

function sendError(ws, message, code = "BAD_REQUEST") {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: "ERROR", payload: { code, message } }));
  }
}

async function handleJoinRoom(ws, payload = {}) {
  try {
    const roomCode = roomService.normalizeRoomCode(payload.roomCode);
    const clientId = payload.clientId || ws.clientId;
    await documentManager.joinRoomSession(ws, roomCode, clientId);
  } catch (err) {
    sendError(ws, err.message || "Failed to join room", err.statusCode === 404 ? "ROOM_NOT_FOUND" : "ERROR");
  }
}

async function handleJoin(ws, payload = {}) {
  try {
    const docId = Number(payload.documentId);
    const clientId = payload.clientId || ws.clientId;
    const rawRoomCode = payload.roomCode || ws.roomCode;

    if (!rawRoomCode) {
      sendError(ws, "roomCode is required to join a document", "NOT_IN_ROOM");
      return;
    }

    const roomCode = roomService.normalizeRoomCode(rawRoomCode);
    if (ws.roomCode !== roomCode) {
      await documentManager.joinRoomSession(ws, roomCode, clientId);
    }

    roomManager.joinDocument(docId, clientId, ws);
    await documentManager.getDocument(roomCode, docId, ws);
    documentManager.broadcastRoomPresence(roomCode);
  } catch (err) {
    sendError(ws, err.message || "Failed to join document", err.statusCode === 404 ? "NOT_FOUND" : "ERROR");
  }
}

async function handleLeave(ws, payload = {}) {
  const docId = Number(payload.documentId);
  if (!Number.isInteger(docId)) return;

  roomManager.leaveDocument(docId, ws);
  await documentManager.releaseDocumentIfEmpty(docId);
  if (ws.roomCode) {
    documentManager.broadcastRoomPresence(ws.roomCode);
  }
}

async function handleUpdate(ws, payload = {}) {
  await documentManager.updateDocument(ws, Number(payload.documentId), payload.content);
}

async function handleApplyOperation(ws, payload = {}) {
  await documentManager.applyClientOperation(ws, payload);
}

export const handlers = {
  JOIN_ROOM: handleJoinRoom,
  JOIN_DOCUMENT: handleJoin,
  LEAVE_DOCUMENT: handleLeave,
  UPDATE_DOCUMENT: handleUpdate,
  APPLY_OPERATION: handleApplyOperation,
};
