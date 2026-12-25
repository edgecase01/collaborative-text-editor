import { WebSocket } from "ws";
import * as roomManager from "./roomManager.js";
import * as documentServices from "../services/documentService.js";
import * as roomService from "../services/roomService.js";
import { scheduleIndex } from "../services/rag/indexingQueue.js";
import { applyOperations, transformOps, computeOperations } from "./operation.js";

// In-memory active document state: Map<documentId, { documentId, roomId, roomCode, title, content, revision, history, saveTimer, dirty }>
const activeDocuments = new Map();
const PERSIST_DEBOUNCE_MS = 500;

function sendError(ws, message, code = "BAD_REQUEST") {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: "ERROR", payload: { code, message } }));
  }
}

async function flushDocumentSave(documentId) {
  const activeDoc = activeDocuments.get(documentId);
  if (!activeDoc || !activeDoc.dirty) return;

  if (activeDoc.saveTimer) {
    clearTimeout(activeDoc.saveTimer);
    activeDoc.saveTimer = null;
  }

  const contentSnapshot = activeDoc.content;
  const revisionSnapshot = activeDoc.revision;
  activeDoc.dirty = false;

  try {
    await documentServices.updateDocument(documentId, contentSnapshot, revisionSnapshot);
    scheduleIndex(documentId);
  } catch (err) {
    activeDoc.dirty = true;
    console.error(`Failed to persist document ${documentId}:`, err);
  }
}

function scheduleDocumentSave(documentId) {
  const activeDoc = activeDocuments.get(documentId);
  if (!activeDoc) return;

  activeDoc.dirty = true;
  if (activeDoc.saveTimer) {
    clearTimeout(activeDoc.saveTimer);
  }
  activeDoc.saveTimer = setTimeout(() => {
    flushDocumentSave(documentId);
  }, PERSIST_DEBOUNCE_MS);
}

async function loadOrGetActiveDoc(roomCode, documentId) {
  const docId = Number(documentId);
  let activeDoc = activeDocuments.get(docId);

  if (activeDoc) {
    if (activeDoc.roomCode !== roomCode) {
      return null;
    }
    return activeDoc;
  }

  const doc = await documentServices.getDocumentInRoom(roomCode, docId);
  activeDoc = {
    documentId: doc.id,
    roomId: doc.roomId,
    roomCode,
    title: doc.title,
    content: doc.content || "",
    revision: Number(doc.revision || 0),
    history: [],
    saveTimer: null,
    dirty: false,
  };
  activeDocuments.set(docId, activeDoc);
  return activeDoc;
}

export async function joinRoomSession(ws, roomCode, clientId) {
  const room = await roomService.requireRoom(roomCode);
  const cid = roomManager.joinRoom(room.roomCode, room.id, clientId, ws);
  const peerCount = roomManager.getUsersInRoom(room.roomCode).length;

  if (ws.readyState === WebSocket.OPEN) {
    ws.send(
      JSON.stringify({
        type: "JOINED_ROOM",
        payload: {
          roomCode: room.roomCode,
          clientId: cid,
          peerCount,
        },
      })
    );
  }

  broadcastRoomPresence(room.roomCode);
  return room;
}

export async function getDocument(roomCode, documentId, ws) {
  try {
    const activeDoc = await loadOrGetActiveDoc(roomCode, documentId);
    if (!activeDoc) {
      sendError(ws, "Document does not belong to this room", "FORBIDDEN");
      return;
    }

    const roomUsers = roomManager.getUsersInRoom(roomCode);
    const docUsers = roomManager.getUsersInDocument(activeDoc.documentId);

    if (ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: "JOINED_DOCUMENT",
          payload: {
            roomCode,
            documentId: activeDoc.documentId,
            title: activeDoc.title,
            content: activeDoc.content,
            revision: activeDoc.revision,
            peerCount: roomUsers.length || 1,
            docPeerCount: docUsers.length || 1,
          },
        })
      );
    }
  } catch (err) {
    console.error("Error in getDocument:", err);
    sendError(ws, err.message || "Failed to load document", err.statusCode === 404 ? "NOT_FOUND" : "ERROR");
  }
}

