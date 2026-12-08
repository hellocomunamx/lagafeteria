import { escapar } from "@/lib/solicitudes";
import { site, urlAbsoluta } from "@/lib/site";

const ROJO = "#E63B2E";
const TINTA = "#1B1F3B";
const PAPEL = "#EEF0F5";
const GRIS = "#5C6178";
const RESALTADOR = "#FFD23F";

/**
 * Correo «Tu cuenta está lista»: sale al elegir «No son para una empresa».
 * Mismo formato que los correos del estado del pedido.
 */
export function correoCuentaLista(nombre: string) {
  const asunto = "Tu cuenta está lista";
  const etiqueta = "Hola, soy tu cuenta";
  const titulo = "¡Tu cuenta está lista para pedir!";
  const parrafos = [
    `Ya puedes hacer tu pedido de gafetes y credenciales sin marca para «${nombre}». Si aún no tienes tu diseño o tu lista de personas, empieza por ahí: todo se arma en tu plataforma.`,
    "Antes de imprimir revisamos cada diseño. Si alguno lleva el nombre, el logo o los datos de una empresa o marca, te escribimos para corregirlo o cancelarlo.",
  ];
  const boton = { texto: "Hacer mi pedido", liga: urlAbsoluta("/cuenta/pedidos/nuevo") };

  const html = `<!doctype html><html lang="es"><body style="margin:0;background:${PAPEL};font-family:Arial,Helvetica,sans-serif;color:${TINTA};">
<div style="max-width:520px;margin:0 auto;padding:24px;">
<div style="background:#fff;border-radius:14px;overflow:hidden;">
<div style="background:${ROJO};color:#fff;padding:20px 24px;">
<p style="margin:0;font-size:20px;font-weight:bold;">${escapar(site.nombre)}</p>
<p style="margin:6px 0 0;"><span style="display:inline-block;background:${RESALTADOR};color:${TINTA};font-size:13px;font-weight:bold;padding:3px 10px;border-radius:999px;">${escapar(etiqueta)}</span></p>
</div>
<div style="padding:24px;">
<p style="margin:0 0 16px;font-size:20px;font-weight:bold;line-height:1.3;">${escapar(titulo)}</p>
${parrafos.map((x) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;">${escapar(x)}</p>`).join("\n")}
<p style="margin:20px 0 16px;"><a href="${escapar(boton.liga)}" style="display:inline-block;background:${ROJO};color:#fff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px;font-size:15px;">${escapar(boton.texto)}</a></p>
<p style="margin:0;font-size:13px;line-height:1.5;color:${GRIS};">Si el botón no abre, copia esta liga en tu navegador:<br><span style="word-break:break-all;">${escapar(boton.liga)}</span></p>
<p style="margin:20px 0 0;font-size:15px;line-height:1.55;">Con cariño,<br>el equipo de ${escapar(site.nombre)}</p>
</div></div>
</div></body></html>`;

  const texto = [etiqueta, "", titulo, "", ...parrafos.flatMap((x) => [x, ""]), `${boton.texto}: ${boton.liga}`, "", `Con cariño,\nel equipo de ${site.nombre}`].join("\n");
  return { asunto, html, texto };
}
