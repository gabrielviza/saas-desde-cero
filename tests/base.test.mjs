import { test } from "vitest";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ideas, producto, respuestas } from "../scripts/nichos.mjs";
import { Regla, cotizar } from "../lib/negocio.mjs";
const read = (p) => readFile(p, "utf8");
const cupo = {
  id: "a",
  activa: true,
  nombre: "Taller",
  disponibles: 4,
  centavos: 975,
};
test("Los diez nichos y el ejemplo inicial tienen configuraciones válidas", async () => {
  const base = producto.parse(JSON.parse(await read("config/producto.json")));
  assert.equal(new Set(ideas.map((i) => i.id)).size, 11);
  for (const idea of ideas)
    producto.parse({
      ...base,
      nicho: idea.id,
      modelo: idea.modelo,
      precio: 10,
      flujo: idea.flujo,
      modulos: idea.modulos,
    });
  for (const id of ["bodas", "canchas"])
    respuestas.parse(JSON.parse(await read("ejemplos/" + id + ".json")));
  assert.throws(() =>
    producto.parse({ ...base, flujo: "reserva", modulos: ["stock"] }),
  );
});
test("Los dos asistentes reciben la misma entrevista", async () => {
  const skill = "/skills/disena-saas/SKILL.md";
  assert.equal(await read(".agents" + skill), await read(".claude" + skill));
});
test("El importe sale de la oferta y solo se admiten cantidades enteras disponibles", () => {
  assert.equal(cotizar({ a: 3 }, [cupo], "pedido").total, 2925);
  for (const s of [{ a: -1 }, { a: 5 }, { a: 1.5 }, { a: 0 }, { b: 1 }, {}])
    assert.throws(() => cotizar(s, [cupo], "pedido"), Regla);
  assert.throws(
    () => cotizar({ a: 1 }, [{ ...cupo, activa: false }], "pedido"),
    Regla,
  );
});
test("La asistencia consume cupos y la consulta selecciona una sola opción", () => {
  assert.equal(cotizar({ a: 4 }, [cupo], "asistencia").datos[0].n, 4);
  assert.throws(() => cotizar({ a: 2 }, [cupo], "consulta"), Regla);
});
test("Una reserva requiere una hora completa y un recurso", () => {
  const ok = cotizar({ a: 1 }, [cupo], "reserva", "2030-03-01T13:00");
  assert.equal(ok.recurso, "a");
  for (const t of ["", "2030-03-01T13:30"])
    assert.throws(() => cotizar({ a: 1 }, [cupo], "reserva", t), Regla);
});
