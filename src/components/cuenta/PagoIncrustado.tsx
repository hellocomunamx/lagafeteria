"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/**
 * Formulario de pago de Stripe montado dentro de LaGafetería (Checkout en modo
 * `embedded_page`). Carga Stripe.js de js.stripe.com, como pide Stripe; la
 * tarjeta nunca pasa por nuestro servidor.
 */

const SCRIPT = "https://js.stripe.com/endive/stripe.js";

type PaginaPago = { mount: (donde: HTMLElement) => void; destroy: () => void };
type StripeJs = { createEmbeddedCheckoutPage: (opciones: { clientSecret: string }) => Promise<PaginaPago> };
type ConStripe = Window & { Stripe?: (llave: string) => StripeJs };

let cargando: Promise<void> | null = null;
function cargarStripe(): Promise<void> {
  if ((window as ConStripe).Stripe) return Promise.resolve();
  cargando ??= new Promise<void>((listo, falla) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => listo();
    script.onerror = () => {
      cargando = null;
      falla(new Error("No cargó Stripe.js"));
    };
    document.head.appendChild(script);
  });
  return cargando;
}

export function PagoIncrustado({ llave, secreto }: { llave: string; secreto: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const [estado, setEstado] = useState<"cargando" | "listo" | "error">("cargando");

  useEffect(() => {
    let pagina: PaginaPago | null = null;
    let vivo = true;
    cargarStripe()
      .then(async () => {
        const Stripe = (window as ConStripe).Stripe;
        if (!Stripe) throw new Error("Sin Stripe.js");
        const creada = await Stripe(llave).createEmbeddedCheckoutPage({ clientSecret: secreto });
        if (!vivo || !caja.current) {
          creada.destroy();
          return;
        }
        pagina = creada;
        creada.mount(caja.current);
        setEstado("listo");
      })
      .catch(() => {
        if (vivo) setEstado("error");
      });
    return () => {
      vivo = false;
      pagina?.destroy();
    };
  }, [llave, secreto]);

  return (
    <div className="rounded-tarjeta border border-linea bg-white p-2 sm:p-4">
      {estado === "cargando" ? <p className="p-4 text-sm text-gris">Cargando el formulario de pago…</p> : null}
      {estado === "error" ? (
        <p role="alert" className="p-4 text-sm">
          <strong>No pudimos cargar el formulario de pago.</strong> Revisa tu conexión y vuelve a cargar la página. Si sigue fallando, escríbenos desde{" "}
          <Link href="/contacto" className="font-semibold underline underline-offset-4">contacto</Link>.
        </p>
      ) : null}
      <div ref={caja} />
    </div>
  );
}
