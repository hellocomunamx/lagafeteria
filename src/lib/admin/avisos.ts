import { correoActivo, enviarCorreo } from "@/lib/correo";
import { site, urlAbsoluta } from "@/lib/site";
import { escapar } from "@/lib/solicitudes";
import { RUTA_ADMIN } from "./ruta";

/**
 * Correo interno a hola@ cuando un cliente hace algo que hay que atender en el
 * panel (una empresa nueva, una verificación por aprobar). Si falla o no hay
 * correo configurado, no pasa nada: lo del cliente ya quedó guardado.
 */
export async function avisarAdmin(opts: { asunto: string; lineas: string[]; ruta: string; boton: string }) {
  if (!correoActivo()) return;
  const liga = urlAbsoluta(`${RUTA_ADMIN}${opts.ruta}`);
  try {
    await enviarCorreo({
      para: site.correo,
      asunto: opts.asunto,
      texto: [...opts.lineas, "", `${opts.boton}: ${liga}`].join("\n"),
      html: `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1B1F3B;">${opts.lineas
        .map((l) => `<p style="margin:0 0 10px;">${escapar(l)}</p>`)
        .join("")}<p style="margin:16px 0 0;"><a href="${escapar(liga)}">${escapar(opts.boton)}</a></p></div>`,
    });
  } catch {
    // El aviso es una cortesía.
  }
}

const METODOS = { constancia: "constancia de situación fiscal", ine: "INE y prueba del negocio", correo: "correo con el dominio del negocio" } as const;

/** Aviso de que una empresa mandó su verificación y espera aprobación. */
export function avisarVerificacion(empresa: { nombre: string }, metodo: keyof typeof METODOS, quien: string | undefined, negocio?: string | null) {
  return avisarAdmin({
    asunto: `Verificación por aprobar: ${empresa.nombre}`,
    lineas: [
      `${empresa.nombre} mandó su verificación y espera tu aprobación.`,
      `Método: ${METODOS[metodo]}.`,
      ...(negocio && negocio !== empresa.nombre ? [`Negocio: ${negocio}.`] : []),
      ...(quien ? [`La mandó: ${quien}.`] : []),
    ],
    ruta: "",
    boton: "Revisar en el panel",
  });
}
