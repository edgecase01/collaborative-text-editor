import pool from "../../config/db.js";

const EXPECTED_EMBEDDING_DIM = 384;

function validateEmbedding(embedding) {
  if (!Array.isArray(embedding) || embedding.length !== EXPECTED_EMBEDDING_DIM) {
    throw new Error(`Invalid embedding dimensions (expected ${EXPECTED_EMBEDDING_DIM})`);
  }
}

export async function replaceDocumentChunks(documentId, chunks) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM document_chunks WHERE document_id = $1", [documentId]);

    for (const chunk of chunks) {
      validateEmbedding(chunk.embedding);

      await client.query(
        `INSERT INTO document_chunks (
           document_id,
           document_version,
           chunk_index,
           content,
           content_hash,
           embedding
         ) VALUES ($1, $2, $3, $4, $5, $6::vector)`,
        [
          documentId,
          chunk.documentVersion,
          chunk.chunkIndex,
          chunk.content,
          chunk.contentHash,
          JSON.stringify(chunk.embedding),
        ]
      );
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function getStaleDocumentsInRoom(roomId) {
  const result = await pool.query(
    `SELECT d.id, d.title, d.content, d.revision
     FROM documents d
     LEFT JOIN (
       SELECT document_id, MAX(document_version) AS indexed_version
       FROM document_chunks
       GROUP BY document_id
     ) dc ON dc.document_id = d.id
     WHERE d.room_id = $1
       AND LENGTH(TRIM(d.content)) > 0
       AND (dc.indexed_version IS NULL OR dc.indexed_version < d.revision)`,
    [roomId]
  );

  return result.rows.map((row) => ({
    id: Number(row.id),
    title: row.title,
    content: row.content,
    revision: Number(row.revision),
  }));
}

export async function searchRoomChunks(roomId, queryEmbedding, topK = 5) {
  validateEmbedding(queryEmbedding);

  const result = await pool.query(
    `SELECT
       dc.document_id,
       d.title AS document_title,
       dc.chunk_index,
       dc.content,
       1 - (dc.embedding <=> $2::vector) AS similarity
     FROM document_chunks dc
     JOIN documents d ON d.id = dc.document_id
     WHERE d.room_id = $1
     ORDER BY dc.embedding <=> $2::vector ASC
     LIMIT $3`,
    [roomId, JSON.stringify(queryEmbedding), topK]
  );

  return result.rows.map((row) => ({
    documentId: Number(row.document_id),
    documentTitle: row.document_title,
    chunkIndex: row.chunk_index,
    content: row.content,
    similarity: Number(row.similarity),
  }));
}
