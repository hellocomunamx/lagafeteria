// Una base de datos en memoria con la forma del cliente de Supabase, solo con
// lo que usan los pedidos y los avisos de Stripe. Cada consulta cede el turno
// antes de ejecutarse, para que dos procesos en paralelo se intercalen como en
// la vida real; cada consulta en sí es atómica, como una fila en Postgres.

type Fila = Record<string, unknown>;
type Filtro = (f: Fila) => boolean;
type Error_ = { code: string; message: string } | null;

export type Esquema = {
  /** Columnas permitidas por tabla; si falta la tabla, acepta cualquiera. */
  columnas?: Record<string, string[]>;
  /** Llaves únicas por tabla. */
  unicas?: Record<string, string[][]>;
  /** Valores por omisión al insertar. */
  omision?: Record<string, () => Fila>;
};

const turno = () => new Promise<void>((r) => setImmediate(r));

export class SupabaseFalso {
  tablas: Record<string, Fila[]> = {};
  esquema: Esquema;
  private sig = 1;
  constructor(esquema: Esquema = {}) {
    this.esquema = esquema;
  }
  filas(tabla: string) {
    return (this.tablas[tabla] ??= []);
  }
  from(tabla: string) {
    return new Consulta(this, tabla);
  }
  rpc() {
    return Promise.resolve({ data: null, error: null });
  }
  siguienteId() {
    return this.sig++;
  }
}

class Consulta implements PromiseLike<{ data: unknown; error: Error_ }> {
  private filtros: Filtro[] = [];
  private op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private valores: Fila[] = [];
  private cambios: Fila = {};
  private opciones: { onConflict?: string; ignoreDuplicates?: boolean } = {};
  private devolver = false;
  private una = false;
  private tope = Infinity;
  constructor(
    private db: SupabaseFalso,
    private tabla: string,
  ) {}

  select() {
    if (this.op === "select") this.devolver = true;
    else this.devolver = true;
    return this;
  }
  insert(v: Fila | Fila[]) {
    this.op = "insert";
    this.valores = Array.isArray(v) ? v : [v];
    return this;
  }
  upsert(v: Fila | Fila[], o: { onConflict?: string; ignoreDuplicates?: boolean } = {}) {
    this.op = "upsert";
    this.valores = Array.isArray(v) ? v : [v];
    this.opciones = o;
    return this;
  }
  update(c: Fila) {
    this.op = "update";
    this.cambios = c;
    return this;
  }
  delete() {
    this.op = "delete";
    return this;
  }
  eq(c: string, v: unknown) {
    this.filtros.push((f) => f[c] === v);
    return this;
  }
  neq(c: string, v: unknown) {
    this.filtros.push((f) => f[c] !== v);
    return this;
  }
  in(c: string, v: unknown[]) {
    this.filtros.push((f) => v.includes(f[c]));
    return this;
  }
  is(c: string, v: unknown) {
    this.filtros.push((f) => (f[c] ?? null) === v);
    return this;
  }
  lt(c: string, v: string) {
    this.filtros.push((f) => String(f[c]) < v);
    return this;
  }
  gt(c: string, v: string) {
    this.filtros.push((f) => String(f[c]) > v);
    return this;
  }
  contains(c: string, v: Fila) {
    this.filtros.push((f) => Object.entries(v).every(([k, x]) => (f[c] as Fila | undefined)?.[k] === x));
    return this;
  }
  or() {
    return this;
  }
  order() {
    return this;
  }
  limit(n: number) {
    this.tope = n;
    return this;
  }
  maybeSingle() {
    this.una = true;
    return this;
  }

  then<A, B>(ok?: ((v: { data: unknown; error: Error_ }) => A) | null, mal?: ((e: unknown) => B) | null) {
    return turno()
      .then(() => this.ejecutar())
      .then(ok, mal);
  }

  private columnasValidas(fila: Fila): Error_ {
    const permitidas = this.db.esquema.columnas?.[this.tabla];
    if (!permitidas) return null;
    const mala = Object.keys(fila).find((k) => !permitidas.includes(k));
    return mala ? { code: "PGRST204", message: `Could not find the '${mala}' column of '${this.tabla}'` } : null;
  }

  private choca(fila: Fila): Fila | undefined {
    const unicas = this.db.esquema.unicas?.[this.tabla] ?? [];
    return this.db.filas(this.tabla).find((f) => unicas.some((u) => u.every((c) => f[c] === fila[c])));
  }

  private ejecutar(): { data: unknown; error: Error_ } {
    const filas = this.db.filas(this.tabla);
    const coinciden = () => filas.filter((f) => this.filtros.every((x) => x(f)));
    switch (this.op) {
      case "select": {
        const r = coinciden().slice(0, this.tope).map((f) => ({ ...f }));
        return { data: this.una ? (r[0] ?? null) : r, error: null };
      }
      case "insert":
      case "upsert": {
        const nuevas: Fila[] = [];
        for (const v of this.valores) {
          const error = this.columnasValidas(v);
          if (error) return { data: null, error };
          const fila = { id: this.db.siguienteId(), ...(this.db.esquema.omision?.[this.tabla]?.() ?? {}), ...v };
          const previa = this.choca(fila);
          if (previa) {
            if (this.op === "upsert" && this.opciones.ignoreDuplicates) continue;
            if (this.op === "upsert") {
              Object.assign(previa, v);
              nuevas.push(previa);
              continue;
            }
            return { data: null, error: { code: "23505", message: "duplicate key value violates unique constraint" } };
          }
          filas.push(fila);
          nuevas.push(fila);
        }
        return { data: this.devolver ? nuevas.map((f) => ({ ...f })) : null, error: null };
      }
      case "update": {
        const error = this.columnasValidas(this.cambios);
        if (error) return { data: null, error };
        const r = coinciden();
        for (const f of r) Object.assign(f, this.cambios);
        return { data: this.devolver ? r.map((f) => ({ ...f })) : null, error: null };
      }
      case "delete": {
        const r = coinciden();
        this.db.tablas[this.tabla] = filas.filter((f) => !r.includes(f));
        return { data: this.devolver ? r : null, error: null };
      }
    }
  }
}
