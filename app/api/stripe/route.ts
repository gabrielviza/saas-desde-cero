import { tieneStripe, webhook } from "@/lib/stripe";
export async function POST(r: Request) {
  if (!tieneStripe()) return new Response(null, { status: 404 });
  try {
    await webhook(await r.text(), r.headers.get("stripe-signature") || "");
    return Response.json({ received: true });
  } catch {
    return new Response("Evento rechazado", { status: 400 });
  }
}
