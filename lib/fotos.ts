import { mkdir, readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { AwsClient } from "aws4fetch";
import { env } from "./config";
import { Regla } from "./negocio.mjs";
function storage() {
  if (!env.R2_ENDPOINT || !env.R2_BUCKET || !env.R2_KEY_ID || !env.R2_SECRET)
    throw new Regla("Completa la configuración de R2.");
  return {
    s3: new AwsClient({
      accessKeyId: env.R2_KEY_ID,
      secretAccessKey: env.R2_SECRET,
      service: "s3",
      region: "auto",
    }),
    base: env.R2_ENDPOINT + "/" + env.R2_BUCKET + "/",
  };
}
export async function guardar(file: File) {
  if (
    file.size > 4000000 ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
  )
    throw new Regla("Sube un PNG, JPG o WebP de hasta 4 MB.");
  const image = sharp(Buffer.from(await file.arrayBuffer()), {
    limitInputPixels: 20000000,
  });
  const meta = await image.metadata().catch(() => null);
  if (!meta?.format || !["jpeg", "png", "webp"].includes(meta.format))
    throw new Regla("Imagen inválida.");
  const data = await image
    .rotate()
    .resize(1100, 1100, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  const key = randomUUID() + ".webp";
  if (env.R2_ENDPOINT) {
    const { s3, base } = storage();
    const out = await s3.fetch(base + key, {
      method: "PUT",
      body: new Uint8Array(data),
      headers: { "Content-Type": "image/webp" },
    });
    if (!out.ok) throw new Regla("No se pudo guardar la foto en R2.");
  } else {
    await mkdir("uploads", { recursive: true });
    await writeFile("uploads/" + key, data, { flag: "wx" });
  }
  return key;
}
export async function foto(key: string) {
  if (!/^[0-9a-f-]{36}\.webp$/.test(key))
    return new Response(null, { status: 404 });
  if (env.R2_ENDPOINT && env.MEDIA_WORKER_URL && env.MEDIA_SECRET) {
    const { SignJWT } = await import("jose");
    const jwt = await new SignJWT({ key })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("90s")
      .sign(new TextEncoder().encode(env.MEDIA_SECRET));
    return new Response(null, {
      status: 302,
      headers: {
        Location: env.MEDIA_WORKER_URL + "/?token=" + jwt,
        "Cache-Control": "no-store",
      },
    });
  }
  const headers = {
    "Content-Type": "image/webp",
    "Cache-Control": "private, no-store",
  };
  if (env.R2_ENDPOINT) {
    const { s3, base } = storage();
    const result = await s3.fetch(base + key);
    return new Response(result.ok ? result.body : null, {
      headers,
      status: result.ok ? 200 : 404,
    });
  }
  const data = await readFile("uploads/" + key).catch(() => null);
  return new Response(data ? new Uint8Array(data) : null, {
    status: data ? 200 : 404,
    headers,
  });
}
