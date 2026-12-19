"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Destino } from "@/lib/ayuda";
import { Personaje } from "./Personaje";

const PREFIJO = "lg-ayuda:";

/** Huella corta de la sesión, para no mezclar el estado de dos cuentas en el mismo navegador. */
function huella(texto: string) {
  let h = 5381;
  for (let i = 0; i < texto.length; i++) h = ((h << 5) + h + texto.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/**
 * Tarjeta de Gafi dentro de la página (nunca flotante ni encima de un
 * formulario, un cobro o un error). Se puede minimizar; lo minimizado se
 * recuerda solo en esta pestaña y solo para la sesión actual: al cambiar de
 * cuenta se limpia.
 */
export function Ayudante({
  clave,
  sesion,
  titulo,
  texto,
  destinos,
  variante = "saluda",
}: {
  /** Qué pantalla es, para recordar si se minimizó. */
  clave: string;
  /** Algo que distinga la sesión (por ejemplo, el id del usuario); no se guarda tal cual. */
  sesion: string;
  titulo: string;
  texto: string;
  /** Ya filtrados en el servidor con `destinosValidos`. */
  destinos: Destino[];
  variante?: "saluda" | "celebra";
}) {
  const marca = `${PREFIJO}${huella(sesion)}:${clave}`;
  const [minimizado, setMinimizado] = useState(false);
  // Al minimizar o abrir con el teclado, el foco pasa al botón que queda, para no perderse.
  const enfocar = useRef(false);
  const boton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!enfocar.current) return;
    enfocar.current = false;
    boton.current?.focus();
  }, [minimizado]);

  useEffect(() => {
    try {
      // Lo que dejó otra sesión en esta pestaña se borra.
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const k = sessionStorage.key(i);
        if (k?.startsWith(PREFIJO) && !k.startsWith(`${PREFIJO}${huella(sesion)}:`)) sessionStorage.removeItem(k);
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect -- se lee del navegador al montar
      setMinimizado(sessionStorage.getItem(marca) === "1");
    } catch {
      // Sin almacenamiento (modo privado estricto): se queda abierto.
    }
  }, [marca, sesion]);

  function cambiar(valor: boolean) {
    enfocar.current = true;
    setMinimizado(valor);
    try {
      if (valor) sessionStorage.setItem(marca, "1");
      else sessionStorage.removeItem(marca);
    } catch {}
  }

  if (minimizado) {
    return (
      <button
        ref={boton}
        type="button"
        aria-expanded={false}
        onClick={() => cambiar(false)}
        className="inline-flex items-center gap-2 rounded-full border border-linea bg-white py-1 pl-1 pr-3.5 text-sm font-semibold hover:border-tinta"
      >
        <Personaje variante={variante} className="size-7" />
        Mostrar ayuda de Gafi
      </button>
    );
  }

  return (
    <section aria-label={`Gafi: ${titulo}`} className="flex items-start gap-4 rounded-tarjeta border border-linea bg-white p-4 sm:p-5">
      <Personaje variante={variante} className="w-16 shrink-0 sm:w-20" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-titulos text-lg font-extrabold">{titulo}</h2>
          <button ref={boton} type="button" aria-expanded onClick={() => cambiar(true)} className="shrink-0 text-sm text-gris underline underline-offset-4 hover:text-tinta">
            Minimizar
          </button>
        </div>
        <p className="mt-1 text-sm text-gris">{texto}</p>
        {destinos.length ? (
          <p className="mt-3 flex flex-wrap gap-2">
            {destinos.map((d, i) => (
              <Link
                key={d.href}
                href={d.href}
                className={`rounded-full px-4 py-2 text-sm font-semibold ${
                  i === 0 ? "bg-tinta text-white hover:bg-tinta/90" : "border border-tinta hover:bg-papel"
                }`}
              >
                {d.texto}
              </Link>
            ))}
          </p>
        ) : null}
      </div>
    </section>
  );
}
