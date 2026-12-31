import Stripe from "stripe";
import { pool, transaction } from "./pool.mjs";
import { cfg, env, url } from "./config";
import { activar } from "./pagos.mjs";
import { Regla } from "./negocio.mjs";
export function tieneStripe() {
  return !!(
    env.STRIPE_SECRET_KEY &&
    env.STRIPE_WEBHOOK_SECRET &&
    env.STRIPE_PRICE_ID &&
    cfg.modelo !== "gratis"
  );
}
const api = () =>
  new Stripe(env.STRIPE_SECRET_KEY!, { timeout: 10000, maxNetworkRetries: 1 });
const amount = () => Math.round(cfg.precio * 100);
const redirect = () => new URL("/panel", url()).href;
export async function checkout(
  owner: {
    id: string;
    correo: string;
    stripe_cliente: string;
    stripe_contrato: string;
  },
  portal: boolean,
) {
  if (!tieneStripe()) throw new Regla("El pago automático está desactivado.");
  const stripe = api();
  const customer =
    owner.stripe_cliente ||
    (
      await stripe.customers.create(
        { email: owner.correo, metadata: { negocio: owner.id } },
        { idempotencyKey: "cliente-" + owner.id },
      )
    ).id;
  if (!owner.stripe_cliente)
    await pool.query("UPDATE negocios SET stripe_cliente=$1 WHERE id=$2", [
      customer,
      owner.id,
    ]);
  if (portal || owner.stripe_contrato)
    return (
      await stripe.billingPortal.sessions.create({
        customer,
        return_url: redirect(),
      })
    ).url;
  const price = await stripe.prices.retrieve(env.STRIPE_PRICE_ID!);
  const single = cfg.modelo === "evento";
  if (
    !price.active ||
    price.unit_amount !== amount() ||
    price.currency !== cfg.moneda.toLowerCase() ||
    (single
      ? !!price.recurring
      : price.recurring?.interval !==
          (cfg.modelo === "anual" ? "year" : "month") ||
        price.recurring?.interval_count !== 1)
  )
    throw new Regla("El precio de Stripe no coincide con el plan.");
  const metadata = { negocio: owner.id, tarifa: price.id };
  const open = await stripe.checkout.sessions.list({
    customer,
    status: "open",
    limit: 5,
  });
  const active = open.data.find(
    (s) => s.metadata?.tarifa === price.id && s.metadata.negocio === owner.id,
  );
  if (active?.url) return active.url;
  const result = await stripe.checkout.sessions.create(
    {
      customer,
      mode: single ? "payment" : "subscription",
      allowed_payment_method_types: ["card"],
      metadata,
      subscription_data: single ? undefined : { metadata },
      line_items: [{ price: price.id, quantity: 1 }],
      success_url: redirect(),
      cancel_url: redirect(),
    },
    {
      idempotencyKey:
        "pago-" +
        owner.id +
        "-" +
        price.id +
        "-" +
        Math.floor(Date.now() / 60000),
    },
  );
  if (!result.url) throw new Regla("No hay enlace de pago.");
  return result.url;
}
export async function webhook(raw: string, signature: string) {
  const event = api().webhooks.constructEvent(
    raw,
    signature,
    env.STRIPE_WEBHOOK_SECRET!,
  );
  if (event.livemode !== env.STRIPE_SECRET_KEY!.startsWith("sk_live_"))
    throw new Regla("Modo incorrecto.");
  await transaction(async (db) => {
    if (event.type === "customer.subscription.deleted") {
      const s = event.data.object;
      await db.query(
        "UPDATE negocios SET stripe_contrato=null WHERE stripe_cliente=$1 AND stripe_contrato=$2",
        [s.customer, s.id],
      );
    }
    if (
      event.type === "checkout.session.completed" &&
      cfg.modelo === "evento"
    ) {
      const s = event.data.object;
      if (
        s.mode !== "payment" ||
        s.payment_status !== "paid" ||
        s.metadata?.tarifa !== env.STRIPE_PRICE_ID ||
        s.amount_total !== amount() ||
        s.currency !== cfg.moneda.toLowerCase()
      )
        return;
      const row = (
        await db.query("SELECT id FROM negocios WHERE stripe_cliente=$1", [
          s.customer,
        ])
      ).rows[0];
      if (row && row.id === s.metadata?.negocio)
        await activar(db, row.id, 30, "checkout:" + s.id);
    }
    if (
      event.type === "invoice.paid" &&
      ["mensual", "anual"].includes(cfg.modelo)
    ) {
      const inv = event.data.object;
      const details = inv.parent?.subscription_details;
      const line = inv.lines.data.find(
        (x) => x.pricing?.price_details?.price === env.STRIPE_PRICE_ID,
      );
      if (
        !line ||
        !details ||
        typeof details.subscription !== "string" ||
        inv.status !== "paid" ||
        inv.amount_paid !== amount() ||
        inv.currency !== cfg.moneda.toLowerCase() ||
        line.quantity !== 1
      )
        return;
      const row = (
        await db.query(
          "SELECT id,stripe_contrato FROM negocios WHERE stripe_cliente=$1 FOR UPDATE",
          [inv.customer],
        )
      ).rows[0];
      if (
        !row ||
        row.id !== details.metadata?.negocio ||
        details.metadata?.tarifa !== env.STRIPE_PRICE_ID ||
        (row.stripe_contrato && row.stripe_contrato !== details.subscription)
      )
        return;
      const r = await db.query(
        "INSERT INTO pagos(referencia,negocio,hasta) VALUES ($1,$2,to_timestamp($3)) ON CONFLICT DO NOTHING",
        ["invoice:" + inv.id, row.id, line.period.end],
      );
      if (r.rowCount)
        await db.query(
          "UPDATE negocios SET vence=greatest(vence,to_timestamp($1)),stripe_contrato=$2 WHERE id=$3",
          [line.period.end, details.subscription, row.id],
        );
    }
  });
}