export function broadcastRoomPresence(roomCode) {
  if (!roomCode) return;
  const users = roomManager.getUsersInRoom(roomCode);
  roomManager.broadcastToRoom(roomCode, "ROOM_PRESENCE", {
    roomCode,
    peerCount: users.length,
  });
}

export async function releaseDocumentIfEmpty(documentId) {
  const docId = Number(documentId);
  const remaining = roomManager.getUsersInDocument(docId);
  if (remaining.length === 0 && activeDocuments.has(docId)) {
    await flushDocumentSave(docId);
    // Re-check after async flush in case a client joined while flushing
    if (roomManager.getUsersInDocument(docId).length === 0) {
      activeDocuments.delete(docId);
    }
  }
}

export async function evictDocument(documentId) {
  const docId = Number(documentId);
  const activeDoc = activeDocuments.get(docId);
  if (activeDoc?.saveTimer) {
    clearTimeout(activeDoc.saveTimer);
    activeDoc.saveTimer = null;
  }
  activeDocuments.delete(docId);
  roomManager.evictDocumentClients(docId);
}

export async function applyClientOperation(ws, payload) {
  try {
    const documentId = Number(payload.documentId);
    const roomCode = ws.roomCode;
    if (!roomCode) {
      sendError(ws, "Join a room before editing", "NOT_IN_ROOM");
      return;
    }

    const clientRev = Number(payload.revision);
    const operations = payload.operations;
    const clientId = payload.clientId || ws.clientId;

    const activeDoc = await loadOrGetActiveDoc(roomCode, documentId);
    if (!activeDoc) {
      sendError(ws, "Document does not belong to this room", "FORBIDDEN");
      return;
    }

    if (!operations || !Array.isArray(operations) || operations.length === 0) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: "OPERATION_ACK",
            payload: {
              documentId,
              revision: activeDoc.revision,
            },
          })
        );
      }
      return;
    }

    let transformedOps = operations;
    if (clientRev < activeDoc.revision) {
      const concurrentEntries = activeDoc.history.filter((h) => h.revision > clientRev);
      for (const entry of concurrentEntries) {
        transformedOps = transformOps(transformedOps, entry.operations, false);
      }
    }

    activeDoc.content = applyOperations(activeDoc.content, transformedOps);
    activeDoc.revision += 1;
    const newRevision = activeDoc.revision;

    activeDoc.history.push({
      revision: newRevision,
      operations: transformedOps,
    });

    if (activeDoc.history.length > 1000) {
      activeDoc.history.shift();
    }

    scheduleDocumentSave(documentId);

    if (ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: "OPERATION_ACK",
          payload: {
            documentId,
            revision: newRevision,
          },
        })
      );
    }

    const users = roomManager.getUsersInDocument(documentId);
    if (users.length > 0) {
      const broadcastMsg = JSON.stringify({
        type: "OPERATION_APPLIED",
        payload: {
          documentId,
          clientId,
          revision: newRevision,
          operations: transformedOps,
        },
      });

      for (const user of users) {
        if (user !== ws && (!clientId || user.clientId !== clientId) && user.readyState === WebSocket.OPEN) {
          user.send(broadcastMsg);
        }
      }
    }
  } catch (err) {
    console.error("Error in applyClientOperation:", err);
    sendError(ws, err.message || "Failed to apply operation", "OPERATION_FAILED");
  }
}

export async function updateDocument(ws, documentId, content) {
  const roomCode = ws.roomCode;
  if (!roomCode) {
    sendError(ws, "Join a room before updating document", "NOT_IN_ROOM");
    return;
  }

  const activeDoc = await loadOrGetActiveDoc(roomCode, documentId);
  if (!activeDoc) {
    sendError(ws, "Document does not belong to this room", "FORBIDDEN");
    return;
  }

  const ops = computeOperations(activeDoc.content, content);
  if (ops.length > 0) {
    await applyClientOperation(ws, {
      documentId,
      revision: activeDoc.revision,
      operations: ops,
    });
  }
}
