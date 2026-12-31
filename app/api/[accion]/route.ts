import { randomInt, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { pool, transaction } from "@/lib/pool.mjs";
import { Regla, cotizar, cambiarEstado } from "@/lib/negocio.mjs";
import { activar } from "@/lib/pagos.mjs";
import { cfg, env, url, signup, mod, vigencia, zona, path } from "@/lib/config";
import {
  admin,
  human,
  limit,
  password,
  matches,
  session,
  owner,
  hash,
} from "@/lib/auth";
import { checkout } from "@/lib/stripe";
import { guardar } from "@/lib/fotos";
const correo = z.email().max(180);
const slugSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/)
  .refine((s) => !["www", "admin", "app", "api", "panel"].includes(s));
const go = (route: string) => NextResponse.redirect(new URL(route, url()), 303);

async function codigo(id: string) {
  await limit("codigo:" + id, 4);
  const pin = String(randomInt(100000, 1000000));
  await transaction(async (db) => {
    await db.query(
      `INSERT INTO codigos(negocio,huella) VALUES ($1,$2) ON CONFLICT(negocio)
   DO UPDATE SET huella=excluded.huella,intentos=0,vence=excluded.vence`,
      [id, hash(id + pin)],
    );
    await db.query("DELETE FROM trabajos WHERE tipo='codigo' AND negocio=$1", [
      id,
    ]);
    await db.query(
      "INSERT INTO trabajos(tipo,negocio,datos) VALUES ('codigo',$1,$2)",
      [id, { pin }],
    );
  });
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ accion: string }> },
) {
  const { accion } = await ctx.params;
  if (req.headers.get("origin") !== url().origin)
    return new Response("Origen no permitido", { status: 403 });
  if (Number(req.headers.get("content-length") || 0) > 4500000)
    return new Response("Archivo demasiado grande", { status: 413 });
  let back = "/panel";
  try {
    const f = await req.formData();
    const field = (key: string, max = 100, min = 0) =>
      z
        .string()
        .trim()
        .min(min)
        .max(max)
        .parse(f.get(key) ?? "");
    const id = () => z.uuid().parse(field("id"));
    if (accion === "salir") {
      await session();
      return go("/");
    }
    if (accion === "registro" || accion === "entrar") {
      back = accion === "entrar" ? "/?entrar=1" : "/";
      const email = correo.parse(field("correo", 180).toLowerCase());
      const raw = z.string().min(12).max(128).parse(f.get("clave"));
      await limit("auth", 120);
      await limit("auth:" + email, 10);
      await human(f);
      if (accion === "entrar") {
        const row = (
          await pool.query("SELECT id,clave FROM negocios WHERE correo=$1", [
            email,
          ])
        ).rows[0];
        if (!(await matches(raw, row?.clave)))
          throw new Regla("Revisa el correo y la contraseña.");
        await session(row.id);
        return go("/panel");
      }
      if (!signup()) throw new Regla("El registro se encuentra cerrado.");
      const slug = slugSchema.parse(field("slug"));
      const name = field("nombre", 64, 2);
      const verify = !!env.RESEND_API_KEY;
      if (verify && !env.EMAIL_FROM)
        throw new Regla("Configura el remitente de correo.");
      const key = await password(raw);
      const row = await transaction(async (db) => {
        const { rows } = await db.query(
          `INSERT INTO negocios(correo,clave,nombre,slug,vence,verificado)
     VALUES ($1,$2,$3,$4,now()+make_interval(days=>$5),$6) RETURNING id`,
          [email, key, name, slug, cfg.prueba, !verify],
        );
        if (verify && f.has("aviso") && cfg.prueba > 0 && !vigencia())
          await db.query(
            `INSERT INTO trabajos(tipo,negocio,proximo) VALUES ('aviso',$1,now()+make_interval(days=>$2))`,
            [rows[0].id, Math.max(cfg.prueba - 1, 0)],
          );
        if (
          f.has("medicion") &&
          env.META_TOKEN &&
          env.META_PIXEL_ID &&
          env.META_API_VERSION
        )
          await db.query(
            `INSERT INTO trabajos(tipo,negocio,datos) VALUES ('meta',$1,$2)`,
            [
              rows[0].id,
              { evento: randomUUID(), time: Math.floor(Date.now() / 1000) },
            ],
          );
        return rows[0];
      });
      await session(row.id);
      if (verify) await codigo(row.id);
      return go("/panel");
    }
    if (accion === "solicitar") {
      const slug = slugSchema.parse(field("slug"));
      back = path(slug);
      await limit("solicitudes:" + slug, 150);
      const contacto = field("contacto", 120, 3),
        nota = field("nota", 400);
      const seleccion = z
        .record(z.uuid(), z.number().int())
        .parse(JSON.parse(field("seleccion", 3500, 2)));
      const result = await transaction(async (db) => {
        const b = (
          await db.query(
            `SELECT id,telefono FROM negocios WHERE slug=$1 AND verificado AND publicado AND ($2 OR vence>now()) FOR SHARE`,
            [slug, vigencia()],
          )
        ).rows[0];
        if (!b) throw new Regla("Este negocio está fuera de línea.");
        const items = await db.query(
          "SELECT * FROM ofertas WHERE negocio=$1 AND id=ANY($2::uuid[]) FOR SHARE",
          [b.id, Object.keys(seleccion)],
        );
        const order = cotizar(seleccion, items.rows, cfg.flujo, field("turno"));
        if (String(order.total) !== field("total"))
          throw new Regla(
            "El importe cambió. Revisa la oferta e inténtalo de nuevo.",
          );
        if (order.turno) {
          const valid = await db.query(
            `SELECT $1::timestamp>now() AT TIME ZONE $2 AND $1::timestamp<(now() AT TIME ZONE $2)+interval '1 year'
     AND NOT EXISTS (SELECT 1 FROM solicitudes WHERE negocio=$3 AND recurso=$4 AND turno=$1 AND estado='confirmada') AS ok`,
            [order.turno, zona(), b.id, order.recurso],
          );
          if (!valid.rows[0].ok)
            throw new Regla(
              "Elige un horario futuro y disponible dentro del próximo año.",
            );
        }
        const r = await db.query(
          `INSERT INTO solicitudes(negocio,contacto,nota,datos,total,recurso,turno)
      VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
          [
            b.id,
            contacto,
            nota,
            JSON.stringify(order.datos),
            order.total,
            order.recurso,
            order.turno,
          ],
        );
        if (mod("push") && env.VAPID_PRIVATE)
          await db.query(
            "INSERT INTO trabajos(tipo,negocio) VALUES ('push',$1)",
            [b.id],
          );
        return r.rows[0].id;
      });
      return go(back + "?recibo=" + result);
    }
    if (accion === "activar") {
      back = "/operador";
      if (!(await admin())) return new Response(null, { status: 403 });
      const dias = z.coerce
        .number()
        .int()
        .min(1)
        .max(3660)
        .parse(field("dias"));
      const ref = z
        .string()
        .regex(/^[a-zA-Z0-9_-]{4,90}$/)
        .parse(field("referencia"));
      const done = await transaction((db) =>
        activar(db, id(), dias, "manual:" + ref),
      );
      return go(
        back +
          "?mensaje=" +
          (done ? "Plan+activado" : "Referencia+ya+procesada"),
      );
    }
    const b = await owner();
    if (!b) return go("/");
    if (!b.verificado) {
      if (accion === "reenviar") {
        await codigo(b.id);
        return go(back);
      }
      if (accion === "verificar") {
        const pin = field("pin", 6, 6);
        const ok = await transaction(async (db) => {
          const c = await db.query(
            "UPDATE codigos SET intentos=intentos+1 WHERE negocio=$1 AND intentos<5 AND vence>now() RETURNING huella",
            [b.id],
          );
          if (c.rows[0]?.huella !== hash(b.id + pin)) return false;
          await db.query("DELETE FROM codigos WHERE negocio=$1", [b.id]);
          await db.query("UPDATE negocios SET verificado=true WHERE id=$1", [
            b.id,
          ]);
          return true;
        });
        if (!ok) throw new Regla("Código inválido o vencido.");
        return go(back);
      }
      throw new Regla("Verifica tu correo.");
    }
    if (accion === "pagar" || accion === "portal")
      return go(await checkout(b, accion === "portal"));
    if (accion === "preferencias") {
      const phone = z
        .string()
        .regex(/^(?:[1-9]\d{7,14})?$/)
        .parse(field("telefono"));
      await pool.query(
        "UPDATE negocios SET telefono=$1,publicado=$2 WHERE id=$3",
        [phone, f.has("publicado"), b.id],
      );
      if (f.has("silenciar"))
        await pool.query(
          "DELETE FROM trabajos WHERE tipo='aviso' AND negocio=$1",
          [b.id],
        );
    } else if (accion === "oferta") {
      const nombre = field("nombre", 80, 2),
        detalle = field("detalle", 300);
      const precio = z.coerce
        .number()
        .min(0)
        .max(999999)
        .multipleOf(0.01)
        .parse(field("precio", 14, 1));
      const stock =
        mod("stock") && field("stock") !== ""
          ? z.coerce.number().int().min(0).max(1000000).parse(field("stock"))
          : null;
      const file = f.get("foto");
      const photo =
        mod("fotos") && file instanceof File && file.size > 0
          ? await guardar(file)
          : null;
      const values = [
        b.id,
        nombre,
        detalle,
        Math.round(precio * 100),
        stock,
        photo,
      ];
      if (field("id")) {
        const r = await pool.query(
          `UPDATE ofertas SET nombre=$2,detalle=$3,centavos=$4,disponibles=$5,foto=coalesce($6,foto) WHERE negocio=$1 AND id=$7 AND activa`,
          [...values, id()],
        );
        if (!r.rowCount) throw new Regla("La oferta no está disponible.");
      } else
        await pool.query(
          "INSERT INTO ofertas(negocio,nombre,detalle,centavos,disponibles,foto) VALUES ($1,$2,$3,$4,$5,$6)",
          values,
        );
    } else if (accion === "archivar") {
      await pool.query(
        "UPDATE ofertas SET activa=false WHERE id=$1 AND negocio=$2",
        [id(), b.id],
      );
    } else if (accion === "estado") {
      await transaction((db) => cambiarEstado(db, b.id, id(), field("estado")));
    } else if (accion === "avisos" && mod("push") && env.VAPID_PUBLIC) {
      const data = z
        .object({
          endpoint: z.url().max(1000),
          keys: z.object({
            p256dh: z.string().max(200),
            auth: z.string().max(200),
          }),
        })
        .parse(JSON.parse(field("datos", 2000)));
      const u = new URL(data.endpoint);
      if (
        u.protocol !== "https:" ||
        u.port ||
        u.username ||
        u.password ||
        ![
          "fcm.googleapis.com",
          "updates.push.services.mozilla.com",
          "web.push.apple.com",
        ].includes(u.hostname)
      )
        throw new Regla("Proveedor de notificaciones incompatible.");
      await pool.query(
        "INSERT INTO avisos(negocio,destino,datos) VALUES ($1,$2,$3) ON CONFLICT (negocio,destino) DO UPDATE SET datos=excluded.datos",
        [b.id, u.href, data],
      );
    } else return new Response(null, { status: 404 });
    return go(back + "?mensaje=Guardado");
  } catch (error) {
    const code = (error as { code?: string }).code;
    const message =
      error instanceof Regla
        ? error.message
        : code === "23505"
          ? accion === "estado"
            ? "Ya se confirmó otra solicitud para esa hora."
            : "Revisa si el enlace o correo están registrados."
          : error instanceof z.ZodError || error instanceof SyntaxError
            ? "Revisa los datos del formulario."
            : "No se pudo completar la operación. Consulta la configuración del servidor.";
    return go(
      back +
        (back.includes("?") ? "&" : "?") +
        "error=" +
        encodeURIComponent(message),
    );
  }
}
