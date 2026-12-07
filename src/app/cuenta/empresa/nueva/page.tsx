import type { Metadata } from "next";
import { Bloque, Entrada } from "@/components/cuenta/Entrada";
import { Formulario } from "@/components/cuenta/Formulario";
import { GiroChips } from "@/components/cuenta/GiroChips";
import { opcionesGiro } from "@/lib/giros";
import { destinoSeguro } from "@/lib/cuenta/siguiente";
import { crearEmpresa } from "../../acciones";

export const metadata: Metadata = { title: "Nueva empresa" };

export default async function NuevaEmpresa({ searchParams }: { searchParams: Promise<{ siguiente?: string }> }) {
  const siguiente = destinoSeguro((await searchParams).siguiente);
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-3xl font-extrabold">Cuéntanos de tu empresa</h1>
      <p className="mt-2 text-gris">
        Con esto creamos tu plataforma. Después podrás invitar a tu equipo de Recursos Humanos.
      </p>
      <Bloque className="mt-6">
        <Formulario accion={crearEmpresa} boton="Crear mi plataforma" className="space-y-5">
          {siguiente ? <input type="hidden" name="siguiente" value={siguiente} /> : null}
          <Entrada
            etiqueta="Nombre de tu empresa"
            name="nombre"
            required
            maxLength={120}
            autoFocus
            ayuda="¿No son para una empresa? Escribe un nombre que te ayude a reconocerlos, como «Boda de Ana y Luis» o «Gafetes genéricos». En el siguiente paso eliges «No son para una empresa» y pides al instante."
          />
          <GiroChips opciones={opcionesGiro} opcional />
        </Formulario>
      </Bloque>
    </div>
  );
}
