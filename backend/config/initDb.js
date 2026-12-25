import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pool from "./db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function runMigrations() {
  const sqlPath = path.resolve(__dirname, "../../database/init.sql");
  const sql = fs.readFileSync(sqlPath, "utf8");
  await pool.query(sql);
}

// Allow running directly via `node config/initDb.js`
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  runMigrations()
    .then(async () => {
      console.log("Database schema initialized successfully.");
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("Failed to initialize database schema:", err);
      await pool.end();
      process.exit(1);
    });
}
