/**
 * Gafi, el gafete amarillo con cordón rojo. Dibujo propio en SVG con los
 * colores de la marca (no usa la lámina de referencia). Es decorativo: quien
 * lo use pone el texto a su lado; para lectores de pantalla queda oculto.
 *
 * - "saluda": bienvenida y ayuda.
 * - "celebra": solo cuando algo ya está comprobado en el servidor (un pago confirmado).
 */
export function Personaje({ variante = "saluda", className = "" }: { variante?: "saluda" | "celebra"; className?: string }) {
  const tinta = "var(--color-tinta, #1b1f3b)";
  const rojo = "var(--color-rojo, #e63b2e)";
  const amarillo = "var(--color-resaltador, #ffd23f)";
  return (
    <svg viewBox="0 0 120 132" aria-hidden="true" focusable="false" className={className}>
      {/* Cordón */}
      <path d="M52 30 C44 4 92 -2 96 22 C99 40 92 58 86 66" fill="none" stroke={rojo} strokeWidth="7" strokeLinecap="round" />
      {/* Brazos */}
      {variante === "celebra" ? (
        <>
          <path d="M24 70 C14 60 12 48 14 40" fill="none" stroke={tinta} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M92 70 C102 60 104 48 102 40" fill="none" stroke={tinta} strokeWidth="4.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M24 72 C14 64 12 54 16 44" fill="none" stroke={tinta} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M92 76 C102 80 104 90 98 96" fill="none" stroke={tinta} strokeWidth="4.5" strokeLinecap="round" />
        </>
      )}
      {/* Piernas y tenis */}
      <path d="M48 118v6M68 118v6" stroke={tinta} strokeWidth="4.5" strokeLinecap="round" />
      <path d="M38 128a8 4 0 0 1 16 0zM62 128a8 4 0 0 1 16 0z" fill={rojo} />
      {/* Cuerpo: el gafete */}
      <rect x="24" y="34" width="68" height="86" rx="12" fill={amarillo} stroke={tinta} strokeWidth="3" />
      {/* Broche */}
      <rect x="49" y="26" width="18" height="12" rx="3" fill="#c5c9d8" stroke={tinta} strokeWidth="2.5" />
      {/* Cara */}
      {variante === "celebra" ? (
        <>
          <path d="M40 60q5-6 10 0M66 60q5-6 10 0" fill="none" stroke={tinta} strokeWidth="3" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="45" cy="58" rx="3.4" ry="4.6" fill={tinta} />
          <path d="M66 59q5-5 10 0" fill="none" stroke={tinta} strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      <circle cx="38" cy="68" r="4" fill="#ff9a8f" opacity="0.7" />
      <circle cx="80" cy="68" r="4" fill="#ff9a8f" opacity="0.7" />
      <path d="M50 68q8 9 16 0z" fill={tinta} />
      {/* Ventana con foto y datos, como en un gafete real */}
      <rect x="32" y="82" width="52" height="28" rx="4" fill="#fff" stroke={tinta} strokeWidth="2" />
      <rect x="36" y="86" width="14" height="18" rx="2" fill="#dcdfea" />
      <circle cx="43" cy="92" r="3.4" fill="#9aa0b8" />
      <path d="M37.5 104a5.5 5 0 0 1 11 0z" fill="#9aa0b8" />
      <path d="M55 90h24M55 96h18M55 102h21" stroke="#9aa0b8" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
