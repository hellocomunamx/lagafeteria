"use server";

import { revalidatePath } from "next/cache";
import { RUTA_ADMIN } from "@/lib/admin/ruta";
import { usosCfdi } from "@/lib/cuenta/catalogos";
import { requerirEmpresa } from "@/lib/cuenta/sesion";
import type { Resultado } from "@/lib/cuenta/tipos";
import { correoActivo, enviarCorreo } from "@/lib/correo";
import { EVENTOS_CORRECCION, correccionPendiente, dentroDelPlazo } from "@/lib/facturas";
import type { FacturacionCopiada } from "@/lib/pedidos/reglas";
import { anotar } from "@/lib/pedidos/servidor";
import { site, urlAbsoluta } from "@/lib/site";
import { clienteServicio } from "@/lib/supabase/publico";
import type { Json } from "@/lib/supabase/tipos";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * La empresa pide factura de un pedido ya hecho, o cambia los datos de una que
 * todavía no se emite. El disparador de la base de datos pone al día la factura.
 */
export async function pedirFactura(_previo: Resultado, d: FormData): Promise<Resultado> {
  const { supabase, usuario, empresa, administra } = await requerirEmpresa();
  if (!administra) return { error: "Solo quien es dueño o administrador de la empresa puede pedir la factura." };
  const servicio = clienteServicio();
  if (!servicio) return { error: "No pudimos guardar tu solicitud. Escríbenos y lo resolvemos." };

  const id = String(d.get("id") ?? "");
  const datosId = String(d.get("datos") ?? "");
  const uso = String(d.get("uso_cfdi") ?? "");
  if (!UUID.test(id)) return { error: "No encontramos ese pedido." };
  if (!UUID.test(datosId)) return { error: "Elige a nombre de quién facturamos." };
  if (!usosCfdi.some((u) => u.clave === uso)) return { error: "Elige el uso del CFDI." };

  const [{ data: pedido }, { data: fiscales }, { data: factura }] = await Promise.all([
    servicio.from("pedidos").select("id, folio, empresa_id, estado, facturacion, pagado_en, creado_en").eq("id", id).eq("empresa_id", empresa.id).maybeSingle(),
    supabase.from("datos_fiscales").select("*").eq("id", datosId).eq("empresa_id", empresa.id).maybeSingle(),
    servicio.from("facturas").select("estado").eq("pedido_id", id).maybeSingle(),
  ]);
  if (!pedido) return { error: "No encontramos ese pedido." };
  if (pedido.estado === "cancelado" || pedido.estado === "reembolsado") return { error: "Este pedido se canceló, así que no lleva factura." };
  if (factura && factura.estado !== "por_emitir") return { error: "Esta factura ya se emitió y no se puede cambiar." };
  if (!dentroDelPlazo(pedido)) {
    return {
      error: `La factura se pide ${site.plazoFactura}, y ese mes ya cerró. Si necesitas un cambio, usa «Pedir corrección» y lo revisamos.`,
    };
  }
  if (!fiscales) return { error: "Esos datos de facturación ya no existen. Vuelve a cargar la página." };

  const copia: FacturacionCopiada = {
    rfc: fiscales.rfc,
    razon_social: fiscales.razon_social,
    regimen_fiscal: fiscales.regimen_fiscal,
    cp_fiscal: fiscales.cp_fiscal,
    uso_cfdi: uso,
    correo: fiscales.correo,
  };
  const { error } = await servicio.from("pedidos").update({ facturacion: copia as unknown as Json }).eq("id", id);
  if (error) return { error: "No pudimos guardar tu solicitud. Intenta de nuevo." };
  const cambio = Boolean(pedido.facturacion);
  await anotar(servicio, id, cambio ? "factura_cambiada" : "factura_pedida", { rfc: copia.rfc, uso_cfdi: uso }, usuario.id);

  if (correoActivo()) {
    const liga = urlAbsoluta(`${RUTA_ADMIN}/facturas`);
    const texto = [
      `${empresa.nombre} ${cambio ? "cambió los datos de la factura" : "pidió factura"} del pedido ${pedido.folio}.`,
      `${copia.razon_social} · ${copia.rfc} · uso ${uso}`,
      "",
      `Facturas por emitir: ${liga}`,
    ].join("\n");
    await enviarCorreo({
      para: site.correo,
      asunto: `${cambio ? "Cambio de factura" : "Factura pedida"}: ${pedido.folio}`,
      texto,
      html: texto.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>"),
    }).catch(() => null);
  }

  revalidatePath(`/cuenta/pedidos/${id}`);
  revalidatePath(`${RUTA_ADMIN}/facturas`);
  return { ok: cambio ? "Listo, actualizamos los datos de tu factura." : "Listo. Te mandamos la factura por correo en cuanto la emitamos." };
}

