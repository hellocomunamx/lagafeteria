// Pruebas del cobro con Stripe simulado: el mismo aviso dos veces en paralelo,
// reintento tras una interrupción, un segundo cobro real y el regreso del
// pago antes que el aviso. Datos ficticios, nada sale a internet.
// Correr: npm run test:pagos
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { POST } from "../src/app/api/stripe/webhook/route.ts";
import { abrirCobro, CobroYaCompletado, type Pedido } from "../src/lib/pedidos/servidor.ts";
import { enviados } from "./stubs/correo.ts";
import { llamadas, simularStripe } from "./stubs/stripe.ts";
import { usarServicio } from "./stubs/supabase-publico.ts";
import { type Esquema, SupabaseFalso } from "./supabase-falso.ts";

process.env.STRIPE_WEBHOOK_SECRET = "whsec_prueba";

const PEDIDO = "00000000-0000-4000-8000-000000000001";
const EMPRESA = "00000000-0000-4000-8000-0000000000e1";

const columnasEventos = ["id", "tipo", "recibido_en", "estado", "intentos", "resultado", "error", "actualizado_en"];
const esquema = (nuevo = true): Esquema => ({
  columnas: { stripe_eventos: nuevo ? columnasEventos : ["id", "tipo", "recibido_en"] },
  unicas: { stripe_eventos: [["id"]], saldos: [["compra_id", "renglon"]] },
  omision: {
    stripe_eventos: () =>
      nuevo
        ? { recibido_en: new Date().toISOString(), estado: "listo", intentos: 1, actualizado_en: new Date().toISOString() }
        : { recibido_en: new Date().toISOString() },
  },
});

/** Una compra del carrito (prepago) de 30 gafetes de una empresa de prueba. */
function compra(cambios: Partial<Pedido> = {}): Record<string, unknown> {
  return {
    id: PEDIDO,
    folio: "LG-PRUEBA-1",
    tipo: "prepago",
    empresa_id: EMPRESA,
    estado: "por_pagar",
    modalidad: "impreso",
    piezas: 30,
    por_pieza: 39,
    subtotal: 1170,
    envio: 199,
    iva: 219.04,
    total: 1588.04,
    metodo: null,
    stripe_pago: null,
    stripe_sesion: "cs_prueba_1",
    primer_pedido: true,
    alertas: [],
    revisado_en: null,
    disputa: null,
    aprobacion: { correo: "compras@empresa-ficticia.test" },
    articulos: [{ nombre: "Gafetes", detalle: [], subtotal: 1170, saldos: [{ concepto: "gafetes", material: "estandar", dosCaras: false, cantidad: 30 }] }],
    conceptos: null,
    ...cambios,
  };
}

const aviso = (id: string, pago: string, tipo = "checkout.session.completed") => ({
  id,
  type: tipo,
  data: {
    object: {
      id: "cs_prueba_1",
      payment_intent: pago,
      payment_status: "paid",
      amount_total: 158804,
      currency: "mxn",
      metadata: { pedido_id: PEDIDO },
    },
  },
});

const enviar = (cuerpo: unknown) =>
  POST(new Request("https://lagafeteria.test/api/stripe/webhook", { method: "POST", body: JSON.stringify(cuerpo), headers: { "stripe-signature": "t=1,v1=x" } }));

/** Stripe responde que el pago está cobrado con tarjeta (u OXXO, según el id). */
function stripePagado() {
  simularStripe((metodo, ruta) => {
    if (ruta.startsWith("/v1/payment_intents/")) {
      const id = ruta.split("/")[3];
      return { id, status: "succeeded", latest_charge: { payment_method_details: { type: id.includes("oxxo") ? "oxxo" : "card" } } };
    }
    if (ruta.startsWith("/v1/checkout/sessions/")) return { id: "cs_prueba_1", status: "open", url: "https://stripe.test/pagar" };
    return {};
  });
}

let db: SupabaseFalso;
const eventos = (tipo: string) => db.filas("pedido_eventos").filter((e) => e.tipo === tipo);
const correosA = (texto: string) => enviados.filter((c) => c.asunto.includes(texto) || c.para.includes(texto));

