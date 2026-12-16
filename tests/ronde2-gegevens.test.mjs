// Ronde 2 gegevens (04-12-2026, avond): CMP-datum (Z3), CMP-akkoord als eigen stap (M4), voor-en-tegen-keuze, onderwerp per stemming,
// stand bij achterlopende bron, geplande zittingen, nieuwe dossiers. Echte momentopnamen in tests/fixtures.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { bouwProcedure, stemmingOnderwerp, stemmingOmvang, verrijkStemmingen, bouwProcedureStand } from "../lib/dossiers/bouw.mjs";
import { kiesVoorTegenStemming } from "../lib/dossiers/voortegen-keuze.mjs";
import { bepaalStandMelding, nieuwsTekst } from "../lib/dossiers/standmelding.mjs";
import { DOSSIER_CATALOGUS, DOSSIER_IDS } from "../lib/dossiers/catalogus.mjs";
import { contextItemsVoor } from "../lib/context/koppeling.mjs";
import { leesGevalideerd } from "../lib/opslag/gevalideerd.mjs";
import { bouwStemverklaringen } from "../lib/dossiers/verklaringen.mjs";
import { stappenlijn } from "../lib/dossiers/weergave.mjs";

const fx = (n) => JSON.parse(fs.readFileSync(new URL("./fixtures/" + n, import.meta.url), "utf8"));
const NU = new Date("2026-12-04T22:00:00Z");

test("Z3: woningbouw: de CMP is op 3 december 2026 (rapport van de CMP, Sénat nr. 227), niet op 4 december (registratie van de uitkomst of nieuwe lezing)", () => {
  const p = bouwProcedure(fx("dossier-DLR5L17N54608.json").dossierParlementaire, NU);
  const cmp = p.find((s) => s.code === "CMP");
  assert.equal(cmp.stapDatum, "2026-12-03"); assert.equal(cmp.stapDatumNl, "3 december 2026");
  const dec = cmp.besluiten.find((b) => b.act === "CMP-DEC");
  assert.equal(dec.datum, "2026-12-03"); assert.equal(dec.datumBron, "2026-12-04"); assert.match(dec.datumReden, /rapport/);
  assert.equal(dec.uitkomstNl, "geen akkoord");
  assert.equal(p.find((s) => s.code === "ANNLEC").depotDatum, "2026-12-04"); // de nieuwe lezing is een andere gebeurtenis, op 4 december
});

test("M4: Mayotte: het akkoord van de CMP (1 april 2025) is een eigen stap met eigen datum; de stemmingen over haar tekst (3 en 8 april) een volgende stap", () => {
  const p = bouwProcedure(fx("dossier-DLR5L17N51039.json").dossierParlementaire, NU);
  assert.deepEqual(p.map((s) => s.code), ["AN1", "SN1", "CMP", "CMPTEKST", "CC", "PROM"]);
  const cmp = p.find((s) => s.code === "CMP"), tekst = p.find((s) => s.code === "CMPTEKST");
  assert.equal(cmp.stapDatum, "2025-04-01"); assert.equal(cmp.besluiten.length, 1); assert.equal(cmp.besluiten[0].uitkomstNl, "akkoord");
  assert.equal(tekst.stapDatum, "2025-04-08"); assert.deepEqual(tekst.besluiten.map((b) => [b.kamerCode, b.datum]), [["SN", "2025-04-03"], ["AN", "2025-04-08"]]);
});

test("geplande zittingen (datum in de toekomst) zijn geen stapdatum: PLFSS 2027, nieuwe lezing 8 tot 11 december", () => {
  const d = { titreDossier: { titre: "x" }, actesLegislatifs: { acteLegislatif: [{ codeActe: "ANNLEC", libelleActe: { nomCanonique: "Nouvelle Lecture" }, dateActe: null, actesLegislatifs: { acteLegislatif: [
    { codeActe: "ANNLEC-DEPOT", dateActe: "2026-11-20T00:00:00.000+01:00" }, { codeActe: "ANNLEC-DEBATS-SEANCE", dateActe: "2026-12-08T00:00:00.000+01:00" }, { codeActe: "ANNLEC-DEBATS-SEANCE", dateActe: "2026-12-11T00:00:00.000+01:00" }] } }] } };
  const [st] = bouwProcedure(d, NU);
  assert.equal(st.stapDatum, "2026-11-20"); assert.equal(st.laatsteDatum, "2026-11-20");
  assert.deepEqual(st.geplandeZittingen, { eerste: "2026-12-08", laatste: "2026-12-11", eersteNl: "8 december 2026", laatsteNl: "11 december 2026" });
});

