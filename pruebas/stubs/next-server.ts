// `after` corre la tarea de inmediato en las pruebas.
export function after(tarea: () => unknown) {
  void Promise.resolve().then(tarea);
}
