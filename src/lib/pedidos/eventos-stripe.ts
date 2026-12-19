import type { Servicio } from "./servidor";

/**
 * Cada aviso de Stripe se procesa una sola vez, aunque llegue repetido o dos
 * copias lleguen al mismo tiempo. El aviso se aparta ANTES de procesarlo (la
 * llave primaria de `stripe_eventos` decide quién se lo queda) y al final se
 * marca como listo. Si el proceso falla o se interrumpe, queda como
 * «fallido» o «procesando» y se vuelve a tomar en el siguiente reintento de
 * Stripe; mientras tanto aparece en el panel para conciliarlo a mano.
 */

/** Tiempo que se respeta a otra copia que está procesando el mismo aviso. */
export const VENTANA_PROCESO_MS = 2 * 60_000;

export type Reclamo =
  | { tipo: "nuevo"; intentos: 1 }
  | { tipo: "reintento"; intentos: number }
  /** Ya se procesó completo: no se vuelve a tocar. */
  | { tipo: "repetido" }
  /** Otra copia lo está procesando ahora mismo: Stripe lo reintenta después. */
  | { tipo: "en_curso" }
  /** La base aún no tiene las columnas nuevas: se usa el registro anterior (se anota al final). */
  | { tipo: "legado" };

// Códigos de Postgres y PostgREST cuando falta una columna en la tabla.
const SIN_COLUMNA = new Set(["42703", "PGRST204"]);

export async function reclamarEvento(servicio: Servicio, id: string, tipo: string, ahora = new Date()): Promise<Reclamo> {
  const { error } = await servicio.from("stripe_eventos").insert({ id, tipo, estado: "procesando", actualizado_en: ahora.toISOString() });
  if (!error) return { tipo: "nuevo", intentos: 1 };

  if (SIN_COLUMNA.has(error.code ?? "")) {
    const { data: visto } = await servicio.from("stripe_eventos").select("id").eq("id", id).maybeSingle();
    return visto ? { tipo: "repetido" } : { tipo: "legado" };
  }
  // Cualquier error que no sea «ya existe» se reintenta: Stripe lo vuelve a mandar.
  if (error.code !== "23505") throw new Error(error.message);

  const { data: fila, error: errorLectura } = await servicio
    .from("stripe_eventos")
    .select("estado, intentos, actualizado_en")
    .eq("id", id)
    .maybeSingle();
  if (errorLectura) throw new Error(errorLectura.message);
  if (!fila) return { tipo: "en_curso" };
  if (fila.estado === "listo") return { tipo: "repetido" };
  if (fila.estado === "procesando" && ahora.getTime() - new Date(fila.actualizado_en).getTime() < VENTANA_PROCESO_MS) {
    return { tipo: "en_curso" };
  }

  // Se vuelve a tomar solo si nadie más lo tomó desde que se leyó (el número de intentos es el candado).
  const intentos = fila.intentos + 1;
  const { data: tomado, error: errorToma } = await servicio
    .from("stripe_eventos")
    .update({ estado: "procesando", intentos, actualizado_en: ahora.toISOString(), error: null })
    .eq("id", id)
    .eq("intentos", fila.intentos)
    .neq("estado", "listo")
    .select("id");
  if (errorToma) throw new Error(errorToma.message);
  return tomado?.length ? { tipo: "reintento", intentos } : { tipo: "en_curso" };
}

/** El aviso quedó procesado completo. */
export async function cerrarEvento(servicio: Servicio, id: string, tipo: string, reclamo: Reclamo, resultado: string) {
  if (reclamo.tipo === "legado") {
    await servicio.from("stripe_eventos").insert({ id, tipo });
    return;
  }
  const { error } = await servicio
    .from("stripe_eventos")
    .update({ estado: "listo", resultado: limpiar(resultado), actualizado_en: new Date().toISOString(), error: null })
    .eq("id", id);
  // Si no se pudo marcar, el siguiente reintento lo procesa otra vez; todo lo que hace es idempotente.
  if (error) console.error(`No se pudo cerrar el aviso ${id}:`, error.message);
}

/** El aviso falló: queda para el siguiente reintento de Stripe y a la vista en el panel. */
export async function fallarEvento(servicio: Servicio, id: string, reclamo: Reclamo, causa: unknown) {
  if (reclamo.tipo === "legado") return;
  await servicio
    .from("stripe_eventos")
    .update({ estado: "fallido", error: limpiar(causa instanceof Error ? causa.message : String(causa)), actualizado_en: new Date().toISOString() })
    .eq("id", id);
}

/**
 * Solo el texto técnico del error, corto y sin correos: el panel lo muestra y
 * la bitácora no debe guardar datos personales.
 */
export function limpiar(texto: string): string {
  return texto.replace(/[^\s@]+@[^\s@]+/g, "[correo]").replace(/\s+/g, " ").trim().slice(0, 200);
}

/** Avisos sin terminar: fallaron o se quedaron a medias más tiempo del normal. Para el panel. */
export async function avisosPorConciliar(servicio: Servicio, ahora = new Date()) {
  const limite = new Date(ahora.getTime() - VENTANA_PROCESO_MS).toISOString();
  const { data, error } = await servicio
    .from("stripe_eventos")
    .select("id, tipo, estado, intentos, error, recibido_en, actualizado_en")
    .or(`estado.eq.fallido,and(estado.eq.procesando,actualizado_en.lt.${limite})`)
    .order("recibido_en", { ascending: false })
    .limit(50);
  // Sin las columnas nuevas no hay nada que mostrar.
  return error ? [] : (data ?? []);
}
