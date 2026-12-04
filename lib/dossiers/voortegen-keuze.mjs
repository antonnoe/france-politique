// Welke stemming krijgt het blok "Voor en tegen"? Regel (M4, regelversie 3): de hoofdstemming van het dossier als daarvoor stemverklaringen in het
// verslag staan; zo niet (bijvoorbeeld de stemming over de tekst van de gezamenlijke commissie bij Mayotte, 8 april 2025, zonder sectie
// "Explications de vote"), dan de nieuwste eerdere stemming over het geheel (rol besluit) van de Nationale Assemblee waarvoor die er wel zijn.
// De vermelding zegt altijd welke stemming het is (`meldingNl`, `opschriftNl`, `datumNl`); er wordt nooit stilzwijgend een andere stemming getoond.
import { datumKort } from "./bouw.mjs";

export function kiesVoorTegenStemming(dossier) {
  const lijst = dossier?.stemmingen?.lijst ?? [];
  const hoofdId = dossier?.stemmingen?.hoofdstemmingId ?? null;
  const sv = dossier?.stemverklaringen ?? {};
  const heeft = (id) => sv[id]?.status === "ok" && (sv[id].fracties?.length ?? 0) > 0;
  const hoofd = lijst.find((s) => s.id === hoofdId);
  if (!hoofd) return { stemmingId: null, isHoofdstemming: null, reden: "Het dossier heeft geen hoofdstemming in de bron.", meldingNl: null };
  const info = (s) => ({ stemmingId: s.id, opschriftNl: s.opschriftNl ?? null, datum: s.datum, datumNl: datumKort(s.datum), kamerNl: s.kamer ?? null });
  if (heeft(hoofd.id)) return { ...info(hoofd), isHoofdstemming: true, hoofdstemmingId: hoofd.id, meldingNl: null };
  const alt = lijst.filter((s) => s.id !== hoofd.id && s.rol === "besluit" && s.kamerCode === "AN" && s.datum <= hoofd.datum && heeft(s.id))
    .sort((a, b) => b.datum.localeCompare(a.datum) || b.id.localeCompare(a.id))[0];
  if (!alt) return { stemmingId: null, isHoofdstemming: null, hoofdstemmingId: hoofd.id, reden: "Bij de hoofdstemming zijn geen stemverklaringen gevonden en er is geen eerdere stemming over het geheel met stemverklaringen.", meldingNl: null };
  return {
    ...info(alt), isHoofdstemming: false, hoofdstemmingId: hoofd.id,
    meldingNl: `Bij de laatste stemming (${hoofd.opschriftNl ?? "stemming"}, ${datumKort(hoofd.datum)}) zijn in het verslag geen stemverklaringen gehouden. Hieronder staan de stemverklaringen bij een eerdere stemming: ${alt.opschriftNl ?? "stemming"}, ${datumKort(alt.datum)}.`
  };
}
