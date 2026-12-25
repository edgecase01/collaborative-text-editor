import pool from "../config/db.js";

function mapDocumentRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    roomId: Number(row.room_id),
    title: row.title,
    content: row.content,
    revision: Number(row.revision),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getDocumentsByRoomId(roomId) {
  const result = await pool.query(
    `SELECT id, room_id, title, content, revision, created_at, updated_at
     FROM documents
     WHERE room_id = $1
     ORDER BY id ASC`,
    [roomId]
  );
  return result.rows.map(mapDocumentRow);
}

export async function getDocumentByID(id) {
  const result = await pool.query(
    `SELECT id, room_id, title, content, revision, created_at, updated_at
     FROM documents
     WHERE id = $1`,
    [id]
  );
  return mapDocumentRow(result.rows[0]);
}

export async function getDocumentByRoomAndId(roomId, docId) {
  const result = await pool.query(
    `SELECT id, room_id, title, content, revision, created_at, updated_at
     FROM documents
     WHERE id = $1 AND room_id = $2`,
    [docId, roomId]
  );
  return mapDocumentRow(result.rows[0]);
}

export async function createDocument(roomId, title, content = "") {
  const safeTitle = typeof title === "string" && title.trim() ? title.trim().slice(0, 255) : "untitled.txt";
  const safeContent = typeof content === "string" ? content : "";

  const result = await pool.query(
    `INSERT INTO documents (room_id, title, content, revision)
     VALUES ($1, $2, $3, 0)
     RETURNING id, room_id, title, content, revision, created_at, updated_at`,
    [roomId, safeTitle, safeContent]
  );
  return mapDocumentRow(result.rows[0]);
}

export async function updateDocumentByID(id, content, revision = null) {
  const result =
    revision !== null
      ? await pool.query(
          `UPDATE documents
           SET content = $2, revision = $3, updated_at = NOW()
           WHERE id = $1
           RETURNING id, room_id, title, content, revision, created_at, updated_at`,
          [id, content, revision]
        )
      : await pool.query(
          `UPDATE documents
           SET content = $2, updated_at = NOW()
           WHERE id = $1
           RETURNING id, room_id, title, content, revision, created_at, updated_at`,
          [id, content]
        );
  return mapDocumentRow(result.rows[0]);
}

export async function updateDocumentInRoom(roomId, docId, content) {
  const result = await pool.query(
    `UPDATE documents
     SET content = $3, updated_at = NOW()
     WHERE id = $1 AND room_id = $2
     RETURNING id, room_id, title, content, revision, created_at, updated_at`,
    [docId, roomId, content]
  );
  return mapDocumentRow(result.rows[0]);
}

export async function deleteDocumentInRoom(roomId, docId) {
  const result = await pool.query(
    `DELETE FROM documents
     WHERE id = $1 AND room_id = $2`,
    [docId, roomId]
  );
  return result.rowCount > 0;
}
