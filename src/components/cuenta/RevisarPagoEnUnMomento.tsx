"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const CADA_MS = 5000;
const VECES = 6;

/**
 * Vuelve a leer el pedido cada pocos segundos mientras se confirma el pago,
 * para que nadie tenga que recargar (ni pagar otra vez). Se detiene solo
 * después de unas cuantas vueltas.
 */
export function RevisarPagoEnUnMomento() {
  const router = useRouter();
  const [vueltas, setVueltas] = useState(0);

  useEffect(() => {
    if (vueltas >= VECES) return;
    const reloj = setTimeout(() => {
      router.refresh();
      setVueltas((v) => v + 1);
    }, CADA_MS);
    return () => clearTimeout(reloj);
  }, [router, vueltas]);

  return vueltas >= VECES ? (
    <span className="mt-1 block">Está tardando más de lo normal. Vuelve a cargar esta página en unos minutos; no hace falta pagar otra vez.</span>
  ) : null;
}