beforeEach(() => {
  enviados.length = 0;
  db = new SupabaseFalso(esquema());
  usarServicio(db);
  stripePagado();
});

describe("el mismo aviso", () => {
  test("dos copias en paralelo: una sola compra pagada, un solo abono de piezas y un solo correo", async () => {
    db.filas("pedidos").push(compra());
    const a = aviso("evt_1", "pi_tarjeta_1");
    const [r1, r2] = await Promise.all([enviar(a), enviar(a)]);
    const codigos = [r1.status, r2.status].sort();
    assert.deepEqual(codigos, [200, 409], "una copia se procesa y la otra se manda a reintentar");

    assert.equal(db.filas("pedidos")[0].estado, "pagado");
    assert.equal(db.filas("saldos").length, 1, "un solo renglón de saldo");
    assert.equal(db.filas("saldos")[0].cantidad, 30);
    assert.equal(eventos("pagado").length, 1);
    assert.equal(eventos("saldo_creado").length, 1);
    assert.equal(correosA("compras@empresa-ficticia.test").length, 1, "un solo correo al cliente");
    assert.equal(correosA("Compra LG-PRUEBA-1 pagada").length, 1, "un solo aviso interno");
    assert.equal(db.filas("stripe_eventos")[0].estado, "listo");

    // Stripe reintenta la que recibió 409: ya está listo y no hace nada.
    const r3 = await enviar(a);
    assert.deepEqual(await r3.json(), { resultado: "repetido" });
    assert.equal(db.filas("saldos").length, 1);
    assert.equal(enviados.length, 2);
  });

  test("diez copias en paralelo siguen dejando un solo abono", async () => {
    db.filas("pedidos").push(compra());
    const a = aviso("evt_10", "pi_tarjeta_1");
    const respuestas = await Promise.all(Array.from({ length: 10 }, () => enviar(a)));
    assert.equal(respuestas.filter((r) => r.status === 200).length, 1);
    assert.equal(db.filas("saldos").length, 1);
    assert.equal(eventos("pagado").length, 1);
  });
});

describe("reintento tras una interrupción", () => {
  test("si falla después de marcar el pago, el reintento termina el abono sin repetir correos", async () => {
    db.filas("pedidos").push(compra());
    // La primera vez, el abono de piezas falla (por ejemplo, se cae la conexión).
    const original = db.from.bind(db);
    let fallar = true;
    db.from = (tabla: string) => {
      if (tabla === "saldos" && fallar) {
        fallar = false;
        throw new Error("conexión interrumpida");
      }
      return original(tabla);
    };
    const a = aviso("evt_2", "pi_tarjeta_2");
    const r1 = await enviar(a);
    assert.equal(r1.status, 500, "Stripe debe reintentar");
    assert.equal(db.filas("pedidos")[0].estado, "pagado", "el pago sí quedó marcado");
    assert.equal(db.filas("saldos").length, 0, "pero el abono no");
    assert.equal(db.filas("stripe_eventos")[0].estado, "fallido");
    assert.equal(db.filas("stripe_eventos")[0].error, "conexión interrumpida");

    const r2 = await enviar(a);
    assert.equal(r2.status, 200);
    assert.deepEqual(await r2.json(), { resultado: "ya_pagado" });
    assert.equal(db.filas("saldos").length, 1, "el reintento completó el abono");
    assert.equal(db.filas("stripe_eventos")[0].estado, "listo");
    assert.equal(db.filas("stripe_eventos")[0].intentos, 2);
    assert.equal(correosA("compras@empresa-ficticia.test").length, 0, "el correo al cliente no se manda dos veces (ni a medias)");
  });

  test("un proceso que se quedó a medias se vuelve a tomar después de la ventana", async () => {
    db.filas("pedidos").push(compra());
    const viejo = new Date(Date.now() - 10 * 60_000).toISOString();
    db.filas("stripe_eventos").push({ id: "evt_3", tipo: "checkout.session.completed", estado: "procesando", intentos: 1, actualizado_en: viejo, recibido_en: viejo });
    const r = await enviar(aviso("evt_3", "pi_tarjeta_3"));
    assert.equal(r.status, 200);
    assert.equal(db.filas("saldos").length, 1);
    assert.equal(db.filas("stripe_eventos")[0].intentos, 2);
  });

  test("uno que otro proceso está trabajando ahora mismo se deja en paz", async () => {
    db.filas("pedidos").push(compra());
    const ahora = new Date().toISOString();
    db.filas("stripe_eventos").push({ id: "evt_4", tipo: "checkout.session.completed", estado: "procesando", intentos: 1, actualizado_en: ahora, recibido_en: ahora });
    const r = await enviar(aviso("evt_4", "pi_tarjeta_4"));
    assert.equal(r.status, 409);
    assert.equal(db.filas("pedidos")[0].estado, "por_pagar");
  });
});

