import pg from "pg";
const key = Symbol.for("aula.pool");
export const pool = (globalThis[key] ??= new pg.Pool({
  max: 8,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 15000,
}));
pool.on("error", () =>
  console.error("Se interrumpió una conexión de base de datos."),
);
export async function transaction(operation) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const result = await operation(db);
    await db.query("COMMIT");
    return result;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}
