// Poort tussen het bouwen en de opslag: een dossierbestand wordt alleen overschreven na een geslaagde controle.
// Bij een mislukte bouw of controle blijft het oude bestand staan en meldt de index dat de verversing mislukt is.
// De index (naam "dossiers") is klein en wordt elke run bijgewerkt; de dossierbestanden alleen als de inhoud verandert,
// zodat de repository niet dagelijks met grote, bijna identieke bestanden groeit.
import { valideerDossier } from "./bouw.mjs";
import { alleenDatum } from "../gedeeld/http.mjs";
import { dossierNaam } from "./catalogus.mjs";

/**
 * @param resultaten {[id]: {dossier} | {fout}}
 * @param opslag {lees(naam)->record|null, schrijf(naam, record)}
 */
export function verwerkResultaten({ resultaten, catalogus, opslag, nu = new Date(), bronVersie = {} }) {
  const oud = opslag.lees("dossiers")?.data?.dossiers ?? {};
  const index = {};
  const regels = [];
  const geldig = alleenDatum(bronVersie.dossiers) ?? null; // Last-Modified van het dossierbestand van de Assemblée nationale
  for (const cat of catalogus) {
    const vorige = oud[cat.id] ?? {};
    const res = resultaten[cat.id];
    const mislukt = (reden) => { index[cat.id] = { ...vorige, laatsteVerversing: "mislukt", laatsteFout: String(reden).slice(0, 300), laatstePoging: nu.toISOString() }; regels.push(`${cat.id}: NIET bewaard (${reden})`); };
    if (!res || res.fout) { mislukt(res?.fout ?? "geen resultaat"); continue; }
    const problemen = valideerDossier(res.dossier, cat);
    if (problemen.length) { mislukt("controle mislukt: " + problemen.slice(0, 5).join("; ")); continue; }
    const tekst = JSON.stringify(res.dossier);
    const huidig = opslag.lees(dossierNaam(cat.id));
    const veranderd = !huidig || JSON.stringify(huidig.data) !== tekst;
    if (veranderd) opslag.schrijf(dossierNaam(cat.id), { bron: "Assemblée nationale en Sénat, open data", gecontroleerdOp: nu.toISOString(), geldigheidsdatum: geldig, data: res.dossier });
    index[cat.id] = {
      laatsteGeslaagdeControle: nu.toISOString(), geldigheidsdatum: geldig, laatsteVerversing: "geslaagd", controleStatus: res.dossier.controleStatus,
      afwijkingen: res.dossier.stemmingen.afwijkingen, stemmingen: res.dossier.stemmingen.aantal, inhoudGewijzigdOp: veranderd ? nu.toISOString() : (vorige.inhoudGewijzigdOp ?? huidig?.gecontroleerdOp ?? nu.toISOString())
    };
    regels.push(`${cat.id}: bewaard${veranderd ? "" : " (inhoud ongewijzigd)"}, ${res.dossier.stemmingen.aantal} stemmingen, ${res.dossier.stemmingen.afwijkingen} afwijkend`);
  }
  opslag.schrijf("dossiers", { bron: "Assemblée nationale en Sénat, open data", gecontroleerdOp: nu.toISOString(), geldigheidsdatum: geldig, data: { dossiers: index, bronVersie } });
  return regels;
}
