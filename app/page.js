// Startpagina: toont het verkenscherm, met de vijf wetsdossiers (titel en stand) als zichtbare ingang.
import Explorer from "./explorer.js";
import { leesDossier } from "../lib/dossiers/lezen.mjs";
import { DOSSIER_CATALOGUS } from "../lib/dossiers/catalogus.mjs";
import { dossierKaart, sorteerKaarten } from "../lib/dossiers/weergave.mjs";
import { publiekeUrl } from "../lib/pad.mjs";

export const metadata = { alternates: { canonical: publiekeUrl("/") } };

export default function Page() {
  const dossiers = sorteerKaarten(DOSSIER_CATALOGUS.map((c) => {
    let kaart = { soort: "Wetgevingsdossier", jaar: "", stand: "Stand niet beschikbaar" };
    try { const r = leesDossier(c.id); if (!r.fout) kaart = dossierKaart(r.dossier); } catch { /* geen opgeslagen versie: dan staat er dat de stand niet beschikbaar is */ }
    return { id: c.id, titel: c.titelNl, ...kaart };
  }));
  return <Explorer dossiers={dossiers} />;
}
