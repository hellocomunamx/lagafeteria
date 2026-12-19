// Las pruebas ponen aquí su base en memoria.
let actual: unknown = null;
export function usarServicio(s: unknown) {
  actual = s;
}
export const clienteServicio = () => actual as never;
export const clientePublico = () => actual as never;
