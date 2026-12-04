import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { bouwStemverklaringen, valideerStemverklaringen, aankondigingRichtingen, zinnen, feitelijkeRichting, GEEN_VERKLARING, REGEL_VERSIE, verslagKop } from "../lib/dossiers/verklaringen.mjs";
import { behoudStemverklaringen } from "../lib/dossiers/verwerk.mjs";
import { voorTegen, onbekendLijst } from "../lib/dossiers/weergave.mjs";
import { valideerDossier } from "../lib/dossiers/bouw.mjs";
import { DOSSIER_CATALOGUS } from "../lib/dossiers/catalogus.mjs";
import { leesGevalideerd } from "../lib/opslag/gevalideerd.mjs";

// Echte momentopnamen (4 december 2026): het verslag van de zitting van 24-11-2026 (sectie "Explications de vote") en de stemming 10102.
const fx = (n) => fs.readFileSync(new URL("./fixtures/" + n, import.meta.url), "utf8");
const stemming = JSON.parse(fx("stemming-VTANR5L17V10102.json"));
const xml = fx("verslag-CRSANR5L17S2027O1N073-explications.xml");
const sv = bouwStemverklaringen(xml, stemming);
const per = (a) => sv.fracties.find((f) => f.afkorting === a);
// Alle woorden uit het verslag, om te bewijzen dat elke zin letterlijk uit de bron komt.
const bron = xml.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");

test("woningbouw 24-11-2026: 11 van 12 fracties hebben een stemverklaring, NI ontbreekt met de vaste melding", () => {
  assert.equal(sv.status, "ok");
  assert.equal(sv.verslag.id, "CRSANR5L17S2027O1N073");
  assert.equal(sv.verslag.url, "https://www.assemblee-nationale.fr/dyn/17/comptes-rendus/seance/CRSANR5L17S2027O1N073");
  assert.equal(sv.fracties.length, 11);
  assert.deepEqual(sv.ontbreekt.map((x) => x.afkorting), ["NI"]);
  assert.equal(sv.ontbreekt[0].reden, GEEN_VERKLARING);
  assert.equal(GEEN_VERKLARING, "geen stemverklaring gevonden in het verslag");
  assert.deepEqual(valideerStemverklaringen(sv, stemming), []);
});

test("richting volgt de feitelijke stem van de fractie; de aankondiging past erbij", () => {
  const verwacht = { RN: "voor", EPR: "voor", "LFI-NFP": "tegen", SOC: "onthouding", DR: "voor", ECOS: "tegen", DEM: "voor", HOR: "voor", LIOT: "voor", GDR: "tegen", UDR: "voor" };
  for (const [a, r] of Object.entries(verwacht)) { assert.equal(per(a).richting, r, a); assert.ok(per(a).aangekondigd.includes(r), a); }
  assert.deepEqual(per("LIOT").aangekondigd.sort(), ["onthouding", "voor"]); // "votera majoritairement pour ; certains s'abstiendront"
  assert.match(per("SOC").aankondiging, /s’abstiendra donc à ce stade/);
});

test("alles letterlijk: elke aankondiging en kernzin staat woordelijk in het verslag, met spreker en paragraaf", () => {
  for (const f of sv.fracties) {
    assert.ok(bron.includes(f.aankondiging.slice(0, 60)), f.afkorting + " aankondiging");
    if (f.kernzin) assert.ok(bron.includes(f.kernzin.slice(0, 60)), f.afkorting + " kernzin");
    assert.equal(f.tekstFr, f.kernzin ? `${f.kernzin} ${f.aankondiging}` : f.aankondiging);
    assert.ok(f.spreker.naam && f.spreker.id && f.paragraaf.aankondiging, f.afkorting);
  }
  assert.equal(per("RN").spreker.naam, "M. Frédéric Falcon");
  assert.match(per("RN").tekstFr, /le groupe Rassemblement national votera pour ce texte/);
  assert.match(per("GDR").tekstFr, /notre groupe votera contre ce projet de loi\.$/);
});

