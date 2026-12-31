import { notFound } from "next/navigation";
import { admin } from "@/lib/auth";
import { pool } from "@/lib/pool.mjs";
import { Mensaje, type Params } from "../componentes";
export default async function Operador({
  searchParams,
}: {
  searchParams: Params;
}) {
  if (!(await admin())) notFound();
  const businesses = (
    await pool.query(
      "SELECT id,nombre,slug,vence FROM negocios ORDER BY creado DESC LIMIT 200",
    )
  ).rows;
  return (
    <div className="stack">
      <h1>Activaciones manuales</h1>
      <p>
        Comprueba el ingreso antes de registrar su referencia única. Últimos 200
        negocios.
      </p>
      <Mensaje q={await searchParams} />
      {businesses.map((b) => (
        <form
          className="box stack"
          key={b.id}
          action="/api/activar"
          method="post"
        >
          <h2>
            {b.nombre} · {b.slug}
          </h2>
          <small>Vigencia UTC · {b.vence.toISOString()}</small>
          <input name="id" value={b.id} type="hidden" />
          <label>
            Referencia del pago
            <input name="referencia" pattern="[a-zA-Z0-9_\\-]{4,90}" required />
          </label>
          <label>
            Días
            <input name="dias" type="number" min="1" max="3660" required />
          </label>
          <button>Ampliar vigencia</button>
        </form>
      ))}
    </div>
  );
}
