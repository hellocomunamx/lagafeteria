// Cargador para las pruebas con `node --test`: resuelve el alias «@/» hacia
// src/, agrega la extensión .ts a las importaciones relativas y cambia por
// dobles de prueba los módulos que hablan con servicios reales.
import { existsSync } from "node:fs";
import { dirname, resolve as unir } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const raiz = unir(dirname(fileURLToPath(import.meta.url)), "..");
const dobles = {
  "next/server": "pruebas/stubs/next-server.ts",
  "@/lib/correo": "pruebas/stubs/correo.ts",
  "@/lib/stripe": "pruebas/stubs/stripe.ts",
  "@/lib/supabase/publico": "pruebas/stubs/supabase-publico.ts",
};

function conExtension(ruta) {
  for (const ext of ["", ".ts", ".tsx", "/index.ts"]) if (existsSync(ruta + ext) && !(ext === "" && !/\.[a-z]+$/.test(ruta))) return ruta + ext;
  return null;
}

export async function resolve(especificador, contexto, siguiente) {
  if (dobles[especificador]) return { url: pathToFileURL(unir(raiz, dobles[especificador])).href, shortCircuit: true };
  if (especificador.startsWith("@/")) {
    const ruta = conExtension(unir(raiz, "src", especificador.slice(2)));
    if (ruta) return { url: pathToFileURL(ruta).href, shortCircuit: true };
  }
  if (especificador.startsWith(".") && contexto.parentURL?.startsWith("file:")) {
    const ruta = conExtension(unir(dirname(fileURLToPath(contexto.parentURL)), especificador));
    if (ruta) return { url: pathToFileURL(ruta).href, shortCircuit: true };
  }
  return siguiente(especificador, contexto);
}
