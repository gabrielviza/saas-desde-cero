import { createHash } from "node:crypto";
import * as webpush from "web-push";
import { pool } from "../lib/pool.mjs";
import { readFile } from "node:fs/promises";
import { setTimeout as pause } from "node:timers/promises";
const env = process.env;
const cfg = JSON.parse(await readFile("config/producto.json", "utf8"));
async function post(url, headers, data) {
  const r = await fetch(url, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw Error("Servicio externo no disponible");
}
async function ejecutar(j) {
  const n = (
    await pool.query(
      "SELECT correo,verificado,vence FROM negocios WHERE id=$1",
      [j.negocio],
    )
  ).rows[0];
  if (!n) return;
  if (j.tipo === "codigo" || j.tipo === "aviso") {
    if (
      j.tipo === "aviso" &&
      (!n.verificado || n.vence - Date.now() > 86400000 || Date.now() > n.vence)
    )
      return;
    if (
      j.tipo === "codigo" &&
      (n.verificado ||
        !(
          await pool.query(
            "SELECT 1 FROM codigos WHERE negocio=$1 AND vence>now()",
            [j.negocio],
          )
        ).rowCount)
    )
      return;
    const text =
      j.tipo === "codigo"
        ? "Tu código de verificación es " +
          j.datos.pin +
          ". Caduca en 15 minutos."
        : "Tu prueba está por vencer. Revisa tu cuenta en " +
          env.APP_URL +
          "/panel";
    await post(
      "https://api.resend.com/emails",
      {
        Authorization: "Bearer " + env.RESEND_API_KEY,
        "Idempotency-Key": "correo-" + j.negocio + "-" + j.id,
      },
      {
        from: env.EMAIL_FROM,
        to: [n.correo],
        subject:
          cfg.nombre +
          (j.tipo === "codigo"
            ? " · Verifica tu correo"
            : " · Fin de la prueba"),
        text,
      },
    );
  } else if (j.tipo === "push") {
    webpush.setVapidDetails(
      "mailto:" + env.VAPID_EMAIL,
      env.VAPID_PUBLIC,
      env.VAPID_PRIVATE,
    );
    const devices = await pool.query(
      "SELECT datos,destino FROM avisos WHERE negocio=$1",
      [j.negocio],
    );
    for (const d of devices.rows) {
      try {
        await webpush.sendNotification(d.datos, null, { timeout: 8000 });
      } catch (e) {
        if ([404, 410].includes(e.statusCode))
          await pool.query(
            "DELETE FROM avisos WHERE negocio=$1 AND destino=$2",
            [j.negocio, d.destino],
          );
        else throw e;
      }
    }
  } else if (j.tipo === "meta") {
    if (
      !env.META_TOKEN ||
      !/^v\d+\.\d+$/.test(env.META_API_VERSION) ||
      !/^\d+$/.test(env.META_PIXEL_ID)
    )
      return;
    await post(
      "https://graph.facebook.com/" +
        env.META_API_VERSION +
        "/" +
        env.META_PIXEL_ID +
        "/events",
      { Authorization: "Bearer " + env.META_TOKEN },
      {
        data: [
          {
            event_name: "CompleteRegistration",
            action_source: "website",
            event_source_url: env.APP_URL,
            event_id: j.datos.evento,
            event_time: j.datos.time,
            user_data: {
              em: [createHash("sha256").update(n.correo).digest("hex")],
            },
          },
        ],
      },
    );
  }
}
async function paso() {
  const j = (
    await pool.query(`UPDATE trabajos SET intentos=intentos+1,proximo=now()+interval '3 minutes'
   WHERE id=(SELECT id FROM trabajos WHERE intentos<5 AND proximo<=now() ORDER BY proximo FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`)
  ).rows[0];
  if (!j) return false;
  try {
    await ejecutar(j);
    await pool.query("DELETE FROM trabajos WHERE id=$1", [j.id]);
  } catch {
    console.warn("Falló la tarea", j.id, j.tipo, "intento", j.intentos);
  }
  return true;
}
let next = 0;
do {
  try {
    if (Date.now() > next) {
      await pool.query(
        "DELETE FROM sesiones WHERE vence<now(); DELETE FROM codigos WHERE vence<now(); DELETE FROM limites WHERE vence<now(); DELETE FROM trabajos WHERE tipo='codigo' AND proximo<now()-interval '1 hour'",
      );
      next = Date.now() + 60000;
    }
    if (!(await paso()) && !process.argv.includes("--una-vez"))
      await pause(3000);
  } catch (error) {
    if (process.argv.includes("--una-vez")) throw error;
    console.warn("Reintentando conexión");
    await pause(10000);
  }
} while (!process.argv.includes("--una-vez"));
await pool.end();
