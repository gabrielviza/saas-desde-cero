import { owner } from "@/lib/auth";
import { cfg, currency, env, link, mod, plan, vigencia } from "@/lib/config";
import { pool } from "@/lib/pool.mjs";
import { tieneStripe } from "@/lib/stripe";
import { redirect } from "next/navigation";
import QR from "qrcode";
import { ArrowUpRight, LogOut } from "lucide-react";
import { Editor, Mensaje, type Params, type Oferta } from "../componentes";
import { Push } from "../publicos";
export default async function Panel({
  searchParams,
}: {
  searchParams: Params;
}) {
  const b = await owner();
  if (!b) redirect("/?entrar=1");
  const q = await searchParams;
  const publicUrl = link(b.slug);
  const visible = b.publicado && (b.vigente || vigencia());
  const offers = (
    await pool.query<Oferta>(
      "SELECT * FROM ofertas WHERE negocio=$1 AND activa ORDER BY creado DESC",
      [b.id],
    )
  ).rows;
  const orders = (
    await pool.query(
      "SELECT *,to_char(turno,'DD/MM/YYYY HH24:MI') as hora FROM solicitudes WHERE negocio=$1 ORDER BY creado DESC LIMIT 100",
      [b.id],
    )
  ).rows;
  const qr = mod("qr")
    ? await QR.toDataURL(publicUrl, { margin: 2, width: 440 })
    : "";
  return (
    <>
      <div className="row title">
        <div>
          <span className="kicker">Panel del negocio</span>
          <h1>{b.nombre}</h1>
        </div>
        <form method="post" action="/api/salir">
          <button className="minor">
            <LogOut />
            Salir
          </button>
        </form>
      </div>
      <Mensaje q={q} />
      {!b.verificado ? (
        <section className="box">
          <h2>Verifica tu correo</h2>
          <p>Busca el código de seis dígitos. Caduca en 15 minutos.</p>
          <form className="stack" method="post" action="/api/verificar">
            <label>
              Código
              <input name="pin" pattern="[0-9]{6}" required />
            </label>
            <button>Verificar</button>
          </form>
          <form method="post" action="/api/reenviar">
            <button className="minor">Reenviar código</button>
          </form>
        </section>
      ) : (
        <div className="board">
          <aside className="stack">
            <section className="box stack">
              <div className="row">
                <h2>Mi página</h2>
                <span className="tag">
                  {visible ? "En línea" : "Fuera de línea"}
                </span>
              </div>
              <small>
                {plan()}
                {!vigencia() &&
                  " · " +
                    (b.vigente ? "Vence el " : "Venció el ") +
                    b.vence.toLocaleDateString("es-PE", { timeZone: "UTC" }) +
                    " UTC"}
              </small>
              {tieneStripe() ? (
                <form className="fields" action="/api/pagar" method="post">
                  <button className="minor">
                    {b.stripe_contrato ? "Gestionar suscripción" : "Pagar plan"}
                  </button>
                  {b.stripe_cliente && !b.stripe_contrato && (
                    <button formAction="/api/portal" className="minor">
                      Portal
                    </button>
                  )}
                </form>
              ) : (
                !vigencia() && (
                  <small>
                    Para renovar, coordina el pago con el administrador del
                    servicio.
                  </small>
                )
              )}
              <form className="stack" method="post" action="/api/preferencias">
                {mod("whatsapp") && (
                  <label>
                    WhatsApp con código de país
                    <input
                      name="telefono"
                      inputMode="tel"
                      defaultValue={b.telefono}
                      pattern="[1-9][0-9]{7,14}"
                      placeholder="Solo dígitos · opcional"
                    />
                  </label>
                )}
                <label className="check">
                  <input
                    type="checkbox"
                    name="publicado"
                    defaultChecked={b.publicado}
                  />
                  Publicar página
                </label>
                {env.RESEND_API_KEY && (
                  <label className="check">
                    <input name="silenciar" type="checkbox" />
                    Cancelar el aviso de vencimiento
                  </label>
                )}
                <button>Guardar preferencias</button>
              </form>
              {visible && (
                <>
                  <a className="textlink" href={publicUrl}>
                    Abrir página <ArrowUpRight />
                  </a>
                  {qr && (
                    <a className="qr" href={qr} download="codigo.png">
                      <img
                        width="130"
                        height="130"
                        alt="QR de la página"
                        src={qr}
                      />
                      Descargar QR
                    </a>
                  )}
                </>
              )}
            </section>
            <section className="box">
              <h2>Nueva oferta</h2>
              <Editor />
            </section>
          </aside>
          <div className="stack">
            <section className="box">
              <div className="row">
                <h2>Solicitudes</h2>
                {mod("push") && env.VAPID_PUBLIC && (
                  <Push clave={env.VAPID_PUBLIC} />
                )}
              </div>
              <small>
                Últimas 100 · <a href="/panel">Actualizar</a>
              </small>
              {!orders.length && (
                <p className="empty">
                  Tus solicitudes aparecerán aquí cuando compartas la página.
                </p>
              )}
              {orders.map((s) => (
                <article className="entry" key={s.id}>
                  <div className="row">
                    <b>
                      #{s.id.slice(0, 8)} · {s.contacto}
                    </b>
                    <span className="tag">{s.estado}</span>
                  </div>
                  <p>
                    {s.datos
                      .map(
                        (x: { n: number; nombre: string }) =>
                          x.n + " × " + x.nombre,
                      )
                      .join(" · ")}{" "}
                    · {currency(Number(s.total))}
                  </p>
                  {s.hora && <b>{s.hora}</b>}
                  <p>{s.nota}</p>
                  {s.estado !== "cancelada" && (
                    <form
                      className="actions"
                      method="post"
                      action="/api/estado"
                    >
                      <input name="id" type="hidden" value={s.id} />
                      {s.estado === "pendiente" && (
                        <button name="estado" value="confirmada">
                          Confirmar
                        </button>
                      )}
                      <button name="estado" value="cancelada" className="minor">
                        Cancelar
                      </button>
                    </form>
                  )}
                </article>
              ))}
            </section>
            <section className="box">
              <h2>
                Mi oferta <span className="count">{offers.length}</span>
              </h2>
              {!offers.length && (
                <p className="empty">
                  Usa «Nueva oferta» para agregar el primer elemento.
                </p>
              )}
              {offers.map((o) => (
                <article key={o.id} className="entry">
                  <div className="row">
                    <div>
                      {o.foto && mod("fotos") && (
                        <img
                          className="thumb"
                          src={"/api/foto/" + o.id}
                          alt=""
                        />
                      )}
                      <strong>{o.nombre}</strong>
                    </div>
                    <b>{currency(o.centavos)}</b>
                  </div>
                  <p>{o.detalle}</p>
                  {o.disponibles !== null && (
                    <small>Disponibles · {o.disponibles}</small>
                  )}
                  <details>
                    <summary>Editar oferta</summary>
                    <Editor item={o} />
                    <form action="/api/archivar" method="post">
                      <input type="hidden" name="id" value={o.id} />
                      <button className="minor">Archivar oferta</button>
                    </form>
                  </details>
                </article>
              ))}
            </section>
          </div>
        </div>
      )}
    </>
  );
}
