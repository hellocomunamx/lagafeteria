"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { declararGenerico } from "@/app/cuenta/verificacion/acciones";
import { claseBoton } from "@/components/cuenta/Formulario";
import { USOS_GENERICOS, type UsoGenerico } from "@/lib/cuenta/constancia";
import { cartaGenerica } from "@/lib/site";

/** Para quien no pide gafetes de una empresa: elige el uso y declara que no llevan ninguna marca. */
export function DeclararGenerico() {
  const router = useRouter();
  const [uso, setUso] = useState<UsoGenerico | "">("");
  const [aceptada, setAceptada] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  async function enviar() {
    setError("");
    if (!uso) return setError("Elige para qué son tus gafetes.");
    if (!aceptada) return setError(`Para continuar, marca la casilla «${cartaGenerica.casilla}»`);
    setEnviando(true);
    const resultado = await declararGenerico({ uso, sinMarca: true, carta: true });
    if (resultado.error) {
      setError(resultado.error);
      setEnviando(false);
      return;
    }
    router.push("/cuenta/verificacion");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <fieldset disabled={enviando}>
        <legend className="font-semibold">¿Para qué son tus gafetes?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(Object.entries(USOS_GENERICOS) as [UsoGenerico, string][]).map(([clave, nombre]) => (
            <button
              key={clave}
              type="button"
              aria-pressed={uso === clave}
              onClick={() => setUso(uso === clave ? "" : clave)}
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                uso === clave ? "border-tinta bg-tinta text-white" : "border-linea bg-white hover:border-tinta"
              }`}
            >
              {nombre}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="rounded-tarjeta-chica border border-linea bg-papel/60 p-4" disabled={enviando}>
        <legend className="px-1 font-titulos text-lg font-extrabold">{cartaGenerica.titulo}</legend>
        <ul className="list-disc space-y-1.5 pl-5 text-sm">
          {cartaGenerica.puntos.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <label className="mt-3 flex items-start gap-2 text-sm font-semibold">
          <input type="checkbox" checked={aceptada} onChange={(e) => setAceptada(e.target.checked)} className="mt-0.5 size-4 accent-rojo" />
          <span>{cartaGenerica.casilla}</span>
        </label>
      </fieldset>

      <p className="text-sm text-gris">
        ¿Tus gafetes sí llevan el nombre o el logo de tu negocio, tu escuela o tu evento de empresa? Elige mejor una de las
        otras opciones: así no detenemos tu pedido.
      </p>

      {error ? <p role="alert" className="rounded-tarjeta-chica bg-rojo/10 p-3 text-sm font-medium text-rojo-oscuro">{error}</p> : null}
      <button type="button" onClick={enviar} disabled={enviando} className={claseBoton}>
        {enviando ? "Guardando…" : "Listo, quiero pedir"}
      </button>
    </div>
  );
}
