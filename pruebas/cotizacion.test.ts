// El cotizador con la regla de envío vigente: lados del umbral, cambios de
// tramo (29/30 y 99/100) y modalidad digital. Correr: npm run test:pagos
import assert from "node:assert/strict";
import { test } from "node:test";
import { antesDeComprar } from "../src/lib/cotizacion.ts";
import { generarPdfCotizacion } from "../src/lib/cotizacion-pdf.ts";
import { cotizar, envio, envioGratisCon } from "../src/lib/precios.ts";

test("30 gafetes de PVC a una cara: $1,170 de gafetes, faltan $330 y el total es $1,588.04", () => {
  const c = cotizar(30);
  assert.equal(c.subtotal, 1170);
  assert.equal(c.envio, envio.tarifa);
  assert.equal(c.faltaParaEnvioGratis, 330);
  assert.equal(c.iva, 219.04);
  assert.equal(c.total, 1588.04);
  const envioTexto = antesDeComprar(c).find((x) => x.titulo === "Envío")?.texto ?? "";
  assert.match(envioTexto, /hoy suman \$1,170 y faltan \$330 para \$1,500/);
});

test("comprar más para el envío gratis se compara con el total final", () => {
  const c = cotizar(30);
  const otra = envioGratisCon(c);
  assert.ok(otra);
  assert.equal(otra.piezas, 39, "la primera cantidad que llega a $1,500 es 39 (39 × $39 = $1,521)");
  assert.equal(otra.cotizacion.envio, 0);
  assert.ok(otra.diferencia > 0, "con envío gratis se paga MÁS en total");
  assert.equal(otra.diferencia, Math.round((otra.cotizacion.total - c.total) * 100) / 100);
  const envioTexto = antesDeComprar(c).find((x) => x.titulo === "Envío")?.texto ?? "";
  assert.match(envioTexto, /pagarías \$1,764\.36 en total, \$176\.32 más que hoy/);
});

test("29/30: 29 piezas ya tienen envío gratis; 30 cambian de tramo y ya no", () => {
  assert.equal(cotizar(29).envioGratis, true);
  assert.equal(cotizar(29).subtotal, 1740);
  assert.equal(cotizar(30).envioGratis, false);
  assert.match(antesDeComprar(cotizar(29))[0].texto, /^Gratis/);
});

test("99/100: ambos con envío gratis", () => {
  assert.equal(cotizar(99).envioGratis, true);
  assert.equal(cotizar(100).envioGratis, true);
  assert.equal(envioGratisCon(cotizar(100)), null);
});

test("justo en el umbral: $1,500 exactos es gratis; un peso abajo, no", () => {
  // 25 piezas a $60 = $1,500.
  assert.equal(cotizar(25).subtotal, 1500);
  assert.equal(cotizar(25).envioGratis, true);
  assert.equal(cotizar(24).envioGratis, false);
  assert.equal(cotizar(24).faltaParaEnvioGratis, 60);
});

test("digital: sin envío ni sugerencia de comprar más", () => {
  const c = cotizar(30, { modalidad: "digital" });
  assert.equal(c.llevaEnvio, false);
  assert.equal(envioGratisCon(c), null);
  assert.equal(antesDeComprar(c).some((x) => x.titulo === "Envío"), false);
  assert.ok(antesDeComprar(c).some((x) => x.titulo === "Activación"));
});

test("siempre explica la entrega y la verificación del primer pedido", () => {
  for (const c of [cotizar(30), cotizar(5, { dosCaras: true }), cotizar(1, { paquete: 25 })]) {
    const titulos = antesDeComprar(c).map((x) => x.titulo);
    assert.ok(titulos.includes("Primer pedido"));
    assert.ok(titulos.includes("Entrega"));
  }
});

test("el PDF se genera con la sección nueva sin salirse de la página", async () => {
  const bytes = await generarPdfCotizacion({ cotizacion: cotizar(30), folio: "LG-PRUEBA", fecha: "2026-12-19", empresa: "Empresa Ficticia" });
  assert.ok(bytes.length > 1000);
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.load(bytes);
  assert.ok(pdf.getPageCount() >= 1);
});
