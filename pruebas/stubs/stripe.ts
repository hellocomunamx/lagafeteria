// Stripe de mentiras: cada prueba decide qué responde cada ruta.
export class ErrorStripe extends Error {
  estado: number;
  codigo?: string;
  constructor(mensaje: string, estado: number, codigo?: string) {
    super(mensaje);
    this.estado = estado;
    this.codigo = codigo;
  }
}
export const centavos = (n: number) => Math.round(n * 100);
export const stripeActivo = () => true;
export const pagoIncrustado = () => false;
export const llavePublicaStripe = () => null;
export const firmaValida = async () => true;

type Respuesta = (metodo: string, ruta: string, cuerpo?: unknown) => unknown;
let responder: Respuesta = () => ({});
export const llamadas: { metodo: string; ruta: string }[] = [];
export function simularStripe(r: Respuesta) {
  responder = r;
  llamadas.length = 0;
}
export async function stripe<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  llamadas.push({ metodo, ruta });
  const r = responder(metodo, ruta, cuerpo);
  if (r instanceof Error) throw r;
  return r as T;
}
export const VERSION_API = "prueba";
export const aFormulario = () => new URLSearchParams();
export const firmar = async () => "firma";
