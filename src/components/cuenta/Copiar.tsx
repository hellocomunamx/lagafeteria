"use client";

import { useState } from "react";

/** Un dato con botón para copiarlo (CLABE, referencia, número de ficha). */
export function DatoCopiable({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
      <dt className="text-gris">{etiqueta}</dt>
      <dd className="flex items-center gap-3">
        <span className="font-mono text-base font-semibold tracking-wide">{valor}</span>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(valor);
              setCopiado(true);
              setTimeout(() => setCopiado(false), 2000);
            } catch {
              // Sin permiso para copiar: el dato sigue a la vista.
            }
          }}
          className="rounded-full border border-linea px-3 py-0.5 text-xs font-semibold transition hover:border-tinta active:scale-95"
          aria-label={`Copiar ${etiqueta.toLowerCase()}`}
        >
          {copiado ? "¡Copiado!" : "Copiar"}
        </button>
      </dd>
    </div>
  );
}
