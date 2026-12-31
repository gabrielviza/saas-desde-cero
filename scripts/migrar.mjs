import { readFile, readdir } from "node:fs/promises";
import { pool, transaction } from "../lib/pool.mjs";
try {
  await transaction(async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(908124)");
    await db.query(
      "CREATE TABLE IF NOT EXISTS migraciones(archivo text PRIMARY KEY, fecha timestamptz NOT NULL DEFAULT now())",
    );
    for (const file of (await readdir("db"))
      .filter((x) => /^\d+_[a-z0-9_]+\.sql$/.test(x))
      .sort()) {
      if (
        (await db.query("SELECT 1 FROM migraciones WHERE archivo=$1", [file]))
          .rowCount
      )
        continue;
      await db.query(await readFile("db/" + file, "utf8"));
      await db.query("INSERT INTO migraciones(archivo) VALUES ($1)", [file]);
      console.log("Migración aplicada · " + file);
    }
  });
} finally {
  await pool.end();
}
