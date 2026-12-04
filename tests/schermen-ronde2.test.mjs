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
  assert.equal(stemKop({ ...s, onderwerpNl: "Stemming over het eerste deel van het wetsontwerp." }, d), "Stemming over het eerste deel van het wetsontwerp");
  assert.equal(onderwerpZin({ onderwerpNl: "Het eerste deel" }), "het eerste deel");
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