test("onderwerpNl per stemming: vaste regels op bronvelden, geen eigen interpretatie", () => {
  const st = (titelFr, omvang, kamerCode, kamer, datum = "2025-02-06") => ({ titelFr, omvang, kamerCode, kamer, datum });
  assert.equal(stemmingOnderwerp(st("l'ensemble de la proposition de loi visant à renforcer", "geheel", "AN", "Nationale Assemblee"), [], "parlementslid"), "Of de Nationale Assemblee het hele wetsvoorstel aanneemt.");
  assert.match(stemmingOnderwerp(st("sur l'ensemble du texte élaboré par la commission mixte paritaire sur la proposition", "geheel", "SN", "Senaat"), [], "parlementslid"), /^Of de Senaat de tekst aanneemt waarover de gezamenlijke commissie/);
  assert.equal(stemmingOnderwerp(st("la première partie du projet de loi de finances pour 2026", "deel", "AN", "Nationale Assemblee"), [], "regering"), "Of de Nationale Assemblee het eerste deel van het wetsontwerp aanneemt.");
  assert.equal(stemmingOnderwerp(st("la motion de censure déposée par ...", "motie", "AN", "Nationale Assemblee"), [], "regering"), "Of de Nationale Assemblee de regering wegstuurt (motie van wantrouwen).");
  assert.match(stemmingOnderwerp(st("l'amendement n° 12", "amendement", "AN", "Nationale Assemblee"), [], "regering"), /amendement/);
  const dos = leesGevalideerd("dossier-DLR5L17N51039").data;
  if (dos.stemmingen.lijst[0].onderwerpNl) for (const s of dos.stemmingen.lijst) assert.ok(s.onderwerpNl && !/undefined/.test(s.onderwerpNl), s.id);
});

test("voor en tegen: de hoofdstemming als die stemverklaringen heeft; anders de eerdere stemming over het geheel, met de melding welke het is", () => {
  const sl = (id, datum, opschriftNl) => ({ id, datum, opschriftNl, rol: "besluit", kamerCode: "AN", kamer: "Nationale Assemblee" });
  const dos = { stemmingen: { hoofdstemmingId: "V1308", lijst: [sl("V738", "2025-02-06", "Eindstemming over het hele wetsvoorstel, eerste lezing, Nationale Assemblee"), sl("V1308", "2025-04-08", "Stemming over de tekst van de gezamenlijke commissie, Nationale Assemblee")] },
    stemverklaringen: { V738: { status: "ok", fracties: [{}] }, V1308: { status: "geen-sectie", fracties: [] } } };
  const k = kiesVoorTegenStemming(dos);
  assert.equal(k.stemmingId, "V738"); assert.equal(k.isHoofdstemming, false); assert.equal(k.hoofdstemmingId, "V1308");
  assert.match(k.meldingNl, /8 april 2025.*geen stemverklaringen.*6 februari 2025/);
  dos.stemverklaringen.V1308 = { status: "ok", fracties: [{}] };
  assert.deepEqual([kiesVoorTegenStemming(dos).stemmingId, kiesVoorTegenStemming(dos).isHoofdstemming, kiesVoorTegenStemming(dos).meldingNl], ["V1308", true, null]);
  dos.stemverklaringen = {}; assert.equal(kiesVoorTegenStemming(dos).stemmingId, null);
});

