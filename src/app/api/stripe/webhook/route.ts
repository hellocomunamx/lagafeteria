import { type AvisoStripe, procesarAviso } from "@/lib/pedidos/avisos";
import { cerrarEvento, fallarEvento, type Reclamo, reclamarEvento } from "@/lib/pedidos/eventos-stripe";
import { cobrarAutorizados } from "@/lib/pedidos/servidor";
import { firmaValida } from "@/lib/stripe";
import { clienteServicio } from "@/lib/supabase/publico";

export const dynamic = "force-dynamic";

const responder = (estado: number, cuerpo: Record<string, unknown>) => Response.json(cuerpo, { status: estado });

/**
 * Avisos de Stripe: aquí se confirma que un pedido se pagó. Solo se atienden
 * los que traen la firma de Stripe; cada aviso se procesa una sola vez
 * (ver `eventos-stripe.ts`).
 */
export async function POST(solicitud: Request) {
  const secreto = process.env.STRIPE_WEBHOOK_SECRET;
  const servicio = clienteServicio();
  if (!secreto || !servicio) return responder(503, { error: "sin_configurar" });

  // La firma se calcula sobre el cuerpo tal como llegó, sin volver a darle formato.
  const cuerpo = await solicitud.text();
  if (!(await firmaValida(cuerpo, solicitud.headers.get("stripe-signature"), secreto))) {
    return responder(400, { error: "firma_invalida" });
  }

  let aviso: AvisoStripe;
  try {
    aviso = JSON.parse(cuerpo);
  } catch {
    return responder(400, { error: "cuerpo_invalido" });
  }
  if (typeof aviso?.id !== "string" || typeof aviso.type !== "string" || typeof aviso.data?.object !== "object") {
    return responder(400, { error: "cuerpo_invalido" });
  }

  // El aviso se aparta antes de procesarlo: dos copias simultáneas no pueden
  // procesarse las dos, y uno interrumpido se vuelve a tomar en el reintento.
  let reclamo: Reclamo;
  try {
    reclamo = await reclamarEvento(servicio, aviso.id, aviso.type);
  } catch {
    return responder(500, { error: "reintentar" });
  }
  if (reclamo.tipo === "repetido") return responder(200, { resultado: "repetido" });
  // Otra copia lo está procesando: con un código distinto de 2xx, Stripe lo reintenta más tarde.
  if (reclamo.tipo === "en_curso") return responder(409, { error: "en_curso" });

  try {
    const resultado = await procesarAviso(servicio, aviso);
    await cerrarEvento(servicio, aviso.id, aviso.type, reclamo, resultado);
    // De paso, se cobran los pedidos a los que ya se les acabaron los minutos de gracia.
    await cobrarAutorizados(servicio).catch(() => null);
    return responder(200, { resultado });
  } catch (e) {
    await fallarEvento(servicio, aviso.id, reclamo, e).catch(() => null);
    return responder(500, { error: "reintentar" });
  }
}
