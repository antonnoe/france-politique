import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { norm, bouwStemverklaringen, valideerStemverklaringen, aankondigingRichtingen, zinnen, feitelijkeRichting, GEEN_VERKLARING, REGEL_VERSIE, VERTALING_BRON, verslagKop, kernzinGeschikt, tekstHash } from "../lib/dossiers/verklaringen.mjs";
import { leesVertalingen } from "../lib/dossiers/vertalingen.mjs";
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
    assert.ok(f.tekstFr === (f.kernzin ? `${f.kernzin} ${f.aankondiging}` : f.aankondiging) || f.tekstFr === `${f.kernzin} […] ${f.aankondiging}`, f.afkorting);
    assert.ok(f.spreker.naam && f.spreker.id && f.paragraaf.aankondiging, f.afkorting);
  }
  assert.equal(per("RN").spreker.naam, "M. Frédéric Falcon");
  assert.match(per("RN").tekstFr, /le groupe Rassemblement national votera pour ce texte/);
  assert.match(per("GDR").tekstFr, /notre groupe votera contre ce projet de loi\.$/);
});

test("regie-aanwijzingen verdwijnen, gewone cursieve woorden blijven; geen vertaling verzonnen", () => {
  for (const f of sv.fracties) { assert.doesNotMatch(f.tekstFr, /Applaudissements|Exclamations|Murmures|\(\s*$/); assert.equal(f.vertalingNl, null); assert.equal(f.vertalingBron, null); }
  assert.notEqual(feitelijkeRichting({ voor: 1, tegen: 1, onthouding: 0 }), "voor"); // gelijkstand: geen richting
});

test("kernzin: dichtstbijzijnde volledige zin vóór de aankondiging; geen aankondiging, fragment, overgangszin of voornaamwoord zonder antecedent", () => {
  assert.match(per("DEM").kernzin, /^On ne remplace pas une obligation de reloger par un chèque, ni le juge par un barème\.$/);
  assert.ok(per("SOC").kernzin === null || !/voteront/.test(per("SOC").kernzin));
  assert.equal(kernzinGeschikt("Je vais vous expliquer pourquoi nous voterons ce texte avec beaucoup de conviction."), false); // aankondiging
  assert.equal(kernzinGeschikt("Je vais vous expliquer pourquoi cette réforme est une erreur majeure pour notre pays."), false); // overgangszin
  assert.equal(kernzinGeschikt("Elles ont été adoptées dans des conditions que nous ne pouvons pas accepter ici."), false); // voornaamwoord
  assert.equal(kernzinGeschikt("Le reste du texte ne répond pas aux besoins des Français dans ce domaine précis."), false);
  assert.equal(kernzinGeschikt("Ce soir, force est de constater que nous ne disposons pas des recettes suffisantes,…"), false); // fragment
  assert.equal(kernzinGeschikt("Trop court pour être retenu."), false);
  assert.equal(kernzinGeschikt("Ce texte ne résoudra pas la crise du logement que traverse notre pays depuis des années."), true);
});

test("aankondigingsregel: voorwaardelijk, ontkend, andermans stem en onthouding", () => {
  const f = { afkorting: "DEM", naam: "Les Démocrates" };
  assert.deepEqual([...aankondigingRichtingen("Le groupe Les Démocrates ne votera pas votre réforme et je vais vous expliquer pourquoi.", f)], ["tegen"]);
  assert.deepEqual([...aankondigingRichtingen("Si nous votons ce texte et abrogeons ces réformes, le déficit explosera.", f)], []);
  assert.deepEqual([...aankondigingRichtingen("Le groupe RN votera avec la gauche.", f)], []);
  assert.deepEqual([...aankondigingRichtingen("Nous nous abstiendrons.", f)], ["onthouding"]);
  assert.deepEqual([...aankondigingRichtingen("Nous voterons pour cette proposition.", f)], ["voor"]);
  // varianten uit de verslagen
  assert.deepEqual([...aankondigingRichtingen("Ce budget ne sera pas voté.", f)], ["tegen"]);
  assert.deepEqual([...aankondigingRichtingen("Nous allons donc voter contre.", f)], ["tegen"]);
  assert.deepEqual([...aankondigingRichtingen("Notre groupe votera pour.", f)], ["voor"]);
  assert.deepEqual([...aankondigingRichtingen("Le groupe Les Démocrates s’abstiendra.", f)], ["onthouding"]);
  assert.deepEqual([...aankondigingRichtingen("Le groupe Les Démocrates ne votera pas ce texte.", f)], ["tegen"]);
  assert.deepEqual([...aankondigingRichtingen("Les socialistes n’ont pas voulu voter pour l’extension de la durée.", f)], []); // verleden tijd
  assert.deepEqual([...aankondigingRichtingen("Ils votent pour l’alliance RN-UDR.", { afkorting: "UDR", naam: "Union des droites pour la République" })], []); // andermans stem
  assert.deepEqual(zinnen("Mme Rist et M. Dupont l’ont dit. Nous voterons contre ! Voilà."), ["Mme Rist et M. Dupont l’ont dit.", "Nous voterons contre !", "Voilà."]);
});

test("zitting zonder sectie 'Explications de vote' (CMP Mayotte, 8-4-2025): niets ingevuld, alle fracties met de vaste melding", () => {
  const st = JSON.parse(fx("stemming-VTANR5L17V1308.json"));
  const r = bouwStemverklaringen(fx("verslag-CRSANR5L17S2025O1N164-zonder-explications.xml"), st);
  assert.equal(r.status, "geen-sectie");
  assert.equal(r.fracties.length, 0);
  assert.ok(r.ontbreekt.length > 0 && r.ontbreekt.every((x) => /geen sectie met stemverklaringen/.test(x.reden)));
});

test("controle weigert een verklaring die niet bij de stemming past; een vertaling alleen met bronvermelding en passende hash", () => {
  const kapot = structuredClone(sv); kapot.fracties[0].komtOvereenMetStemming = !kapot.fracties[0].komtOvereenMetStemming;
  assert.match(valideerStemverklaringen(kapot, stemming).join(), /overeenstemming/);
  const zonderBron = structuredClone(sv); zonderBron.fracties[1].vertalingNl = "iets";
  assert.match(valideerStemverklaringen(zonderBron, stemming).join(), /vertaling zonder bronvermelding/);
  const verkeerdeHash = structuredClone(sv); Object.assign(verkeerdeHash.fracties[1], { vertalingNl: "iets", vertalingBron: VERTALING_BRON, vertalingHash: "x" });
  assert.match(valideerStemverklaringen(verkeerdeHash, stemming).join(), /hoort niet bij de huidige Franse tekst/);
  const goed = structuredClone(sv); Object.assign(goed.fracties[1], { vertalingNl: "iets", vertalingBron: VERTALING_BRON, vertalingHash: tekstHash(goed.fracties[1].tekstFr) });
  assert.deepEqual(valideerStemverklaringen(goed, stemming), []);
  const vreemd = structuredClone(sv); vreemd.fracties[0].afkorting = "XX";
  assert.match(valideerStemverklaringen(vreemd, stemming).join(), /fractie niet in de stemming/);
  assert.match(valideerStemverklaringen({ ...sv, regelVersie: 99 }, stemming).join(), /regelversie/);
  assert.equal(REGEL_VERSIE, 3);
});

test("vertaling: gekoppeld aan de hash van de Franse tekst; nieuwe of gewijzigde tekst geeft vertaling volgt (null)", () => {
  const gek = bouwStemverklaringen(xml, stemming, { vertalingen: { [tekstHash(per("DEM").tekstFr)]: { vertalingNl: "Men vervangt niets.", vertalingBron: VERTALING_BRON, tekstFr: per("DEM").tekstFr } } });
  const dem = gek.fracties.find((f) => f.afkorting === "DEM");
  assert.equal(dem.vertalingNl, "Men vervangt niets."); assert.equal(dem.vertalingBron, VERTALING_BRON);
  assert.equal(gek.fracties.find((f) => f.afkorting === "RN").vertalingNl, null);
  assert.deepEqual(valideerStemverklaringen(gek, stemming), []);
  // een vertaling zonder bronvermelding wordt genegeerd
  const zonder = bouwStemverklaringen(xml, stemming, { vertalingen: { [tekstHash(per("DEM").tekstFr)]: { vertalingNl: "x" } } });
  assert.equal(zonder.fracties.find((f) => f.afkorting === "DEM").vertalingNl, null);
  // de opgeslagen vertalingen horen allemaal bij hun Franse tekst
  for (const [h, v] of Object.entries(leesVertalingen())) assert.equal(tekstHash(v.tekstFr), h);
});

const vaste = (n) => JSON.parse(fx(n));
const sprekendeFracties = (x) => { // onafhankelijk van de regel: alle fractielabels van sprekers in de sectie "Explications de vote"
  const rest = x.slice(x.indexOf("<texte>Explications de vote</texte>"));
  const sectie = rest.slice(0, rest.search(/<\/point>|<point /));
  return new Set([...sectie.matchAll(/<nom>[^<(]*\(([^)<]+)\)<\/nom>/g)].map((m) => norm(m[1])));
};
for (const [naam, xmlNaam, stemNaam, verwachtOntbreekt] of [
  ["pensioenen (31-10-2024)", "verslag-CRSANR5L17S2025O1N030-explications-pensioenen.xml", "stemming-VTANR5L17V217-pensioenen.json", ["GDR", "UDR", "NI"]],
  ["begroting (21-11-2025)", "verslag-CRSANR5L17S2026O1N066-explications-begroting.xml", "stemming-VTANR5L17V4241-begroting.json", ["NI"]],
  ["woningbouw (24-11-2026)", "verslag-CRSANR5L17S2027O1N073-explications.xml", "stemming-VTANR5L17V10102.json", ["NI"]]
]) {
  test(`voor en tegen is gelijkwaardig, ${naam}: elke fractie die het woord voerde staat erin, spreker en verslaglink erbij`, () => {
    const x = fx(xmlNaam), st = vaste(stemNaam), r = bouwStemverklaringen(x, st);
    assert.equal(r.status, "ok");
    assert.deepEqual(valideerStemverklaringen(r, st), []);
    const sprekend = sprekendeFracties(x);
    for (const f of st.fracties) {
      const gaf = r.fracties.some((e) => e.afkorting === f.fractie.afkorting);
      assert.equal(gaf, sprekend.has(norm(f.fractie.afkorting)), `${f.fractie.afkorting}: vermelding precies als de fractie sprak`);
    }
    assert.deepEqual(r.ontbreekt.map((o) => o.afkorting).sort(), [...verwachtOntbreekt].sort());
    for (const e of r.fracties) {
      assert.ok(e.spreker.naam && e.verslagUrl.startsWith(r.verslag.url) && e.tekstFr && e.paragraaf.citaat !== undefined, e.afkorting);
      if (e.citaatSoort === "onderwerp-zin") { assert.equal(e.letterlijkeStemaankondiging, false); assert.ok(e.opmerkingNl); assert.ok(e.tekstFr.split(/\s+/).length >= 12); assert.equal(e.aankondiging, null); }
      else assert.equal(e.letterlijkeStemaankondiging, true);
    }
  });
}

test("pensioenen: voor en tegen allebei zichtbaar, RN (indiener), DR en LIOT staan er nu in; de begroting heeft RN, LFI-NFP, GDR, DEM en UDR", () => {
  const p = bouwStemverklaringen(fx("verslag-CRSANR5L17S2025O1N030-explications-pensioenen.xml"), vaste("stemming-VTANR5L17V217-pensioenen.json"));
  const pa = (a) => p.fracties.find((f) => f.afkorting === a);
  assert.equal(pa("RN").spreker.naam, "M. Gaëtan Dussausaye"); assert.equal(pa("RN").richting, "voor");
  // Z2: "voter en faveur de ce texte" gaat over de proposition die LFI "en novembre" laat bespreken: geen aankondiging voor deze stemming
  assert.equal(pa("RN").letterlijkeStemaankondiging, false); assert.doesNotMatch(pa("RN").tekstFr, /voter en faveur de ce texte/);
  assert.match(pa("RN").afgewezenAankondigingen[0].tekst, /voter en faveur de ce texte/); assert.match(pa("RN").afgewezenAankondigingen[0].reden, /ander moment/);
  assert.equal(pa("DR").spreker.naam, "M. Thibault Bazin"); assert.equal(pa("LIOT").spreker.naam, "M. Stéphane Viry");
  assert.ok(p.fracties.some((f) => f.richting === "voor") && p.fracties.some((f) => f.richting === "tegen"));
  const b = bouwStemverklaringen(fx("verslag-CRSANR5L17S2026O1N066-explications-begroting.xml"), vaste("stemming-VTANR5L17V4241-begroting.json"));
  for (const a of ["RN", "LFI-NFP", "GDR", "DEM", "UDR"]) assert.ok(b.fracties.some((f) => f.afkorting === a), a);
  assert.equal(b.fracties.find((f) => f.afkorting === "UDR").komtOvereenMetStemming, null); // "ils votent pour l'alliance RN-UDR" is geen aankondiging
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

// ---- Regelversie 3 (04-12-2026, avond): Z1, Z2, M1, M2 en het paragraafanker, met de echte verslagen ----
import { interventieZinnen, aankondigingAfwijzing, onderwerpPrefixen, verslagUrlMetAnker } from "../lib/dossiers/verklaringen.mjs";
const begrotingXml = fx("verslag-CRSANR5L17S2026O1N066-explications-begroting.xml"), begrotingSt = vaste("stemming-VTANR5L17V4241-begroting.json");
const pensioenXml = fx("verslag-CRSANR5L17S2025O1N030-explications-pensioenen.xml"), pensioenSt = vaste("stemming-VTANR5L17V217-pensioenen.json");

test("Z1: begroting DEM (Fesneau): de interventie is door de voorzitter en een tussenwerpsel in meerdere paragrafen gesplitst; 'nous nous abstiendrons' wordt gevonden", () => {
  const r = bouwStemverklaringen(begrotingXml, begrotingSt, { onderwerp: [] });
  const dem = r.fracties.find((f) => f.afkorting === "DEM");
  assert.equal(dem.citaatSoort, "stemaankondiging"); assert.equal(dem.letterlijkeStemaankondiging, true);
  assert.deepEqual(dem.aangekondigd, ["onthouding"]); assert.equal(dem.richting, "onthouding"); assert.equal(dem.komtOvereenMetStemming, true);
  assert.match(dem.aankondiging, /par cohérence et par responsabilité, nous nous abstiendrons\.$/);
  assert.equal(dem.paragraaf.aankondiging, "3937852"); // de vervolgparagraaf na de onderbreking
  assert.equal(dem.spreker.naam, "M. Marc Fesneau");
  assert.match(dem.kernzin, /^Cependant, ce texte est le produit de notre travail collectif/); // M2: de zin direct vóór de aankondiging
  assert.ok(!/\[…\]/.test(dem.tekstFr)); // zelfde alinea: geen weglating
  assert.deepEqual(valideerStemverklaringen(r, begrotingSt), []);
});

test("Z2: pensioenen RN: 'voter en faveur de ce texte' gaat over een andere proposition (LFI, en novembre); geen aankondiging, wel zichtbaar afgewezen", () => {
  const rn = bouwStemverklaringen(pensioenXml, pensioenSt, {}).fracties.find((f) => f.afkorting === "RN");
  assert.equal(rn.letterlijkeStemaankondiging, false); assert.equal(rn.citaatSoort, "onderwerp-zin");
  assert.equal(rn.afgewezenAankondigingen.length, 1);
  assert.match(rn.afgewezenAankondigingen[0].tekst, /voter en faveur de ce texte/); assert.match(rn.afgewezenAankondigingen[0].reden, /ander moment \(novembre\)/);
  assert.match(rn.opmerkingNl, /^Geen letterlijke stemaankondiging in het verslag/); assert.match(rn.opmerkingNl, /andere tekst, een ander moment/);
  assert.doesNotMatch(rn.opmerkingNl, /eerste volledige zin/);
  // de toets zelf: andere tekst, ander moment, hypothetisch; de maand van de stemming zelf is geen afwijzing
  assert.match(aankondigingAfwijzing("La France insoumise compte faire examiner une proposition de loi : nous voterons pour ce texte.", {}), /andere of toekomstige tekst/);
  assert.match(aankondigingAfwijzing("Voter contre ce texte reviendrait à dire que nous ne voulons plus discuter.", {}), /hypothetisch/);
  assert.equal(aankondigingAfwijzing("Nous voterons pour ce texte en novembre, comme prévu.", { datum: "2026-11-24" }), null);
  assert.match(aankondigingAfwijzing("Nous voterons pour ce texte en novembre.", { datum: "2024-10-31" }), /ander moment/);
});

test("M1: de terugvalzin is de zin met de meeste onderwerpwoorden, niet de eerste zin, geen persoon genoemd; documentatie klopt met de werking", () => {
  const x = bouwStemverklaringen(pensioenXml, pensioenSt, { onderwerp: [["retraite", "retraites", "réforme", "cotisation"]] });
  for (const f of x.fracties.filter((e) => e.citaatSoort === "onderwerp-zin")) {
    assert.ok(f.onderwerpScore >= 1, f.afkorting);
    assert.doesNotMatch(f.tekstFr, /\b(?:M\.|Mme)\s+\p{Lu}|Le Pen|Macron/u, f.afkorting + ": geen persoonsnaam in de terugvalzin");
    assert.doesNotMatch(f.opmerkingNl, /eerste volledige zin/);
    assert.match(f.opmerkingNl, /meeste woorden over het onderwerp/);
  }
  assert.ok(onderwerpPrefixen("l'ensemble de la proposition de loi visant à restaurer un système de retraite plus juste").some((p) => "retraite".startsWith(p)));
  assert.ok(!onderwerpPrefixen("projet de loi de finances pour 2026").some((p) => /^\d/.test(p)));
});

test("M2: kernzin is de zin direct vóór de aankondiging; fragmenten over een onderbreking heen krijgen […]", () => {
  const alineas = [{ ref: "1", tekst: "Nous avons examiné ce texte pendant des semaines de débats difficiles et longs…", naOnderbreking: false }, { ref: "2", tekst: "…et nous ne pouvons pas le voter en l’état. Voilà.", naOnderbreking: true }];
  const l = interventieZinnen({ alineas });
  assert.equal(l[0].tekst, "Nous avons examiné ce texte pendant des semaines de débats difficiles et longs […] et nous ne pouvons pas le voter en l’état.");
  assert.equal(l[1].tekst, "Voilà.");
  const r = bouwStemverklaringen(begrotingXml, begrotingSt, {});
  for (const f of r.fracties.filter((e) => e.kernzin)) {
    const naast = f.tekstFr === `${f.kernzin} ${f.aankondiging}` || f.tekstFr === `${f.kernzin} […] ${f.aankondiging}`;
    assert.ok(naast, f.afkorting);
  }
  // de zin direct vóór de aankondiging, dus voor ECOS en SOC (merge over onderbreking) een tekst met […] binnen de zin of kernzin
  assert.ok(r.fracties.some((f) => /\[…\]/.test(f.tekstFr)));
});

test("paragraafanker: verslagUrl wijst naar de paragraaf (id_syceron) van het citaat; het anker bestaat als element-id op de verslagpagina van de Assemblée", () => {
  const r = bouwStemverklaringen(begrotingXml, begrotingSt, {});
  const dem = r.fracties.find((f) => f.afkorting === "DEM");
  assert.equal(dem.verslagUrl, "https://www.assemblee-nationale.fr/dyn/17/comptes-rendus/seance/CRSANR5L17S2026O1N066#3937852");
  assert.equal(r.verslag.url, "https://www.assemblee-nationale.fr/dyn/17/comptes-rendus/seance/CRSANR5L17S2026O1N066"); // zonder anker
  assert.equal(verslagUrlMetAnker("https://x", null), "https://x");
  // elk anker verwijst naar een paragraaf-id die in het verslag voorkomt
  for (const f of r.fracties) assert.ok(begrotingXml.includes(`id_syceron="${f.verslagUrl.split("#")[1]}"`), f.afkorting);
});
