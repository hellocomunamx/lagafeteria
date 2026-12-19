// Ayuda local de Gafi: dos destinos como máximo y solo rutas internas.
import assert from "node:assert/strict";
import { test } from "node:test";
import { destinosValidos, siguientePaso } from "../src/lib/ayuda.ts";

test("nunca más de dos destinos, sin repetidos ni ligas externas", () => {
  const r = destinosValidos([
    null,
    { texto: "Fuera", href: "https://otro.test" },
    { texto: "Raro", href: "//otro.test" },
    { texto: "Cotizar", href: "/cotizar" },
    { texto: "Otra vez", href: "/cotizar" },
    { texto: "Pedidos", href: "/cuenta/pedidos" },
    { texto: "Tercero", href: "/cuenta" },
  ]);
  assert.deepEqual(r.map((d) => d.href), ["/cotizar", "/cuenta/pedidos"]);
});

test("el siguiente paso es el primero sin hacer", () => {
  assert.equal(siguientePaso([{ hecho: true, texto: "A", href: "/a" }, { hecho: false, texto: "B", href: "/b" }])?.href, "/b");
  assert.equal(siguientePaso([{ hecho: true, texto: "A", href: "/a" }]), null);
});
