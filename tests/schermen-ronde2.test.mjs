import test from "node:test";
import assert from "node:assert/strict";
import { leesDossier } from "../lib/dossiers/lezen.mjs";
import { standMelding, uitkomstBovenaan, onderwerpZin, stemKop, sorteerKaarten, dossierKaart, voorTegen, hoofdStemmingen, fractieLegenda } from "../lib/dossiers/weergave.mjs";

const begroting = () => leesDossier("DLR5L17N52428").dossier;

test("standMelding: leeg zonder veld, tekst en kort label met veld", () => {
  assert.equal(standMelding({}), null);
  const m = standMelding({ standMelding: "Eerdere achtergronden; een actuele rapportage volgt." });
  assert.match(m.tekst, /actuele rapportage/);
  assert.equal(m.kort, "Actuele stand volgt");
  assert.equal(standMelding({ standMelding: { nl: "x", kort: "Stand volgt" } }).kort, "Stand volgt");
});

test("onderwerpZin en stemKop: zonder veld het opschrift, met veld Stemming over ...", () => {
  const d = begroting(), s = hoofdStemmingen(d)[0];
  assert.equal(stemKop({ ...s, onderwerpNl: null }, d), s.opschriftNl);
  assert.equal(stemKop({ ...s, onderwerpNl: "Of de Nationale Assemblee het hele wetsontwerp aanneemt, in eerste lezing." }, d), "Stemming: of de Nationale Assemblee het hele wetsontwerp aanneemt, in eerste lezing");
  assert.equal(stemKop({ ...s, onderwerpNl: "Een stemming over het wetsontwerp; de officiële titel staat in het Frans bij de stemming." }, d), s.opschriftNl);
  assert.equal(onderwerpZin({ onderwerpNl: "Of het eerste deel wordt aangenomen." }), "of het eerste deel wordt aangenomen");
  assert.equal(onderwerpZin({}), "");
});

test("uitkomstBovenaan: begroting meldt wet via 49.3 voor de verworpen deelstemming; Mayotte niet", () => {
  const d = begroting();
  const u = uitkomstBovenaan(d, hoofdStemmingen(d)[0]);
  assert.match(u.kop, /Dit is wet sinds 19 februari 2026, via artikel 49\.3 zonder eindstemming/);
  const m = leesDossier("DLR5L17N51039").dossier;
  assert.equal(uitkomstBovenaan(m, hoofdStemmingen(m)[0]), null);
  const p = leesDossier("DLR5L17N50453").dossier;
  assert.equal(uitkomstBovenaan(p, hoofdStemmingen(p)[0]), null);
});

test("startlijst: lopend eerst, dan afgerond, nieuwste eerst; label alleen met standMelding", () => {
  const k = [
    { titel: "a", lopend: false, sorteer: "2026-02-19" }, { titel: "b", lopend: true, sorteer: "2026-11-01" },
    { titel: "c", lopend: true, sorteer: "2026-11-24" }, { titel: "d", lopend: false, sorteer: "2025-05-12" }
  ];
  assert.deepEqual(sorteerKaarten(k).map((x) => x.titel), ["c", "b", "a", "d"]);
  const d = begroting();
  assert.equal(dossierKaart(d).label, "");
  assert.equal(dossierKaart({ ...d, standMelding: "Stand volgt." }).label, "Actuele stand volgt");
  assert.equal(dossierKaart(d).lopend, false);
  assert.equal(dossierKaart(leesDossier("DLR5L17N54608").dossier).lopend, true);
});

test("voorTegen en legenda: naamVoluit en status uit de data, zonder veld de gewone naam; geen links-rechts", () => {
  const d = begroting(), s = hoofdStemmingen(d)[0];
  const vt = voorTegen(d, s);
  assert.ok(vt.groepen.flatMap((g) => g.fracties).every((f) => f.naamVoluit && f.statusOfficieel === null));
  const s2 = { ...s, fracties: s.fracties.map((f, i) => i === 0 ? { ...f, naamVoluit: "Volledige naam", statusOfficieel: "Oppositie" } : f) };
  const l = fractieLegenda(s2);
  assert.equal(l[0].naam !== undefined, true);
  assert.ok(l.some((x) => x.status === "Oppositie" && x.naam === "Volledige naam"));
  assert.ok(l.every((x) => !("positie" in x)));
});

// Koppelstap ronde 2: echte velden uit de gevalideerde dossiers.
import { keuzeVoorTegen, stappenlijn, onbekendLijst, stemmingRegels } from "../lib/dossiers/weergave.mjs";
const echt = (id) => leesDossier(id).dossier;

test("voor en tegen: voorTegenKeuze bepaalt de stemming; Mayotte kiest de eerste lezing met melding; null geeft geen blok en een regel", () => {
  const may = echt("DLR5L17N51039"), k = keuzeVoorTegen(may);
  assert.equal(k.stemming.id, "VTANR5L17V738");
  assert.match(k.melding, /eerdere stemming/);
  assert.ok(voorTegen(may, k.stemming));
  const plfss = echt("DLR5L17N54951"), k2 = keuzeVoorTegen(plfss);
  assert.equal(k2.stemming, null);
  assert.ok(onbekendLijst(plfss).some((t) => /Daarom staat er bij dit dossier geen blok met voor en tegen/.test(t)));
});

test("citaatSoort (regelversie 5): geen-aankondiging telt als geen letterlijke aankondiging, stemaankondiging niet", () => {
  const may = echt("DLR5L17N51039"), vt = voorTegen(may, keuzeVoorTegen(may).stemming);
  const alle = vt.groepen.flatMap((g) => g.fracties);
  assert.ok(alle.some((f) => f.citaatSoort === "geen-aankondiging" && f.geenLetterlijk && f.geenCitaat));
  assert.ok(alle.filter((f) => f.citaatSoort === "stemaankondiging").every((f) => !f.geenLetterlijk));
  assert.ok(vt.soorten.geenCitaat > 0); assert.equal(vt.soorten.onderwerpZin, undefined);
});

test("stappenlijn toont CMP en CMPTEKST als aparte stappen; geen dubbele vervolgstap na een akkoord", () => {
  const may = stappenlijn(echt("DLR5L17N51039"));
  const cmp = may.find((s) => /Gezamenlijke commissie van beide kamers/.test(s.titel) || /Paritaire commissie/.test(s.titel));
  assert.match(cmp.sub, /Akkoord.*1 april 2025/);
  const tekst = may.find((s) => /Stemmingen over de tekst van de gezamenlijke commissie/.test(s.titel));
  assert.match(tekst.sub, /Senaat: aangenomen op 3 april 2025.*Nationale Assemblee: aangenomen op 8 april 2025/);
  const woning = stappenlijn(echt("DLR5L17N54608")).find((s) => /Paritaire commissie/.test(s.titel));
  assert.equal(woning.soort, "mis");
});

test("kaart: soortNl en jaar uit de gegevens; gecomprimeerde stemmingen staan in de lijst zonder fracties", () => {
  const k = dossierKaart(echt("DLR5L17N54629"));
  assert.equal(k.soort, "Wetsontwerp (regering)");
  assert.equal(k.jaar, "2026");
  const regels = stemmingRegels(echt("DLR5L17N54629"));
  assert.ok(regels.filter((r) => r.gecomprimeerd).length > 700);
});