test("regie-aanwijzingen verdwijnen, gewone cursieve woorden blijven; geen vertaling verzonnen", () => {
  for (const f of sv.fracties) { assert.doesNotMatch(f.tekstFr, /Applaudissements|Exclamations|Murmures|\(\s*$/); assert.equal(f.vertalingNl, null); }
  assert.notEqual(feitelijkeRichting({ voor: 1, tegen: 1, onthouding: 0 }), "voor"); // gelijkstand: geen richting
});

test("kernzin is de zin direct voor de aankondiging, en geen aankondiging zelf", () => {
  assert.match(per("DEM").kernzin, /^On ne remplace pas une obligation de reloger par un chèque, ni le juge par un barème\.$/);
  assert.equal(per("ECOS").kernzin, null); // de zin ervoor is korter dan 8 woorden of ontbreekt
  assert.ok(per("SOC").kernzin === null || !/voteront/.test(per("SOC").kernzin));
});

test("aankondigingsregel: voorwaardelijk, ontkend, andermans stem en onthouding", () => {
  const f = { afkorting: "DEM", naam: "Les Démocrates" };
  assert.deepEqual([...aankondigingRichtingen("Le groupe Les Démocrates ne votera pas votre réforme et je vais vous expliquer pourquoi.", f)], ["tegen"]);
  assert.deepEqual([...aankondigingRichtingen("Si nous votons ce texte et abrogeons ces réformes, le déficit explosera.", f)], []);
  assert.deepEqual([...aankondigingRichtingen("Le groupe RN votera avec la gauche.", f)], []);
  assert.deepEqual([...aankondigingRichtingen("Nous nous abstiendrons.", f)], ["onthouding"]);
  assert.deepEqual([...aankondigingRichtingen("Nous voterons pour cette proposition.", f)], ["voor"]);
  assert.deepEqual(zinnen("Mme Rist et M. Dupont l’ont dit. Nous voterons contre ! Voilà."), ["Mme Rist et M. Dupont l’ont dit.", "Nous voterons contre !", "Voilà."]);
});

test("zitting zonder sectie 'Explications de vote' (CMP Mayotte, 8-4-2025): niets ingevuld, alle fracties met de vaste melding", () => {
  const st = JSON.parse(fx("stemming-VTANR5L17V1308.json"));
  const r = bouwStemverklaringen(fx("verslag-CRSANR5L17S2025O1N164-zonder-explications.xml"), st);
  assert.equal(r.status, "geen-sectie");
  assert.equal(r.fracties.length, 0);
  assert.ok(r.ontbreekt.length > 0 && r.ontbreekt.every((x) => x.reden === GEEN_VERKLARING));
});

test("controle weigert een verklaring die niet bij de stemming past of een ingevulde vertaling", () => {
  const kapot = structuredClone(sv); kapot.fracties[0].richting = kapot.fracties[0].richting === "voor" ? "tegen" : "voor";
  assert.match(valideerStemverklaringen(kapot, stemming).join(), /richting klopt niet/);
  const vertaald = structuredClone(sv); vertaald.fracties[1].vertalingNl = "iets";
  assert.match(valideerStemverklaringen(vertaald, stemming).join(), /vertaling mag niet/);
  const vreemd = structuredClone(sv); vreemd.fracties[0].afkorting = "XX";
  assert.match(valideerStemverklaringen(vreemd, stemming).join(), /fractie niet in de stemming/);
  assert.match(valideerStemverklaringen({ ...sv, regelVersie: 99 }, stemming).join(), /regelversie/);
  assert.equal(REGEL_VERSIE, 1);
});

test("poort: bij uitval van de verslagenbron of een mislukte controle blijft de vorige goede versie staan", () => {
  const oud = { stemverklaringen: { [stemming.id]: sv } };
  const uitval = { stemverklaringenUitval: "bron niet bereikbaar" };
  behoudStemverklaringen(uitval, oud);
  assert.equal(uitval.stemverklaringen[stemming.id].behouden, true);
  assert.equal(uitval.stemverklaringen[stemming.id].fracties.length, 11);
  assert.equal(uitval.stemverklaringenUitval, undefined);
  const mislukt = { stemverklaringen: { [stemming.id]: { status: "controle-mislukt", fracties: [], ontbreekt: [], meldingen: ["x"] } } };
  behoudStemverklaringen(mislukt, oud);
  assert.equal(mislukt.stemverklaringen[stemming.id].status, "ok");
  const nieuw = { stemverklaringen: { [stemming.id]: { ...sv, fracties: sv.fracties.slice(0, 2) } } };
  behoudStemverklaringen(nieuw, oud); // een geslaagde nieuwe versie overschrijft wel
  assert.equal(nieuw.stemverklaringen[stemming.id].fracties.length, 2);
});

test("weergave: ingedeeld in voor, tegen, onthouden; de regel over ontbrekende verklaringen verdwijnt waar het blok gevuld is", () => {
  const dossier = leesGevalideerd("dossier-DLR5L17N54608").data;
  const st = dossier.stemmingen.lijst.find((s) => s.id === "VTANR5L17V10102");
  const vt = voorTegen(dossier, st);
  assert.deepEqual(vt.groepen.map((g) => [g.richting, g.fracties.length]), [["voor", 7], ["tegen", 3], ["onthouding", 1]]);
  assert.deepEqual(vt.groepen[0].fracties.map((f) => f.afkorting), ["RN", "EPR", "DR", "DEM", "HOR", "LIOT", "UDR"]); // op fractiegrootte
  assert.equal(vt.ontbreekt[0].afkorting, "NI");
  assert.ok(!onbekendLijst(dossier).some((t) => /stemverklaringen van de fracties/.test(t)));
  const leeg = structuredClone(dossier); delete leeg.stemverklaringen;
  assert.ok(onbekendLijst(leeg).some((t) => /stemverklaringen van de fracties/.test(t)));
  assert.equal(voorTegen(leeg, st), null);
});

test("opgeslagen dossiers: alle stemverklaringen voldoen aan de controle en per dossier is het aantal fracties bekend", () => {
  const verwacht = { DLR5L17N54608: 11, DLR5L17N50453: 5, DLR5L17N52428: 6 };
  for (const cat of DOSSIER_CATALOGUS) {
    const d = leesGevalideerd("dossier-" + cat.id).data;
    assert.deepEqual(valideerDossier(d, cat), [], cat.id);
    for (const [id, v] of Object.entries(d.stemverklaringen ?? {})) if (v.status === "ok") assert.ok(v.fracties.length > 0);
    if (verwacht[cat.id]) assert.equal(Object.values(d.stemverklaringen).filter((v) => v.status === "ok").reduce((n, v) => n + v.fracties.length, 0) >= verwacht[cat.id], true, cat.id);
  }
  assert.equal(verslagKop(xml).seanceRef, "RUANR5L17S2027IDS31064");
});
