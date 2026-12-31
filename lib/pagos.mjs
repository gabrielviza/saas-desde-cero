export async function activar(db, id, dias, referencia) {
  if (
    !Number.isInteger(dias) ||
    dias < 1 ||
    dias > 3660 ||
    !/^[-a-zA-Z0-9_:]{5,160}$/.test(referencia)
  )
    throw Error("Revisa el plazo o la referencia.");
  const r = await db.query("SELECT id FROM negocios WHERE id=$1 FOR UPDATE", [
    id,
  ]);
  if (!r.rowCount) throw Error("Negocio desconocido.");
  const pago = await db.query(
    `INSERT INTO pagos(referencia,negocio,hasta)
 SELECT $1,id,greatest(vence,now())+make_interval(days=>$3) FROM negocios WHERE id=$2
 ON CONFLICT DO NOTHING RETURNING hasta`,
    [referencia, id, dias],
  );
  if (!pago.rowCount) return false;
  await db.query("UPDATE negocios SET vence=$1 WHERE id=$2", [
    pago.rows[0].hasta,
    id,
  ]);
  return true;
}
