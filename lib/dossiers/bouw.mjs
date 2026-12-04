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
const INSTELLING = { AN: "Assemblée nationale", SN: "Sénat", CMP: "Commission mixte paritaire", CC: "Conseil constitutionnel", PROM: "Président van de Republiek" };
const UITKOMST_NL = {
  "adoptée": "aangenomen", "adopté": "aangenomen", "adoptée avec modifications": "aangenomen met wijzigingen", "modifiée": "gewijzigd aangenomen", "modifié": "gewijzigd aangenomen",
  "rejetée": "verworpen", "rejeté": "verworpen", "accord": "akkoord", "désaccord": "geen akkoord", "considéré comme adopté": "geacht aangenomen (artikel 49.3)",
  "conforme": "in overeenstemming met de Grondwet", "conforme avec réserve": "in overeenstemming met de Grondwet, onder voorbehoud",
  "partiellement conforme": "gedeeltelijk in overeenstemming met de Grondwet", "non conforme": "niet in overeenstemming met de Grondwet"
};
export const uitkomstNl = (fr) => (typeof fr === "string" ? UITKOMST_NL[fr.trim().toLowerCase()] ?? null : null);

/** Code van een lezingsstap (AN1, SN1, CMP, ANNLEC, SNNLEC, ANLDEF, AN2, ...) naar instelling en Nederlandse naam. */
export function stapNaam(code) {
  const m = /^(AN|SN)(1|2|3|NLEC|LDEF|LUNI)?$/.exec(code);
  if (m) {
    const inst = INSTELLING[m[1]];
    const soort = { 1: "Eerste lezing", 2: "Tweede lezing", 3: "Derde lezing", NLEC: "Nieuwe lezing", LDEF: "Definitieve lezing", LUNI: "Enige lezing" }[m[2] ?? "1"];
    return { instelling: inst, kort: m[1], nl: `${soort}, ${inst}` };
  }
  if (code === "CMP") return { instelling: INSTELLING.CMP, kort: "CMP", nl: "Commission mixte paritaire (gezamenlijke commissie van beide kamers)" };
  if (code === "CC") return { instelling: INSTELLING.CC, kort: "CC", nl: "Toetsing door het Conseil constitutionnel" };
  if (code === "PROM") return { instelling: INSTELLING.PROM, kort: "PROM", nl: "Afkondiging en publicatie" };
  return { instelling: null, kort: null, nl: null };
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
export function bouwProcedure(d) {
  const acts = platteActes(d);
  return arr(d.actesLegislatifs?.acteLegislatif).map((top) => {
    const sub = acts.filter((a) => a._top === top.codeActe && a !== top);
    const naam = stapNaam(top.codeActe);
    const depot = sub.find((a) => /-DEPOT$/.test(a.codeActe));
    const besluiten = sub.filter((a) => /-DEC$/.test(a.codeActe) && a.statutConclusion).map((a) => ({
      act: a.codeActe, datum: dag(a.dateActe), uitkomstFr: a.statutConclusion.libelle, uitkomstNl: uitkomstNl(a.statutConclusion.libelle), stemmingen: arr(a.voteRefs?.voteRef)
    }));
    const datums = sub.map((a) => dag(a.dateActe)).filter(Boolean).sort();
    return {
      code: top.codeActe, naamFr: top.libelleActe?.nomCanonique ?? null, naamNl: naam.nl, instelling: naam.instelling,
      depotDatum: dag(depot?.dateActe) ?? null, eersteDatum: datums[0] ?? null, laatsteDatum: datums.at(-1) ?? null, besluiten
    };
  });
}

/** Afkondiging, JO-referentie en CC-uitspraak. Ontbreekt iets in de bron, dan staat er een onbekend-markering. */
export function bouwAfkondiging(d) {
  const acts = platteActes(d);
  const p = acts.find((x) => x.codeActe === "PROM-PUB");
  const cc = acts.find((x) => x.codeActe === "CC-CONCLUSION");
  return {
    afkondiging: p ? {
      datum: dag(p.dateActe), wetNummer: p.codeLoi ?? null, titelFr: p.titreLoi ?? null, jo: { datum: dag(p.infoJO?.dateJO), nummer: p.infoJO?.numJO ?? null, nor: p.infoJO?.referenceNOR ?? null, url: p.infoJO?.urlLegifrance ?? null }
    } : onbekend("Niet afgekondigd, of nog niet in de bron (geen PROM-PUB-act)."),
    conseilConstitutionnel: cc ? { datum: dag(cc.dateActe), uitspraakFr: cc.statutConclusion?.libelle ?? null, uitspraakNl: uitkomstNl(cc.statutConclusion?.libelle), nummer: cc.numDecision ?? null, jaar: cc.anneeDecision ?? null, url: cc.urlConclusion ?? null } : onbekend("Geen uitspraak van het Conseil constitutionnel in de bron."),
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
      fractie: o ? { id: g.organeRef, afkorting: o.afkorting, naam: o.naam } : { id: g.organeRef, afkorting: null, naam: null, onbekend: true },
      voor: num(p.pour), tegen: num(p.contre), onthouding: num(p.abstentions), nietStemmend: num(p.nonVotants),
      _nominatief: g.vote?.decompteNominatif
    };
  });
  const rec = reconcilieer(totaal, fracties);
  // Fractie op de stemdatum: de nominatieve stemmen opnieuw indelen via de GP-mandaten (AMO30) en vergelijken met het gepubliceerde groepstotaal.
  const controle = controleerFractieOpDatum(fracties, datum, ctx);
  const uit = {
    id: s.uid, kamer: "Assemblée nationale", datum, titelFr: String(s.titre ?? "").trim(), rol,
    uitkomstFr: s.sort?.libelle ?? null, uitkomstCode: s.sort?.code ?? null, uitkomstNl: uitkomstNl(s.sort?.code),
    totaal, reconciliatie: { status: rec.status, ...(rec.verschil ? { verschil: rec.verschil } : {}), ...(rec.reden ? { reden: rec.reden } : {}) },
    fractieOpStemdatum: controle.samenvatting,
    bron: { naam: "Assemblée nationale, Scrutins", url: `https://www.assemblee-nationale.fr/dyn/17/scrutins/${s.numero}` }
  };
  // Bij een afwijking worden de fractietotalen niet als waarheid getoond.
  uit.fracties = rec.status === "ok"
    ? fracties.map((f, i) => ({ fractie: f.fractie, voor: f.voor, tegen: f.tegen, onthouding: f.onthouding, nietStemmend: f.nietStemmend, fractieOpStemdatum: controle.perGroep[i] }))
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
    id: `senat-${scr.sesann}-${scr.scrnum}`, kamer: "Sénat", datum: scr.datum, titelFr: scr.titel, rol, totaal,
    bron: { naam: "Sénat, scrutins publics", url: `https://www.senat.fr/scrutin-public/${scr.sesann}/scr${scr.sesann}-${scr.scrnum}.html` }
  };
  if (!stemmen || stemmen.length === 0) return { ...basis, reconciliatie: { status: "niet-te-berekenen" }, fracties: onbekend("Geen stemregels in de bron voor deze stemming.") };
  const per = new Map();
  let zonderFractie = 0;
  for (const [mat, pos] of stemmen) {
    const f = fractieOp(mat, scr.datum);
    const sleutel = f.status === "ok" ? f.code : "?";
    if (f.status !== "ok") zonderFractie++;
    const e = per.get(sleutel) ?? { fractie: sleutel === "?" ? { id: null, afkorting: null, naam: null, onbekend: true } : { id: f.code, afkorting: f.code, naam: f.naam ?? null }, voor: 0, tegen: 0, onthouding: 0, nietStemmend: 0 };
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
export function bouwStatus({ procedure, afkondiging, senaat }) {
  const besluiten = procedure.flatMap((st) => st.besluiten.map((b) => ({ ...b, stap: st })));
  besluiten.sort((a, b) => (a.datum ?? "").localeCompare(b.datum ?? ""));
  const laatsteBesluit = besluiten.at(-1) ?? null;
  // Laatste stap = de stap met de recentste vastgelegde datum (CC en afkondiging tellen mee als ze een datum hebben).
  const laatsteStap = [...procedure].filter((st) => st.laatsteDatum).sort((a, b) => a.laatsteDatum.localeCompare(b.laatsteDatum)).at(-1) ?? procedure.at(-1) ?? null;
  const senaatFr = senaat?.status?.fr ?? null;
  const delen = [];
  let fr;
  if (!afkondiging.onbekend) {
    fr = `Promulgué: loi n° ${afkondiging.wetNummer}`;
    delen.push(`Afgekondigd als wet nr. ${afkondiging.wetNummer} op ${afkondiging.datum}${afkondiging.jo?.datum ? `, gepubliceerd in het Journal officiel van ${afkondiging.jo.datum}` : ""}.`);
  } else if (laatsteStap && (!laatsteBesluit || laatsteStap.besluiten.length === 0)) {
    fr = laatsteStap.naamFr ?? laatsteStap.code;
    delen.push(`Laatste vastgelegde stap: ${laatsteStap.naamNl ?? laatsteStap.code}${laatsteStap.laatsteDatum ? ` (${laatsteStap.laatsteDatum})` : ""}; nog geen besluit in de bron.`);
    if (laatsteBesluit) delen.push(`Laatste vastgelegde besluit daarvoor: ${laatsteBesluit.stap.naamNl ?? laatsteBesluit.stap.code}, ${laatsteBesluit.uitkomstNl ?? `«${laatsteBesluit.uitkomstFr}»`} op ${laatsteBesluit.datum}.`);
  } else if (laatsteBesluit) {
    fr = `${laatsteBesluit.stap.naamFr ?? laatsteBesluit.stap.code}: ${laatsteBesluit.uitkomstFr}`;
    delen.push(`Laatste vastgelegde besluit: ${laatsteBesluit.stap.naamNl ?? laatsteBesluit.stap.code}, ${laatsteBesluit.uitkomstNl ?? `«${laatsteBesluit.uitkomstFr}»`} op ${laatsteBesluit.datum}.`);
  } else { fr = null; delen.push("Geen procedurestappen in de bron."); }
  if (senaatFr && afkondiging.onbekend) delen.push(`Status volgens het Sénat: ${senaat.status.nl ? senaat.status.nl : `«${senaatFr}»`}.`);
  if (afkondiging.onbekend) delen.push("Niet afgekondigd in de bron.");
  return { fr, senaatFr, nl: delen.join(" "), afgeleidUit: "vastgelegde procedurestappen en het statusveld van het Sénat (de Assemblée nationale publiceert geen statusveld)" };
}

export function bouwSenaatStatus(loi, etaloiLib, deccocLib) {
  if (!loi) return null;
  return {
    status: { fr: etaloiLib ?? null, code: loi.etaloicod ?? null, nl: SENAAT_STATUS_NL[loi.etaloicod] ?? null },
    conseilConstitutionnel: loi.deccoccod ? { fr: deccocLib ?? null, code: loi.deccoccod } : null,
    afkondiging: loi.date_loi ? { datum: dag(loi.date_loi), wetNummer: loi.numero ?? null, joDatum: dag(loi.loidatjo) } : null
  };
}

/** Voegt alles samen tot het dossierrecord dat wordt opgeslagen en door de API wordt getoond. */
export function bouwDossier({ cat, d, bronversieAN = null, bronnen, stemmingenAN, stemmingenSenaat, amendementenAN, amendementenSenaat, senaat, oorsprong }) {
  const procedure = bouwProcedure(d);
  const afk = bouwAfkondiging(d);
  const stemmingen = [...stemmingenAN, ...stemmingenSenaat].sort((a, b) => (a.datum ?? "").localeCompare(b.datum ?? "") || a.id.localeCompare(b.id));
  const afwijkingen = stemmingen.filter((s) => s.reconciliatie.status === "afwijking").length;
  return voegBronnenToe({
    schemaVersie: SCHEMA_VERSIE, id: cat.id, thema: cat.thema,
    titelFr: d.titreDossier?.titre ?? null, titelNl: cat.titelNl,
    procedure: d.procedureParlementaire?.libelle ?? null,
    oorsprong, procedurestappen: procedure,
    status: bouwStatus({ procedure, afkondiging: afk.afkondiging, senaat }),
    procedureStand: bouwProcedureStand(procedure, afk.afkondiging, bronversieAN),
    amendementen: { assembleeNationale: amendementenAN ?? onbekend("Geen amendementen in de bron voor dit dossier."), senat: amendementenSenaat ?? onbekend("Geen Sénat-dossier gekoppeld of geen amendementen in de bron.") },
    stemmingen: { aantal: stemmingen.length, afwijkingen, lijst: stemmingen, opmerking: stemmingen.length ? undefined : "Geen stemmingen in de bron voor dit dossier." },
    uitkomst: bouwUitkomst(procedure, afk),
    ...afk,
    senaat: senaat ?? onbekend("Geen gekoppeld Sénat-dossier in de bron."),
    bronnen: { ...bronnen, dossierAN: `https://www.assemblee-nationale.fr/dyn/17/dossiers/${d.titreDossier?.titreChemin}` },
    controleStatus: afwijkingen > 0 ? "afwijking" : "ok"
  });
}

/** Bronlink per feitengroep (de controledatum staat in de index en komt bij het uitlezen mee). */
export function voegBronnenToe(dos) {
  const pagina = dos.bronnen.dossierAN;
  const set = (o, bron) => { if (o && !o.onbekend) o.bron = bron; };
  dos.titelBron = { naam: "Assemblée nationale, dossier législatif", url: pagina };
  set(dos.oorsprong, { naam: "Assemblée nationale, dossier législatif en mandaten", url: pagina });
  dos.procedurestappen.forEach((st) => { st.bron = { naam: "Assemblée nationale, dossier législatif", url: pagina }; });
  set(dos.status, { naam: "Afgeleid uit dossier législatif (AN) en dosleg (Sénat)", url: pagina });
  set(dos.amendementen.assembleeNationale, { naam: "Assemblée nationale, open data amendementen", url: dos.bronnen.amendementenAN });
  set(dos.amendementen.senat, { naam: "Sénat, Ameli", url: dos.bronnen.ameliSenaat });
  set(dos.afkondiging, { naam: "Assemblée nationale, dossier législatif (PROM-PUB)", url: dos.afkondiging?.jo?.url ?? pagina });
  set(dos.conseilConstitutionnel, { naam: "Conseil constitutionnel", url: dos.conseilConstitutionnel?.url ?? pagina });
  set(dos.uitkomst, { naam: "Afgeleid uit dossier législatif (AN)", url: pagina });
  if (dos.senaat && !dos.senaat.onbekend) dos.senaat.bron = { naam: "Sénat, dosleg", url: dos.senaat.dossierUrl?.onbekend ? dos.bronnen.doslegSenaat : dos.senaat.dossierUrl };
  return dos;
}

/**
 * De open data kan achterlopen op de dossierpagina van de Assemblée (voorbeeld: op 4-12-2026 stond de CMP-uitkomst van
 * 26-11 en een nieuwe lezing nog niet in het bestand). Nieuwe stappen worden bij elke verversing automatisch opgepikt;
 * zolang een lopend dossier een laatste stap zonder besluit heeft, staat de stand als mogelijk verouderd met de bronversie.
 */
export function bouwProcedureStand(procedure, afkondiging, bronversieAN) {
  const laatste = [...procedure].filter((s) => s.laatsteDatum).sort((a, b) => a.laatsteDatum.localeCompare(b.laatsteDatum)).at(-1) ?? null;
  const lopend = afkondiging.onbekend === true && !!laatste && laatste.besluiten.length === 0;
  return {
    bronversie: alleenDatum(bronversieAN),
    laatsteStapInBron: laatste ? { code: laatste.code, datum: laatste.laatsteDatum } : null,
    mogelijkVerouderd: lopend,
    toelichting: lopend ? "De laatste stap in de open data heeft nog geen besluit; de dossierpagina van de Assemblée nationale kan nieuwer zijn dan dit bestand. Controleer de bronlink." : null
  };
}

function bouwUitkomst(procedure, afk) {
  if (!afk.afkondiging.onbekend) return { fr: "Loi promulguée", nl: "Aangenomen en afgekondigd als wet.", definitief: true };
  const laatste = procedure.flatMap((s) => s.besluiten.map((b) => ({ ...b, stap: s }))).sort((a, b) => (a.datum ?? "").localeCompare(b.datum ?? "")).at(-1);
  if (laatste && /^rejet/i.test(laatste.uitkomstFr) && procedure.length === 1) return { fr: laatste.uitkomstFr, nl: `Verworpen in de stap «${laatste.stap.naamNl}» op ${laatste.datum}; geen verdere lezing in de bron.`, definitief: false };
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
    if (s.reconciliatie.status === "ok" && s.fracties?.onbekend) p.push("stemming ok maar zonder fracties: " + s.id);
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
  return { status: "ok", ...basis, toelichting: null };
}
