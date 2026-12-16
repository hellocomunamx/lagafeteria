/**
 * Formatos de gafete gratis para descargar (/formatos-de-gafetes).
 * Los archivos están en public/formatos/ y se generan con
 * `python3 scripts/formatos/generar.py`. Regla de marca: el gafete va limpio;
 * el logo de LaGafetería solo va en la orilla de la hoja, que se recorta.
 */
import type { Faq } from "./faqs";
import { cr80, medidaCorta, orientaciones } from "./guia-medidas";
import { site } from "./site";

export const rutaFormatos = "/formatos-de-gafetes";

export type Formato = {
  id: string;
  nombre: string;
  descripcion: string;
  idealPara: string;
  porHoja: number;
  medida: string;
  pdf: string;
  docx: string;
  vista: string;
  favorito?: boolean;
};

const archivo = (id: string, ext: string) => `/formatos/formato-${id}.${ext}`;

export const formatos: Formato[] = [
  {
    id: "gafete-vertical",
    nombre: "Gafete vertical con foto",
    descripcion: "Espacio para el nombre de tu empresa o tu logo, foto, nombre, puesto, número de empleado y vigencia.",
    idealPara: "Empleados que lo traen colgado de un cordón o un yoyo.",
    porHoja: 9,
    medida: orientaciones[0].medida,
    pdf: archivo("gafete-vertical", "pdf"),
    docx: archivo("gafete-vertical", "docx"),
    vista: archivo("gafete-vertical", "png"),
    favorito: true,
  },
  {
    id: "gafete-horizontal",
    nombre: "Gafete horizontal con foto",
    descripcion: "Los mismos datos, con la foto a un lado y los datos al otro.",
    idealPara: "Gafetes con broche o de clip, y credenciales que se guardan en la cartera.",
    porHoja: 8,
    medida: orientaciones[1].medida,
    pdf: archivo("gafete-horizontal", "pdf"),
    docx: archivo("gafete-horizontal", "docx"),
    vista: archivo("gafete-horizontal", "png"),
  },
  {
    id: "gafete-hola-soy",
    nombre: "Gafete «Hola, soy» para eventos",
    descripcion: "El clásico gafete de nombre, con el nombre en grande y abajo la empresa o el evento.",
    idealPara: "Eventos, congresos, cursos, juntas y el primer día de trabajo.",
    porHoja: 8,
    medida: orientaciones[1].medida,
    pdf: archivo("gafete-hola-soy", "pdf"),
    docx: archivo("gafete-hola-soy", "docx"),
    vista: archivo("gafete-hola-soy", "png"),
  },
];

/** Cómo usarlos: alimenta la página y el schema HowTo. */
export const pasosFormatos = [
  {
    titulo: "Descarga el formato",
    texto: "Elige vertical, horizontal o «Hola, soy». El PDF se llena en pantalla; el Word se edita completo: colores, textos y logo.",
  },
  {
    titulo: "Llénalo",
    texto: "En el PDF escribe sobre cada gafete con Adobe Acrobat Reader o el visor de tu navegador. En Word cambia los textos y, para la foto, haz clic derecho sobre el recuadro y elige «Cambiar imagen». También puedes imprimirlo en blanco y llenarlo a mano.",
  },
  {
    titulo: "Imprímelo al 100 %",
    texto: "Elige «Tamaño real» o escala al 100 %, nunca «Ajustar a la página», para que cada gafete mida exactamente lo del estándar CR80. Usa cartulina, opalina u hoja adhesiva.",
  },
  {
    titulo: "Recorta por la línea punteada",
    texto: "Las marcas en la orilla te dicen dónde cortar. Con guillotina o cúter y regla queda más derecho que con tijeras.",
  },
  {
    titulo: "Protégelo",
    texto: "Enmícalo o mételo en un portagafete de plástico para que aguante el uso diario.",
  },
];

export const faqsFormatos: Faq[] = [
  {
    pregunta: "¿Los formatos de gafete son gratis?",
    respuesta: "Sí, son gratis y no piden registro ni correo. Puedes usarlos para tu empresa, tu escuela o tu evento todas las veces que quieras.",
  },
  {
    pregunta: "¿Qué medida tienen los gafetes del formato?",
    respuesta: `El tamaño estándar CR80: ${medidaCorta}, el mismo de una tarjeta bancaria. Así caben en cualquier portagafete, cordón o yoyo.`,
  },
  {
    pregunta: "¿Llevan publicidad?",
    respuesta: `No en el gafete. El logo de ${site.nombre} solo está en la orilla de la hoja, la parte que se recorta y se tira.`,
  },
  {
    pregunta: "¿Cómo pongo la foto en el formato de Word?",
    respuesta: "Haz clic derecho sobre el recuadro de la foto y elige «Cambiar imagen». La foto nueva toma el mismo tamaño. En el PDF, imprime y pega la foto encima del recuadro.",
  },
  {
    pregunta: "¿Puedo abrirlos en Google Docs o en Canva?",
    respuesta: "El Word se abre en Google Docs y en LibreOffice, aunque cada programa puede mover un poco las medidas; antes de imprimir todos, imprime uno de prueba. Para la medida exacta, usa el PDF o Microsoft Word.",
  },
  {
    pregunta: "¿En qué papel imprimo los gafetes?",
    respuesta: "En cartulina u opalina de 200 a 250 g para que no se doblen, o en hoja adhesiva para pegarlos sobre una tarjeta. Si los quieres rígidos como una tarjeta de banco, necesitas PVC: eso ya es con una impresora de credenciales.",
  },
  {
    pregunta: "¿Y si prefiero que me los impriman en PVC?",
    respuesta: `En ${site.nombre} los imprimimos en PVC rígido de ${cr80.grosorMm} mm, a todo color, con tu logo y la foto de cada persona, y te los enviamos a todo México. En el cotizador en línea ves el precio con envío e IVA al momento.`,
  },
];

/** Texto para llms-full.txt y el asistente. */
export function formatosTexto(urlPagina: string): string {
  return `Formatos de gafete gratis para imprimir, en PDF llenable y en Word editable, sin registro: ${urlPagina}

${formatos.map((f) => `- ${f.nombre}: ${f.porHoja} por hoja tamaño carta, CR80 (${f.medida}). ${f.descripcion} Ideal para: ${f.idealPara.charAt(0).toLowerCase()}${f.idealPara.slice(1)}`).join("\n")}
- Se imprimen al 100 % («tamaño real») y se recortan por la línea punteada. El logo de ${site.nombre} solo va en la orilla de la hoja, que se recorta.`;
}
