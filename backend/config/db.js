import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;
const requiresSsl =
  process.env.PGSSL === "true" ||
  (typeof databaseUrl === "string" && databaseUrl.includes("sslmode=require"));

const poolConfig = databaseUrl
  ? {
      connectionString: databaseUrl,
      ssl: requiresSsl ? { rejectUnauthorized: false } : false,
    }
  : {
      host: process.env.PGHOST || "localhost",
      port: Number(process.env.PGPORT || 5432),
      user: process.env.PGUSER || "postgres",
      password: process.env.PGPASSWORD || "admin",
      database: process.env.PGDATABASE || "mydb",
      ssl: requiresSsl ? { rejectUnauthorized: false } : false,
    };

const pool = new Pool({
  ...poolConfig,
  max: Number(process.env.PGPOOL_MAX || 10),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000,
});

pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL pool error:", err);
});

export async function checkDbConnection() {
  const client = await pool.connect();
  try {
    await client.query("SELECT 1");
  } finally {
    client.release();
  }
}

export default pool;
