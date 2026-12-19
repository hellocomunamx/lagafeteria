// Revisa las páginas públicas tal como llegan antes de ejecutar JavaScript:
// título y descripción únicos, canonical, imagen social, un solo h1, texto
// alternativo y que no se indexen rutas privadas. No cambia nada.
// Uso: node scripts/revisar-seo.mjs http://localhost:3000
const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const sitemap = await (await fetch(`${base}/sitemap.xml`)).text();
const rutas = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const privadas = ["/cuenta", "/cuenta/pedidos", "/8admins", "/entrar", "/e/ejemplo"];

const meta = (html, re) => (html.match(re)?.[1] ?? "").trim();
const vistos = { titulo: new Map(), descripcion: new Map() };
const problemas = [];
for (const ruta of rutas) {
  const r = await fetch(base + ruta, { redirect: "manual" });
  const html = await r.text();
  const titulo = meta(html, /<title>([^<]*)<\/title>/);
  const descripcion = meta(html, /<meta name="description" content="([^"]*)"/);
  const canonical = meta(html, /<link rel="canonical" href="([^"]*)"/);
  const og = meta(html, /<meta property="og:image" content="([^"]*)"/);
  const h1 = (html.match(/<h1[\s>]/g) ?? []).length;
  const sinAlt = (html.match(/<img(?![^>]*\balt=)[^>]*>/g) ?? []).length;
  const noindex = /<meta name="robots" content="[^"]*noindex/.test(html);
  const falta = [];
  if (r.status !== 200) falta.push(`HTTP ${r.status}`);
  if (!titulo) falta.push("sin título");
  if (!descripcion) falta.push("sin descripción");
  if (!canonical) falta.push("sin canonical");
  else if (new URL(canonical).pathname.replace(/\/$/, "") !== ruta.replace(/\/$/, "")) falta.push(`canonical distinto: ${canonical}`);
  if (!og) falta.push("sin imagen social");
  if (h1 !== 1) falta.push(`${h1} h1`);
  if (sinAlt) falta.push(`${sinAlt} imágenes sin alt`);
  if (noindex) falta.push("noindex en página pública");
  for (const [clave, valor] of [["titulo", titulo], ["descripcion", descripcion]]) {
    if (!valor) continue;
    if (vistos[clave].has(valor)) falta.push(`${clave} repetido con ${vistos[clave].get(valor)}`);
    else vistos[clave].set(valor, ruta);
  }
  if (falta.length) problemas.push(`${ruta}: ${falta.join("; ")}`);
}
for (const ruta of privadas) {
  const r = await fetch(base + ruta, { redirect: "manual" });
  const html = r.status === 200 ? await r.text() : "";
  const robots = await (await fetch(`${base}/robots.txt`)).text();
  const bloqueada = robots.split("\n").some((l) => /^Disallow:/i.test(l) && ruta.startsWith(l.split(":")[1].trim() || "~"));
  const noindex = /noindex/.test(html) || /noindex/i.test(r.headers.get("x-robots-tag") ?? "");
  if (!bloqueada && !noindex && r.status === 200) problemas.push(`${ruta}: privada sin noindex ni Disallow`);
  if (sitemap.includes(ruta + "<") || sitemap.includes(ruta + "/<")) problemas.push(`${ruta}: privada en el sitemap`);
}
console.log(`${rutas.length} páginas públicas revisadas.`);
console.log(problemas.length ? problemas.join("\n") : "Sin problemas.");
process.exitCode = problemas.length ? 1 : 0;