const nieuwsBericht = (id, datum, kop, extra = []) => ({ id, gepubliceerdOp: datum + "T10:00:00+00:00", kop, samenvatting: "", bronnen: extra.map((o) => ({ origineleKop: o })) });
test("stand bij achterlopende bron: bronOud, lopende stap zonder besluit, of recenter nieuws via het register; nooit bij een afgerond dossier", () => {
  const basis = { id: "DLR5L17N54608", afgerondOp: null, afloop: null, procedureStand: { bronversie: "2026-12-04", bronOud: false, laatsteStapInBron: { code: "ANNLEC", datum: "2026-12-04" } }, procedurestappen: [{ code: "ANNLEC", laatsteDatum: "2026-12-04", besluiten: [] }] };
  const a = bepaalStandMelding(basis, { nu: NU });
  assert.deepEqual(a.standMeldingRedenen, ["lopende-stap"]);
  assert.equal(a.standMelding, "Dit is de achtergrond volgens de officiële gegevens van 4 december 2026. Een actuele stand volgt zodra de Assemblée nationale haar website heeft bijgewerkt.");
  // oude lopende stap (weken geleden) is geen aanwijzing
  assert.equal(bepaalStandMelding({ ...basis, procedureStand: { ...basis.procedureStand, laatsteStapInBron: { code: "ANNLEC", datum: "2026-11-01" } } }, { nu: NU }).standMelding, null);
  // bronOud
  assert.ok(bepaalStandMelding({ ...basis, procedureStand: { ...basis.procedureStand, bronOud: true, laatsteStapInBron: { code: "AN1", datum: "2026-10-01" } }, procedurestappen: [{ code: "AN1", laatsteDatum: "2026-10-01", besluiten: [{}] }] }, { nu: NU }).standMeldingRedenen.includes("bron-oud"));
  // nieuws: het echte bericht 55fdeaca (24-11) is niet recenter dan een laatste stap van 4 december; een bericht van 5 december wel
  const klaar = { ...basis, procedurestappen: [{ code: "ANNLEC", laatsteDatum: "2026-12-04", besluiten: [{}] }] };
  const oud = [nieuwsBericht("55fdeaca", "2026-11-24", "Loi logement : les députés adoptent en première lecture", ["Loi logement : les députés adoptent en première lecture le nouveau texte"])];
  assert.equal(bepaalStandMelding(klaar, { nieuws: oud, nu: NU }).standMelding, null);
  const nieuw = [nieuwsBericht("zzz", "2026-12-05", "Wetgeving", ["Loi logement : accord trouvé en nouvelle lecture"])];
  const n = bepaalStandMelding(klaar, { nieuws: nieuw, nu: new Date("2026-12-05T12:00:00Z") });
  assert.deepEqual(n.standMeldingRedenen, ["nieuws-recenter"]); assert.equal(n.standMeldingNieuws.id, "zzz");
  assert.match(n.standMelding, /Het nieuws van 5 december 2026 over dit dossier is hierin nog niet verwerkt\.$/);
  // een ander onderwerp koppelt niet; een afgerond dossier nooit
  assert.equal(bepaalStandMelding(klaar, { nieuws: [nieuwsBericht("q", "2026-12-05", "Macron en Trump", ["Présidentielle 2027"])], nu: new Date("2026-12-05T12:00:00Z") }).standMelding, null);
  assert.equal(bepaalStandMelding({ ...basis, afgerondOp: "2025-05-12" }, { nieuws: nieuw, nu: NU }).standMelding, null);
});

test("nieuwe dossiers: PLF 2027 (DLR5L17N54629) en PLFSS 2027 (DLR5L17N54951) met specifieke termen, wat, jaar en soort; geen dubbele termen tussen dossiers", () => {
  for (const id of ["DLR5L17N54629", "DLR5L17N54951"]) {
    const c = DOSSIER_CATALOGUS.find((x) => x.id === id);
    assert.ok(c, id); assert.ok(c.wat && c.titelNl && c.thema && c.onderwerp.length > 3);
    for (const t of [...c.termen.fr, ...c.termen.nl]) assert.ok(t.trim().split(/\s+/).length >= 2, `${id}: term van minstens twee woorden: ${t}`);
  }
  assert.ok(DOSSIER_IDS.includes("DLR5L17N54629") && DOSSIER_IDS.includes("DLR5L17N54951"));
  const alle = DOSSIER_CATALOGUS.flatMap((c) => [...c.termen.fr, ...c.termen.nl].map((t) => t.toLowerCase()));
  assert.equal(new Set(alle).size, alle.length, "elke herkenningsterm hoort bij één dossier");
  const treft = (tekst) => contextItemsVoor(tekst, NU).filter((i) => /^DLR5L17N/.test(i.id)).map((i) => i.id);
  assert.deepEqual(treft("Le projet de loi de finances pour 2027 est rejeté"), ["DLR5L17N54629"]);
  assert.deepEqual(treft("Le projet de loi de financement de la sécurité sociale pour 2027 revient en nouvelle lecture"), ["DLR5L17N54951"]);
  assert.deepEqual(treft("de Franse begroting voor 2026 is afgekondigd"), []); // afgerond meer dan 6 maanden geleden: geen contextlink meer
});

