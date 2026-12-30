// Gedeelde hulpfuncties voor het ophalen van bronnen.
import { isGestopt } from "./bronstop.mjs";

/** Huidige tijd als ISO-tekst. */
export const nu = () => new Date().toISOString();

/**
 * Haal een url op als tekst, met time-out en een maximale grootte.
 * Gooit een fout bij een HTTP-fout of een te groot antwoord.
 * Met `metaOut` krijg je ook de Last-Modified-kop terug (bronversie).
 */
export async function haalOp(url, limiet, accept, metaOut) {
  if (isGestopt(url)) throw Error("Bron tijdelijk gestopt");
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(9000), headers: { Accept: accept } });
  if (!res.ok) throw Error("HTTP " + res.status);
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength > limiet) throw Error("Bron te groot");
  if (metaOut) metaOut.lastModified = res.headers.get("last-modified");
  return new TextDecoder().decode(bytes);
}

/** Alleen de eerste tien tekens (YYYY-MM-DD) van een datum, of null. */
export const alleenDatum = (waarde) => {
  const t = Date.parse(waarde);
  return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : null;
};
