import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PagoIncrustado } from "@/components/cuenta/PagoIncrustado";
import { requerirEmpresa } from "@/lib/cuenta/sesion";
import { pago } from "@/lib/pedidos/reglas";
import { CobroYaCompletado, prepararPagoIncrustado } from "@/lib/pedidos/servidor";
import { pesos } from "@/lib/precios";
import { llavePublicaStripe, stripeActivo } from "@/lib/stripe";
import { clienteServicio } from "@/lib/supabase/publico";

export const metadata: Metadata = { title: "Pagar", robots: { index: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Pago dentro de LaGafetería: el formulario de Stripe se muestra aquí mismo. */
export default async function Pagar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { usuario, empresa, administra } = await requerirEmpresa();
  const servicio = clienteServicio();
  const llave = llavePublicaStripe();
  const detalle = `/cuenta/pedidos/${id}`;
  if (!administra || !servicio || !stripeActivo() || !llave) redirect(`${detalle}?pago=error`);

  const { data: pedido } = await servicio.from("pedidos").select("*").eq("id", id).eq("empresa_id", empresa.id).maybeSingle();
  if (!pedido) notFound();
  if (pedido.estado !== "por_pagar") redirect(detalle);

  let secreto: string;
  try {
    secreto = await prepararPagoIncrustado(servicio, pedido, empresa, usuario.email ?? null);
  } catch (e) {
    // Ya pagó y el aviso de Stripe viene en camino: no se abre otro cobro.
    redirect(`${detalle}?pago=${e instanceof CobroYaCompletado ? "listo" : "error"}`);
  }
  const prepago = pedido.tipo === "prepago";

  return (
    <div className="space-y-6">
      <p className="text-sm">
        <Link href="/cuenta/pedidos" className="underline">Pedidos</Link> /{" "}
        <Link href={detalle} className="underline">{pedido.folio}</Link> / Pagar
      </p>
      <div>
        <h1 className="text-3xl font-extrabold">
          Pagar {pesos(Number(pedido.total))}
        </h1>
        <p className="mt-2 text-sm text-gris">
          {prepago ? "Gafetes por diseñar" : "Pedido"} {pedido.folio}.{" "}
          {pedido.solo_transferencia
            ? "Por su tamaño se paga por transferencia (SPEI)."
            : `Con tarjeta, en efectivo en OXXO o por transferencia (SPEI). Con tarjeta tienes ${pago.minutosDeGracia} minutos para cancelar sin costo.`}
        </p>
      </div>
      <PagoIncrustado llave={llave} secreto={secreto} />
      <p className="text-sm">
        <Link href={detalle} className="font-semibold text-rojo underline underline-offset-4">
          Regresar sin pagar
        </Link>
      </p>
    </div>
  );
}
