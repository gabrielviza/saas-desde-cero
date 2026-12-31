import { readFile, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
const template = await readFile(".env.example", "utf8");
try {
  await writeFile(
    ".env",
    template.replace(
      /^(PGPASSWORD|POSTGRES_PASSWORD)=$/gm,
      (_, key) => key + "=" + randomBytes(32).toString("hex"),
    ),
    { mode: 0o600, flag: "wx" },
  );
  console.log(
    "Se creó .env con credenciales locales únicas. Mantén este archivo en privado.",
  );
} catch (error) {
  if (error.code !== "EEXIST") throw error;
  console.log("Se conserva tu .env actual.");
}
console.log(
  "Puedes adaptar tu proyecto con npm run entrevista o arrancar con docker compose up --build -d --wait",
);
