// Deterministische omzetting van de ruwe open data (AN en Sénat) naar één dossierrecord.
// Geen netwerk, geen AI, niets verzonnen: wat niet in de bron staat krijgt de markering ONBEKEND
// (zie `onbekend()`), met de reden. Alle functies zijn zuiver en worden met echte momentopnamen getest.

import { valideerStemverklaringen } from "./verklaringen.mjs";
import { alleenDatum } from "../gedeeld/http.mjs";

export const SCHEMA_VERSIE = 1;

/** Expliciete markering voor een feit dat niet in de bron staat of niet te berekenen is. */
export const onbekend = (reden) => ({ onbekend: true, reden });

export const arr = (x) => (x === undefined || x === null || (typeof x === "object" && !Array.isArray(x) && x["@xsi:nil"]) ? [] : Array.isArray(x) ? x : [x]);
const nul = (x) => (x && typeof x === "object" && !Array.isArray(x) && x["@xsi:nil"] ? null : x ?? null);
export const dag = (s) => (typeof s === "string" && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null);
const num = (x) => (x === undefined || x === null || x === "" ? null : Number(x));

// ---------------------------------------------------------------------------
// Vaste vertalingen van codes en labels (één keer geschreven; onbekende labels blijven onvertaald, nl: null)
// ---------------------------------------------------------------------------
// Naamgeving op schermen: Nederlands; de Franse naam staat in een apart veld (kamerFr, instellingFr).
export const KAMER = {
  AN: { nl: "Nationale Assemblee", fr: "Assemblée nationale", leden: "afgevaardigden" },
  SN: { nl: "Senaat", fr: "Sénat", leden: "senatoren" },
  CMP: { nl: "Gezamenlijke commissie van beide kamers", fr: "Commission mixte paritaire", leden: null },
  CC: { nl: "Grondwettelijke raad", fr: "Conseil constitutionnel", leden: null },
  PROM: { nl: "President van de Republiek", fr: "Président de la République", leden: null }
};
const INSTELLING = Object.fromEntries(Object.entries(KAMER).map(([k, v]) => [k, v.nl]));
const UITKOMST_NL = {
  "adoptée": "aangenomen", "adopté": "aangenomen", "adoptée avec modifications": "aangenomen met wijzigingen", "modifiée": "gewijzigd aangenomen", "modifié": "gewijzigd aangenomen",
  "rejetée": "verworpen", "rejeté": "verworpen", "accord": "akkoord", "désaccord": "geen akkoord", "considéré comme adopté": "geacht aangenomen (artikel 49.3)",
  "conforme": "in overeenstemming met de Grondwet", "conforme avec réserve": "in overeenstemming met de Grondwet, onder voorbehoud",
  "partiellement conforme": "gedeeltelijk in overeenstemming met de Grondwet", "non conforme": "niet in overeenstemming met de Grondwet"
};
/** Kamer van een stemming: Nederlandse naam in `kamer`, de Franse naam apart, en het juiste woord voor de stemmers. */
export const kamerVelden = (k) => ({ kamerCode: k, kamer: KAMER[k].nl, kamerFr: KAMER[k].fr, ledenNl: KAMER[k].leden });
export const uitkomstNl = (fr) => {
  if (typeof fr !== "string") return null;
  const k = fr.trim().toLowerCase();
  if (UITKOMST_NL[k]) return UITKOMST_NL[k];
  if (/^adopté(e)?, dans les conditions prévues à l'article 45/.test(k)) return "aangenomen (tekst van de gezamenlijke commissie, artikel 45 Grondwet)";
  if (/^considéré comme adopté par l'assemblée nationale en application de l'article 49/.test(k)) return UITKOMST_NL["considéré comme adopté"];
  if (/^adopt[ée]e?\b/.test(k) && /ensemble|texte/.test(k)) return null;
  return null;
};

/** Code van een lezingsstap (AN1, SN1, CMP, ANNLEC, SNNLEC, ANLDEF, AN2, ...) naar instelling en Nederlandse naam. */
export function stapNaam(code) {
  const m = /^(AN|SN)(1|2|3|NLEC|LDEF|LUNI)?$/.exec(code);
  if (m) {
    const inst = INSTELLING[m[1]];
    const soort = { 1: "Eerste lezing", 2: "Tweede lezing", 3: "Derde lezing", NLEC: "Nieuwe lezing", LDEF: "Definitieve lezing", LUNI: "Enige lezing" }[m[2] ?? "1"];
    return { instelling: inst, instellingFr: KAMER[m[1]].fr, kort: m[1], lezing: soort.toLowerCase(), nl: `${soort}, ${inst}` };
  }
  if (code === "CMP") return { instelling: INSTELLING.CMP, instellingFr: KAMER.CMP.fr, kort: "CMP", lezing: null, nl: "Gezamenlijke commissie van beide kamers (commission mixte paritaire)" };
  if (code === "CC") return { instelling: INSTELLING.CC, instellingFr: KAMER.CC.fr, kort: "CC", lezing: null, nl: "Toetsing door de Grondwettelijke raad" };
  if (code === "PROM") return { instelling: INSTELLING.PROM, instellingFr: KAMER.PROM.fr, kort: "PROM", lezing: null, nl: "Afkondiging en publicatie" };
  return { instelling: null, instellingFr: null, kort: null, lezing: null, nl: null };
}
// De Sénat-codes van dosleg (etaloicod): alleen wat in de bron voorkomt wordt vertaald.
const SENAAT_STATUS_NL = { "01": "wordt behandeld", "04": "afgekondigd of aangenomen" };
const AMD_AN = { "Adopté": "aangenomen", "Rejeté": "verworpen", "Tombé": "vervallen", "Retiré": "ingetrokken", "Non soutenu": "niet verdedigd" };
const AMD_ETAT = { "Retiré": "ingetrokken", "Irrecevable": "onontvankelijk", "Irrecevable 40": "onontvankelijk (artikel 40)", "En traitement": "in behandeling", "A discuter": "nog te bespreken", "effacé": "gewist" };
const AMD_SENAAT = { "Adopté": "aangenomen", "Rejeté": "verworpen", "Tombé": "vervallen", "Retiré": "ingetrokken", "Non soutenu": "niet verdedigd", "Satisfait ou sans objet": "zonder voorwerp geworden" };

// ---------------------------------------------------------------------------
// Procedure (AN-dossier)
// ---------------------------------------------------------------------------
export function platteActes(d) {
  const uit = [];
  (function lopen(a, top) {
    for (const x of arr(a)) {
      uit.push({ ...x, _top: top ?? x.codeActe });
      lopen(x.actesLegislatifs?.acteLegislatif, top ?? x.codeActe);
    }
  })(d.actesLegislatifs?.acteLegislatif);
  return uit;
}

/** Procedurestappen per lezing met datum en instelling; stemmingen als verwijzing (uid), geen totalen. */
export function bouwProcedure(d, nu = new Date()) {
  const acts = platteActes(d);
  const vandaag = nu.toISOString().slice(0, 10);
  return splitsCmp(arr(d.actesLegislatifs?.acteLegislatif).map((top) => {
    const sub = acts.filter((a) => a._top === top.codeActe && a !== top);
    const naam = stapNaam(top.codeActe);
    const depot = sub.find((a) => /-DEPOT$/.test(a.codeActe));
    const besluiten = sub.filter((a) => /-DEC$/.test(a.codeActe) && a.statutConclusion).map((a) => {
      // Welke kamer besloot? In de CMP-stap staan ook de besluiten van de kamers over de CMP-tekst (CMP-DEBATS-SN-DEC, CMP-DEBATS-AN-DEC).
      const k = /^CMP-DEBATS-(SN|AN)-DEC$/.exec(a.codeActe)?.[1] ?? (/^(AN|SN)/.exec(top.codeActe)?.[1] ?? "CMP");
      const cmpTekst = /^CMP-DEBATS-(SN|AN)-DEC$/.test(a.codeActe);
      return {
        act: a.codeActe, datum: dag(a.dateActe), kamerCode: k, kamer: KAMER[k].nl, kamerFr: KAMER[k].fr,
        nl: cmpTekst ? `${KAMER[k].nl}: stemming over de tekst van de gezamenlijke commissie` : a.codeActe === "CMP-DEC" ? `Gezamenlijke commissie van beide kamers: ${uitkomstNl(a.statutConclusion.libelle) ?? a.statutConclusion.libelle}` : null,
        uitkomstFr: a.statutConclusion.libelle, uitkomstNl: uitkomstNl(a.statutConclusion.libelle), stemmingen: arr(a.voteRefs?.voteRef)
      };
    }).sort((x, y) => (x.datum ?? "").localeCompare(y.datum ?? "") || x.act.localeCompare(y.act));
    // Z3: de uitkomst van de gezamenlijke commissie (CMP-DEC) wordt in de open data een dag na de vergadering geregistreerd (woningbouw: CMP-DEC 4 december,
    // rapporten van de CMP bij het Sénat nr. 227 en de Assemblée nationale op 3 december). De datum van de vergadering is de datum van het rapport;
    // is die eerder dan de registratiedatum van de uitkomst, dan geldt het rapport (de registratiedatum blijft in `datumBron`).
    const rapportDatum = sub.filter((a) => /^CMP-COM-RAPPORT/.test(a.codeActe)).map((a) => dag(a.dateActe)).filter(Boolean).sort()[0] ?? null;
    for (const b of besluiten) {
      if (b.act === "CMP-DEC" && rapportDatum && b.datum && rapportDatum < b.datum) { b.datumBron = b.datum; b.datum = rapportDatum; b.datumSoort = "rapport"; b.datumReden = `Datum van het rapport van de gezamenlijke commissie. De datum van de vergadering zelf staat niet in de open data; de uitkomst is op ${datumKort(b.datumBron)} geregistreerd.`; b.nl = `${b.nl} (rapport van ${datumKort(rapportDatum)})`; }
    }
    besluiten.sort((x, y) => (x.datum ?? "").localeCompare(y.datum ?? "") || x.act.localeCompare(y.act));
    // Geplande zittingen (datum in de toekomst, zoals de nieuwe lezing van de PLFSS op 8 tot 11 december) zijn geen gebeurtenis: ze tellen niet als stapdatum.
    const alleDatums = sub.map((a) => dag(a.dateActe)).filter(Boolean).sort();
    const datums = alleDatums.filter((x) => x <= vandaag);
    const gepland = alleDatums.filter((x) => x > vandaag);
    // Eén datum per stap: de datum van het laatste besluit in de stap; zonder besluit (stap loopt, of CC en afkondiging) de laatste vastgelegde datum.
    const stapDatum = besluiten.at(-1)?.datum ?? datums.at(-1) ?? null;
    return {
      stapDatum, stapDatumNl: datumKort(stapDatum), stapDatumSoort: besluiten.length ? "besluit" : "laatste-handeling",
      code: top.codeActe, naamFr: top.libelleActe?.nomCanonique ?? null, naamNl: naam.nl, instelling: naam.instelling, instellingFr: naam.instellingFr, lezing: naam.lezing,
      cmpRapport: sub.some((a) => /^CMP-COM-RAPPORT/.test(a.codeActe)),
      ...(gepland.length ? { geplandeZittingen: { eerste: gepland[0], laatste: gepland.at(-1), eersteNl: datumKort(gepland[0]), laatsteNl: datumKort(gepland.at(-1)) } } : {}),
      depotDatum: dag(depot?.dateActe) ?? null, eersteDatum: datums[0] ?? null, laatsteDatum: datums.at(-1) ?? null, besluiten
    };
  }));
}

/**
 * M4: het akkoord (of het uitblijven van een akkoord) van de gezamenlijke commissie en de stemmingen van beide kamers over haar tekst zijn twee
 * verschillende gebeurtenissen met elk een eigen datum (Mayotte: akkoord 1 april 2025, Senaat 3 april, Nationale Assemblee 8 april). De bron zet ze in één stap;
 * hier worden ze twee stappen: CMP (akkoord, datum van de vergadering) en CMPTEKST (stemmingen over de tekst van de commissie).
 */
export function splitsCmp(stappen) {
  return stappen.flatMap((st) => {
    if (st.code !== "CMP") return [st];
    const tekst = st.besluiten.filter((b) => /^CMP-DEBATS-/.test(b.act));
    if (!tekst.length) return [st];
    const rest = st.besluiten.filter((b) => !/^CMP-DEBATS-/.test(b.act));
    const cmp = { ...st, besluiten: rest, stapDatum: rest.at(-1)?.datum ?? st.eersteDatum, stapDatumNl: datumKort(rest.at(-1)?.datum ?? st.eersteDatum), stapDatumSoort: rest.length ? "besluit" : "laatste-handeling", laatsteDatum: rest.at(-1)?.datum ?? st.laatsteDatum };
    const datums = tekst.map((b) => b.datum).filter(Boolean).sort();
    const na = {
      stapDatum: datums.at(-1) ?? null, stapDatumNl: datumKort(datums.at(-1)), stapDatumSoort: "besluit",
      code: "CMPTEKST", naamFr: "Vote sur le texte de la commission mixte paritaire", naamNl: "Stemmingen over de tekst van de gezamenlijke commissie", instelling: "Senaat en Nationale Assemblee", instellingFr: "Sénat et Assemblée nationale", lezing: null,
      cmpRapport: false, depotDatum: null, eersteDatum: datums[0] ?? null, laatsteDatum: datums.at(-1) ?? null, besluiten: tekst, bron: st.bron
    };
    return [cmp, na];
  });
}

/** Afkondiging, JO-referentie en CC-uitspraak. Ontbreekt iets in de bron, dan staat er een onbekend-markering. */
export function bouwAfkondiging(d, senaatJoUrls = []) {
  const acts = platteActes(d);
  const p = acts.find((x) => x.codeActe === "PROM-PUB");
  const cc = acts.find((x) => x.codeActe === "CC-CONCLUSION");
  return {
    afkondiging: p ? {
      datum: dag(p.dateActe), wetNummer: p.codeLoi ?? null, titelFr: p.titreLoi ?? null,
      // Het oude Légifrance-formaat (WAspad/UnTexteDeJorf) geeft 403. Alleen een JORFTEXT-id uit de bron (AN of Sénat) geeft een link in het huidige formaat.
      jo: (() => {
        const id = jorfTextId(p.infoJO?.urlLegifrance, ...senaatJoUrls);
        return { datum: dag(p.infoJO?.dateJO), nummer: p.infoJO?.numJO ?? null, nor: p.infoJO?.referenceNOR ?? null, jorfId: id, url: legifranceUrl(id), urlReden: id ? null : "Geen JORFTEXT-id in de open data van de Assemblée nationale of het Sénat; het oude Légifrance-formaat is niet meer bereikbaar." };
      })()
    } : onbekend("Niet afgekondigd, of nog niet in de bron (geen PROM-PUB-act)."),
    conseilConstitutionnel: cc ? { datum: dag(cc.dateActe), uitspraakFr: cc.statutConclusion?.libelle ?? null, uitspraakNl: uitkomstNl(cc.statutConclusion?.libelle), nummer: cc.numDecision ?? null, jaar: cc.anneeDecision ?? null, url: https(cc.urlConclusion ?? null) } : onbekend("Geen uitspraak van het Conseil constitutionnel in de bron."),
    inwerkingtreding: onbekend("De datum van inwerkingtreding staat niet in de open data van de Assemblée nationale of het Sénat.")
  };
}

// ---------------------------------------------------------------------------
// Amendementen
// ---------------------------------------------------------------------------
/** Telt amendementen per status. `lijst`: [{sort, etat}] (AN) of [{label}] (Sénat). Som van de statussen = totaal (gecontroleerd). */
export function telAmendementenAN(lijst) {
  const per = new Map();
  for (const a of lijst) {
    const fr = a.sort ?? a.etat ?? "zonder status";
    const nl = a.sort ? (AMD_AN[a.sort] ?? null) : (AMD_ETAT[a.etat] ?? null);
    const k = fr;
    const e = per.get(k) ?? { fr, nl, aantal: 0 };
    e.aantal++; per.set(k, e);
  }
  return afsluitAmendementen([...per.values()], lijst.length);
}
export function telAmendementenSenaat(labels) {
  const per = new Map();
  for (const l of labels) {
    const fr = l || "zonder sort";
    const e = per.get(fr) ?? { fr, nl: l ? (AMD_SENAAT[l] ?? null) : "nog geen uitkomst vastgelegd", aantal: 0 };
    e.aantal++; per.set(fr, e);
  }
  return afsluitAmendementen([...per.values()], labels.length);
}
function afsluitAmendementen(perStatus, totaal) {
  perStatus.sort((a, b) => b.aantal - a.aantal || a.fr.localeCompare(b.fr));
  return { totaal, perStatus, somKlopt: perStatus.reduce((t, x) => t + x.aantal, 0) === totaal };
}

// ---------------------------------------------------------------------------
// Stemmingen: reconciliatie
// ---------------------------------------------------------------------------
/** Telt de fractietotalen op en vergelijkt ze exact met het totaal van de stemming. */
export function reconcilieer(totaal, fracties) {
  const som = { voor: 0, tegen: 0, onthouding: 0 };
  for (const f of fracties) { som.voor += f.voor; som.tegen += f.tegen; som.onthouding += f.onthouding; }
  const verschil = {};
  for (const k of ["voor", "tegen", "onthouding"]) if (som[k] !== totaal[k]) verschil[k] = { totaal: totaal[k], somFracties: som[k] };
  const geldig = [totaal.voor, totaal.tegen, totaal.onthouding, ...fracties.flatMap((f) => [f.voor, f.tegen, f.onthouding])].every(Number.isInteger);
  const ok = geldig && Object.keys(verschil).length === 0;
  return { status: ok ? "ok" : "afwijking", somFracties: som, verschil: ok ? undefined : verschil, reden: geldig ? undefined : "Ongeldige of ontbrekende aantallen in de bron." };
}

/** Per fractie: het aantal leden volgens de bron en hoeveel daarvan geen stem (voor, tegen of onthouding) uitbrachten. */
function zonderStemVelden(f) {
  const uitgebracht = f.voor + f.tegen + f.onthouding;
  return { leden: f.leden ?? null, geenStemUitgebracht: uitgebracht === 0, aantalZonderStem: f.leden == null ? null : Math.max(0, f.leden - uitgebracht) };
}

/** Fracties zonder één uitgebrachte stem (0 voor, 0 tegen, 0 onthouden) en het aantal leden zonder stem, zodat ze niet stil verdwijnen. */
function bouwNietGestemd(fracties, totaal) {
  const lijst = fracties.map((f) => ({ f, ...zonderStemVelden(f) }));
  const zonder = lijst.filter((x) => x.geenStemUitgebracht).map((x) => ({ fractie: x.f.fractie, leden: x.leden, nietStemmend: x.f.nietStemmend }));
  const ledenTotaal = lijst.every((x) => x.leden != null) ? lijst.reduce((t, x) => t + x.leden, 0) : null;
  return {
    fractiesZonderStem: zonder,
    aantalZonderStemTotaal: ledenTotaal == null ? null : ledenTotaal - totaal.voor - totaal.tegen - totaal.onthouding,
    ledenTotaal, nonVotantsBron: totaal.nietStemmend,
    uitlegNl: "Leden die geen stem uitbrachten (voor, tegen of onthouding) staan niet in de uitslag; non-votants zijn leden die volgens de bron niet konden of mochten stemmen (bijvoorbeeld de voorzitter van de zitting).",
    bron: "Assemblée nationale, Scrutins (nombreMembresGroupe, nonVotants)"
  };
}

/**
 * Nodige meerderheid met uitleg-velden. De Assemblée nationale levert het aantal uitgebrachte stemmen (zonder onthoudingen) en het vereiste aantal zelf;
 * voor het Sénat wordt het vereiste aantal berekend (gewone meerderheid: de helft van de uitgebrachte stemmen plus een), en dat staat erbij.
 */
export function bouwMeerderheid({ voor, tegen, onthouding, votanten = null, uitgebracht, vereist, bron, berekend = false }) {
  const som = voor + tegen;
  const klopt = uitgebracht === null || uitgebracht === som;
  const uit = uitgebracht ?? som;
  const eis = vereist ?? (Math.floor(uit / 2) + 1);
  return {
    votanten, uitgebracht: uit, vereist: eis, voor, tegen, onthoudingen: onthouding, onthoudingenTellenMee: false,
    gehaald: voor >= eis, uitgebrachtKlopt: klopt, vereistBerekend: berekend || vereist === null,
    uitlegNl: `${voor} van ${uit} uitgebrachte stemmen (voor en tegen): ${voor >= eis ? "dat is genoeg" : "dat is niet genoeg"}, er waren ${eis} stemmen voor nodig. Onthoudingen (${onthouding}) tellen niet mee.`,
    regelNl: "Gewone meerderheid: meer dan de helft van de uitgebrachte stemmen, zonder de onthoudingen.",
    bron
  };
}

/**
 * AN-stemming. `ctx.organe(ref)` geeft {afkorting, naam} of null; `ctx.fractieOp(acteurRef, datum)` geeft
 * {status:'ok', ref} | {status:'geen'|'dubbel'|'acteur-ontbreekt'} (uit de AMO30-mandaten).
 */
export function bouwStemmingAN(scrutinJson, ctx, rol = null) {
  const s = scrutinJson.scrutin ?? scrutinJson;
  const datum = dag(s.dateScrutin);
  const dec = s.syntheseVote?.decompte ?? {};
  const totaal = { voor: num(dec.pour), tegen: num(dec.contre), onthouding: num(dec.abstentions), nietStemmend: num(dec.nonVotants) };
  const groepen = arr(s.ventilationVotes?.organe?.groupes?.groupe);
  const fracties = groepen.map((g) => {
    const p = g.vote?.decompteVoix ?? {};
    const o = ctx.organe(g.organeRef);
    return {
      // naamVoluit = de officiële naam van het groep op de stemdatum (organ uit AMO30; UDR: de naam die bij de datum hoort); statusOfficieel alleen als de
      // open data `positionPolitique` (opposition, minoritaire, majoritaire; art. 51-1 Règlement) invullen, anders null. Nooit een links-rechts-indeling.
      fractie: o ? { id: g.organeRef, afkorting: o.afkorting, naam: o.naam, naamVoluit: o.naam, statusOfficieel: o.positie ?? null, statusOfficieelBron: o.positie ? "Assemblée nationale, open data (organe, positionPolitique)" : null } : { id: g.organeRef, afkorting: null, naam: null, onbekend: true },
      voor: num(p.pour), tegen: num(p.contre), onthouding: num(p.abstentions), nietStemmend: num(p.nonVotants),
      leden: num(g.nombreMembresGroupe),
      _nominatief: g.vote?.decompteNominatif
    };
  });
  const rec = reconcilieer(totaal, fracties);
  // Fractie op de stemdatum: de nominatieve stemmen opnieuw indelen via de GP-mandaten (AMO30) en vergelijken met het gepubliceerde groepstotaal.
  const controle = controleerFractieOpDatum(fracties, datum, ctx);
  const uit = {
    id: s.uid, ...kamerVelden("AN"), datum, titelFr: String(s.titre ?? "").trim(), rol,
    uitkomstFr: s.sort?.libelle ?? null, uitkomstCode: s.sort?.code ?? null, uitkomstNl: uitkomstNl(s.sort?.code),
    totaal, reconciliatie: { status: rec.status, ...(rec.verschil ? { verschil: rec.verschil } : {}), ...(rec.reden ? { reden: rec.reden } : {}) },
    fractieOpStemdatum: controle.samenvatting,
    meerderheid: bouwMeerderheid({ voor: totaal.voor, tegen: totaal.tegen, onthouding: totaal.onthouding, votanten: num(s.syntheseVote?.nombreVotants), uitgebracht: num(s.syntheseVote?.suffragesExprimes), vereist: num(s.syntheseVote?.nbrSuffragesRequis), bron: "Assemblée nationale, Scrutins (syntheseVote)" }),
    bron: { naam: "Assemblée nationale, Scrutins", url: `https://www.assemblee-nationale.fr/dyn/17/scrutins/${s.numero}` }
  };
  // Bij een afwijking worden de fractietotalen niet als waarheid getoond.
  uit.nietGestemd = rec.status === "ok" ? bouwNietGestemd(fracties, totaal) : onbekend("Fractietotalen niet als waarheid getoond.");
  uit.fracties = rec.status === "ok"
    ? fracties.map((f, i) => ({ fractie: f.fractie, voor: f.voor, tegen: f.tegen, onthouding: f.onthouding, nietStemmend: f.nietStemmend, ...zonderStemVelden(f), fractieOpStemdatum: controle.perGroep[i] }))
    : onbekend("Fractietotalen tellen niet exact op tot het totaal van de stemming; niet als waarheid getoond.");
  return uit;
}

function controleerFractieOpDatum(fracties, datum, ctx) {
  const perGroep = [];
  let afwijkend = 0, onbekendAantal = 0, bevestigd = 0, nietControleerbaar = 0;
  for (const f of fracties) {
    const nom = f._nominatief;
    if (!nom || !ctx.fractieOp) { perGroep.push({ status: "niet-gecontroleerd" }); nietControleerbaar++; continue; }
    if (f.fractie.onbekend) { perGroep.push({ status: "onbekend", reden: `Groep-id ${f.fractie.id} bestaat niet in de mandatenbron (AMO30); fractie niet te bevestigen.` }); onbekendAantal++; continue; }
    const via = { pour: 0, contre: 0, abstentions: 0 };
    let ontbreekt = 0;
    for (const [pos, sleutel] of [["pours", "pour"], ["contres", "contre"], ["abstentions", "abstentions"]]) {
      for (const v of arr(nom[pos]?.votant)) {
        const r = ctx.fractieOp(v.acteurRef, datum);
        if (r.status === "ok" && r.ref === f.fractie.id) via[sleutel]++;
        else ontbreekt++;
      }
    }
    if (via.pour === f.voor && via.contre === f.tegen && via.abstentions === f.onthouding && ontbreekt === 0) { perGroep.push({ status: "bevestigd" }); bevestigd++; }
    else { perGroep.push({ status: "afwijkend", reden: `${ontbreekt} nominatieve stem(men) vallen op de stemdatum volgens de mandaten niet in deze fractie (bijvoorbeeld een eendaags overgangsmandaat); gepubliceerd groepstotaal blijft staan.` }); afwijkend++; }
  }
  const status = afwijkend === 0 && onbekendAantal === 0 && nietControleerbaar === 0 ? "bevestigd" : "gedeeltelijk-bevestigd";
  return { perGroep, samenvatting: { status, bevestigd, afwijkend, onbekend: onbekendAantal, nietGecontroleerd: nietControleerbaar } };
}

/**
 * Sénat-stemming: de bron publiceert geen fractietotalen; ze worden berekend uit de stemregels en het groepslidmaatschap
 * op de stemdatum. Lukt de exacte optelling niet, dan staan de fractietotalen op onbekend.
 * @param scr {sesann, scrnum, datum, titel, pour, contre, votants, exprimes}
 * @param stemmen [[matricule, positiecode]]  (1 voor, 2 tegen, 3 onthouding, 4 niet-stemmend)
 * @param fractieOp (matricule, datum) => {status:'ok', code, naam} | {status}
 */
export function bouwStemmingSenaat(scr, stemmen, fractieOp, rol = null) {
  const totaal = { voor: scr.pour, tegen: scr.contre, onthouding: Math.max(0, scr.votants - scr.exprimes), nietStemmend: null };
  const basis = {
    id: `senat-${scr.sesann}-${scr.scrnum}`, ...kamerVelden("SN"), datum: scr.datum, titelFr: scr.titel, rol, totaal,
    meerderheid: bouwMeerderheid({ voor: scr.pour, tegen: scr.contre, onthouding: totaal.onthouding, votanten: scr.votants, uitgebracht: scr.exprimes, vereist: null, bron: "Sénat, scrutins publics (suffrages exprimés); het vereiste aantal is berekend", berekend: true }),
    bron: { naam: "Sénat, scrutins publics", url: `https://www.senat.fr/scrutin-public/${scr.sesann}/scr${scr.sesann}-${scr.scrnum}.html` }
  };
  if (!stemmen || stemmen.length === 0) return { ...basis, reconciliatie: { status: "niet-te-berekenen" }, fracties: onbekend("Geen stemregels in de bron voor deze stemming.") };
  const per = new Map();
  let zonderFractie = 0;
  for (const [mat, pos] of stemmen) {
    const f = fractieOp(mat, scr.datum);
    const sleutel = f.status === "ok" ? f.code : "?";
    if (f.status !== "ok") zonderFractie++;
    // Het Sénat gebruikt interne groepscodes (UMP, LREM, CRC, RTLI, ...) die niet meer de officiële naam zijn. `id` blijft de code uit de bron
    // (stabiel), `afkorting` en `naam` zijn de officiële groepsnamen uit de Sénat-open data (zie ververs.mjs, `senaatGroepNaam`).
    const e = per.get(sleutel) ?? { fractie: sleutel === "?" ? { id: null, afkorting: null, naam: null, onbekend: true } : { id: f.code, codeBron: f.code, afkorting: f.afkorting ?? f.naam ?? null, naam: f.naam ?? null, naamVoluit: f.naam ?? null, statusOfficieel: null, statusOfficieelBron: null }, voor: 0, tegen: 0, onthouding: 0, nietStemmend: 0 };
    if (pos === "1") e.voor++; else if (pos === "2") e.tegen++; else if (pos === "3") e.onthouding++; else e.nietStemmend++;
    per.set(sleutel, e);
  }
  const fracties = [...per.values()].sort((a, b) => (b.voor + b.tegen + b.onthouding) - (a.voor + a.tegen + a.onthouding));
  const rec = reconcilieer(totaal, fracties);
  const fractieOpStemdatum = { status: zonderFractie === 0 ? "bevestigd" : "gedeeltelijk-bevestigd", senatorenZonderFractieOpDatum: zonderFractie };
  return {
    ...basis, reconciliatie: { status: rec.status, ...(rec.verschil ? { verschil: rec.verschil } : {}) }, fractieOpStemdatum,
    berekend: true, berekeningNl: "Het Sénat publiceert geen fractietotalen in de open data; ze zijn berekend uit de individuele stemmen en het groepslidmaatschap op de stemdatum.",
    fracties: rec.status === "ok" ? fracties : onbekend("Berekende fractietotalen tellen niet exact op tot het totaal van de stemming; niet als waarheid getoond.")
  };
}


// ---------------------------------------------------------------------------
// Stemmingen verrijken: omvang, hoofdstemming, Nederlands opschrift, uitkomst van de Sénat-stemmingen
// ---------------------------------------------------------------------------
/** Waarover gaat een stemming? Vaste regels op de Franse titel uit de bron: geheel, deel, artikel, amendement, motie of overig. */
export function stemmingOmvang(titelFr) {
  const t = String(titelFr ?? "").toLowerCase().replace(/\s+/g, " ");
  if (/motion|question préalable|exception d.irrecevabilité|renvoi en commission/.test(t)) return "motie";
  if (/amendement/.test(t)) return "amendement";
  if (/(première|deuxième|seconde|troisième) partie|\bpartie\b/.test(t)) return "deel";
  if (/\barticle\b/.test(t) && !/l.?ensemble/.test(t)) return "artikel";
  if (/l.{0,2}ensemble (du|de la|des|d.un|de l)/.test(t) || /^sur l.{0,2}ensemble/.test(t)) return "geheel";
  return "overig";
}
const DEEL_NL = { "première": "eerste", "deuxième": "tweede", "seconde": "tweede", "troisième": "derde" };

/**
 * Nederlands opschrift uit vaste regels op basis van brongegevens (omvang uit de titel, lezing uit de procedurestap waarin de datum valt, kamer).
 * Voorbeeld: "Eindstemming over het hele wetsontwerp, eerste lezing, Nationale Assemblee". De Franse titel blijft in `titelFr`.
 */
export function stemmingOpschrift(st, procedure, oorsprongSoort) {
  const tekst = oorsprongSoort === "parlementslid" ? "wetsvoorstel" : "wetsontwerp";
  const t = String(st.titelFr ?? "").toLowerCase();
  const stap = (procedure ?? []).find((x) => x.eersteDatum && x.laatsteDatum && st.datum >= x.eersteDatum && st.datum <= x.laatsteDatum && (x.code === "CMP" || x.code.startsWith(st.kamerCode)));
  const cmpTekst = /commission mixte paritaire/.test(t) && /texte (élaboré|de la commission)|conclusions? de la commission/.test(t);
  const lezing = cmpTekst ? "tekst van de gezamenlijke commissie" : (stap?.lezing ?? (/première lecture/.test(t) ? "eerste lezing" : /nouvelle lecture/.test(t) ? "nieuwe lezing" : /lecture définitive/.test(t) ? "definitieve lezing" : null));
  const deel = /(première|deuxième|seconde|troisième) partie/.exec(t)?.[1];
  let kop;
  switch (st.omvang) {
    case "geheel": kop = cmpTekst ? `Stemming over de tekst van de gezamenlijke commissie` : `Eindstemming over het hele ${tekst}`; break;
    case "deel": kop = `Stemming over het ${DEEL_NL[deel] ?? "eerste"} deel van het ${tekst}`; break;
    case "motie": kop = /motion de censure/.test(t) ? "Stemming over een motie van wantrouwen" : "Stemming over een motie"; break;
    case "amendement": kop = `Stemming over een amendement op het ${tekst}`; break;
    case "artikel": kop = `Stemming over een artikel van het ${tekst}`; break;
    default: kop = `Stemming over het ${tekst}`;
  }
  return [kop, cmpTekst ? null : lezing, st.kamer].filter(Boolean).join(", ");
}

/**
 * `onderwerpNl`: in gewone taal waar de stemming over ging. Alleen vaste regels op bronvelden (omvang uit de Franse titel, kamer, lezing uit de
 * procedurestap, tekstsoort uit de oorsprong); geen eigen interpretatie van de inhoud van de tekst.
 */
export function stemmingOnderwerp(st, procedure, oorsprongSoort) {
  const tekst = oorsprongSoort === "parlementslid" ? "wetsvoorstel" : "wetsontwerp";
  const t = String(st.titelFr ?? "").toLowerCase();
  const kamer = st.kamerCode === "SN" ? "de Senaat" : st.kamerCode === "AN" ? "de Nationale Assemblee" : (st.kamer ?? "de kamer");
  const stap = (procedure ?? []).find((x) => x.eersteDatum && x.laatsteDatum && st.datum >= x.eersteDatum && st.datum <= x.laatsteDatum && (x.code === "CMP" || x.code.startsWith(st.kamerCode)));
  const cmpTekst = /commission mixte paritaire/.test(t) && /texte (élaboré|de la commission)|conclusions? de la commission/.test(t);
  const lezing = cmpTekst ? null : (stap?.lezing ?? (/première lecture/.test(t) ? "eerste lezing" : /nouvelle lecture/.test(t) ? "nieuwe lezing" : /lecture définitive/.test(t) ? "definitieve lezing" : null));
  const deel = /(première|deuxième|seconde|troisième) partie/.exec(t)?.[1];
  const uit = (x) => x;
  switch (st.omvang) {
    case "geheel":
      return cmpTekst ? uit(`Of ${kamer} de tekst aanneemt waarover de gezamenlijke commissie van beide kamers (commission mixte paritaire) het eens werd.`) : uit(`Of ${kamer} het hele ${tekst} aanneemt${lezing ? `, in ${lezing}` : ""}.`);
    case "deel": return uit(`Of ${kamer} het ${DEEL_NL[deel] ?? "eerste"} deel van het ${tekst} aanneemt${lezing ? `, in ${lezing}` : ""}.`);
    case "motie":
      if (/motion de censure/.test(t)) return "Of de Nationale Assemblee de regering wegstuurt (motie van wantrouwen).";
      if (/question préalable/.test(t)) return `Of ${kamer} het ${tekst} helemaal niet behandelt (voorafgaande vraag, question préalable).`;
      if (/exception d.irrecevabilité/.test(t)) return `Of het ${tekst} onontvankelijk is, bijvoorbeeld omdat het in strijd zou zijn met de Grondwet (exception d'irrecevabilité).`;
      if (/renvoi en commission/.test(t)) return `Of het ${tekst} teruggestuurd wordt naar de commissie (renvoi en commission).`;
      return "Een motie over de behandeling van de tekst.";
    case "amendement": return `Of een voorstel (amendement) om een onderdeel van het ${tekst} te wijzigen wordt aangenomen.`;
    case "artikel": return `Of een artikel van het ${tekst} wordt aangenomen.`;
    default: return `Een stemming over het ${tekst}; de officiële titel staat in het Frans bij de stemming.`;
  }
}

/** Een groot dossier (de begroting 2027 heeft ruim 790 stemmingen, 6,8 MB) bewaart voor amendementen en artikelen alleen de totalen; de fractieverdeling blijft voor de stemmingen over het geheel, een deel, een motie en overig. */
export const COMPRIMEER_VANAF = 150;
export function comprimeerStemmingen(stemmingen) {
  if (stemmingen.length <= COMPRIMEER_VANAF) return;
  for (const st of stemmingen) {
    if (st.omvang !== "amendement" && st.omvang !== "artikel") continue;
    st.gecomprimeerd = true;
    delete st.nietGestemd; delete st.fractieOpStemdatum;
    st.fracties = onbekend(`Bij dit grote dossier (${stemmingen.length} stemmingen) worden voor amendementen en artikelen geen fractietotalen bewaard; de totalen staan er wel.`);
  }
}

const POSITIEF = /^(adopt|modifi|accord|considéré comme adopté)/i, NEGATIEF = /^(rejet|désaccord|non adopt)/i;
/**
 * Uitkomst van een Sénat-stemming over het geheel: de Sénat-scrutins in de open data hebben geen uitkomstveld, maar het AN-dossier legt
 * het besluit van het Sénat per datum vast (SN*-DEC en CMP-DEBATS-SN-DEC). Alleen gebruikt als het besluit op dezelfde datum valt én niet
 * tegenspreekt wat de tellingen zeggen (aangenomen mag niet bij meer tegen dan voor, verworpen niet bij meer voor dan tegen).
 */
export function senaatUitkomst(st, procedure) {
  const kandidaten = (procedure ?? []).flatMap((p) => p.besluiten.filter((b) => b.kamerCode === "SN" && b.datum === st.datum));
  if (kandidaten.length !== 1) return null;
  const b = kandidaten[0], { voor, tegen } = st.totaal;
  if (POSITIEF.test(b.uitkomstFr) && voor <= tegen) return null;
  if (NEGATIEF.test(b.uitkomstFr) && voor > tegen) return null;
  return { uitkomstFr: b.uitkomstFr, uitkomstNl: b.uitkomstNl, uitkomstBron: { naam: "Besluit van het Sénat volgens het dossier législatif (AN)", act: b.act } };
}

/**
 * Voegt aan elke stemming omvang, rol, Nederlands opschrift en (Sénat) uitkomst toe en kiest de hoofdstemming.
 * Rol "besluit" = alleen stemming over het geheel (of over de CMP-tekst); delen, artikelen, amendementen en moties zijn "gekoppeld".
 * Hoofdstemming: de nieuwste stemming over het geheel van de Nationale Assemblee; zijn er geen, dan de nieuwste van de Senaat.
 */
export function verrijkStemmingen(stemmingen, procedure, oorsprongSoort) {
  for (const st of stemmingen) {
    st.omvang = stemmingOmvang(st.titelFr);
    st.rol = st.omvang === "geheel" ? "besluit" : "gekoppeld";
    st.opschriftNl = stemmingOpschrift(st, procedure, oorsprongSoort);
    st.onderwerpNl = stemmingOnderwerp(st, procedure, oorsprongSoort);
    if (st.kamerCode === "SN" && !st.uitkomstFr) {
      const u = st.omvang === "geheel" ? senaatUitkomst(st, procedure) : null;
      st.uitkomstFr = u?.uitkomstFr ?? null; st.uitkomstNl = u?.uitkomstNl ?? null; if (u) st.uitkomstBron = u.uitkomstBron;
    }
  }
  const nieuwste = (k) => stemmingen.filter((s) => s.rol === "besluit" && s.kamerCode === k).sort((a, b) => b.datum.localeCompare(a.datum) || b.id.localeCompare(a.id))[0];
  const geheel = nieuwste("AN") ?? nieuwste("SN");
  if (geheel) return geheel.id;
  // Geen stemming over het geheel in de bron (bijvoorbeeld de begroting: artikel 49.3, de Senaat-eindstemming staat niet in de open data):
  // dan de nieuwste stemming over een deel, bij voorkeur van de Nationale Assemblee; het opschrift zegt dan welk deel.
  const deel = (k) => stemmingen.filter((s) => s.omvang === "deel" && s.kamerCode === k).sort((a, b) => b.datum.localeCompare(a.datum) || b.id.localeCompare(a.id))[0];
  const gekozen = deel("AN") ?? deel("SN");
  if (gekozen) { gekozen.rol = "besluit"; gekozen.hoofdstemmingReden = "Geen stemming over het geheel in de bron; dit is de nieuwste stemming over een deel van de tekst."; }
  return gekozen?.id ?? null;
}

// ---------------------------------------------------------------------------
// Stand in een korte Nederlandse zin (voor het contextregister) en geldigheidsperiode
// ---------------------------------------------------------------------------
export const NAAFRONDING_MAANDEN = 6;
const MAANDEN_NL = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
export const datumKort = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d ?? ""); return m ? `${Number(m[3])} ${MAANDEN_NL[Number(m[2]) - 1]} ${m[1]}` : ""; };
export function plusMaanden(datum, n) {
  const d = new Date(datum + "T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Automatisch uit de procedurestand: "Wet sinds 12 mei 2025", "Verworpen in eerste lezing", "Nog geen wet: nieuwe lezing in de Nationale Assemblee",
 * "Nog geen wet: stand onzeker". Maximaal 120 tekens. `afgerondOp` is de datum van afkondiging of van de definitieve verwerping (anders null).
 */
export function bouwStand({ procedure, afkondiging, procedureStand, uitkomst }) {
  const klaar = (stand, afgerondOp = null) => ({ stand: stand.slice(0, 120), afgerondOp });
  if (afkondiging && !afkondiging.onbekend) return klaar(`Wet sinds ${datumKort(afkondiging.datum)}`, afkondiging.datum);
  const laatste = [...procedure].filter((x) => x.laatsteDatum).sort((a, b) => a.laatsteDatum.localeCompare(b.laatsteDatum)).at(-1) ?? procedure.at(-1);
  if (uitkomst && !uitkomst.onbekend && uitkomst.definitief === false && /^rejet/i.test(uitkomst.fr ?? "") && laatste) {
    const b = laatste.besluiten.at(-1);
    return klaar(`Geen wet: verworpen in ${laatste.lezing ?? "behandeling"}${b?.datum ? ` (${datumKort(b.datum)})` : ""}`.replace(/ in behandeling/, ""), b?.datum ?? laatste.laatsteDatum);
  }
  if (procedureStand?.mogelijkVerouderd) return klaar("Nog geen wet: stand onzeker");
  if (!laatste) return klaar("Nog geen wet: stand onbekend");
  const waar = laatste.code === "CMP" || laatste.code === "CMPTEKST" ? "gezamenlijke commissie van beide kamers" : laatste.code === "CC" ? "Grondwettelijke raad" : `${laatste.lezing} in de ${laatste.instelling}`;
  const rest = laatste.besluiten.at(-1);
  if (laatste.code === "CC" || laatste.code === "PROM") return klaar(`Nog geen wet: bij de ${waar}`);
  return klaar(rest ? `Nog geen wet: ${waar} afgerond, vervolg nog niet in de bron` : `Nog geen wet: ${waar}`);
}

// ---------------------------------------------------------------------------
// Légifrance: huidig formaat https://www.legifrance.gouv.fr/jorf/id/<JORFTEXT-id>
// ---------------------------------------------------------------------------
/** Zoekt een JORFTEXT-id in de aangeleverde bronwaarden (AN infoJO.urlLegifrance, Sénat url_jo, url_jo2, url_jo3). */
export function jorfTextId(...bronnen) {
  for (const b of bronnen) { const m = /JORFTEXT\d{12}/.exec(String(b ?? "")); if (m) return m[0]; }
  return null;
}
/** Huidige Légifrance-link, alleen op basis van een id uit de bron; het oude formaat (WAspad/UnTexteDeJorf, 403) wordt nooit teruggegeven. */
export function legifranceUrl(id) { return id ? `https://www.legifrance.gouv.fr/jorf/id/${id}` : null; }
const https = (u) => (typeof u === "string" ? u.replace(/^http:\/\//, "https://") : u);

// ---------------------------------------------------------------------------
// Volledige fractienaam (bijvoorbeeld UDR)
// ---------------------------------------------------------------------------
/**
 * Een AN-organ kan als `libelle` alleen de afkorting hebben (groep UDR tot 4-9-2025: libelle "UDR"). De bron geeft de volledige naam
 * in het opvolgende organ van dezelfde afkorting in dezelfde legislatuur (UDR vanaf 5-9-2025: "Union des droites pour la République").
 * `alleGroepen`: [{uid, libelle, libelleAbrev, dateDebut, dateFin}] (alleen GP-organen van de legislatuur). Geen volledige naam te vinden: libelle blijft.
 */
export function volledigeFractienaam(organ, alleGroepen) {
  if (!organ?.libelle) return organ?.libelle ?? null;
  if (organ.libelle.trim().toLowerCase() !== String(organ.libelleAbrev ?? "").trim().toLowerCase()) return organ.libelle;
  const langer = (alleGroepen ?? []).filter((g) => g.uid !== organ.uid && g.libelleAbrev === organ.libelleAbrev && g.libelle && g.libelle.length > organ.libelle.length);
  if (!langer.length) return organ.libelle;
  // Het dichtst bij dit organ in de tijd (aansluitend op de einddatum of de begindatum).
  const ref = organ.dateFin ?? organ.dateDebut ?? "";
  langer.sort((a, b) => Math.abs(new Date(a.dateDebut ?? "1970-01-01") - new Date(ref || "1970-01-01")) - Math.abs(new Date(b.dateDebut ?? "1970-01-01") - new Date(ref || "1970-01-01")));
  return langer[0].libelle;
}

// ---------------------------------------------------------------------------
// Oorsprong, status en het volledige dossier
// ---------------------------------------------------------------------------
/** Oorsprong: regering bij een projet de loi, parlementslid (met fractie op de depotdatum) bij een proposition de loi. */
export function bouwOorsprong(d, ctx) {
  const proc = d.procedureParlementaire?.libelle ?? "";
  const soort = /^Projet de loi/i.test(proc) ? "regering" : /^Proposition de loi/i.test(proc) ? "parlementslid" : null;
  const depot = platteActes(d).find((a) => /-DEPOT$/.test(a.codeActe));
  const datum = dag(depot?.dateActe);
  const indieners = arr(d.initiateur?.acteurs?.acteur).map((a) => {
    const p = ctx.acteur(a.acteurRef);
    const f = soort === "parlementslid" && datum ? ctx.fractieOp(a.acteurRef, datum) : null;
    const fractie = f?.status === "ok" ? ctx.organe(f.ref) : null;
    return { naam: p ? `${p.voornaam} ${p.naam}`.trim() : null, acteurId: a.acteurRef, fractie: soort === "parlementslid" ? (fractie ? { id: f.ref, afkorting: fractie.afkorting, naam: fractie.naam } : onbekend("Fractie op de depotdatum niet vast te stellen.")) : undefined };
  });
  return { soort: soort ?? onbekend("Procedure niet herkend."), procedureFr: proc, depotDatum: datum, indieners: indieners.length ? indieners : onbekend("Geen indiener in de bron.") };
}

/** Huidige status: in de taal van de bron en een Nederlandse uitleg. Alleen afgeleid uit vastgelegde feiten. */
export function bouwStatus({ procedure, afkondiging, senaat, procedureStand = null, uitkomst = null }) {
  const besluiten = procedure.flatMap((st) => st.besluiten.map((b) => ({ ...b, stap: st })));
  besluiten.sort((a, b) => (a.datum ?? "").localeCompare(b.datum ?? ""));
  const laatsteBesluit = besluiten.at(-1) ?? null;
  // Laatste stap = de stap met de recentste vastgelegde datum (CC en afkondiging tellen mee als ze een datum hebben).
  const laatsteStap = [...procedure].filter((st) => st.laatsteDatum).sort((a, b) => a.laatsteDatum.localeCompare(b.laatsteDatum)).at(-1) ?? procedure.at(-1) ?? null;
  const senaatFr = senaat?.status?.fr ?? null;
  const delen = [];
  let fr;
  const verworpen = !!uitkomst && !uitkomst.onbekend && uitkomst.definitief === false && /^rejet/i.test(uitkomst.fr ?? "");
  if (verworpen) {
    const b = besluiten.at(-1);
    fr = `${b.stap.naamFr ?? b.stap.code}: ${b.uitkomstFr}`;
    return { fr, senaatFr, onzeker: false, nl: `Geen wet: verworpen in de ${b.stap.lezing ?? "behandeling"} door de ${b.stap.instelling} op ${datumKort(b.datum)}.`, afloop: "verworpen", afgeleidUit: "vastgelegde procedurestappen (de Assemblée nationale publiceert geen statusveld)" };
  }
  if (!afkondiging.onbekend) {
    fr = `Promulgué: loi n° ${afkondiging.wetNummer}`;
    delen.push(`Afgekondigd als wet nr. ${afkondiging.wetNummer} op ${datumKort(afkondiging.datum)}${afkondiging.jo?.datum ? `, gepubliceerd in het Journal officiel van ${datumKort(afkondiging.jo.datum)}` : ""}.`);
  } else if (laatsteStap && (!laatsteBesluit || laatsteStap.besluiten.length === 0)) {
    fr = laatsteStap.naamFr ?? laatsteStap.code;
    delen.push(`Laatste vastgelegde stap: ${laatsteStap.naamNl ?? laatsteStap.code}${laatsteStap.stapDatum ? ` (${datumKort(laatsteStap.stapDatum)})` : ""}; nog geen besluit in de bron.`);
    if (laatsteBesluit) delen.push(`Laatste vastgelegde besluit daarvoor: ${laatsteBesluit.stap.naamNl ?? laatsteBesluit.stap.code}, ${laatsteBesluit.uitkomstNl ?? `«${laatsteBesluit.uitkomstFr}»`} op ${datumKort(laatsteBesluit.datum)}.`);
  } else if (laatsteBesluit) {
    fr = `${laatsteBesluit.stap.naamFr ?? laatsteBesluit.stap.code}: ${laatsteBesluit.uitkomstFr}`;
    delen.push(`Laatste vastgelegde besluit: ${laatsteBesluit.stap.naamNl ?? laatsteBesluit.stap.code}, ${laatsteBesluit.uitkomstNl ?? `«${laatsteBesluit.uitkomstFr}»`} op ${datumKort(laatsteBesluit.datum)}.`);
  } else { fr = null; delen.push("Geen procedurestappen in de bron."); }
  if (senaatFr && afkondiging.onbekend) delen.push(`Status volgens het Sénat: ${senaat.status.nl ? senaat.status.nl : `«${senaatFr}»`}.`);
  if (afkondiging.onbekend) delen.push("Niet afgekondigd in de bron.");
  // Een lopend dossier waarvan de laatste stap nog geen besluit heeft: de open data kan achterlopen, dus geen afgeleide status "loopt".
  const onzeker = !!procedureStand?.mogelijkVerouderd;
  if (onzeker) delen.unshift("Stand onzeker: de open data kunnen achterlopen op de officiële dossierpagina's van de Nationale Assemblee en de Senaat.");
  return { fr, senaatFr, onzeker, nl: delen.join(" "), afgeleidUit: "vastgelegde procedurestappen en het statusveld van het Sénat (de Assemblée nationale publiceert geen statusveld)" };
}

export function bouwSenaatStatus(loi, etaloiLib, deccocLib) {
  if (!loi) return null;
  return {
    status: { fr: etaloiLib ?? null, code: loi.etaloicod ?? null, nl: SENAAT_STATUS_NL[loi.etaloicod] ?? null },
    conseilConstitutionnel: loi.deccoccod ? { fr: deccocLib ?? null, code: loi.deccoccod } : null,
    afkondiging: loi.date_loi ? { datum: dag(loi.date_loi), wetNummer: loi.numero ?? null, joDatum: dag(loi.loidatjo) } : null
  };
}

/**
 * Hoofdstemming van het Sénat: de nieuwste Sénat-stemming over het geheel, anders de nieuwste stemming "sur l'ensemble" van een deel van de tekst
 * (bijvoorbeeld de begroting: het Sénat stemt over het geheel van de eerste partie). Alleen als de fractietotalen exact optellen (reconciliatie "ok").
 */
export function kiesSenaatHoofdstemming(stemmingen) {
  const kandidaten = stemmingen.filter((s) => s.kamerCode === "SN" && /sur l.{0,2}ensemble/i.test(s.titelFr ?? "") && s.omvang !== "motie" && s.omvang !== "amendement");
  const nieuwste = (l) => l.sort((a, b) => b.datum.localeCompare(a.datum) || b.id.localeCompare(a.id))[0];
  const gekozen = nieuwste(kandidaten.filter((s) => s.omvang === "geheel")) ?? nieuwste(kandidaten.filter((s) => s.omvang === "deel"));
  if (!gekozen) return { id: null, reden: "Geen stemming over het geheel (of over het geheel van een deel) van het Sénat in de open data." };
  const fractiesOk = gekozen.reconciliatie?.status === "ok" && Array.isArray(gekozen.fracties);
  return { id: gekozen.id, omvang: gekozen.omvang, fractiesPerFractie: fractiesOk, reden: gekozen.omvang === "geheel" ? null : "Het Sénat stemde over het geheel van een deel van de tekst; een stemming over het hele wetsontwerp staat niet in de open data.", fractiesReden: fractiesOk ? null : "De fractietotalen tellen niet exact op tot het totaal; ze worden niet getoond." };
}

/**
 * Artikel 49, lid 3 van de Grondwet: de regering kan een tekst "geacht aangenomen" laten gelden zonder stemming over het geheel, tenzij een motie van
 * wantrouwen wordt aangenomen. Het feit komt uit de besluiten van het dossier (uitkomst "considéré comme adopté ... article 49, alinéa 3").
 */
export function bouwArtikel493(procedure, stemmingen) {
  const besluiten = procedure.flatMap((st) => st.besluiten.map((b) => ({ ...b, stap: st })))
    .filter((b) => /considéré comme adopté.*article 49/i.test(b.uitkomstFr ?? ""));
  if (!besluiten.length) return { gebruikt: false, geldt: false };
  const moties = stemmingen.filter((s) => /motion de censure/i.test(s.titelFr ?? "")).map((s) => ({ id: s.id, datum: s.datum, datumNl: datumKort(s.datum), uitkomstNl: s.uitkomstNl ?? null, uitkomstFr: s.uitkomstFr ?? null, voor: s.totaal?.voor ?? null, vereist: s.meerderheid?.vereist ?? null }));
  return {
    gebruikt: true, geldt: true,
    besluiten: besluiten.map((b) => ({ stap: b.stap.code, stapNl: b.stap.naamNl, datum: b.datum, datumNl: datumKort(b.datum), kamer: b.kamer, uitkomstFr: b.uitkomstFr, uitkomstNl: b.uitkomstNl, act: b.act })),
    uitlegNl: "Voor deze tekst heeft de regering artikel 49, lid 3 van de Grondwet gebruikt: de tekst geldt als aangenomen door de Nationale Assemblee zonder stemming over het geheel, tenzij een motie van wantrouwen wordt aangenomen.",
    motiesVanWantrouwen: moties,
    bron: { naam: "Assemblée nationale, dossier législatif (besluit \"considéré comme adopté\")", url: null }
  };
}

/** Platte tijdlijn met één datum per gebeurtenis: elk besluit (ook het akkoord of het uitblijven van een akkoord in de gezamenlijke commissie) is een eigen regel. */
export function bouwTijdlijn(procedure) {
  const uit = [];
  for (const st of procedure) {
    for (const b of st.besluiten) uit.push({ soort: "besluit", stap: st.code, act: b.act, datum: b.datum, datumNl: datumKort(b.datum), kamerCode: b.kamerCode, kamer: b.kamer, kamerFr: b.kamerFr, tekstNl: b.nl ?? `${st.naamNl}: ${b.uitkomstNl ?? b.uitkomstFr}`, uitkomstFr: b.uitkomstFr, uitkomstNl: b.uitkomstNl });
    if (st.besluiten.length === 0 && st.stapDatum) uit.push({ soort: st.code === "CC" ? "grondwettelijke-raad" : st.code === "PROM" ? "afkondiging" : "stap-loopt", stap: st.code, act: null, datum: st.stapDatum, datumNl: datumKort(st.stapDatum), kamerCode: st.code, kamer: st.instelling, kamerFr: st.instellingFr, tekstNl: st.naamNl, uitkomstFr: null, uitkomstNl: null });
  }
  return uit.sort((x, y) => (x.datum ?? "").localeCompare(y.datum ?? "") || (x.act ?? "").localeCompare(y.act ?? ""));
}

/** Voegt alles samen tot het dossierrecord dat wordt opgeslagen en door de API wordt getoond. */
export function bouwDossier({ cat, d, bronversieAN = null, bronnen, stemmingenAN, stemmingenSenaat, amendementenAN, amendementenSenaat, senaat, oorsprong, nu = new Date() }) {
  const procedure = bouwProcedure(d, nu);
  const afk = bouwAfkondiging(d, senaat?.joUrls ?? []);
  const stemmingen = [...stemmingenAN, ...stemmingenSenaat].sort((a, b) => (a.datum ?? "").localeCompare(b.datum ?? "") || a.id.localeCompare(b.id));
  const hoofdstemmingId = verrijkStemmingen(stemmingen, procedure, oorsprong?.soort);
  comprimeerStemmingen(stemmingen);
  const procedureStand = bouwProcedureStand(procedure, afk.afkondiging, bronversieAN, nu);
  const uitkomst = bouwUitkomst(procedure, afk);
  const stand = bouwStand({ procedure, afkondiging: afk.afkondiging, procedureStand, uitkomst });
  const afwijkingen = stemmingen.filter((s) => s.reconciliatie.status === "afwijking").length;
  const verworpen = !uitkomst.onbekend && uitkomst.definitief === false && /^rejet/i.test(uitkomst.fr ?? "");
  const nvt = (wat) => ({ onbekend: true, nietVanToepassing: true, reden: `Het ${wat} is verworpen; er is geen wet en dus geen ${wat === "wetsvoorstel" ? "afkondiging, uitspraak van de Grondwettelijke raad of inwerkingtreding" : "afkondiging"}.` });
  const afkUit = verworpen ? { afkondiging: nvt("wetsvoorstel"), conseilConstitutionnel: nvt("wetsvoorstel"), inwerkingtreding: nvt("wetsvoorstel") } : afk;
  return pasRecenteStemmingToe(voegBronnenToe({
    schemaVersie: SCHEMA_VERSIE, id: cat.id, thema: cat.thema,
    titelFr: d.titreDossier?.titre ?? null, titelNl: cat.titelNl,
    procedure: d.procedureParlementaire?.libelle ?? null,
    // Soort (wetsontwerp van de regering of wetsvoorstel van een parlementslid) en jaar van indiening, uit de bron.
    soortNl: oorsprong?.soort === "regering" ? "wetsontwerp (regering)" : oorsprong?.soort === "parlementslid" ? "wetsvoorstel (parlementslid)" : null,
    jaar: oorsprong?.depotDatum ? Number(oorsprong.depotDatum.slice(0, 4)) : null,
    oorsprong, procedurestappen: procedure,
    status: bouwStatus({ procedure, afkondiging: afk.afkondiging, senaat, procedureStand, uitkomst }),
    stand: stand.stand, afgerondOp: stand.afgerondOp, actiefTot: stand.afgerondOp ? plusMaanden(stand.afgerondOp, NAAFRONDING_MAANDEN) : null,
    procedureStand,
    // Alle vastgelegde besluiten op datum, ook die van de kamers over de CMP-tekst (Senaat en Nationale Assemblee), met kamer en uitkomst.
    besluitenTijdlijn: procedure.flatMap((st) => st.besluiten.map((b) => ({ stap: st.code, stapNl: st.naamNl, ...b }))).sort((x, y) => (x.datum ?? "").localeCompare(y.datum ?? "") || x.act.localeCompare(y.act)),
    amendementen: { assembleeNationale: amendementenAN ?? onbekend("Geen amendementen in de bron voor dit dossier."), senat: amendementenSenaat ?? onbekend("Geen Sénat-dossier gekoppeld of geen amendementen in de bron.") },
    stemmingen: { aantal: stemmingen.length, afwijkingen, hoofdstemmingId, hoofdstemmingSenaat: kiesSenaatHoofdstemming(stemmingen), lijst: stemmingen, opmerking: stemmingen.length ? undefined : "Geen stemmingen in de bron voor dit dossier." },
    uitkomst,
    afloop: verworpen ? { soort: "verworpen", ...(() => { const b = procedure.flatMap((st) => st.besluiten.map((x) => ({ ...x, stap: st }))).at(-1); return { stap: b.stap.code, kamer: b.kamer, kamerFr: b.kamerFr, lezing: b.stap.lezing, datum: b.datum, datumNl: datumKort(b.datum), uitkomstFr: b.uitkomstFr }; })() } : null,
    artikel493: bouwArtikel493(procedure, stemmingen),
    tijdlijn: bouwTijdlijn(procedure),
    ...afk, ...afkUit,
    senaat: senaat ?? (verworpen ? { onbekend: true, nietVanToepassing: true, reden: "Verworpen in de eerste kamer; het Sénat heeft het wetsvoorstel niet behandeld." } : onbekend("Geen gekoppeld Sénat-dossier in de bron.")),
    bronnen: { ...bronnen, dossierAN: `https://www.assemblee-nationale.fr/dyn/17/dossiers/${d.titreDossier?.titreChemin}` },
    controleStatus: afwijkingen > 0 ? "afwijking" : "ok"
  }), nu);
}

/** Bronlink per feitengroep (de controledatum staat in de index en komt bij het uitlezen mee). */
export function voegBronnenToe(dos) {
  const pagina = dos.bronnen.dossierAN;
  const set = (o, bron) => { if (o && !o.onbekend && !o.nietVanToepassing) o.bron = bron; };
  dos.titelBron = { naam: "Assemblée nationale, dossier législatif", url: pagina };
  set(dos.oorsprong, { naam: "Assemblée nationale, dossier législatif en mandaten", url: pagina });
  dos.procedurestappen.forEach((st) => { st.bron = { naam: "Assemblée nationale, dossier législatif", url: pagina }; });
  set(dos.status, { naam: "Afgeleid uit dossier législatif (AN) en dosleg (Sénat)", url: pagina });
  set(dos.amendementen.assembleeNationale, { naam: "Assemblée nationale, open data amendementen", url: dos.bronnen.amendementenAN });
  set(dos.amendementen.senat, { naam: "Sénat, Ameli", url: dos.bronnen.ameliSenaat });
  set(dos.afkondiging, { naam: "Assemblée nationale, dossier législatif (PROM-PUB)", url: dos.afkondiging?.jo?.url ?? pagina });
  set(dos.conseilConstitutionnel, { naam: "Conseil constitutionnel", url: dos.conseilConstitutionnel?.url ?? pagina });
  set(dos.uitkomst, { naam: "Afgeleid uit dossier législatif (AN)", url: pagina });
  if (dos.senaat && !dos.senaat.onbekend && !dos.senaat.nietVanToepassing) dos.senaat.bron = { naam: "Sénat, dosleg", url: dos.senaat.dossierUrl?.onbekend ? dos.bronnen.doslegSenaat : dos.senaat.dossierUrl };
  return dos;
}

/**
 * De open data kan achterlopen op de dossierpagina van de Assemblée (voorbeeld: op 4-12-2026 stond de CMP-uitkomst van
 * 26-11 en een nieuwe lezing nog niet in het bestand). Nieuwe stappen worden bij elke verversing automatisch opgepikt;
 * zolang een lopend dossier een laatste stap zonder besluit heeft, staat de stand als mogelijk verouderd met de bronversie.
 */
export const BRON_MAX_DAGEN = 2;
/**
 * Een stemming die nieuwer is dan de laatst vastgelegde procedurestap (voorbeeld: begroting 2027, Sénat: stap SN1 van 19 november, stemmingen tot en met 3 december).
 * Dan loopt de procedurestand in de open data achter op wat al gestemd is. Geeft { datum, datumNl, kamer, kamerCode } of null. Toekomstige datums tellen niet.
 */
export function recentsteStemming(dossier, nu = new Date()) {
  const laatste = dossier?.procedureStand?.laatsteStapInBron?.datum ?? null;
  if (!laatste || dossier?.afgerondOp || dossier?.afloop) return null;
  const vandaag = nu.toISOString().slice(0, 10);
  const s = (dossier?.stemmingen?.lijst ?? []).filter((x) => typeof x?.datum === "string" && /^\d{4}-\d{2}-\d{2}/.test(x.datum) && x.datum.slice(0, 10) <= vandaag && x.datum.slice(0, 10) > laatste.slice(0, 10))
    .sort((a, b) => b.datum.localeCompare(a.datum))[0];
  return s ? { datum: s.datum.slice(0, 10), datumNl: datumKort(s.datum.slice(0, 10)), kamer: s.kamer ?? null, kamerCode: s.kamerCode ?? null } : null;
}
/** Zet de recentere stemming in het dossier (veld `laatsteStemming`) en in de tijdlijn-regel van de lopende stap. Idempotent; haalt de markering weg als er geen recentere stemming is. */
export function pasRecenteStemmingToe(dossier, nu = new Date()) {
  const r = recentsteStemming(dossier, nu);
  if (r) dossier.laatsteStemming = r; else delete dossier.laatsteStemming;
  if (typeof dossier.stand === "string") {
    const basis = dossier.stand.replace(/ \(laatste stemming [^)]*\)$/, "");
    dossier.stand = r ? `${basis} (laatste stemming ${r.datumNl})` : basis;
  }
  for (const t of dossier.tijdlijn ?? []) {
    if (t.soort !== "stap-loopt") continue;
    delete t.laatsteStemming;
    if (r && t.stap === dossier.procedureStand?.laatsteStapInBron?.code) t.laatsteStemming = { datum: r.datum, datumNl: r.datumNl, kamer: r.kamer };
  }
  return dossier;
}
/** ISO-datum van de laatste procedurestap in beide kamers (nieuwste stapDatum of laatste handeling in de bron); null als er geen is. Toekomstige zittingen tellen niet mee. */
export function laatsteStapDatum(dossier) {
  const dat = [...(dossier?.procedurestappen ?? []).flatMap((st) => [st.stapDatum, st.laatsteDatum]), dossier?.procedureStand?.laatsteStapInBron?.datum]
    .filter((x) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}/.test(x)).map((x) => x.slice(0, 10)).sort();
  return dat.at(-1) ?? null;
}
export function bouwProcedureStand(procedure, afkondiging, bronversieAN, nu = new Date()) {
  const laatste = [...procedure].filter((s) => s.laatsteDatum).sort((a, b) => a.laatsteDatum.localeCompare(b.laatsteDatum)).at(-1) ?? null;
  // Een lopende stap zonder besluit is normaal (de behandeling loopt). "Onzeker" alleen als het bronbestand zelf te oud is om de actuele stap te kennen.
  const bronDatum = alleenDatum(bronversieAN);
  const bronOud = !bronDatum || (nu - new Date(bronDatum + "T00:00:00Z")) / 864e5 > BRON_MAX_DAGEN;
  const lopend = afkondiging.onbekend === true && !!laatste && laatste.besluiten.length === 0 && bronOud;
  return {
    bronversie: bronDatum, bronOud,
    laatsteStapInBron: laatste ? { code: laatste.code, datum: laatste.laatsteDatum } : null,
    mogelijkVerouderd: lopend,
    afgeleideStatus: lopend ? "stand-onzeker" : null,
    toelichting: lopend ? `Het bronbestand van de Assemblée nationale is van ${datumKort(bronDatum)} en de laatste stap heeft nog geen besluit; de dossierpagina kan nieuwer zijn. Controleer de bronlink.` : null
  };
}

function bouwUitkomst(procedure, afk) {
  if (!afk.afkondiging.onbekend) return { fr: "Loi promulguée", nl: "Aangenomen en afgekondigd als wet.", definitief: true };
  const laatste = procedure.flatMap((s) => s.besluiten.map((b) => ({ ...b, stap: s }))).sort((a, b) => (a.datum ?? "").localeCompare(b.datum ?? "")).at(-1);
  if (laatste && /^rejet/i.test(laatste.uitkomstFr) && procedure.length === 1) return { fr: laatste.uitkomstFr, nl: `Verworpen in de ${laatste.stap.lezing ?? "behandeling"} door de ${laatste.stap.instelling} op ${datumKort(laatste.datum)}. Geen wet.`, definitief: false };
  return onbekend("Nog geen definitieve uitkomst in de bron.");
}

// ---------------------------------------------------------------------------
// Controle van een dossierrecord (poort voor opslag) en versheid
// ---------------------------------------------------------------------------
/** Geeft een lijst problemen terug; leeg = het record mag worden bewaard. Een stemming met afwijking is geen blokkade: ze is gemarkeerd. */
export function valideerDossier(dos, cat) {
  const p = [];
  if (!dos || dos.schemaVersie !== SCHEMA_VERSIE) return ["schemaversie"];
  if (dos.id !== cat.id) p.push("id komt niet overeen met de catalogus");
  if (!dos.titelFr || typeof dos.titelFr !== "string") p.push("Franse titel ontbreekt");
  if (!dos.titelNl) p.push("Nederlandse titel ontbreekt");
  if (!Array.isArray(dos.procedurestappen) || dos.procedurestappen.length === 0) p.push("geen procedurestappen");
  for (const s of dos.procedurestappen ?? []) if (!s.code || !s.instelling) p.push("procedurestap zonder code of instelling: " + s.code);
  for (const k of ["assembleeNationale", "senat"]) { const a = dos.amendementen?.[k]; if (a && !a.onbekend && !a.somKlopt) p.push("amendementen " + k + ": som van de statussen klopt niet met het totaal"); }
  const ids = (dos.stemmingen?.lijst ?? []).map((s) => s.id);
  if (new Set(ids).size !== ids.length) p.push("dubbele stemming");
  for (const s of dos.stemmingen?.lijst ?? []) {
    if (!s.datum || !s.titelFr) p.push("stemming zonder datum of titel: " + s.id);
    if (s.reconciliatie.status === "ok" && s.fracties?.onbekend && !s.gecomprimeerd) p.push("stemming ok maar zonder fracties: " + s.id);
    if (s.reconciliatie.status === "afwijking" && !s.fracties?.onbekend) p.push("stemming met afwijking toont toch fractietotalen: " + s.id);
  }
  for (const [id, sv] of Object.entries(dos.stemverklaringen ?? {})) {
    const st = (dos.stemmingen?.lijst ?? []).find((x) => x.id === id);
    if (!st) { p.push("stemverklaringen bij onbekende stemming: " + id); continue; }
    if (sv.status === "ok") p.push(...valideerStemverklaringen(sv, st).map((x) => `stemverklaringen ${id}: ${x}`));
  }
  if (!dos.status?.nl) p.push("statusuitleg ontbreekt");
  return p;
}

/** Versheid van een opgeslagen dossier: ok, afwijking, terugval (verouderd) of uitval (geen opgeslagen versie). */
export function dossierGezondheid(index, id, nu = new Date(), maxDagen = 3) {
  const e = index?.[id];
  if (!e?.laatsteGeslaagdeControle) return { status: "uitval", laatsteGeslaagdeControle: null, geldigheidsdatum: null, geldigheidBasis: null, toelichting: "Nog geen gevalideerde versie opgeslagen." };
  const leeftijd = (nu - new Date(e.laatsteGeslaagdeControle)) / 864e5;
  const basis = { laatsteGeslaagdeControle: e.laatsteGeslaagdeControle, geldigheidsdatum: e.geldigheidsdatum ?? dag(e.laatsteGeslaagdeControle), geldigheidBasis: e.geldigheidsdatum ? "bron" : "controledatum" };
  if (leeftijd > maxDagen) return { status: "terugval", ...basis, toelichting: `Laatste geslaagde controle is ${Math.floor(leeftijd)} dagen oud; laatst gevalideerde versie wordt getoond.` };
  if (e.controleStatus === "afwijking") return { status: "afwijking", ...basis, toelichting: `${e.afwijkingen} stemming(en) met fractietotalen die niet optellen tot het totaal; die zijn niet als waarheid opgenomen.` };
  if (e.laatsteVerversing === "mislukt") return { status: "terugval", ...basis, toelichting: "De laatste verversing is mislukt of niet gevalideerd; laatst gevalideerde versie wordt getoond." };
  if (e.mogelijkVerouderd) return { status: "afwijking", ...basis, mogelijkVerouderd: true, toelichting: `Stand mogelijk verouderd: de laatste stap in de open data${e.laatsteStapInBron ? ` (${e.laatsteStapInBron.code}, ${datumKort(e.laatsteStapInBron.datum)})` : ""} heeft nog geen besluit; de officiële dossierpagina's van de Assemblée nationale en het Sénat kunnen nieuwer zijn. De getoonde stand is "onzeker".` };
  return { status: "ok", ...basis, toelichting: null };
}
