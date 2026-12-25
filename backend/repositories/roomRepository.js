import pool from "../config/db.js";

function mapRoomRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    roomCode: row.room_code,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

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

export async function createRoomWithDefaultDocument(roomCode, defaultTitle = "untitled.txt") {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const roomResult = await client.query(
      `INSERT INTO rooms (room_code)
       VALUES ($1)
       RETURNING id, room_code, created_at, updated_at`,
      [roomCode]
    );
    const room = mapRoomRow(roomResult.rows[0]);

    const docResult = await client.query(
      `INSERT INTO documents (room_id, title, content, revision)
       VALUES ($1, $2, '', 0)
       RETURNING id, room_id, title, content, revision, created_at, updated_at`,
      [room.id, defaultTitle]
    );
    const document = mapDocumentRow(docResult.rows[0]);

    await client.query("COMMIT");
    return { room, document };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function findRoomByCode(roomCode) {
  const result = await pool.query(
    `SELECT id, room_code, created_at, updated_at
     FROM rooms
     WHERE room_code = $1`,
    [roomCode]
  );
  return mapRoomRow(result.rows[0]);
}
