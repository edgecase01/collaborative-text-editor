import * as documentRepository from "../repositories/documentRepository.js";
import * as roomService from "./roomService.js";
import AppError from "../errors/AppError.js";

function parseDocId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, "Invalid document ID");
  }
  return id;
}

export async function getDocumentsForRoom(roomCode) {
  const room = await roomService.requireRoom(roomCode);
  return documentRepository.getDocumentsByRoomId(room.id);
}

export async function getDocumentInRoom(roomCode, rawDocId) {
  const room = await roomService.requireRoom(roomCode);
  const docId = parseDocId(rawDocId);
  const doc = await documentRepository.getDocumentByRoomAndId(room.id, docId);
  if (!doc) {
    throw new AppError(404, "Document not found");
  }
  return doc;
}

export async function createDocumentInRoom(roomCode, title, content = "") {
  const room = await roomService.requireRoom(roomCode);
  return documentRepository.createDocument(room.id, title, content);
}

export async function updateDocumentInRoom(roomCode, rawDocId, content) {
  if (typeof content !== "string") {
    throw new AppError(400, "Document content must be a string");
  }
  const room = await roomService.requireRoom(roomCode);
  const docId = parseDocId(rawDocId);
  const doc = await documentRepository.updateDocumentInRoom(room.id, docId, content);
  if (!doc) {
    throw new AppError(404, "Document not found");
  }
  return doc;
}

export async function deleteDocumentInRoom(roomCode, rawDocId) {
  const room = await roomService.requireRoom(roomCode);
  const docId = parseDocId(rawDocId);
  const deleted = await documentRepository.deleteDocumentInRoom(room.id, docId);
  if (!deleted) {
    throw new AppError(404, "Document not found");
  }
  return { success: true };
}

// Used internally by WebSocket documentManager
export async function getDocument(id) {
  const doc = await documentRepository.getDocumentByID(id);
  if (!doc) {
    throw new AppError(404, "Document not found");
  }
  return doc;
}

export async function updateDocument(id, content, revision = null) {
  const doc = await documentRepository.updateDocumentByID(id, content, revision);
  if (!doc) {
    throw new AppError(404, "Document not found");
  }
  return doc;
}
