import pool from "../config/db.js";

function mapMessageRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    roomId: Number(row.room_id),
    userId: row.user_id !== null ? Number(row.user_id) : null,
    userName: row.user_name || null,
    role: row.role,
    content: row.content,
    createdAt: row.created_at,
  };
}

export async function getMessagesByRoomId(roomId, limit = 100) {
  const result = await pool.query(
    `SELECT
       m.id,
       m.room_id,
       m.user_id,
       u.name AS user_name,
       m.role,
       m.content,
       m.created_at
     FROM ai_messages m
     LEFT JOIN users u ON u.id = m.user_id
     WHERE m.room_id = $1
     ORDER BY m.created_at ASC, m.id ASC
     LIMIT $2`,
    [roomId, limit]
  );
  return result.rows.map(mapMessageRow);
}

export async function createMessage({ roomId, userId = null, role, content }) {
  const result = await pool.query(
    `INSERT INTO ai_messages (room_id, user_id, role, content)
     VALUES ($1, $2, $3, $4)
     RETURNING id, room_id, user_id, role, content, created_at`,
    [roomId, userId, role, content]
  );
  return mapMessageRow(result.rows[0]);
}
