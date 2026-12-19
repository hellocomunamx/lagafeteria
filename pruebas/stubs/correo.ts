// Correo de mentiras: guarda lo que se habría enviado.
export type Correo = { para: string; asunto: string; texto?: string; html?: string };
export const enviados: Correo[] = [];
export const correoActivo = () => true;
export async function enviarCorreo(c: Correo) {
  enviados.push(c);
}
export async function enviarCorreos(cs: Correo[]) {
  enviados.push(...cs);
  return { enviados: cs.length };
}
export const NOTA_NO_RESPONDER = "Correo automático.";
