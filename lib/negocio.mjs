export class Regla extends Error {}
export function cotizar(seleccion, ofertas, flujo, turno) {
  const items = Object.entries(seleccion);
  if (
    !items.length ||
    items.length > 40 ||
    (flujo !== "pedido" && items.length !== 1)
  )
    throw new Regla("Revisa la selección.");
  const datos = items.map(([id, n]) => {
    const oferta = ofertas.find((o) => o.id === id && o.activa);
    if (
      !oferta ||
      !Number.isInteger(n) ||
      n < 1 ||
      n > 99 ||
      (["reserva", "consulta"].includes(flujo) && n !== 1)
    )
      throw new Regla("Revisa la cantidad.");
    if (oferta.disponibles !== null && n > oferta.disponibles)
      throw new Regla("No hay suficientes unidades.");
    return {
      id,
      n,
      nombre: oferta.nombre,
      precio: oferta.centavos,
      controla: oferta.disponibles !== null,
    };
  });
  const hora = flujo === "reserva" ? turno : null;
  if (flujo === "reserva" && !/^\d{4}-\d{2}-\d{2}T\d{2}:00$/.test(hora))
    throw new Regla("Elige una hora en punto.");
  return {
    datos,
    total: datos.reduce((sum, x) => sum + x.n * x.precio, 0),
    turno: hora,
    recurso: hora ? datos[0].id : null,
  };
}
// Usar siempre dentro de una transacción. El bloqueo serializa la confirmación y la reversión.
export async function cambiarEstado(db, negocio, id, estado) {
  const r = await db.query(
    "SELECT * FROM solicitudes WHERE negocio=$1 AND id=$2 FOR UPDATE",
    [negocio, id],
  );
  const s = r.rows[0];
  if (!s || !["confirmada", "cancelada"].includes(estado))
    throw new Regla("Solicitud desconocida.");
  if (estado === s.estado) return;
  if (s.estado === "cancelada") throw new Regla("Esta solicitud ya se cerró.");
  const signo = estado === "confirmada" ? -1 : 1;
  if (s.estado === "confirmada" || estado === "confirmada") {
    for (const line of s.datos
      .filter((x) => x.controla)
      .sort((a, b) => a.id.localeCompare(b.id))) {
      const update = await db.query(
        `UPDATE ofertas SET disponibles=disponibles+$3
     WHERE negocio=$1 AND id=$2 AND disponibles+$3>=0`,
        [negocio, line.id, signo * line.n],
      );
      if (!update.rowCount)
        throw new Regla(
          "Faltan unidades. Actualiza las existencias y vuelve a intentar.",
        );
    }
  }
  await db.query(
    "UPDATE solicitudes SET estado=$3 WHERE negocio=$1 AND id=$2",
    [negocio, id, estado],
  );
}
