import { WebSocket } from "ws";

/**
 * roomClients: Map<roomCode, Map<clientId, WebSocket>>
 * docClients: Map<documentId, Map<clientId, WebSocket>>
 */
const roomClients = new Map();
const docClients = new Map();

function ensureClientId(clientId, ws) {
  return clientId || ws.clientId || Math.random().toString(36).slice(2);
}

function pruneAndCollect(clientMap) {
  const active = [];
  for (const [cid, sock] of clientMap.entries()) {
    if (sock.readyState === WebSocket.OPEN) {
      active.push(sock);
    } else {
      clientMap.delete(cid);
    }
  }
  return active;
}

export function joinRoom(roomCode, roomId, clientId, ws) {
  const cid = ensureClientId(clientId, ws);

  if (ws.roomCode && ws.roomCode !== roomCode) {
    leaveRoom(ws);
  }

  if (!roomClients.has(roomCode)) {
    roomClients.set(roomCode, new Map());
  }
  const room = roomClients.get(roomCode);

  if (room.has(cid)) {
    const oldWs = room.get(cid);
    if (oldWs !== ws && oldWs.readyState === WebSocket.OPEN) {
      try {
        oldWs.close();
      } catch {}
    }
  }

  room.set(cid, ws);
  ws.roomCode = roomCode;
  ws.roomId = roomId;
  ws.clientId = cid;
  return cid;
}

export function leaveRoom(ws) {
  const roomCode = ws.roomCode;
  if (!roomCode) return null;

  if (ws.documentId !== undefined && ws.documentId !== null) {
    leaveDocument(ws.documentId, ws);
  }

  if (roomClients.has(roomCode)) {
    const room = roomClients.get(roomCode);
    if (ws.clientId && room.get(ws.clientId) === ws) {
      room.delete(ws.clientId);
    }
    for (const [cid, s] of room.entries()) {
      if (s === ws || s.readyState !== WebSocket.OPEN) {
        room.delete(cid);
      }
    }
    if (room.size === 0) {
      roomClients.delete(roomCode);
    }
  }

  ws.roomCode = null;
  ws.roomId = null;
  return roomCode;
}

export function joinDocument(documentId, clientId, ws) {
  const docId = Number(documentId);
  const cid = ensureClientId(clientId, ws);

  if (ws.documentId !== undefined && ws.documentId !== null && ws.documentId !== docId) {
    leaveDocument(ws.documentId, ws);
  }

  if (!docClients.has(docId)) {
    docClients.set(docId, new Map());
  }
  const docRoom = docClients.get(docId);

  if (docRoom.has(cid)) {
    const oldWs = docRoom.get(cid);
    if (oldWs !== ws && oldWs.readyState === WebSocket.OPEN) {
      // Only close if it's a different socket in the same doc
      try {
        oldWs.close();
      } catch {}
    }
  }

  docRoom.set(cid, ws);
  ws.documentId = docId;
  ws.clientId = cid;
}

export function leaveDocument(documentId, ws) {
  const docId = Number(documentId);
  if (!docClients.has(docId)) {
    if (ws.documentId === docId) ws.documentId = null;
    return 0;
  }

  const docRoom = docClients.get(docId);
  if (ws.clientId && docRoom.get(ws.clientId) === ws) {
    docRoom.delete(ws.clientId);
  }
  for (const [cid, s] of docRoom.entries()) {
    if (s === ws || s.readyState !== WebSocket.OPEN) {
      docRoom.delete(cid);
    }
  }
  const remaining = docRoom.size;
  if (remaining === 0) {
    docClients.delete(docId);
  }
  if (ws.documentId === docId) {
    ws.documentId = null;
  }
  return remaining;
}

export function getUsersInRoom(roomCode) {
  if (!roomCode || !roomClients.has(roomCode)) return [];
  const room = roomClients.get(roomCode);
  const active = pruneAndCollect(room);
  if (room.size === 0) {
    roomClients.delete(roomCode);
  }
  return active;
}

export function getUsersInDocument(documentId) {
  const docId = Number(documentId);
  if (!docClients.has(docId)) return [];
  const docRoom = docClients.get(docId);
  const active = pruneAndCollect(docRoom);
  if (docRoom.size === 0) {
    docClients.delete(docId);
  }
  return active;
}

export function broadcastToRoom(roomCode, type, payload, excludeClientId = null) {
  const users = getUsersInRoom(roomCode);
  if (users.length === 0) return;

  const msg = JSON.stringify({ type, payload });
  for (const user of users) {
    if (excludeClientId && user.clientId === excludeClientId) continue;
    if (user.readyState === WebSocket.OPEN) {
      user.send(msg);
    }
  }
}

export function evictDocumentClients(documentId) {
  const docId = Number(documentId);
  docClients.delete(docId);
}