test("Herstelronde 2: CMP-datum is de rapportdatum, de tekst zegt dat eerlijk (vergaderdatum niet in de open data)", () => {
  const p = bouwProcedure(fx("dossier-DLR5L17N54608.json").dossierParlementaire, NU);
  const dec = p.find((s) => s.code === "CMP").besluiten.find((b) => b.act === "CMP-DEC");
  assert.equal(dec.datumSoort, "rapport");
  assert.match(dec.nl, /geen akkoord \(rapport van 3 december 2026\)$/);
  assert.match(dec.datumReden, /vergadering zelf staat niet in de open data/);
  assert.doesNotMatch(dec.datumReden, /\(de vergadering\)/);
});

test("Herstelronde 2: begroting 2027: stemming nieuwer dan de laatste stap geeft standMelding (stemming-recenter), stand en tijdlijn noemen de datum", () => {
  const d = structuredClone(fx("momentopname-2026-12-04/dossier-DLR5L17N54629.json").data); // vaste momentopname, data/gevalideerd ververst elke nacht
  const r = bepaalStandMelding(d, { nu: NU });
  assert.ok(r.standMeldingRedenen.includes("stemming-recenter"));
  assert.match(r.standMelding, /haar website heeft bijgewerkt/);
  assert.match(r.standMelding, /laatste vastgelegde stemming is van 3 december 2026/);
  assert.match(d.stand, /\(laatste stemming 3 december 2026\)$/);
  assert.equal(d.tijdlijn.find((t) => t.soort === "stap-loopt").laatsteStemming.datumNl, "3 december 2026");
  assert.match(stappenlijn(d).find((s) => s.soort === "nu").sub, /laatste vastgelegde stemming op 3 december 2026/);
  assert.equal(bepaalStandMelding({ ...d, stemmingen: { ...d.stemmingen, lijst: [] } }, { nu: NU }).standMeldingRedenen.includes("stemming-recenter"), false);
});

test("Herstelronde 2: toelichtingen staan niet in het citaat maar apart (toelichtingNl)", () => {
  const v = JSON.parse(fs.readFileSync(new URL("../data/vertalingen/citaten.json", import.meta.url), "utf8")).vertalingen;
  const met = Object.values(v).filter((x) => x.toelichtingNl);
  assert.equal(met.length, 6); // PLF en CMP, droit du sol, DPE en CMP, CMP, navette parlementaire, niches fiscales
  for (const x of Object.values(v)) assert.doesNotMatch(x.vertalingNl, /\(/, x.vertalingNl.slice(0, 60));
});

test("krantentermen (16-12-2026): echte koppen over de begroting 2027 en de sociale zekerheid koppelen aan het juiste wetsdossier", () => {
  const nu = new Date("2026-12-16T12:00:00Z");
  const treft = (tekst) => contextItemsVoor(tekst, nu).filter((i) => /^DLR5L17N/.test(i.id)).map((i) => i.id);
  const PLF = "DLR5L17N54629", PLFSS = "DLR5L17N54951";
  for (const t of ["Franse begroting 2027 bijna rond na stemmingen", "Budget 2027 : l’Assemblée valide une forte hausse des impôts", "Budgets 2027 : journée marathon au Parlement", "De Senaat nam de begroting voor 2027 aan"]) assert.deepEqual(treft(t), [PLF], t);
  for (const t of ["Lecornu zet sociale zekerheidsbegroting door met concessies", "Lecornu zet 49.3 in voor begroting sociale zekerheid", "Le budget de la Sécurité sociale à nouveau étudié à l'Assemblée", "Budget de la « Sécu » : contraint à des concessions"]) assert.deepEqual(treft(t), [PLFSS], t);
  for (const t of ["Het agentschap ANAH verlaagt het budget voor 2027 naar 3 miljard euro", "Budget de l’UE : vive passe d’armes", "Budget de la Gironde, la chambre des comptes demande 12 millions", "Présidentielle 2027 : Marine Le Pen"]) assert.deepEqual(treft(t), [], t);
});
