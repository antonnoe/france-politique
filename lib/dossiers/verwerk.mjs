// Poort tussen het bouwen en de opslag: een dossierbestand wordt alleen overschreven na een geslaagde controle.
// Bij een mislukte bouw of controle blijft het oude bestand staan en meldt de index dat de verversing mislukt is.
// De index (naam "dossiers") is klein en wordt elke run bijgewerkt; de dossierbestanden alleen als de inhoud verandert,
// zodat de repository niet dagelijks met grote, bijna identieke bestanden groeit.
import { valideerDossier, laatsteStapDatum } from "./bouw.mjs";
import { alleenDatum } from "../gedeeld/http.mjs";
import { dossierNaam } from "./catalogus.mjs";
import { REGEL_VERSIE } from "./verklaringen.mjs";
import { bepaalStandMelding } from "./standmelding.mjs";
import { kiesVoorTegenStemming } from "./voortegen-keuze.mjs";

/**
 * Stemverklaringen worden alleen overschreven na een geslaagde controle: bij uitval van de verslagenbron of een mislukte
 * controle per stemming blijft de vorige goede versie van die stemming staan (met een markering).
 */
export function behoudStemverklaringen(nieuw, oud) {
  // Alleen een vorige versie die volgens dezelfde regelversie is gemaakt mag blijven staan (anders zou de controle het hele dossier blokkeren).
  const vorige = Object.fromEntries(Object.entries(oud?.stemverklaringen ?? {}).filter(([, v]) => v?.regelVersie === REGEL_VERSIE));
  if (nieuw.stemverklaringenUitval) {
    if (Object.keys(vorige).length) nieuw.stemverklaringen = Object.fromEntries(Object.entries(vorige).map(([k, v]) => [k, { ...v, behouden: true }]));
    delete nieuw.stemverklaringenUitval;
    return;
  }
  for (const [id, sv] of Object.entries(nieuw.stemverklaringen ?? {})) {
    if ((sv.status === "controle-mislukt" || sv.status === "geen-verslag") && vorige[id]?.status === "ok") nieuw.stemverklaringen[id] = { ...vorige[id], behouden: true };
  }
}

/**
 * @param resultaten {[id]: {dossier} | {fout}}
 * @param opslag {lees(naam)->record|null, schrijf(naam, record)}
 */
export function verwerkResultaten({ resultaten, catalogus, opslag, nu = new Date(), bronVersie = {}, nieuws = null }) {
  const oud = opslag.lees("dossiers")?.data?.dossiers ?? {};
  const index = {};
  const regels = [];
  const geldig = alleenDatum(bronVersie.dossiers) ?? null; // Last-Modified van het dossierbestand van de Assemblée nationale
  for (const cat of catalogus) {
    const vorige = oud[cat.id] ?? {};
    const res = resultaten[cat.id];
    const mislukt = (reden) => { index[cat.id] = { ...vorige, laatsteVerversing: "mislukt", laatsteFout: String(reden).slice(0, 300), laatstePoging: nu.toISOString() }; regels.push(`${cat.id}: NIET bewaard (${reden})`); };
    if (!res || res.fout) { mislukt(res?.fout ?? "geen resultaat"); continue; }
    behoudStemverklaringen(res.dossier, opslag.lees(dossierNaam(cat.id))?.data);
    res.dossier.voorTegenKeuze = kiesVoorTegenStemming(res.dossier);
    Object.assign(res.dossier, bepaalStandMelding(res.dossier, { nieuws, nu }));
    const problemen = valideerDossier(res.dossier, cat);
    if (problemen.length) { mislukt("controle mislukt: " + problemen.slice(0, 5).join("; ")); continue; }
    const tekst = JSON.stringify(res.dossier);
    const huidig = opslag.lees(dossierNaam(cat.id));
    const veranderd = !huidig || JSON.stringify(huidig.data) !== tekst;
    if (veranderd) opslag.schrijf(dossierNaam(cat.id), { bron: "Assemblée nationale en Sénat, open data", gecontroleerdOp: nu.toISOString(), geldigheidsdatum: geldig, data: res.dossier });
    index[cat.id] = {
      laatsteGeslaagdeControle: nu.toISOString(), geldigheidsdatum: geldig, laatsteVerversing: "geslaagd", laatsteStapDatum: laatsteStapDatum(res.dossier), controleStatus: res.dossier.controleStatus,
      afwijkingen: res.dossier.stemmingen.afwijkingen, stemmingen: res.dossier.stemmingen.aantal, mogelijkVerouderd: !!res.dossier.procedureStand?.mogelijkVerouderd, stand: res.dossier.stand, standMelding: res.dossier.standMelding, afgerondOp: res.dossier.afgerondOp ?? null, actiefTot: res.dossier.actiefTot ?? null, laatsteStapInBron: res.dossier.procedureStand?.laatsteStapInBron ?? null, inhoudGewijzigdOp: veranderd ? nu.toISOString() : (vorige.inhoudGewijzigdOp ?? huidig?.gecontroleerdOp ?? nu.toISOString())
    };
    regels.push(`${cat.id}: bewaard${veranderd ? "" : " (inhoud ongewijzigd)"}, ${res.dossier.stemmingen.aantal} stemmingen, ${res.dossier.stemmingen.afwijkingen} afwijkend`);
  }
  opslag.schrijf("dossiers", { bron: "Assemblée nationale en Sénat, open data", gecontroleerdOp: nu.toISOString(), geldigheidsdatum: geldig, data: { dossiers: index, bronVersie } });
  return regels;
}
