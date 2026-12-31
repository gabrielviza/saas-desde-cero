import { createInterface } from "node:readline/promises";
import { readFile, writeFile, rename } from "node:fs/promises";
import { existsSync } from "node:fs";
import { ideas, respuestas, plan } from "./nichos.mjs";
const args = process.argv.slice(2);
const index = args.indexOf("--archivo");
const listado = ideas
  .map((s, i) => i + ". " + s.titulo + " · " + s.objetivo)
  .join("\n");
async function preguntar() {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const ask = async (q, def = "") =>
    (await rl.question(q + (def ? " [" + def + "]" : "") + " › ")).trim() ||
    def;
  const list = (s) =>
    s
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
  try {
    console.log(
      "Elige una base. Puedes cambiarla a tu nicho después.\n" + listado,
    );
    console.log("11. Otro nicho · Definir tu idea desde cero");
    const numero = Number(await ask("Número", "0"));
    const s =
      numero === 11
        ? {
            ...ideas[0],
            id: await ask(
              "Identificador en minúsculas y sin espacios",
              "mi-nicho",
            ),
            titulo: "Mi espacio",
            unidad: "Servicio",
            objetivo: "Centralizar solicitudes de clientes",
            flujo: "consulta",
            modulos: ["qr", "whatsapp"],
          }
        : ideas[numero];
    if (!s) throw Error("Elige un número entre 0 y 11.");
    const nombre = await ask("¿Cómo se llamará tu SaaS?", s.titulo);
    const cliente = await ask(
      "¿Quién paga por el servicio?",
      "el responsable del negocio",
    );
    const problema = await ask("¿Qué trabajo resolverá?", s.objetivo);
    const unidad = await ask(
      "¿Qué ofrece el negocio? Usa un sustantivo en singular",
      s.unidad,
    );
    const flujo = await ask(
      "Flujo principal (pedido, reserva, asistencia o consulta)",
      s.flujo,
    );
    const modelo = await ask(
      "Modelo (gratis, mensual, anual o evento)",
      s.modelo,
    );
    const moneda = await ask(
      "Moneda (USD, EUR, PEN, MXN, COP, ARS o BRL)",
      "USD",
    );
    const precio =
      modelo === "gratis"
        ? 0
        : Number(
            (await ask("Precio del plan para el titular", "15")).replace(
              ",",
              ".",
            ),
          );
    const prueba =
      modelo === "gratis"
        ? 0
        : Number(await ask("Días de prueba, de 0 a 90", "14"));
    const sugeridos = s.modulos
      .filter((x) => x !== "stock" || ["pedido", "asistencia"].includes(flujo))
      .join(",");
    const mods = await ask(
      "Módulos separados por coma (qr, whatsapp, fotos, stock, push o ninguno)",
      sugeridos,
    );
    const modulos = mods === "ninguno" ? [] : list(mods);
    const metrica = await ask(
      "¿Qué resultado medirá el éxito?",
      "10 solicitudes confirmadas el primer mes",
    );
    const pendientes = list(
      await ask("¿Qué otras funciones quieres construir? Sepáralas por comas"),
    );
    return {
      producto: {
        nombre,
        nicho: s.id,
        unidad,
        flujo,
        modelo,
        moneda,
        precio,
        prueba,
        modulos,
      },
      cliente,
      problema,
      metrica,
      pendientes,
    };
  } finally {
    rl.close();
  }
}
async function main() {
  if (args.includes("--listar")) {
    console.log(listado);
    return;
  }
  if (index < 0 && !process.stdin.isTTY)
    throw Error("Abre una terminal interactiva o pasa --archivo ruta.json.");
  const raw =
    index < 0
      ? await preguntar()
      : JSON.parse(await readFile(args[index + 1], "utf8"));
  const result = respuestas.safeParse(raw);
  if (!result.success)
    throw Error(
      result.error.issues
        .map((e) => e.path.join(".") + " · " + e.message)
        .join("\n"),
    );
  const d = result.data;
  console.log(plan(d));
  if (args.includes("--simular")) return;
  if (
    (existsSync("PLAN.md") ||
      JSON.parse(await readFile("config/producto.json", "utf8")).nicho !==
        "cartas") &&
    !args.includes("--actualizar")
  )
    throw Error(
      "Ya hay un proyecto. Revisa tus cambios antes de usar --actualizar para sustituir el plan y el producto.",
    );
  await writeFile(
    "config/.producto.tmp",
    JSON.stringify(d.producto, null, 2) + "\n",
  );
  await writeFile("PLAN.md", plan(d));
  await rename("config/.producto.tmp", "config/producto.json");
  console.log(
    "Producto configurado. Revisa PLAN.md y reinicia o reconstruye la aplicación.",
  );
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
