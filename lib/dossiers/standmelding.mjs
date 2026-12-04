// Stand bij een achterlopende bron. Besluit opdrachtgever (04-12-2026, letterlijk): "als 'De open data van de Assemblée lopen soms uren achter op de
// website' dan eerdere achtergronden melden en aangeven dat een actuele rapportage zal worden gegeven als de Assemblée haar website heeft bijgewerkt."
//
// Per dossier het veld `standMelding` (Nederlandse tekst of null), `standMeldingRedenen` (codes) en `standMeldingNieuws` (het nieuwsbericht dat de
// aanwijzing gaf). Een melding komt er alleen als er een AANWIJZING is dat de bron achterloopt:
//  - "bron-oud": het bronbestand van de Assemblée is ouder dan BRON_MAX_DAGEN (procedureStand.bronOud);
//  - "lopende-stap": de laatste stap heeft nog geen besluit en is hoogstens 3 dagen oud (een besluit kan al gevallen zijn dat de open data nog
//    niet kennen; bij een stap van weken geleden is dat geen aanwijzing meer en blijft de melding weg);
//  - "stemming-recenter": een stemming in het dossier is van een latere dag dan de laatst vastgelegde procedurestap (de stappen lopen achter op de stemmingen);
//  - "nieuws-recenter": een politiek nieuwsbericht van de laatste 30 dagen (https://nieuws.infofrankrijk.com/api/nieuws?categorie=politiek) dat via het
//    contextregister (specifieke herkenningstermen, in kop, samenvatting en Franse bronkoppen) aan dit dossier koppelt, is van een latere dag dan de
//    laatste stap in de bron.
// Een afgerond dossier (wet of verworpen) krijgt nooit een melding.
import { contextItemsVoor } from "../context/koppeling.mjs";
import { datumKort, recentsteStemming } from "./bouw.mjs";

export const NIEUWS_URL = "https://nieuws.infofrankrijk.com/api/nieuws?categorie=politiek&limiet=100";
export const LOPENDE_STAP_MAX_DAGEN = 3;
export const NIEUWS_MAX_DAGEN = 30;

const dagen = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
const dagVan = (x) => String(x ?? "").slice(0, 10);

/** Tekst waarop het register wordt toegepast: kop, samenvatting en de Franse koppen van de bronnen. */
export const nieuwsTekst = (b) => [b.kop, b.samenvatting, ...(b.bronnen ?? []).map((x) => x.origineleKop)].filter(Boolean).join(" \n ");

export function bepaalStandMelding(dossier, { nieuws = null, nu = new Date() } = {}) {
  const leeg = { standMelding: null, standMeldingRedenen: [], standMeldingNieuws: null };
  if (!dossier || dossier.afgerondOp || dossier.afloop) return leeg;
  const ps = dossier.procedureStand ?? {};
  const vandaag = nu.toISOString().slice(0, 10);
  const laatste = ps.laatsteStapInBron?.datum ?? null;
  const redenen = [];
  if (ps.bronOud) redenen.push("bron-oud");
  const stap = [...(dossier.procedurestappen ?? [])].filter((s) => s.laatsteDatum).sort((a, b) => a.laatsteDatum.localeCompare(b.laatsteDatum)).at(-1);
  if (stap && !stap.besluiten?.length && !["CC", "PROM"].includes(stap.code) && laatste && dagen(vandaag, laatste) <= LOPENDE_STAP_MAX_DAGEN) redenen.push("lopende-stap");
  // De procedurestand loopt achter op wat al gestemd is: een stemming (in beide kamers) nieuwer dan de laatst vastgelegde stap.
  const stemming = recentsteStemming(dossier, nu);
  if (stemming) redenen.push("stemming-recenter");
  let bericht = null;
  if (Array.isArray(nieuws) && laatste) {
    for (const b of nieuws) {
      const dag = dagVan(b.gepubliceerdOp);
      if (!dag || dagen(vandaag, dag) > NIEUWS_MAX_DAGEN || dag <= laatste) continue;
      if (contextItemsVoor(nieuwsTekst(b), nu).some((i) => i.id === dossier.id) && (!bericht || dag > bericht.datum)) bericht = { id: b.id, datum: dag, kop: b.kop };
    }
    if (bericht) redenen.push("nieuws-recenter");
  }
  if (!redenen.length) return leeg;
  const van = datumKort(ps.bronversie ?? laatste ?? vandaag);
  let tekst = `Dit is de achtergrond volgens de officiële gegevens van ${van}. Een actuele stand volgt zodra de Assemblée nationale haar website heeft bijgewerkt.`;
  if (stemming) tekst += ` De laatste vastgelegde stemming is van ${stemming.datumNl}${stemming.kamer ? ` (${stemming.kamer})` : ""}; de procedurestappen lopen daarop achter.`;
  if (bericht) tekst += ` Het nieuws van ${datumKort(bericht.datum)} over dit dossier is hierin nog niet verwerkt.`;
  return { standMelding: tekst, standMeldingRedenen: redenen, standMeldingNieuws: bericht };
}

/** Haalt de politieke nieuwsberichten op (optioneel: bij storing null, dan alleen de andere aanwijzingen). */
export async function haalNieuws(fetchFn = fetch, url = NIEUWS_URL) {
  try {
    const r = await fetchFn(url, { signal: AbortSignal.timeout(15000), headers: { Accept: "application/json" } });
    if (!r.ok) return null;
    const j = await r.json();
    return Array.isArray(j?.berichten) ? j.berichten : null;
  } catch { return null; }
}