/**
 * Cuando los datos ya están congelados (la factura se emitió o cerró el mes del
 * pago), la empresa pide una corrección. Le llega a LaGafetería para aprobarla
 * o rechazarla en el panel de facturas; mientras tanto no se cambia nada.
 */
export async function pedirCorreccion(_previo: Resultado, d: FormData): Promise<Resultado> {
  const { supabase, usuario, empresa, administra } = await requerirEmpresa();
  if (!administra) return { error: "Solo quien es dueño o administrador de la empresa puede pedir una corrección." };
  const servicio = clienteServicio();
  if (!servicio) return { error: "No pudimos guardar tu solicitud. Escríbenos y lo resolvemos." };

  const id = String(d.get("id") ?? "");
  const datosId = String(d.get("datos") ?? "");
  const uso = String(d.get("uso_cfdi") ?? "");
  const motivo = String(d.get("motivo") ?? "").trim().slice(0, 500);
  if (!UUID.test(id)) return { error: "No encontramos ese pedido." };
  if (!UUID.test(datosId)) return { error: "Elige a nombre de quién facturamos." };
  if (!usosCfdi.some((u) => u.clave === uso)) return { error: "Elige el uso del CFDI." };
  if (motivo.length < 5) return { error: "Cuéntanos qué hay que corregir." };

  const [{ data: pedido }, { data: fiscales }, { data: factura }, { data: eventos }] = await Promise.all([
    servicio.from("pedidos").select("id, folio, estado, facturacion, pagado_en, creado_en").eq("id", id).eq("empresa_id", empresa.id).maybeSingle(),
    supabase.from("datos_fiscales").select("*").eq("id", datosId).eq("empresa_id", empresa.id).maybeSingle(),
    servicio.from("facturas").select("estado, folio_fiscal").eq("pedido_id", id).maybeSingle(),
    servicio.from("pedido_eventos").select("tipo, detalle, creado_en").eq("pedido_id", id).in("tipo", EVENTOS_CORRECCION).order("creado_en"),
  ]);
  if (!pedido) return { error: "No encontramos ese pedido." };
  if (pedido.estado === "cancelado" || pedido.estado === "reembolsado") return { error: "Este pedido se canceló, así que no lleva factura." };
  if (factura?.estado === "cancelada") return { error: `La factura de este pedido se canceló. Escríbenos a ${site.correo}.` };
  const emitida = factura?.estado === "emitida";
  if (!emitida && dentroDelPlazo(pedido)) return { error: "Todavía puedes cambiar los datos tú mismo. Recarga la página." };
  if (correccionPendiente(eventos ?? [])) return { error: "Ya nos pediste una corrección de este pedido. Te avisamos en cuanto la revisemos." };
  if (!fiscales) return { error: "Esos datos de facturación ya no existen. Vuelve a cargar la página." };

  const nuevos: FacturacionCopiada = {
    rfc: fiscales.rfc,
    razon_social: fiscales.razon_social,
    regimen_fiscal: fiscales.regimen_fiscal,
    cp_fiscal: fiscales.cp_fiscal,
    uso_cfdi: uso,
    correo: fiscales.correo,
  };
  const anteriores = (pedido.facturacion as FacturacionCopiada | null) ?? null;
  await anotar(
    servicio,
    id,
    "correccion_pedida",
    {
      datos: nuevos as unknown as Json,
      anteriores: anteriores as unknown as Json,
      motivo,
      emitida,
      folio_fiscal: factura?.folio_fiscal ?? null,
    },
    usuario.id,
  );

  if (correoActivo()) {
    const liga = urlAbsoluta(`${RUTA_ADMIN}/facturas?ver=correcciones`);
    const texto = [
      `${empresa.nombre} pidió corregir la factura del pedido ${pedido.folio}${emitida ? " (ya estaba emitida)" : ""}.`,
      `Motivo: ${motivo}`,
      anteriores ? `Antes: ${anteriores.razon_social} · ${anteriores.rfc} · uso ${anteriores.uso_cfdi}` : "Antes no había pedido factura.",
      `Ahora: ${nuevos.razon_social} · ${nuevos.rfc} · uso ${uso}`,
      "",
      `Aprobar o rechazar: ${liga}`,
    ].join("\n");
    await enviarCorreo({
      para: site.correo,
      asunto: `Corrección de factura: ${pedido.folio}`,
      texto,
      html: texto.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>"),
    }).catch(() => null);
  }

  revalidatePath(`/cuenta/pedidos/${id}`);
  revalidatePath(`${RUTA_ADMIN}/facturas`);
  return { ok: "Listo, recibimos tu solicitud. Te avisamos por correo cuando la revisemos." };
}
