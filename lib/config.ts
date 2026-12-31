import raw from "@/config/producto.json";
import { producto } from "@/scripts/nichos.mjs";
export const cfg = producto.parse(raw);
export const env = process.env;
export const url = () => new URL(env.APP_URL || "http://127.0.0.1:3000");
export const local = () =>
  ["127.0.0.1", "localhost", "[::1]"].includes(url().hostname);
export const signup = () => local() || env.ALLOW_SIGNUP === "true";
export const zona = () => env.BUSINESS_TZ || "America/Lima";
export const currency = (c: number) =>
  new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: cfg.moneda,
  }).format(c / 100);
export const vigencia = () => cfg.modelo === "gratis";
export const path = (slug: string) => "/c/" + slug;
export const link = (slug: string) =>
  env.PUBLIC_DOMAIN
    ? "https://" + slug + "." + env.PUBLIC_DOMAIN
    : new URL(path(slug), url()).href;
export const mod = (id: string) => cfg.modulos.some((m: string) => m === id);
export const plan = () =>
  cfg.modelo === "gratis"
    ? "Gratuito"
    : currency(cfg.precio * 100) +
      " " +
      (
        {
          mensual: "al mes",
          anual: "al año",
          evento: "por evento (30 días)",
        } as Record<string, string>
      )[cfg.modelo];
