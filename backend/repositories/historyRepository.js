import pool from "../config/db.js";

export async function recordRoomVisit(userId, roomId) {
  await pool.query(
    `INSERT INTO room_members (user_id, room_id, last_opened_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (user_id, room_id)
     DO UPDATE SET last_opened_at = NOW()`,
    [userId, roomId]
  );
}

export async function getUserHistory(userId) {
  const result = await pool.query(
    `SELECT
       r.id AS room_id,
       r.room_code,
       r.created_at AS room_created_at,
       rm.last_opened_at,
       COALESCE((SELECT COUNT(*) FROM documents d WHERE d.room_id = r.id), 0)::int AS document_count,
       COALESCE((SELECT COUNT(*) FROM ai_messages m WHERE m.room_id = r.id), 0)::int AS message_count,
       COALESCE(
         (SELECT ARRAY_AGG(d.title ORDER BY d.id ASC)
          FROM (SELECT id, title FROM documents WHERE room_id = r.id ORDER BY id ASC LIMIT 3) d),
         ARRAY[]::text[]
       ) AS document_titles
     FROM room_members rm
     JOIN rooms r ON r.id = rm.room_id
     WHERE rm.user_id = $1
     ORDER BY rm.last_opened_at DESC`,
    [userId]
  );

  return result.rows.map((row) => ({
    roomId: Number(row.room_id),
    roomCode: row.room_code,
    createdAt: row.room_created_at,
    lastOpenedAt: row.last_opened_at,
    documentCount: row.document_count,
    messageCount: row.message_count,
    documentTitles: row.document_titles || [],
  }));
}

export async function removeRoomFromHistory(userId, roomCode) {
  const result = await pool.query(
    `DELETE FROM room_members rm
     USING rooms r
     WHERE rm.room_id = r.id
       AND rm.user_id = $1
       AND r.room_code = $2`,
    [userId, roomCode]
  );
  return result.rowCount > 0;
}
