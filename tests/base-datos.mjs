import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { pool, transaction } from "../lib/pool.mjs";
import { activar } from "../lib/pagos.mjs";
import { cambiarEstado, Regla } from "../lib/negocio.mjs";
if (!["localhost", "127.0.0.1"].includes(process.env.PGHOST))
  throw Error("Usa una base de práctica en localhost.");
const done = Error("revertir");
try {
  await transaction(async (db) => {
    const testId = randomUUID();
    const a = (
      await db.query(
        "INSERT INTO negocios(correo,clave,nombre,slug,vence) VALUES ($1,'sin-acceso','Espacio de prueba',$2,now()) RETURNING id",
        [testId + "@example.invalid", testId],
      )
    ).rows[0].id;
    const item = (
      await db.query(
        "INSERT INTO ofertas(negocio,nombre,disponibles,centavos) VALUES ($1,'Demo',2,100) RETURNING id",
        [a],
      )
    ).rows[0].id;
    const nuevo = async (turno = null) =>
      (
        await db.query(
          "INSERT INTO solicitudes(negocio,contacto,datos,total,recurso,turno) VALUES ($1,'Demo',$2,100,$3,$4) RETURNING id",
          [
            a,
            JSON.stringify([{ id: item, n: 2, controla: !turno }]),
            turno ? item : null,
            turno,
          ],
        )
      ).rows[0].id;
    const stock = async () =>
      (await db.query("SELECT disponibles FROM ofertas WHERE id=$1", [item]))
        .rows[0].disponibles;
    const x = await nuevo();
    await assert.rejects(
      cambiarEstado(db, randomUUID(), x, "confirmada"),
      Regla,
    );
    await cambiarEstado(db, a, x, "confirmada");
    await cambiarEstado(db, a, x, "confirmada");
    assert.equal(await stock(), 0);
    await assert.rejects(
      cambiarEstado(db, a, await nuevo(), "confirmada"),
      Regla,
    );
    await cambiarEstado(db, a, x, "cancelada");
    assert.equal(await stock(), 2);
    const s = await nuevo("2030-03-01 13:00"),
      t = await nuevo("2030-03-01 13:00");
    await cambiarEstado(db, a, s, "confirmada");
    await db.query("SAVEPOINT turno");
    await assert.rejects(cambiarEstado(db, a, t, "confirmada"), {
      code: "23505",
    });
    await db.query("ROLLBACK TO SAVEPOINT turno");
    await cambiarEstado(db, a, s, "cancelada");
    await cambiarEstado(db, a, t, "confirmada");
    assert.equal(await activar(db, a, 30, "manual:" + testId), true);
    assert.equal(await activar(db, a, 30, "manual:" + testId), false);
    throw done;
  });
} catch (e) {
  if (e !== done) throw e;
  console.log(
    "OK · aislamiento, inventario, turno único y pago idempotente. Transacción revertida.",
  );
} finally {
  await pool.end();
}
