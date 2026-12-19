import * as documentService from "../services/documentService.js";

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
  const newDoc = await documentService.createDocumentInRoom(req.params.roomCode, title, content);
  return res.status(201).json(newDoc);
}

export async function updateDocument(req, res) {
  const { content } = req.body || {};
  const doc = await documentService.updateDocumentInRoom(req.params.roomCode, req.params.id, content);
  return res.status(200).json(doc);
}

export async function deleteDocument(req, res) {
  const result = await documentService.deleteDocumentInRoom(req.params.roomCode, req.params.id);
  return res.status(200).json(result);
}
