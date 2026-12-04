import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { norm, bouwStemverklaringen, valideerStemverklaringen, aankondigingRichtingen, zinnen, feitelijkeRichting, GEEN_VERKLARING, GEEN_AANKONDIGING, REGEL_VERSIE, VERTALING_BRON, verslagKop, tekstHash } from "../lib/dossiers/verklaringen.mjs";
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
// Zoals in productie: de onderwerpwoorden komen uit de catalogus en de Franse titel van het dossier (opties.onderwerp).
const onderwerpVan = (id) => { const cat = DOSSIER_CATALOGUS.find((c) => c.id === id); return { onderwerp: [cat.onderwerp ?? [], leesGevalideerd("dossier-" + id).data.titelFr ?? ""] }; };
const sv = bouwStemverklaringen(xml, stemming, onderwerpVan("DLR5L17N54608"));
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
  assert.equal(GEEN_VERKLARING, "sprak niet in de stemverklaringen");
  assert.deepEqual(valideerStemverklaringen(sv, stemming), []);
});

test("richting volgt de feitelijke stem van de fractie; de aankondiging past erbij", () => {
  const verwacht = { RN: "voor", EPR: "voor", "LFI-NFP": "tegen", SOC: "onthouding", DR: "voor", ECOS: "tegen", DEM: "voor", HOR: "voor", LIOT: "voor", GDR: "tegen", UDR: "voor" };
  for (const [a, r] of Object.entries(verwacht)) { assert.equal(per(a).richting, r, a); assert.ok(per(a).aangekondigd.includes(r), a); }
  assert.deepEqual(per("LIOT").aangekondigd.sort(), ["onthouding", "voor"]); // "votera majoritairement pour ; certains s'abstiendront"
  // verdeelde stem (regelversie 6): SOC heeft twee aankondigingen, in verslagvolgorde: eerst de Girondijnse collega's (4237894), dan de rest van de fractie (4237961)
  assert.match(per("SOC").aankondiging, /mes collègues girondins, .* voteront en faveur du projet de loi\.$/);
  assert.equal(per("SOC").paragraaf.aankondiging, "4237894");
  assert.match(per("SOC").tweedeAankondiging.aankondiging, /s’abstiendra donc à ce stade/);
  assert.equal(per("SOC").tweedeAankondiging.paragraaf.aankondiging, "4237961");
  assert.ok(per("SOC").tweedeAankondiging.verslagUrl.endsWith("#4237961"));
  assert.deepEqual(per("SOC").aangekondigd.sort(), ["onthouding", "voor"]);
});

