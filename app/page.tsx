import {
  ArrowUpRight,
  Layers,
  CalendarCheck,
  ClipboardList,
  MessageCircle,
  Users,
  Check,
} from "lucide-react";
import { cfg, env, plan, signup } from "@/lib/config";
import { owner } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Mensaje, type Params } from "./componentes";
import { Consentimiento } from "./publicos";
const copy = {
  pedido: [
    "Recibe pedidos",
    "Publica tu oferta, comparte el enlace y confirma cada pedido desde un solo lugar.",
    ClipboardList,
  ],
  reserva: [
    "Organiza tus reservas",
    "Comparte tus opciones y administra los turnos de cada recurso por hora.",
    CalendarCheck,
  ],
  asistencia: [
    "Reúne a tus invitados",
    "Publica tu invitación, recibe respuestas y confirma el aforo de cada encuentro.",
    Users,
  ],
  consulta: [
    "Convierte visitas en consultas",
    "Presenta lo que ofreces y recibe solicitudes con toda la información para responder.",
    MessageCircle,
  ],
} as const;
export default async function Inicio({
  searchParams,
}: {
  searchParams: Params;
}) {
  if (await owner()) redirect("/panel");
  const q = await searchParams;
  const login = q.entrar !== undefined || !signup();
  const [titulo, bajada, Icon] = copy[cfg.flujo as keyof typeof copy];
  return (
    <div className="hero">
      <section className="pitch">
        <div className="kicker">
          <Layers size={16} /> {cfg.unidad} · {cfg.nombre}
        </div>
        <h1>
          {titulo} <em>en tu propia página.</em>
        </h1>
        <p>{bajada}</p>
        <div className="sample">
          <div className="sample-head">
            <span className="illu">
              <Icon size={25} />
            </span>
            <div>
              <small>Tu espacio</small>
              <h3>{cfg.nombre}</h3>
            </div>
            <span className="tag">En línea</span>
          </div>
          <ol>
            <li>
              <Check />
              Publica
            </li>
            <li>
              <Check />
              Comparte
            </li>
            <li>
              <Check />
              Confirma
            </li>
          </ol>
        </div>
      </section>
      <section className="box welcome">
        <div className="kicker">
          {login ? "Bienvenido de nuevo" : "Plan · " + plan()}
        </div>
        <h2>{login ? "Inicia sesión" : "Crea tu espacio"}</h2>
        {!login && cfg.prueba > 0 && (
          <p>Prueba de {cfg.prueba} días sin tarjeta.</p>
        )}
        <Mensaje q={q} />
        <form
          className="stack"
          method="post"
          action={login ? "/api/entrar" : "/api/registro"}
        >
          {!login && (
            <>
              <label>
                Nombre del negocio
                <input
                  name="nombre"
                  autoComplete="organization"
                  minLength={2}
                  maxLength={64}
                  placeholder="Mi negocio"
                  required
                />
              </label>
              <label>
                Enlace público
                <span className="prepend">
                  <span>/c/</span>
                  <input
                    name="slug"
                    pattern="[a-z0-9][a-z0-9\-]{1,38}[a-z0-9]"
                    title="3 a 40 letras minúsculas, números y guiones"
                    placeholder="mi-negocio"
                    required
                  />
                </span>
              </label>
            </>
          )}
          <label>
            Correo
            <input
              name="correo"
              type="email"
              autoComplete="email"
              required
              maxLength={180}
            />
          </label>
          <label>
            Contraseña
            <input
              name="clave"
              type="password"
              minLength={12}
              maxLength={128}
              placeholder="Mínimo 12 caracteres"
              autoComplete={login ? "current-password" : "new-password"}
              required
            />
          </label>
          {env.TURNSTILE_SITE_KEY && (
            <>
              <div
                className="cf-turnstile"
                data-sitekey={env.TURNSTILE_SITE_KEY}
              />
              <script
                async
                defer
                src="https://challenges.cloudflare.com/turnstile/v0/api.js"
              />
            </>
          )}
          {!login && env.RESEND_API_KEY && cfg.prueba > 0 && (
            <label className="check">
              <input type="checkbox" name="aviso" />
              Avísame por correo antes de que termine la prueba.
            </label>
          )}
          {!login && env.META_PIXEL_ID && (
            <Consentimiento pixel={env.META_PIXEL_ID} />
          )}
          <button>
            {login ? "Entrar" : "Crear mi espacio"} <ArrowUpRight />
          </button>
        </form>
        {signup() && (
          <a className="textlink" href={login ? "/" : "/?entrar=1"}>
            {login ? "Crear una cuenta" : "Ya tengo cuenta · Entrar"}
          </a>
        )}
      </section>
    </div>
  );
}
