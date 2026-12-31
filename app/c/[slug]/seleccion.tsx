"use client";
import { useState } from "react";
import { Minus, Plus, ArrowRight } from "lucide-react";
import type { Oferta } from "../../componentes";
type Props = {
  items: (Oferta & { imagen: boolean })[];
  flujo: string;
  moneda: string;
  fotos: boolean;
  zona: string;
  slug: string;
};
export default function Carta({
  items,
  flujo,
  moneda,
  fotos,
  zona,
  slug,
}: Props) {
  const [cart, setCart] = useState<Record<string, number>>({});
  const formatter = new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: moneda,
  });
  const money = (c: number) => formatter.format(c / 100);
  const total = items.reduce(
    (sum, o) => sum + o.centavos * (cart[o.id] || 0),
    0,
  );
  const multi = flujo === "pedido";
  const cantidad = multi || flujo === "asistencia";
  function change(id: string, n: number) {
    const next = multi ? { ...cart } : {};
    if (n === 0) delete next[id];
    else next[id] = n;
    setCart(next);
  }
  const title = (
    {
      pedido: "Tu pedido",
      reserva: "Reserva de una hora",
      asistencia: "Tu asistencia",
      consulta: "Tu consulta",
    } as Record<string, string>
  )[flujo];
  return (
    <div className="board shop">
      <div className="stack">
        {items.map((o) => (
          <article className="box option" key={o.id}>
            {fotos && o.imagen && <img alt="" src={"/api/foto/" + o.id} />}
            <div className="option-body">
              <h2>{o.nombre}</h2>
              <p>{o.detalle}</p>
              <div className="row">
                <strong>{money(o.centavos)}</strong>
                {o.disponibles === 0 ? (
                  <span className="tag">Agotado</span>
                ) : cantidad ? (
                  <div className="actions">
                    <button
                      className="minor"
                      aria-label={"Quitar " + o.nombre}
                      disabled={!cart[o.id]}
                      onClick={() => change(o.id, cart[o.id] - 1)}
                    >
                      <Minus />
                    </button>
                    <b>{cart[o.id] || 0}</b>
                    <button
                      aria-label={"Agregar " + o.nombre}
                      disabled={
                        (cart[o.id] || 0) >= Math.min(o.disponibles ?? 99, 99)
                      }
                      onClick={() => change(o.id, (cart[o.id] || 0) + 1)}
                    >
                      <Plus />
                    </button>
                  </div>
                ) : (
                  <button
                    aria-pressed={!!cart[o.id]}
                    onClick={() => change(o.id, 1)}
                  >
                    {cart[o.id] ? "Seleccionado" : "Elegir"}
                  </button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
      <form method="post" action="/api/solicitar" className="box stack ticket">
        <h2>{title}</h2>
        {items
          .filter((o) => cart[o.id])
          .map((o) => (
            <span key={o.id}>
              {cart[o.id]} × {o.nombre}
            </span>
          ))}
        <div className="row">
          <span>Importe estimado</span>
          <b aria-live="polite">{money(total)}</b>
        </div>
        {flujo === "reserva" && (
          <label>
            Fecha y hora en punto · {zona}
            <input name="turno" type="datetime-local" step="3600" required />
          </label>
        )}
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="total" value={total} />
        <input type="hidden" name="seleccion" value={JSON.stringify(cart)} />
        <label>
          Nombre y medio de contacto
          <input required name="contacto" minLength={3} maxLength={120} />
        </label>
        <label>
          Nota opcional
          <textarea name="nota" maxLength={400} rows={2} />
        </label>
        <button disabled={!Object.keys(cart).length}>
          Enviar solicitud <ArrowRight />
        </button>
        <small>
          El negocio confirmará la disponibilidad. El envío no realiza un cobro.
        </small>
      </form>
    </div>
  );
}
