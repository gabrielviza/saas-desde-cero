import { NextResponse, type NextRequest } from "next/server";
// El subdominio solo resuelve la dirección pública. La autorización vive en el servidor.
export function proxy(req: NextRequest) {
  const base = process.env.PUBLIC_DOMAIN;
  const host = req.headers.get("host")?.split(":")[0] || "";
  if (!base || !host.endsWith("." + base)) return NextResponse.next();
  const slug = host.slice(0, -base.length - 1);
  if (!/^[a-z0-9-]{3,40}$/.test(slug) || ["www", "admin", "app"].includes(slug))
    return NextResponse.next();
  return NextResponse.redirect(new URL("/c/" + slug, process.env.APP_URL));
}
export const config = { matcher: "/" };
