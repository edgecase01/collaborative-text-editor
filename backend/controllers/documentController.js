import * as documentService from "../services/documentService.js";
import * as roomService from "../services/roomService.js";
import * as roomManager from "../websocket/roomManager.js";
import * as documentManager from "../websocket/documentManager.js";
import { scheduleIndex, cancelIndex } from "../services/rag/indexingQueue.js";

export async function getAllDocuments(req, res) {
  const docs = await documentService.getDocumentsForRoom(req.params.roomCode);
  return res.status(200).json(docs);
}

export async function getDocument(req, res) {
  const doc = await documentService.getDocumentInRoom(req.params.roomCode, req.params.id);
  return res.status(200).json(doc);
}

export async function createDocument(req, res) {
  const { title, content } = req.body || {};
  const roomCode = roomService.normalizeRoomCode(req.params.roomCode);
  const newDoc = await documentService.createDocumentInRoom(roomCode, title, content);
  if (newDoc.content && newDoc.content.trim()) {
    scheduleIndex(newDoc.id);
  }

  const clientId = req.get("x-client-id") || null;
  roomManager.broadcastToRoom(roomCode, "DOCUMENT_CREATED", { roomCode, document: newDoc }, clientId);

  return res.status(201).json(newDoc);
}

export async function updateDocument(req, res) {
  const { content } = req.body || {};
  const doc = await documentService.updateDocumentInRoom(req.params.roomCode, req.params.id, content);
  return res.status(200).json(doc);
}

export async function deleteDocument(req, res) {
  const roomCode = roomService.normalizeRoomCode(req.params.roomCode);
  const docId = Number(req.params.id);
  const result = await documentService.deleteDocumentInRoom(roomCode, docId);

  cancelIndex(docId);
  await documentManager.evictDocument(docId);
  const clientId = req.get("x-client-id") || null;
  roomManager.broadcastToRoom(roomCode, "DOCUMENT_DELETED", { roomCode, documentId: docId }, clientId);

  return res.status(200).json(result);
}
