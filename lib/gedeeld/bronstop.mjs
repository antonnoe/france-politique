// Noodstop per bron (30-12-2026, akkoord opdrachtgever): de site van de Assemblée nationale is in de nacht van 29 op 30 december 2026 gehackt
// ("defaced"). Zolang de stop aan staat: geen klikbare links naar die adressen (component Uit), niets ophalen (haalOp, downloads van de dossiers)
// en een melding op het scherm. Weer open: BRONSTOP_AAN op false, pas nadat de Assemblée herstel heeft gemeld én de pagina's en databestanden zijn
// nagekeken; daarna ook de workflow "Ververs gevalideerde data" weer nalopen.
export const BRONSTOP_AAN = true;
export const BRONSTOP_SINDS = "2026-12-30";
export const BRONSTOP_MELDING = "De site van de Assemblée nationale is tijdelijk niet betrouwbaar. De links ernaartoe staan daarom uit.";
const HOST = /(^|\.)assemblee-nationale\.fr$/i;

/** Hoort deze url bij een gestopte bron? `aan` is voor tests. */
export function isGestopt(url, aan = BRONSTOP_AAN) {
  if (!aan || !url) return false;
  try { return HOST.test(new URL(String(url)).hostname); } catch { return false; }
}