test("alles letterlijk: elke aankondiging en kernzin staat woordelijk in het verslag, met spreker en paragraaf", () => {
  for (const f of sv.fracties) {
    assert.ok(bron.includes(f.aankondiging.slice(0, 60)), f.afkorting + " aankondiging");
    if (f.kernzin) assert.ok(bron.includes(f.kernzin.slice(0, 60)), f.afkorting + " kernzin");
    const na = f.kernzinPositie === "na";
    const [eerst, laatst] = na ? [f.aankondiging, f.kernzin] : [f.kernzin, f.aankondiging];
    assert.ok(f.tekstFr === (f.kernzin ? `${eerst} ${laatst}` : f.aankondiging) || f.tekstFr === `${eerst} […] ${laatst}`, f.afkorting);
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


test("aankondigingsregel: voorwaardelijk, ontkend, andermans stem en onthouding", () => {
  const f = { afkorting: "DEM", naam: "Les Démocrates" };
  assert.deepEqual([...aankondigingRichtingen("Le groupe Les Démocrates ne votera pas votre réforme et je vais vous expliquer pourquoi.", f)], ["tegen"]);
  assert.deepEqual([...aankondigingRichtingen("Si nous votons ce texte et abrogeons ces réformes, le déficit explosera.", f)], []);
  assert.deepEqual([...aankondigingRichtingen("Le groupe RN votera avec la gauche.", f)], []);
  assert.deepEqual([...aankondigingRichtingen("Nous nous abstiendrons.", f)], ["onthouding"]);
  assert.deepEqual([...aankondigingRichtingen("Nous voterons pour cette proposition.", f)], ["voor"]);
  // varianten uit de verslagen
  assert.deepEqual([...aankondigingRichtingen("Ce budget ne sera pas voté.", f)], []); // regelversie 6: uitkomstzin, geen eigen stemgedrag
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
  assert.equal(REGEL_VERSIE, 6);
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
      assert.ok(e.spreker.naam && e.verslagUrl.startsWith(r.verslag.url) && (e.tekstFr || e.citaatSoort === "geen-aankondiging") && e.paragraaf.citaat !== undefined, e.afkorting);
      if (e.citaatSoort === "geen-aankondiging") { assert.equal(e.letterlijkeStemaankondiging, false); assert.equal(e.tekstFr, null); assert.equal(e.aankondiging, null); assert.equal(e.kernzin ?? null, null); assert.equal(e.opmerkingNl, GEEN_AANKONDIGING); }
      else assert.equal(e.letterlijkeStemaankondiging, true);
    }
  });
}

test("pensioenen: voor en tegen allebei zichtbaar, RN (indiener), DR en LIOT staan er nu in; de begroting heeft RN, LFI-NFP, GDR, DEM en UDR", () => {
  const p = bouwStemverklaringen(fx("verslag-CRSANR5L17S2025O1N030-explications-pensioenen.xml"), vaste("stemming-VTANR5L17V217-pensioenen.json"));
  const pa = (a) => p.fracties.find((f) => f.afkorting === a);
  assert.equal(pa("RN").spreker.naam, "M. Gaëtan Dussausaye"); assert.equal(pa("RN").richting, "voor");
  // Z2: "voter en faveur de ce texte" gaat over de proposition die LFI "en novembre" laat bespreken: geen aankondiging voor deze stemming
  assert.equal(pa("RN").letterlijkeStemaankondiging, false); assert.doesNotMatch(String(pa("RN").tekstFr ?? ""), /voter en faveur de ce texte/);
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
import { interventieZinnen, aankondigingAfwijzing, verslagUrlMetAnker } from "../lib/dossiers/verklaringen.mjs";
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
  assert.equal(dem.kernzin ?? null, null); assert.equal(dem.tekstFr, dem.aankondiging); // besluit B: alleen de aankondiging
  assert.ok(!/\[…\]/.test(dem.tekstFr));
  assert.deepEqual(valideerStemverklaringen(r, begrotingSt), []);
});

test("Z2: pensioenen RN: 'voter en faveur de ce texte' gaat over een andere proposition (LFI, en novembre); geen aankondiging, wel zichtbaar afgewezen", () => {
  const rn = bouwStemverklaringen(pensioenXml, pensioenSt, {}).fracties.find((f) => f.afkorting === "RN");
  assert.equal(rn.letterlijkeStemaankondiging, false); assert.equal(rn.citaatSoort, "geen-aankondiging"); assert.equal(rn.tekstFr, null);
  assert.equal(rn.afgewezenAankondigingen.length, 1);
  assert.match(rn.afgewezenAankondigingen[0].tekst, /voter en faveur de ce texte/); assert.match(rn.afgewezenAankondigingen[0].reden, /ander moment \(novembre\)/);
  assert.equal(rn.opmerkingNl, "Geen letterlijke stemaankondiging gevonden; lees het betoog in het verslag.");
  // de toets zelf: andere tekst, ander moment, hypothetisch; de maand van de stemming zelf is geen afwijzing
  assert.match(aankondigingAfwijzing("La France insoumise compte faire examiner une proposition de loi : nous voterons pour ce texte.", {}), /andere of toekomstige tekst/);
  assert.match(aankondigingAfwijzing("Voter contre ce texte reviendrait à dire que nous ne voulons plus discuter.", {}), /hypothetisch/);
  assert.equal(aankondigingAfwijzing("Nous voterons pour ce texte en novembre, comme prévu.", { datum: "2026-11-24" }), null);
  assert.match(aankondigingAfwijzing("Nous voterons pour ce texte en novembre.", { datum: "2024-10-31" }), /ander moment/);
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

// ---- Regelversie 4 (04-12-2026, herstelronde 1 van ronde 2): Z1 verbrede aankondigingen, M1 venster-kernzin ----
import { REGEL_TEKST, verdeeldeStem } from "../lib/dossiers/verklaringen.mjs";
const plfXml = fx("verslag-CRSANR5L17S2027O1N056-explications-plf2027.xml"), plfSt = vaste("stemming-VTANR5L17V9759-plf2027.json");
const mayXml = fx("verslag-CRSANR5L17S2025O1N094-explications-mayotte.xml"), maySt = vaste("stemming-VTANR5L17V738-mayotte.json");
const VIJF = [
  ["DLR5L17N50453", pensioenXml, pensioenSt], ["DLR5L17N52428", begrotingXml, begrotingSt], ["DLR5L17N54608", xml, stemming],
  ["DLR5L17N51039", mayXml, maySt], ["DLR5L17N54629", plfXml, plfSt]
];

test("Z1: verbrede herkenning: participer au rejet, rejeter, soutenir, mérite d'être rejeté, voter contre, met de formule van de eigen fractie", () => {
  const f = { afkorting: "GDR", naam: "Gauche démocrate et républicaine" };
  const r = (z) => [...aankondigingRichtingen(z, f)];
  assert.deepEqual(r("Aujourd’hui, votre budget sera largement rejeté, et notre groupe participera à ce rejet."), ["tegen"]);
  // regelversie 6: normatieve zinnen en uitkomstzinnen over de tekst tellen niet; wel als de zin ook een eigen stemzin bevat
  assert.deepEqual(r("Ce budget est dangereux ; il mérite d’être rejeté."), []);
  assert.deepEqual(r("Ce texte ne mérite pas d’être adopté."), []);
  assert.deepEqual(r("Ce texte mérite d’être adopté."), []);
  assert.deepEqual(r("Ce budget ne sera pas voté. Personne ne le votera, tant vous en avez honte !"), []);
  assert.deepEqual(r("Ce budget ne sera pas voté et nous voterons contre."), ["tegen"]);
  assert.deepEqual(r("Nous rejetterons ce texte."), ["tegen"]);
  assert.deepEqual(r("Nous ne rejetterons pas ce texte."), ["voor"]);
  assert.deepEqual(r("Les députés du groupe GDR soutiendront ce projet de loi."), ["voor"]);
  assert.deepEqual(r("Nous approuverons ce budget."), ["voor"]);
  assert.deepEqual(r("Le groupe GDR s’opposera à ce projet de loi."), ["tegen"]);
  assert.deepEqual(r("Notre groupe votera contre ce texte."), ["tegen"]);
  assert.deepEqual(r("Nous soutiendrons les agriculteurs."), []); // geen tekst als object
  // herstel 04-12 (keuring): "un texte" telt als de tekst zelf en ontkenning werkt voor approuver/soutenir/rejeter/s'opposer zoals bij voter
  assert.deepEqual(r("Nous ne pouvons approuver un texte devenu irresponsable et matériellement impossible à exécuter."), ["tegen"]);
  assert.deepEqual(r("Nous ne pouvons pas approuver ce texte."), ["tegen"]);
  assert.deepEqual(r("Nous ne pouvons plus soutenir ce texte."), ["tegen"]);
  assert.deepEqual(r("Nous ne soutenons plus ce texte."), ["tegen"]);
  assert.deepEqual(r("Nous ne pouvons pas rejeter ce texte."), ["voor"]);
  assert.deepEqual(r("Nous ne pouvons pas nous opposer à ce texte."), []); // "nous opposer": geen vorm van s'opposer in de lijst, ongewijzigd
  assert.deepEqual(r("Nous pouvons approuver ce texte."), ["voor"]);
  assert.deepEqual(r("Si nous rejetons ce texte, le déficit explosera."), []); // voorwaardelijk
  assert.deepEqual(r("Le groupe RN rejettera ce texte."), []); // andermans stem
  assert.deepEqual([...aankondigingRichtingen("Le groupe LIOT soutiendra ce texte.", { afkorting: "LIOT", naam: "Libertés, indépendants, outre-mer et territoires" })], ["voor"]);
});

test("Z1 met de echte verslagen: Sansu (GDR, PLF 2027, alinea 4222542) en Feld (LFI-NFP, begroting 2026, alinea 3938199) hebben nu een aankondiging", () => {
  const plf = bouwStemverklaringen(plfXml, plfSt, onderwerpVan("DLR5L17N54629"));
  const gdr = plf.fracties.find((x) => x.afkorting === "GDR");
  assert.equal(gdr.citaatSoort, "stemaankondiging"); assert.equal(gdr.letterlijkeStemaankondiging, true);
  assert.equal(gdr.spreker.naam, "M. Nicolas Sansu"); assert.equal(gdr.paragraaf.aankondiging, "4222542");
  assert.match(gdr.aankondiging, /notre groupe participera à ce rejet\.$/); assert.deepEqual(gdr.aangekondigd, ["tegen"]); assert.equal(gdr.komtOvereenMetStemming, true);
  const beg = bouwStemverklaringen(begrotingXml, begrotingSt, onderwerpVan("DLR5L17N52428"));
  // regelversie 6: "Ce budget est dangereux ; il mérite d'être rejeté." is een oordeel over de tekst, geen eigen stemzin; Feld heeft er geen andere: geen aankondiging
  const lfi = beg.fracties.find((x) => x.afkorting === "LFI-NFP");
  assert.equal(lfi.citaatSoort, "geen-aankondiging"); assert.equal(lfi.spreker.naam, "Mme Mathilde Feld"); assert.equal(lfi.tekstFr, null);
  assert.ok(lfi.verslagUrl.endsWith("#3938199"));
  assert.deepEqual(valideerStemverklaringen(plf, plfSt), []); assert.deepEqual(valideerStemverklaringen(beg, begrotingSt), []);
});

test("Z2 blijft: een aankondiging over een andere tekst, een ander moment of voorwaardelijk telt niet, ook niet met de nieuwe werkwoorden", () => {
  assert.match(aankondigingAfwijzing("Nous soutiendrons une autre proposition de loi, en novembre.", {}), /ander moment|andere of toekomstige tekst/);
  assert.match(aankondigingAfwijzing("Nous rejetterons le texte que le Sénat nous enverra.", {}), /andere of toekomstige tekst/);
  assert.deepEqual([...aankondigingRichtingen("Si ce texte revient, nous le rejetterons ce texte.", { afkorting: "GDR", naam: "GDR" })], []);
});



test("regeltekst: dezelfde regels staan in de code, op het scherm (VoorTegen.js) en in docs/implementation.md", () => {
  const lees = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
  const code = lees("lib/dossiers/verklaringen.mjs"), doc = lees("docs/implementation.md"), scherm = lees("app/components/VoorTegen.js"), controle = lees("docs/voortegen-controle.md");
  assert.ok(REGEL_TEKST.length >= 6);
  for (const r of REGEL_TEKST) { assert.ok(code.includes("//  " + r), "code-opmerking: " + r.slice(0, 40)); assert.ok(doc.includes(r), "docs/implementation.md: " + r.slice(0, 40)); assert.ok(controle.includes(r), "docs/voortegen-controle.md: " + r.slice(0, 40)); }
  assert.match(scherm, /REGEL_TEKST/); // het scherm toont de constante zelf, geen eigen tekst
});

// ---- Regelversie 5 (besluit B, 04-12-2026): alleen de aankondiging; LIOT pensioenen; alle getoonde aankondigingen vertaald ----
test("regelversie 5: LIOT pensioenen (Viry, alinea 3548162): 'Aujourd'hui, pour nous, c'est non !' is de aankondiging, de vraag 'Comment voulez-vous que nous votions pour du bidon ?' niet", () => {
  const r = bouwStemverklaringen(fx("verslag-CRSANR5L17S2025O1N030-explications-pensioenen.xml"), vaste("stemming-VTANR5L17V217-pensioenen.json"), {});
  const liot = r.fracties.find((f) => f.afkorting === "LIOT");
  assert.equal(liot.citaatSoort, "stemaankondiging");
  assert.equal(liot.aankondiging, "Aujourd’hui, pour nous, c’est non !");
  assert.equal(liot.tekstFr, liot.aankondiging); assert.deepEqual(liot.aangekondigd, ["tegen"]);
  assert.equal(liot.paragraaf.aankondiging, "3548162"); assert.ok(liot.verslagUrl.endsWith("#3548162"));
  assert.equal(liot.spreker.naam, "M. Stéphane Viry");
  const liotF = { afkorting: "LIOT", naam: "Libertés, indépendants, outre-mer et territoires" };
  assert.deepEqual([...aankondigingRichtingen("Comment voulez-vous que nous votions pour du bidon ?", liotF)], []);
  assert.deepEqual([...aankondigingRichtingen("Aujourd’hui, pour nous, c’est non !", liotF)], ["tegen"]);
  assert.deepEqual([...aankondigingRichtingen("Pour nous, c’est oui.", liotF)], ["voor"]);
  assert.deepEqual([...aankondigingRichtingen("Nous ne voterons pas ce texte.", liotF)], ["tegen"]);
  assert.deepEqual([...aankondigingRichtingen("Pour eux, c’est non !", liotF)], []); // niet de eigen fractie
});

test("regelversie 5: geen kernzin, geen onderwerpzin, geen terugvalzin; zonder aankondiging alleen spreker en verslaglink met de vaste melding", () => {
  for (const [xmlN, stN] of [["verslag-CRSANR5L17S2025O1N030-explications-pensioenen.xml", "stemming-VTANR5L17V217-pensioenen.json"], ["verslag-CRSANR5L17S2027O1N056-explications-plf2027.xml", "stemming-VTANR5L17V9759-plf2027.json"], ["verslag-CRSANR5L17S2025O1N094-explications-mayotte.xml", "stemming-VTANR5L17V738-mayotte.json"]]) {
    const r = bouwStemverklaringen(fx(xmlN), vaste(stN), {});
    assert.deepEqual(valideerStemverklaringen(r, vaste(stN)), []);
    for (const f of r.fracties) {
      assert.ok(!("kernzin" in f) && !("geenArgument" in f) && !("onderwerpScore" in f));
      assert.ok(["stemaankondiging", "geen-aankondiging"].includes(f.citaatSoort));
      if (f.citaatSoort === "stemaankondiging") assert.equal(f.tekstFr, f.aankondiging);
      else { assert.equal(f.tekstFr, null); assert.equal(f.opmerkingNl, GEEN_AANKONDIGING); assert.ok(f.spreker.naam && f.verslagUrl.includes("#")); }
    }
  }
  assert.equal(GEEN_AANKONDIGING, "Geen letterlijke stemaankondiging gevonden; lees het betoog in het verslag.");
});

test("opgeslagen dossiers (regelversie 5): elke getoonde aankondiging heeft een Nederlandse vertaling; geen kernzin of terugvalzin", () => {
  let n = 0;
  for (const cat of DOSSIER_CATALOGUS) {
    const d = leesGevalideerd("dossier-" + cat.id)?.data;
    for (const sv of Object.values(d?.stemverklaringen ?? {})) {
      assert.equal(sv.regelVersie, REGEL_VERSIE);
      for (const f of sv.fracties ?? []) {
        assert.ok(f.citaatSoort === "stemaankondiging" || f.citaatSoort === "geen-aankondiging");
        assert.ok(!f.kernzin);
        if (f.citaatSoort === "stemaankondiging") { n++; assert.ok(f.vertalingNl && f.vertalingBron === VERTALING_BRON, `${cat.id} ${f.afkorting}: vertaling ontbreekt`); assert.doesNotMatch(f.vertalingNl, /\(/, `${f.afkorting}: toelichting hoort in toelichtingNl`); }
      }
    }
  }
  assert.ok(n >= 40);
});

// ---- Regelversie 6 (besluiten 04-12-2026, 22:58): nooit inkorten, alleen eigen stemgedrag, de EERSTE zin telt, bij een verdeelde stem twee ----
test("regelversie 6, begroting 2026: RN (Tanguy, 3938182) en LFI-NFP (Feld, 3938199) hebben geen letterlijke stemaankondiging; ECOS neemt de eerste (3938262); GDR en UDR ook niet", () => {
  const r = bouwStemverklaringen(begrotingXml, begrotingSt, {});
  const per2 = (a) => r.fracties.find((f) => f.afkorting === a);
  for (const a of ["RN", "LFI-NFP"]) { assert.equal(per2(a).citaatSoort, "geen-aankondiging", a); assert.equal(per2(a).tekstFr, null, a); assert.equal(per2(a).opmerkingNl, GEEN_AANKONDIGING); }
  assert.ok(per2("RN").verslagUrl.endsWith("#3938156")) // eerste alinea van de spreker; assert.equal(per2("RN").spreker.naam, "M. Jean-Philippe Tanguy");
  const ecos = per2("ECOS");
  assert.equal(ecos.paragraaf.aankondiging, "3938262"); assert.equal(ecos.spreker.naam, "M. Tristan Lahais");
  assert.match(ecos.tekstFr, /^Sans suspense, le groupe Écologiste et social s’opposera à la première partie du projet de loi de finances, \[…\] ayant dorénavant la certitude d’un rejet large, quasi unanime, qui constitue lui-même l’expression d’un échec aux causes diverses\.$/);
  assert.deepEqual(ecos.aangekondigd, ["tegen"]); assert.equal(ecos.komtOvereenMetStemming, true);
  // de afgewezen zin van RN staat niet als aankondiging; "ne sera pas voté" is een uitkomstzin
  assert.deepEqual(valideerStemverklaringen(r, begrotingSt), []);
});

test("regelversie 6, PLF 2027: EPR neemt 4222510 (de eerste geldige aankondiging); GDR blijft de volledige zin met 'participera à ce rejet'", () => {
  const r = bouwStemverklaringen(plfXml, plfSt, onderwerpVan("DLR5L17N54629"));
  const epr = r.fracties.find((f) => f.afkorting === "EPR");
  assert.equal(epr.paragraaf.aankondiging, "4222510");
  assert.equal(epr.tekstFr, "Le groupe Ensemble pour la République votera contre la première partie du projet de loi de finances.");
  assert.equal(r.fracties.find((f) => f.afkorting === "GDR").tekstFr, "Aujourd’hui, votre budget sera largement rejeté, et notre groupe participera à ce rejet.");
});

test("regelversie 6, woningbouw: verdeelde stem. SOC heeft twee aankondigingen (4237894 en 4237961, in volgorde), LIOT (4238223) blijft één volledige zin", () => {
  const soc = per("SOC"), liot = per("LIOT");
  assert.equal(soc.paragraaf.aankondiging, "4237894"); assert.equal(soc.tweedeAankondiging.paragraaf.aankondiging, "4237961");
  assert.equal(soc.tweedeAankondiging.spreker.naam, "M. Iñaki Echaniz");
  assert.equal(liot.paragraaf.aankondiging, "4238223"); assert.equal(liot.tweedeAankondiging, undefined);
  assert.equal(liot.tekstFr, "Notre groupe votera majoritairement pour ; certains s’abstiendront.");
  // een tweede zin telt alleen bij een andere richting EN een zin die de verdeling zelf noemt
  const set = (...x) => new Set(x);
  assert.equal(verdeeldeStem("Mes collègues voteront pour.", set("voor"), "Le reste de notre groupe s’abstiendra.", set("onthouding")), true);
  assert.equal(verdeeldeStem("Nous voterons pour.", set("voor"), "Nous nous abstiendrons.", set("onthouding")), false); // geen verdeling genoemd: de eerste telt
  assert.equal(verdeeldeStem("Certains voteront pour.", set("voor"), "D’autres voteront pour aussi.", set("voor")), false); // zelfde richting
  // alle andere fracties hebben precies één aankondiging
  for (const f of sv.fracties) if (f.afkorting !== "SOC") assert.equal(f.tweedeAankondiging, undefined, f.afkorting);
  assert.deepEqual(valideerStemverklaringen(sv, stemming), []);
});

test("regelversie 6: nooit inkorten; […] alleen waar een tussenroep van een ander is weggelaten (GDR Mayotte 3623946/3623949)", () => {
  const r = bouwStemverklaringen(mayXml, maySt, {});
  const gdr = r.fracties.find((f) => f.afkorting === "GDR");
  assert.equal(gdr.paragraaf.aankondiging, "3623946");
  assert.match(gdr.tekstFr, /idéologiques, \[…\] mais parce que nous sommes convaincus/); assert.match(gdr.tekstFr, /aucun problème à Mayotte\.$/);
  assert.ok(mayXml.includes('id_syceron="3623949"'));
  // elke aankondiging in alle vijf de verslagen: nooit ingekort (eindigt op een zineinde, nooit op "[…]") en een […] staat alleen tussen twee zinsdelen
  for (const [, x, st] of [["", pensioenXml, pensioenSt], ["", begrotingXml, begrotingSt], ["", xml, stemming], ["", mayXml, maySt], ["", plfXml, plfSt]]) {
    for (const f of bouwStemverklaringen(x, st, {}).fracties) for (const a of [f, f.tweedeAankondiging]) if (a?.tekstFr) {
      assert.doesNotMatch(a.tekstFr, /\[…\]\s*$/, f.afkorting); assert.match(a.tekstFr, /[.!?…»”]$/, f.afkorting);
    }
  }
});

test("regelversie 6: uitkomst- en oordeelzinnen tellen niet, een eigen stemzin in dezelfde zin wel; stemmoment en amendement zijn geen aankondiging", () => {
  const f = { afkorting: "RN", naam: "Rassemblement national" };
  const r = (z) => [...aankondigingRichtingen(z, f)];
  assert.deepEqual(r("Ce budget ne sera pas voté."), []);
  assert.deepEqual(r("Personne ne le votera, tant vous en avez honte !"), []);
  assert.deepEqual(r("Ce budget est dangereux ; il mérite d’être rejeté."), []);
  assert.deepEqual(r("Le texte sur lequel nous votons n’a plus grand-chose à voir avec celui de la commission."), []);
  assert.deepEqual(r("Ce soir, nous ne votons pas sur la copie finale du texte."), []);
  assert.deepEqual(r("Nous votons contre ce texte."), ["tegen"]);
  assert.deepEqual(r("Je note que cinq de nos collègues ont eu le courage de voter en faveur de cet amendement."), ["voor"]); // de zin zelf blijft herkend; de toets hieronder wijst hem af
  assert.match(aankondigingAfwijzing("Je note que cinq de nos collègues ont eu le courage de voter en faveur de cet amendement.", {}), /amendement/);
  assert.deepEqual(r("À ce stade, nous ne pouvons pas voter pour ce budget.").sort(), ["onthouding", "tegen"]); // niet voor: tegen of onthouding
  const mayUdr = bouwStemverklaringen(mayXml, maySt, {}).fracties.find((x) => x.afkorting === "UDR");
  assert.equal(mayUdr.tekstFr, "Nous voterons cette proposition de loi, malgré son manque d’ambition."); assert.equal(mayUdr.paragraaf.aankondiging, "3623961");
});

test("regelversie 6: de opgeslagen vertalingen volgen de besluiten (volledige zinnen, taalcorrecties, geen haakjes)", () => {
  const v = Object.values(leesVertalingen());
  const nl = (begin) => v.find((x) => x.tekstFr.startsWith(begin))?.vertalingNl;
  assert.match(nl("Aujourd’hui, votre budget sera largement rejeté"), /met ruime meerderheid worden verworpen/);
  assert.match(nl("Aussi, parce que nous avons de la considération"), /of überhaupt een spel/); assert.match(nl("Aussi, parce que nous avons de la considération"), /om consequent te zijn/);
  assert.match(nl("Le groupe UDR votera contre ce mauvais budget"), /niet waarheidsgetrouw/);
  assert.match(nl("Nous voterons cette proposition de loi, malgré"), /zijn gebrek aan ambitie/);
  assert.match(nl("Vous l’aurez compris"), /^U hebt het begrepen:/); assert.match(nl("Monsieur le ministre, vous aurez compris"), /u hebt het begrepen:/);
  for (const x of v) assert.doesNotMatch(x.vertalingNl, /[()]/, x.vertalingNl.slice(0, 50));
});

test("weergave regelversie 6: tweede aankondiging (SOC wonen) met vertaling; knop 'Bekijk in het verslag' zonder aankondiging; legendavakje geen stem is geen leeg vakje; geen dubbele stemmingsregel", () => {
  const dossier = leesGevalideerd("dossier-DLR5L17N54608").data;
  const vt = voorTegen(dossier, dossier.stemmingen.lijst.find((s) => s.id === "VTANR5L17V10102"));
  const soc = vt.groepen.flatMap((g) => g.fracties).find((f) => f.afkorting === "SOC");
  assert.ok(soc.tweede?.vertalingNl && /onthouden/.test(soc.tweede.vertalingNl)); assert.ok(soc.vertalingNl && /Gironde/.test(soc.vertalingNl));
  const lees = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
  const css = lees("app/dossier.css"), scherm = lees("app/components/VoorTegen.js");
  assert.match(css, /\.zonderaank > summary \.knop:before \{ content: "Bekijk in het verslag"/);
  assert.match(css, /\.sw\.n, \.seg\.n \{ background: repeating-linear-gradient/); assert.doesNotMatch(css, /\.sw\.n \{ background: #fff/);
  assert.match(scherm, /melding\.includes\(stemOpschrift\(stemming, dossier\)\)/); // de stemming staat niet nog eens als eigen regel als de melding haar al noemt
  assert.match(scherm, /zonderaank/); assert.equal((scherm.match(/VOOR_TEGEN_AAN = false/g) ?? []).length, 1);
});
