import * as documentRepository from "../../repositories/documentRepository.js";
import { processDocument } from "./ragPipeline.js";
import { replaceDocumentChunks, getStaleDocumentsInRoom } from "./vectorStore.js";

const INDEX_DEBOUNCE_MS = 2500;
const timers = new Map();
const inFlight = new Map();

export async function indexDocumentNow(documentId) {
  const docId = Number(documentId);
  if (!Number.isInteger(docId) || docId <= 0) return;

  if (inFlight.has(docId)) {
    return inFlight.get(docId);
  }

  const job = (async () => {
    try {
      const doc = await documentRepository.getDocumentByID(docId);
      if (!doc) return;

      const chunks = await processDocument(doc);
      await replaceDocumentChunks(doc.id, chunks);
    } catch (err) {
      console.error(`RAG indexing failed for document ${docId}:`, err.message);
    } finally {
      inFlight.delete(docId);
    }
  })();

  inFlight.set(docId, job);
  return job;
}

export function scheduleIndex(documentId) {
  const docId = Number(documentId);
  if (!Number.isInteger(docId) || docId <= 0) return;

  if (timers.has(docId)) {
    clearTimeout(timers.get(docId));
  }

  const timer = setTimeout(() => {
    timers.delete(docId);
    indexDocumentNow(docId);
  }, INDEX_DEBOUNCE_MS);

  timers.set(docId, timer);
}

export function cancelIndex(documentId) {
  const docId = Number(documentId);
  if (timers.has(docId)) {
    clearTimeout(timers.get(docId));
    timers.delete(docId);
  }
}

export async function ensureRoomIndexed(roomId) {
  const staleDocs = await getStaleDocumentsInRoom(roomId);
  for (const doc of staleDocs) {
    cancelIndex(doc.id);
    await indexDocumentNow(doc.id);
  }
}
