import Image from "next/image";
import Link from "next/link";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { Boton, Cierre, Portada, Seccion } from "@/components/ui";
import { faqsFormatos, formatos, pasosFormatos, rutaFormatos } from "@/lib/formatos-gafetes";
import { medidaCorta, rutaGuiaMedidas } from "@/lib/guia-medidas";
import { articulo, comoHacerlo, migas, paginaFaq } from "@/lib/schema";
import { metadatos } from "@/lib/seo";
import { notaIva, pesos, precioMinimo } from "@/lib/precios";
import { site } from "@/lib/site";

const ruta = rutaFormatos;
const rutaMigas = [{ nombre: "Formatos de gafetes gratis", ruta }];
const titulo = "Formatos de gafetes para imprimir gratis, en PDF y Word";
const descripcion = `Descarga gratis formatos de gafetes y credenciales para imprimir: vertical u horizontal con foto y «Hola, soy» para eventos. En PDF llenable y Word editable, tamaño estándar CR80 (${medidaCorta}).`;

export const metadata = metadatos({ titulo, descripcion, ruta });

export default function FormatosDeGafetes() {
  return (
    <>
      <Portada migas={rutaMigas} titulo="Formatos de gafetes para imprimir, gratis">
        <p>
          Descarga el formato, llénalo en tu compu o a mano, imprímelo y recórtalo. Vienen en{" "}
          <strong className="text-tinta">PDF llenable y en Word editable</strong>, en el tamaño estándar de
          los gafetes y credenciales (CR80, {medidaCorta}). Sin registro y sin publicidad en el gafete.
        </p>
      </Portada>

      <Seccion>
        <ul className="grid gap-8 md:grid-cols-3">
          {formatos.map((f) => (
            <li
              key={f.id}
              id={f.id}
              className={`flex scroll-mt-28 flex-col rounded-tarjeta border p-5 ${f.favorito ? "border-rojo" : "border-linea"}`}
            >
              <a href={f.pdf} target="_blank" rel="noopener" className="block overflow-hidden rounded-lg border border-linea bg-white">
                <Image
                  src={f.vista}
                  alt={`Vista previa del formato ${f.nombre}: ${f.porHoja} gafetes en una hoja tamaño carta`}
                  width={900}
                  height={1165}
                  unoptimized
                  className="h-auto w-full"
                />
              </a>
              <h2 className="mt-4 text-xl font-extrabold">
                {f.nombre}
                {f.favorito ? (
                  <span className="ml-2 inline-block rounded-full bg-resaltador px-2 py-0.5 align-middle font-texto text-xs font-semibold">
                    Nuestro favorito
                  </span>
                ) : null}
              </h2>
              <p className="mt-1 text-sm font-medium">
                {f.porHoja} por hoja carta · {f.medida}
              </p>
              <p className="mt-2 text-gris">{f.descripcion}</p>
              <p className="mt-2 text-sm">
                <strong>Ideal para:</strong> <span className="text-gris">{f.idealPara}</span>
              </p>
              <div className="mt-auto flex flex-wrap gap-3 pt-5">
                <a
                  href={f.pdf}
                  download
                  className="inline-flex items-center justify-center rounded-full bg-rojo px-5 py-2.5 font-semibold text-white transition-colors hover:bg-rojo-oscuro"
                >
                  Descargar PDF
                </a>
                <a
                  href={f.docx}
                  download
                  className="inline-flex items-center justify-center rounded-full border border-tinta px-5 py-2.5 font-semibold text-tinta transition-colors hover:bg-papel"
                >
                  Descargar Word
                </a>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-gris">
          El logo de {site.nombre} solo va en la orilla de la hoja, la parte que se recorta. Tu gafete queda
          limpio.
        </p>
      </Seccion>

      <Seccion titulo="Cómo imprimir tus gafetes" fondo id="como-imprimir">
        <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {pasosFormatos.map((p, i) => (
            <li key={p.titulo} className="rounded-tarjeta border border-linea bg-white p-5">
              <p className="font-titulos text-3xl font-extrabold text-rojo">{i + 1}</p>
              <h3 className="mt-2 text-lg font-bold">{p.titulo}</h3>
              <p className="mt-1 text-sm text-gris">{p.texto}</p>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-gris">
          ¿Dudas con el tamaño? Revisa la{" "}
          <Link href={rutaGuiaMedidas} className="font-semibold text-rojo underline underline-offset-4">
            guía de medidas de gafetes
          </Link>
          .
        </p>
      </Seccion>

      <Seccion titulo="¿Los quieres en PVC, como tarjeta de banco?" id="en-pvc">
        <div className="grid items-center gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div className="text-lg text-gris">
            <p>
              El papel sirve para salir del paso. Para el día a día, un gafete de{" "}
              <strong className="text-tinta">PVC rígido</strong> no se dobla, no se moja y se ve profesional:
              a todo color, con tu logo, la foto de cada persona y un código QR para verificar que sigue
              vigente.
            </p>
            <p className="mt-4">
              Subes a tu equipo con Excel, revisas cada gafete en pantalla y te los enviamos a todo México.
              ¿Te conviene más hacerlos tú?{" "}
              <Link href="/calculadora" className="font-semibold text-rojo underline underline-offset-4">
                Haz la cuenta en la calculadora
              </Link>
              .
            </p>
          </div>
          <div className="rounded-tarjeta border border-linea bg-papel p-6">
            <p className="text-base text-tinta">
              Desde <strong className="text-2xl font-extrabold">{pesos(precioMinimo)}</strong> por pieza según la
              cantidad, {notaIva}. El cotizador en línea te da el precio al momento.
            </p>
            <Boton href="/cotizar" className="mt-4">
              Cotiza tus gafetes en PVC
            </Boton>
          </div>
        </div>
      </Seccion>

      <Seccion titulo="Preguntas sobre los formatos de gafetes" fondo>
        <Faq faqs={faqsFormatos} />
      </Seccion>

      <Cierre
        titulo="¿Mejor te los imprimimos?"
        texto="En el cotizador en línea eliges cuántos gafetes y credenciales de PVC necesitas y ves tu total con envío e IVA al momento."
      />

      <JsonLd
        data={[
          articulo({
            titulo,
            descripcion,
            ruta,
            publicado: "2026-12-16",
            actualizado: site.actualizado,
            temas: ["Formato de gafete para imprimir", "Plantilla de gafete en Word"],
          }),
          comoHacerlo(pasosFormatos, "Cómo imprimir gafetes con un formato gratis"),
          paginaFaq(faqsFormatos),
          migas(rutaMigas),
        ]}
      />
    </>
  );
}
