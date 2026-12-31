import { pool } from "@/lib/pool.mjs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    await pool.query("SELECT 1 FROM negocios LIMIT 1");
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