describe("dos cobros distintos para el mismo pedido", () => {
  test("un solo aviso interno por segundo cobro real y nada se devuelve solo", async () => {
    db.filas("pedidos").push(compra());
    assert.equal((await enviar(aviso("evt_5", "pi_tarjeta_5"))).status, 200);
    // Luego alguien paga también la ficha de OXXO que había dejado.
    const r1 = await enviar(aviso("evt_6", "pi_oxxo_6", "checkout.session.async_payment_succeeded"));
    assert.deepEqual(await r1.json(), { resultado: "pago_repetido" });
    // Otro aviso (con otro id) del mismo cobro de OXXO.
    const r2 = await enviar(aviso("evt_7", "pi_oxxo_6", "checkout.session.completed"));
    assert.deepEqual(await r2.json(), { resultado: "pago_repetido_ya_avisado" });

    assert.equal(eventos("pago_repetido").length, 1);
    assert.equal(correosA("Pago repetido en LG-PRUEBA-1").length, 1);
    assert.equal(db.filas("saldos").length, 1, "el segundo cobro no abona más piezas");
    assert.equal(llamadas.filter((l) => l.ruta.includes("refund")).length, 0, "no se devuelve dinero de forma automática");
  });
});

describe("pedido normal", () => {
  test("primer pedido: se marca pagado una vez y pide revisión antes de producir", async () => {
    db.filas("pedidos").push(compra({ tipo: "pedido", articulos: null, primer_pedido: true }));
    const a = aviso("evt_8", "pi_tarjeta_8");
    await Promise.all([enviar(a), enviar(a)]);
    assert.equal(eventos("pagado").length, 1);
    const interno = correosA("Pedido LG-PRUEBA-1 pagado");
    assert.equal(interno.length, 1);
    assert.match(interno[0].texto ?? "", /Necesita tu revisión/);
  });

  test("reposición (no es el primer pedido): pasa directo a producción", async () => {
    db.filas("pedidos").push(compra({ tipo: "pedido", articulos: null, primer_pedido: false }));
    await enviar(aviso("evt_9", "pi_tarjeta_9"));
    const interno = correosA("Pedido LG-PRUEBA-1 pagado");
    assert.equal(interno.length, 1);
    assert.match(interno[0].texto ?? "", /Ya puede pasar a producción/);
  });
});

describe("base sin la migración nueva", () => {
  test("sigue funcionando como antes y no procesa dos veces un aviso ya guardado", async () => {
    db = new SupabaseFalso(esquema(false));
    usarServicio(db);
    db.filas("pedidos").push(compra());
    const a = aviso("evt_11", "pi_tarjeta_11");
    assert.equal((await enviar(a)).status, 200);
    assert.equal(db.filas("stripe_eventos").length, 1);
    assert.deepEqual(await (await enviar(a)).json(), { resultado: "repetido" });
    assert.equal(db.filas("saldos").length, 1);
  });
});

describe("regreso del pago antes que el aviso", () => {
  test("si la sesión ya se pagó, no se abre otro cobro", async () => {
    simularStripe((metodo, ruta) => (ruta.startsWith("/v1/checkout/sessions/") && metodo === "GET" ? { id: "cs_prueba_1", status: "complete" } : { id: "cs_nueva", url: "x" }));
    const pedido = compra() as unknown as Pedido;
    await assert.rejects(() => abrirCobro(db as never, pedido, { id: EMPRESA, nombre: "Empresa Ficticia" }, null), CobroYaCompletado);
    assert.equal(llamadas.filter((l) => l.metodo === "POST").length, 0, "no se creó una sesión nueva");
  });
});
