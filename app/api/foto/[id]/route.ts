import { pool } from "@/lib/pool.mjs";
import { owner } from "@/lib/auth";
import { foto } from "@/lib/fotos";
import { mod, vigencia } from "@/lib/config";
import { z } from "zod";
export async function GET(
  _: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  if (!mod("fotos") || !z.uuid().safeParse(id).success)
    return new Response(null, { status: 404 });
  const user = await owner();
  const r = await pool.query(
    `SELECT o.foto FROM ofertas o JOIN negocios n ON o.negocio=n.id
 WHERE o.id=$1 AND o.activa AND (n.id=$2 OR (n.publicado AND n.verificado AND (n.vence>now() OR $3)))`,
    [id, user?.id || null, vigencia()],
  );
  return r.rows[0]?.foto
    ? foto(r.rows[0].foto)
    : new Response(null, { status: 404 });
}
