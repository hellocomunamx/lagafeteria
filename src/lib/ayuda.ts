/**
 * Ayuda local de Gafi: textos fijos y destinos que ya existen en el sitio. No
 * es un modelo conectado ni manda nada a ningún proveedor; quien quiera
 * platicar con Gafi (la IA) usa el botón «¿Dudas?».
 *
 * Reglas: dos destinos como máximo por pantalla; solo destinos a los que la
 * persona tiene acceso (se decide en el servidor, antes de mostrarlos).
 */

export type Destino = { texto: string; href: string };

export const MAXIMO_DESTINOS = 2;

/** Deja como máximo dos destinos, sin repetidos y solo rutas internas. */
export function destinosValidos(destinos: (Destino | null | false | undefined)[]): Destino[] {
  const vistos = new Set<string>();
  const lista: Destino[] = [];
  for (const d of destinos) {
    if (!d || !d.href.startsWith("/") || d.href.startsWith("//") || vistos.has(d.href)) continue;
    vistos.add(d.href);
    lista.push(d);
    if (lista.length === MAXIMO_DESTINOS) break;
  }
  return lista;
}

/** El siguiente paso pendiente del resumen de la cuenta, como destino. */
export function siguientePaso(pasos: { hecho: boolean; texto: string; href: string }[]): Destino | null {
  const p = pasos.find((x) => !x.hecho);
  return p ? { texto: p.texto, href: p.href } : null;
}
