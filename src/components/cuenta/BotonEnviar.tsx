"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

/**
 * Botón de envío que se nota al presionarlo: mientras el servidor responde se
 * desactiva, muestra un giro y cambia su texto (por ejemplo «Cancelando…»).
 */
export function BotonEnviar({
  children,
  enviando = "Un momento…",
  className,
}: {
  children: ReactNode;
  enviando?: string;
  className: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={`${className} inline-flex items-center gap-2 transition active:scale-[0.97] disabled:cursor-wait disabled:opacity-70`}
    >
      {pending ? (
        <span aria-hidden className="inline-block size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />
      ) : null}
      {pending ? enviando : children}
    </button>
  );
}
