import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { pool } from "./pool.mjs";
import { Regla } from "./negocio.mjs";
import { env, url } from "./config";
import { createRemoteJWKSet, jwtVerify } from "jose";
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export const token = () => randomBytes(32).toString("hex");
const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    );
  });
export async function password(raw: string) {
  const salt = token();
  return salt + ":" + (await derive(raw, salt)).toString("hex");
}
export async function matches(raw: string, stored?: string) {
  const [salt, key] = stored?.split(":") ?? [token(), "00".repeat(64)];
  return (
    timingSafeEqual(await derive(raw, salt), Buffer.from(key, "hex")) &&
    !!stored
  );
}
export async function session(id?: string) {
  const jar = await cookies();
  const current = jar.get("sesion")?.value;
  if (current)
    await pool.query("DELETE FROM sesiones WHERE token=$1", [hash(current)]);
  if (!id) {
    jar.delete("sesion");
    return;
  }
  const t = token();
  await pool.query("INSERT INTO sesiones(token,negocio) VALUES ($1,$2)", [
    hash(t),
    id,
  ]);
  jar.set("sesion", t, {
    httpOnly: true,
    secure: url().protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: 604800,
  });
}
export async function owner() {
  const t = (await cookies()).get("sesion")?.value;
  if (!t) return;
  return (
    await pool.query(
      `SELECT b.id,b.nombre,b.correo,b.slug,b.telefono,b.verificado,b.publicado,b.vence,b.stripe_cliente,b.stripe_contrato,
 b.vence>now() AS vigente FROM sesiones s JOIN negocios b ON s.negocio=b.id WHERE s.token=$1 AND s.vence>now()`,
      [hash(t)],
    )
  ).rows[0];
}
export async function limit(key: string, max: number) {
  const r = await pool.query(
    `INSERT INTO limites(clave,usos,vence) VALUES ($1,1,now()+interval '10 minutes')
 ON CONFLICT(clave) DO UPDATE SET usos=CASE WHEN limites.vence<now() THEN 1 ELSE limites.usos+1 END,
 vence=CASE WHEN limites.vence<now() THEN excluded.vence ELSE limites.vence END RETURNING usos`,
    [hash(key)],
  );
  if (r.rows[0].usos > max)
    throw new Regla("Límite temporal. Vuelve a intentarlo en diez minutos.");
}
export async function human(form: FormData) {
  if (!env.TURNSTILE_SECRET && !env.TURNSTILE_SITE_KEY) return;
  if (!env.TURNSTILE_SECRET || !env.TURNSTILE_SITE_KEY)
    throw new Regla("Falta configurar Turnstile.");
  const r = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET,
        response: String(form.get("cf-turnstile-response") || ""),
      }),
      signal: AbortSignal.timeout(8000),
    },
  );
  const result = await r.json();
  if (!result.success || result.hostname !== url().hostname)
    throw new Regla("Vuelve a completar la verificación.");
}
export async function admin() {
  if (
    !env.ACCESS_TEAM ||
    !env.ACCESS_AUD ||
    !env.ADMIN_EMAIL ||
    !/^[a-z0-9-]+$/.test(env.ACCESS_TEAM)
  )
    return false;
  const jwt = (await headers()).get("cf-access-jwt-assertion");
  if (!jwt) return false;
  const issuer = "https://" + env.ACCESS_TEAM + ".cloudflareaccess.com";
  try {
    const keys = createRemoteJWKSet(new URL(issuer + "/cdn-cgi/access/certs"));
    const { payload } = await jwtVerify(jwt, keys, {
      issuer,
      audience: env.ACCESS_AUD,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "email"],
    });
    return payload.email === env.ADMIN_EMAIL;
  } catch {
    return false;
  }
}
