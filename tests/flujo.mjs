import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const base = process.env.APP_URL || "http://127.0.0.1:3000";
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Usa un servidor local de práctica.");
const cfg = JSON.parse(await readFile("config/producto.json", "utf8"));
if (
  process.env.RESEND_API_KEY ||
  process.env.TURNSTILE_SITE_KEY ||
  process.env.R2_ENDPOINT ||
  process.env.PUBLIC_DOMAIN ||
  (cfg.modelo !== "gratis" && cfg.prueba === 0)
)
  throw Error(
    "Usa un entorno de práctica sin proveedores ni dominio personalizado y con prueba o plan gratis.",
  );
const browser = await chromium.launch();
const signup = randomUUID().slice(0, 12);
const slug = "local-" + signup;
const password = randomUUID();
const context = await browser.newContext({
  baseURL: base,
  viewport: { width: 1340, height: 866 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(6000);
const field = (name, value) => page.fill('[name="' + name + '"]', value);
const button = (name) =>
  page.getByRole("button", { name, exact: true }).first().click();
const shot = async (name) => {
  if (process.env.CAPTURAS) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: process.env.CAPTURAS + "/" + name + ".png" });
  }
};
try {
  const health = await context.request.get("/api/health");
  assert.equal(health.ok(), true);
  assert.equal((await context.request.get("/operador")).status(), 404);
  await page.goto("/");
  await shot("inicio");
  for (const width of [320, 390, 768, 1024, 1340]) {
    await page.setViewportSize({ width, height: 866 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
  }
  await field("nombre", "Jardín del Sol");
  await field("correo", signup + "@example.invalid");
  await field("slug", slug);
  await field("clave", password);
  await button("Crear mi espacio");
  await page.waitForURL("**/panel");
  const cafe =
    cfg.flujo === "reserva"
      ? "Cancha Norte"
      : cfg.flujo === "asistencia"
        ? "Ceremonia"
        : "Café de altura";
  await field("nombre", cafe);
  await field("detalle", "Primera opción del negocio");
  await field("precio", "12.50");
  if (cfg.modulos.includes("stock")) await field("stock", "10");
  if (cfg.modulos.includes("fotos"))
    await page.setInputFiles('input[type="file"]', {
      name: "prueba.png",
      mimeType: "image/png",
      buffer: await page.locator(".brand span").screenshot(),
    });
  await button("Agregar a la página");
  await page.getByText(cafe, { exact: true }).first().waitFor();
  assert.equal((await context.request.get("/c/" + slug)).status(), 404);
  await page.getByText("Publicar página", { exact: true }).click();
  await button("Guardar preferencias");
  await page.getByText("Abrir página", { exact: false }).first().waitFor();
  const visitor = await browser.newContext({
    baseURL: base,
    viewport: { width: 375, height: 800 },
  });
  const client = await visitor.newPage();
  client.setDefaultTimeout(6000);
  await client.goto("/c/" + slug);
  if (cfg.modulos.includes("fotos"))
    await client.waitForFunction(
      () => document.querySelector(".option img")?.naturalWidth > 0,
    );
  await client
    .getByRole("button", {
      name: ["reserva", "consulta"].includes(cfg.flujo)
        ? "Elegir"
        : "Agregar " + cafe,
    })
    .click();
  if (cfg.flujo === "reserva")
    await client.fill(
      "[name=turno]",
      new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10) + "T12:00",
    );
  await client.fill("[name=contacto]", "Cliente de ejemplo");
  assert(
    await client.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  await client.getByRole("button", { name: "Enviar solicitud" }).click();
  await client.getByText("Solicitud recibida").waitFor();
  await page.reload();
  await button("Confirmar");
  await page.getByText("confirmada", { exact: true }).waitFor();
  if (cfg.modulos.includes("stock"))
    await page.getByText("Disponibles · 9").waitFor();
  await shot("panel");
  const r = await context.request.post("/api/preferencias", {
    headers: { Origin: "https://example.invalid" },
    form: { publicado: "on" },
  });
  assert.equal(r.status(), 403);
  await button("Salir");
  await page.goto("/?entrar=1");
  await field("correo", signup + "@example.invalid");
  await field("clave", password);
  await button("Entrar");
  await page.waitForURL("**/panel");
  assert.deepEqual(errors, []);
  console.log(
    "OK · registro, publicación, solicitud, confirmación y acceso. Negocio ficticio · " +
      slug,
  );
} finally {
  await browser.close();
}
