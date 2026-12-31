import { pool, transaction } from "../lib/pool.mjs";
import { activar } from "../lib/pagos.mjs";
const [slug, dias, referencia] = process.argv.slice(2);
try {
  if (!referencia)
    throw Error("Uso · npm run activar -- mi-negocio 30 recibo-0001");
  const out = await transaction(async (db) => {
    const r = await db.query("SELECT id FROM negocios WHERE slug=$1", [slug]);
    if (!r.rowCount) throw Error("Negocio desconocido.");
    return activar(db, r.rows[0].id, Number(dias), "manual:" + referencia);
  });
  console.log(
    out
      ? "Vigencia ampliada."
      : "Referencia ya procesada. La vigencia se conserva.",
  );
} finally {
  await pool.end();
}
