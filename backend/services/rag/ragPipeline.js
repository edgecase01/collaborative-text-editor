import { normalizeText } from "./textPreprocessor.js";
import { chunkText } from "./chunker.js";
import { extractMetadata } from "./metadataExtractor.js";
import { generateEmbeddings } from "./embeddingService.js";

export async function processDocument(document) {
  const normalized = normalizeText(document.content || "");
  if (!normalized) {
    return [];
  }

  const chunks = await chunkText(normalized);
  if (chunks.length === 0) {
    return [];
  }

  const version = Number(document.revision ?? document.version ?? 0);
  const metadata = extractMetadata(chunks, document.id, version);
  const embeddings = await generateEmbeddings(chunks);

  return metadata.map((chunk, index) => ({
    ...chunk,
    embedding: embeddings[index],
  }));
}
