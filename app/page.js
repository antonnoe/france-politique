// Startpagina: toont het verkenscherm, met de vijf wetsdossiers (titel en stand) als zichtbare ingang.
import Explorer from "./explorer.js";
import { leesDossier } from "../lib/dossiers/lezen.mjs";
import { DOSSIER_CATALOGUS } from "../lib/dossiers/catalogus.mjs";
import { kortStand } from "../lib/dossiers/weergave.mjs";

export default function Page() {
  const dossiers = DOSSIER_CATALOGUS.map((c) => {
    let stand = "Stand niet beschikbaar";
    try { const r = leesDossier(c.id); if (!r.fout) stand = kortStand(r.dossier); } catch { /* geen opgeslagen versie: dan staat er dat de stand niet beschikbaar is */ }
    return { id: c.id, titel: c.titelNl, stand };
  });
  return <Explorer dossiers={dossiers} />;
}
