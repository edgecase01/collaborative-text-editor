import pool from "../config/db.js";

function mapUserRow(row, includePassword = false) {
  if (!row) return null;
  const user = {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  if (includePassword) {
    user.passwordHash = row.password_hash;
  }
  return user;
}

export async function createUser({ name, email, passwordHash }) {
  const result = await pool.query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, name, email, created_at, updated_at`,
    [name, email, passwordHash]
  );
  return mapUserRow(result.rows[0]);
}

export async function findUserByEmail(email, includePassword = false) {
  const result = await pool.query(
    `SELECT id, name, email, password_hash, created_at, updated_at
     FROM users
     WHERE email = $1`,
    [email]
  );
  return mapUserRow(result.rows[0], includePassword);
}

export async function findUserById(id) {
  const result = await pool.query(
    `SELECT id, name, email, created_at, updated_at
     FROM users
     WHERE id = $1`,
    [id]
  );
  return mapUserRow(result.rows[0]);
}
