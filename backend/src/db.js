import "dotenv/config";
import pg from "pg";
import { readFileSync } from "node:fs";
const { Pool } = pg;
const url = process.env.DATABASE_URL;
if (!url)
  throw new Error("DATABASE_URL is missing. Copy .env.example to .env.");
const ssl = process.env.DATABASE_SSL === "true";
const ca = process.env.DATABASE_SSL_CA_FILE
  ? readFileSync(process.env.DATABASE_SSL_CA_FILE, "utf8")
  : process.env.DATABASE_SSL_CA?.replace(/\\n/g, "\n");
const connection = new URL(url);
if (ssl)
  for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"])
    connection.searchParams.delete(key);
export const pool = new Pool({
  connectionString: connection.toString(),
  ssl: ssl ? { rejectUnauthorized: true, ...(ca ? { ca } : {}) } : false,
  max: 5,
  connectionTimeoutMillis: 8000,
  idleTimeoutMillis: 30000,
});
pool.on("error", (err) =>
  console.error("Database pool error:", err.code || err.message),
);
export async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
