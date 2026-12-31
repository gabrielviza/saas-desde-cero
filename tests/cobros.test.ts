import { test, vi, expect, beforeEach } from "vitest";
import { randomUUID } from "node:crypto";
import Stripe from "stripe";
import { webhook } from "../lib/stripe";
const db = vi.hoisted(() => ({ query: vi.fn() }));
const demo = vi.hoisted(() => ({
  cfg: { modelo: "mensual", moneda: "USD", precio: 15 },
  env: {
    STRIPE_SECRET_KEY: "",
    STRIPE_WEBHOOK_SECRET: "",
    STRIPE_PRICE_ID: "mensual",
  },
}));
vi.mock("../lib/config", () => demo);
vi.mock("../lib/pool.mjs", () => ({
  transaction: async (fn: (client: typeof db) => unknown) => fn(db),
}));
beforeEach(() => {
  demo.env.STRIPE_SECRET_KEY = randomUUID();
  demo.env.STRIPE_WEBHOOK_SECRET = randomUUID();
  db.query.mockReset();
});
function evento(total = 1500) {
  const payload = JSON.stringify({
    type: "invoice.paid",
    livemode: false,
    data: {
      object: {
        id: "factura-demo",
        customer: "cliente-demo",
        status: "paid",
        currency: "usd",
        amount_paid: total,
        parent: {
          subscription_details: {
            subscription: "contrato-demo",
            metadata: { negocio: "negocio-demo", tarifa: "mensual" },
          },
        },
        lines: {
          data: [
            {
              quantity: 1,
              pricing: { price_details: { price: "mensual" } },
              period: { end: 1893456000 },
            },
          ],
        },
      },
    },
  });
  const signature = Stripe.webhooks.generateTestHeaderString({
    payload,
    secret: demo.env.STRIPE_WEBHOOK_SECRET,
  });
  return { payload, signature };
}
test("Un mensaje sin firma válida no consulta la base", async () => {
  const e = evento();
  await expect(webhook(e.payload, "")).rejects.toThrow();
  expect(db.query).not.toHaveBeenCalled();
});
test("Una factura de otro importe no activa el servicio", async () => {
  const e = evento(500);
  await webhook(e.payload, e.signature);
  expect(db.query).not.toHaveBeenCalled();
});
test("La renovación toma el final del periodo y respeta la referencia única", async () => {
  const e = evento();
  const negocio = {
    rows: [{ id: "negocio-demo", stripe_contrato: "contrato-demo" }],
  };
  db.query
    .mockResolvedValueOnce(negocio)
    .mockResolvedValueOnce({ rowCount: 1 })
    .mockResolvedValueOnce({ rowCount: 1 });
  await webhook(e.payload, e.signature);
  expect(db.query).toHaveBeenLastCalledWith(
    expect.stringContaining("UPDATE negocios"),
    [1893456000, "contrato-demo", "negocio-demo"],
  );
  db.query.mockClear();
  db.query
    .mockResolvedValueOnce(negocio)
    .mockResolvedValueOnce({ rowCount: 0 });
  await webhook(e.payload, e.signature);
  expect(db.query).toHaveBeenCalledTimes(2);
});
