// Gezondheid per bron, in een vorm die de Cockpit kan uitlezen.
import { getAssembly } from "./bronnen/assemblee-zetels.mjs";
import { getDeputies, deputySource } from "./bronnen/assemblee-afgevaardigden.mjs";
import { getNews } from "./bronnen/nieuws.mjs";
import { getElection } from "./bronnen/verkiezingen.mjs";
import { getEuroparl } from "./bronnen/europarl.mjs";
import { assembly, euOpenData } from "./kennis/links.mjs";
import { electionSets } from "./kennis/verkiezingsdatasets.mjs";
import { leesGevalideerd } from "./opslag/gevalideerd.mjs";
import { alleenDatum } from "./gedeeld/http.mjs";
import { DOSSIER_CATALOGUS } from "./dossiers/catalogus.mjs";
import { dossierControle } from "./dossiers/lezen.mjs";

/**
 * Zet het antwoord van een bron om in een gezondheidsregel.
 * status: ok | afwijking | terugval | uitval
 *  - ok: live en volledig gecontroleerd
 *  - afwijking: live, maar tegenstrijdig met een andere bron (zie toelichting)
 *  - terugval: bron onbereikbaar, laatst gevalideerde versie wordt getoond
 *  - uitval: bron onbereikbaar en geen gevalideerde versie
 */
export function gezondheidsRegel(id, naam, bronUrl, data, opgeslagenOp) {
  const regel = { id, naam, bronUrl, status: "uitval", laatsteGeslaagdeControle: opgeslagenOp ?? null, geldigheidsdatum: null, geldigheidBasis: null, toelichting: "Bron niet bereikbaar en geen gevalideerde versie beschikbaar." };
  const zetGeldigheid = (controle) => {
    const bronDatum = alleenDatum(data.updated);
    regel.geldigheidsdatum = bronDatum || alleenDatum(controle);
    regel.geldigheidBasis = bronDatum ? "bron" : "controledatum";
  };
  if (data.status === "live" || data.status === "external") {
    regel.status = "ok"; regel.laatsteGeslaagdeControle = data.checked; regel.toelichting = null; zetGeldigheid(data.checked);
  } else if (data.status === "afwijking") {
    regel.status = "afwijking"; zetGeldigheid(data.checked);
    regel.toelichting = "Tegenstrijdig met de zeteltabel: " + data.fractiecontrole.afwijkingen.map(a => `${a.fractie} zeteltabel ${a.zeteltabel ?? "ontbreekt"}, ledenlijst ${a.ledenlijst ?? "ontbreekt"}`).join("; ");
    regel.afwijkingen = data.fractiecontrole.afwijkingen;
  } else if (data.status === "snapshot") {
    regel.status = "terugval"; regel.laatsteGeslaagdeControle = data.checked; zetGeldigheid(data.checked);
    regel.toelichting = "Bron niet bereikbaar; laatst gevalideerde versie, laatst gecontroleerd op " + alleenDatum(data.checked) + ".";
  }
  return regel;
}

/** Controleert alle bronnen live en geeft het volledige gezondheidsbericht terug. */
export async function bouwGezondheid() {
  const zetels = await getAssembly();
  const [afgevaardigden, nieuws, europarl, ...verkiezingen] = await Promise.all([
    getDeputies(zetels), getNews(), getEuroparl(), ...Object.keys(electionSets).map(getElection)
  ]);
  const opgeslagen = (naam) => leesGevalideerd(naam)?.gecontroleerdOp;
  const bronnen = [
    gezondheidsRegel("assemblee-zetels", "Assemblée nationale: zeteltabel", assembly, zetels, opgeslagen("assembly")),
    gezondheidsRegel("assemblee-afgevaardigden", "Assemblée nationale: afgevaardigden", deputySource, afgevaardigden, opgeslagen("deputies")),
    gezondheidsRegel("europees-parlement", "Europees Parlement: Franse leden (open data API)", euOpenData, europarl, opgeslagen("europarl")),
    gezondheidsRegel("nieuws", "Nieuwsvoorziening: politiek nieuws", "https://nieuws.infofrankrijk.com/", nieuws, null),
    ...Object.entries(electionSets).map(([sleutel, cfg], i) =>
      gezondheidsRegel("swipe-" + sleutel, "Swipe Your President (extern): " + cfg.title, "https://www.data.gouv.fr/datasets/" + cfg.slug, verkiezingen[i], opgeslagen(sleutel)))
  ];
  // Wetgevingsdossiers: geen live controle per verzoek; status volgt uit de dagelijkse verversing (laatste geslaagde controle en versheid).
  for (const cat of DOSSIER_CATALOGUS) {
    const c = dossierControle(cat.id);
    bronnen.push({ id: "dossier-" + cat.id, naam: "Wetgevingsdossier: " + cat.titelNl, bronUrl: "https://data.assemblee-nationale.fr/travaux-parlementaires/dossiers-legislatifs", status: c.status, laatsteGeslaagdeControle: c.laatsteGeslaagdeControle, geldigheidsdatum: c.geldigheidsdatum, geldigheidBasis: c.geldigheidBasis, toelichting: c.toelichting });
  }
  const slecht = bronnen.filter(b => b.status !== "ok").length;
  return {
    version: 1,
    gegenereerdOp: new Date().toISOString(),
    status: slecht === 0 ? "ok" : bronnen.every(b => b.status === "uitval") ? "uitval" : "gedeeltelijk",
    legislatuur: { nummer: afgevaardigden.legislatuur ?? leesGevalideerd("deputies")?.data?.legislatuur ?? null, wissel: afgevaardigden.legislatuurWissel ?? null },
    bronnen
  };
}
