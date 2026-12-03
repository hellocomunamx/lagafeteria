import { after } from "next/server";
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
  // Sale después de responder (en Cloudflare, con waitUntil): quien entra, compra
  // o diseña no espera al correo, ni se queda colgado si el correo tarda.
  after(async () => {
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
  });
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

/** Aviso de algo que hizo un cliente, con liga a su ficha en el panel. */
export function avisarActividad(empresa: { id: string; nombre: string }, asunto: string, lineas: string[]) {
  return avisarAdmin({ asunto: `${asunto}: ${empresa.nombre}`, lineas, ruta: `/clientes/${empresa.id}`, boton: "Ver la empresa" });
}

/**
 * Aviso de cuenta nueva, al entrar por primera vez (liga, código o Google).
 * Se reconoce porque el correo se acaba de confirmar en una cuenta recién creada.
 */
export async function avisarSiEsCuentaNueva(usuario: { email?: string; created_at?: string; email_confirmed_at?: string | null } | null | undefined) {
  if (!usuario?.email || !usuario.created_at) return;
  const ahora = Date.now();
  const creada = Date.parse(usuario.created_at);
  const confirmada = usuario.email_confirmed_at ? Date.parse(usuario.email_confirmed_at) : creada;
  if (ahora - creada > 24 * 3600_000 || ahora - confirmada > 5 * 60_000) return;
  await avisarAdmin({
    asunto: `Cuenta nueva: ${usuario.email}`,
    lineas: [`${usuario.email} acaba de crear su cuenta en ${site.nombre}.`, "Si viene por invitación, ya pertenece a una empresa; si no, el siguiente paso es registrar la suya."],
    ruta: "/clientes",
    boton: "Ver clientes",
  });
}
