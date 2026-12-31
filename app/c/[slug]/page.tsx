import { pool } from "@/lib/pool.mjs";
import { cfg, currency, mod, vigencia, zona } from "@/lib/config";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Mensaje, type Params } from "../../componentes";
import Carta from "./seleccion";
export default async function Publica({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Params;
}) {
  const { slug } = await params;
  const q = await searchParams;
  const b = (
    await pool.query(
      "SELECT id,nombre,telefono FROM negocios WHERE slug=$1 AND verificado AND publicado AND (vence>now() OR $2)",
      [slug, vigencia()],
    )
  ).rows[0];
  if (!b) notFound();
  const items = (
    await pool.query(
      "SELECT id,nombre,detalle,centavos,disponibles,foto IS NOT NULL AS imagen FROM ofertas WHERE activa AND negocio=$1 ORDER BY creado DESC",
      [b.id],
    )
  ).rows;
  const receipt = z.uuid().safeParse(q.recibo);
  const result =
    receipt.success &&
    (
      await pool.query(
        "SELECT id,total,datos FROM solicitudes WHERE id=$1 AND negocio=$2",
        [receipt.data, b.id],
      )
    ).rows[0];
  const resumen =
    result &&
    "Solicitud #" +
      result.id.slice(0, 8) +
      " · " +
      result.datos
        .map((x: { n: number; nombre: string }) => x.n + " × " + x.nombre)
        .join(", ") +
      " · " +
      currency(Number(result.total));
  return (
    <section className="catalog">
      <div className="title">
        <div className="kicker">{cfg.nombre}</div>
        <h1>{b.nombre}</h1>
      </div>
      <Mensaje q={q} />
      {result ? (
        <div className="box stack">
          <h2>Solicitud recibida</h2>
          <p>{resumen}</p>
          <p>
            El negocio debe confirmar la disponibilidad. No se ha realizado
            ningún cobro.
          </p>
          {b.telefono && mod("whatsapp") && (
            <a
              className="button"
              target="_blank"
              rel="noopener noreferrer"
              href={
                "https://wa.me/" +
                b.telefono +
                "?text=" +
                encodeURIComponent(resumen)
              }
            >
              Continuar en WhatsApp ↗
            </a>
          )}
          <a href={"/c/" + slug} className="textlink">
            Volver a la página
          </a>
        </div>
      ) : items.length ? (
        <Carta
          items={items}
          flujo={cfg.flujo}
          moneda={cfg.moneda}
          fotos={mod("fotos")}
          zona={zona()}
          slug={slug}
        />
      ) : (
        <p className="box">Pronto encontrarás nuevas opciones aquí.</p>
      )}
    </section>
  );
}
