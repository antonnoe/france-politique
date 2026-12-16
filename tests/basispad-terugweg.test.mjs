// Tests voor T3: basePath /politiek, de API zonder basePath, de terugweg en het onbekend-blok.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import config from "../next.config.mjs";
import { BASIS, metBasis } from "../lib/pad.mjs";
import { leesTerugId, valideerTerugknop } from "../lib/context/terugknop.mjs";
import { keuzeVoorTegen, onbekendLijst, hoofdStemmingen, fractieRijen, fractieTekst, stappenlijn, drieRegels, stemmingRegels, datumNl } from "../lib/dossiers/weergave.mjs";
import { DOSSIER_IDS } from "../lib/dossiers/catalogus.mjs";
import { bouwRegister } from "../lib/context/register.mjs";

const laad = (id) => JSON.parse(fs.readFileSync(new URL(`../data/gevalideerd/dossier-${id}.json`, import.meta.url), "utf8")).data;
// Vaste momentopname van 4 december 2026: deze toetsen noemen een stand op die dag, terwijl data/gevalideerd elke nacht ververst.
const laadVast = (id) => JSON.parse(fs.readFileSync(new URL(`./fixtures/momentopname-2026-12-04/dossier-${id}.json`, import.meta.url), "utf8")).data;

test("basePath: /politiek, en alle interne paden gaan via metBasis", async () => {
  assert.equal(config.basePath, "/politiek");
  assert.equal(BASIS, "/politiek");
  assert.equal(metBasis("/api/v1/context"), "/politiek/api/v1/context");
  assert.equal(metBasis("dossier/x"), "/politiek/dossier/x");
});

test("API zonder basePath blijft werken via vercel.json; de root stuurt door naar /politiek", async () => {
  const v = JSON.parse(fs.readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  const api = v.rewrites.find(r => r.source === "/api/v1/:path*");
  assert.ok(api);
  assert.equal(api.destination, "/politiek/api/v1/:path*");
  // De bestemming ligt binnen de basePath van de app, dus de route bestaat echt onder /politiek/api/v1/.
  assert.ok(fs.existsSync(new URL("../app/api/v1/context/route.js", import.meta.url)));
  const red = (await config.redirects()).find(r => r.source === "/");
  assert.ok(red && red.basePath === false && red.destination === "/politiek" && red.permanent === false);
});

test("register: dossiers actief, bestemming relatief aan basis /politiek", () => {
  const reg = bouwRegister();
  assert.equal(reg.basis, "/politiek");
  assert.equal(reg.items.filter(i => i.type === "dossier").length, 7); // vijf van versie 1 plus PLF 2027 en PLFSS 2027; actief tot afronding plus 6 maanden, zie dossiers.test.mjs
});

test("terugweg: parameter bericht=<id> (en oud terug=<id>), alleen een bevestigd id, hetzelfde tabblad via #uitleg", async () => {
  assert.equal(leesTerugId(new URLSearchParams("bericht=abc-123")), "abc-123");
  assert.equal(leesTerugId(new URLSearchParams("terug=abc-123")), "abc-123");
  assert.equal(leesTerugId({ bericht: ["abc-1", "x"] }), "abc-1");
  assert.equal(leesTerugId({}), "");
  const nieuws = async () => ({ status: "live", items: [{ id: "55fdeaca-d7e7-4973-bb23-e4086fbbd107", title: "Titel" }] });
  const ok = await valideerTerugknop("55fdeaca-d7e7-4973-bb23-e4086fbbd107", nieuws);
  assert.equal(ok.url, "https://nieuws.infofrankrijk.com/bericht/55fdeaca-d7e7-4973-bb23-e4086fbbd107#uitleg");
  for (const kwaad of ["https://evil.example", "//evil.example/x", "javascript:alert(1)", "55fdeaca-d7e7-4973-bb23-e4086fbbd107/../x", "onbekend"]) assert.deepEqual(await valideerTerugknop(kwaad, nieuws), { geldig: false });
  assert.deepEqual(await valideerTerugknop("55fdeaca-d7e7-4973-bb23-e4086fbbd107", async () => ({ status: "unavailable", items: [] })), { geldig: false });
});

test("terugknop-component: geen target=_blank (zelfde tabblad)", () => {
  for (const f of ["../app/components/Terugknop.js", "../app/components/TerugBalk.js"]) assert.ok(!/target=/.test(fs.readFileSync(new URL(f, import.meta.url), "utf8")), f);
});

/** Dossier met een te oud bronbestand: de stand is dan onzeker (de schermen moeten dat blijven tonen). */
function onzekerVan(d) {
  const c = structuredClone(d);
  Object.assign(c.procedureStand, { mogelijkVerouderd: true, bronOud: true, afgeleideStatus: "stand-onzeker" });
  c.status.onzeker = true; c.stand = "Nog geen wet: stand onzeker";
  return c;
}

test("onbekend-blok: gevuld uit de onbekend-markeringen en mogelijkVerouderd; altijd inwerkingtreding en stemverklaringen", () => {
  for (const id of DOSSIER_IDS) {
    const l = onbekendLijst(laad(id)).join("\n");
    // nietVanToepassing (verworpen dossier) hoort nooit in "Wat we (nog) niet weten".
    const nvt = laad(id).inwerkingtreding?.nietVanToepassing === true;
    assert.equal(/inwerkingtreding/.test(l), !nvt, id);
    if (nvt) assert.doesNotMatch(l, /afkondiging|Grondwettelijke raad|Of en wanneer|Wat de Senaat met dit dossier/, id);
    // De regel over ontbrekende stemverklaringen staat er alleen als het blok "Voor en tegen" voor de hoofdstemming niet gevuld is.
    // De stemming komt uit voorTegenKeuze (ronde 2); zonder stemming wordt het ontbreken gemeld zodra er stemmingen zijn.
    const d = laad(id), k = keuzeVoorTegen(d), gevuld = !!k.stemming && d.stemverklaringen?.[k.stemming.id]?.status === "ok";
    assert.equal(/stemverklaringen/.test(l), !gevuld && (k.stemming ? true : d.stemmingen.aantal > 0), id);
  }
  // Sinds herstelronde 2 is een lopende stap zonder besluit normaal; "onzeker" (mogelijkVerouderd) geldt alleen bij een te oud bronbestand.
  assert.equal(laadVast("DLR5L17N54608").procedureStand.mogelijkVerouderd, false);
  const lopend = onzekerVan(laadVast("DLR5L17N54608"));
  assert.equal(lopend.procedureStand.mogelijkVerouderd, true);
  assert.match(onbekendLijst(lopend).join("\n"), /stand van de officiële gegevens op 4 december 2026, recentere stappen kunnen nog ontbreken/);
  assert.match(onbekendLijst(lopend).join("\n"), /Of en wanneer dit wet wordt/);
  // Een afgekondigde wet krijgt geen "of het wet wordt".
  assert.doesNotMatch(onbekendLijst(laad("DLR5L17N51039")).join("\n"), /Of en wanneer dit wet wordt/);
  // Een Sénat-stemming zonder fractiegegevens staat als onbekend.
  const zonderFracties = structuredClone(laad("DLR5L17N51039"));
  for (const s of zonderFracties.stemmingen.lijst) if (s.kamerCode === "SN" || s.kamer === "Sénat") s.fracties = { onbekend: true, reden: "x" };
  assert.match(onbekendLijst(zonderFracties).join("\n"), /senatoren per fractie/);
});

test("dossierscherm: drie regels, stappenlijn met grijze vervolgstappen, hoofdstemming en sortering per fractie", () => {
  const d = onzekerVan(laadVast("DLR5L17N54608"));
  const k = drieRegels(d, "Wat");
  assert.match(k.stand, /^Nog geen wet\./);
  assert.match(k.stand, /recentere stappen kunnen nog ontbreken/);
  const st = stappenlijn(d);
  // Stand onzeker (mogelijkVerouderd): nooit "Loopt" tonen, alleen de laatste stap uit de bron.
  assert.deepEqual(st.map(s => s.soort).slice(0, 4), ["klaar", "klaar", "mis", "onzeker"]); // CMP: geen akkoord; nieuwe lezing loopt (hier met een te oud bronbestand)
  assert.deepEqual(stappenlijn(laadVast("DLR5L17N54608")).map(s => s.soort).slice(0, 4), ["klaar", "klaar", "mis", "nu"]);
  assert.ok(!st.some(s => /Loopt/.test(s.sub)));
  assert.match(k.stand, /stand is onzeker/);
  assert.ok(st.some(s => s.soort === "later" && /artikel 45/.test(s.sub)));
  const hoofd = hoofdStemmingen(d);
  assert.equal(hoofd.length, 1);
  assert.equal(hoofd[0].id, "VTANR5L17V10102");
  assert.equal(stemmingRegels(d).length, d.stemmingen.aantal);
  const rijen = fractieRijen(hoofd[0]);
  assert.ok(rijen.every((r, i) => i === 0 || rijen[i - 1].totaal >= r.totaal));
  assert.equal(rijen[0].breedte, 100);
  assert.equal(fractieTekst({ voor: 11, tegen: 1, onthouding: 42, nietStemmend: 0 }), "11 voor, 1 tegen, 42 onthouden");
  const wet = drieRegels(laad("DLR5L17N52428"), "x");
  assert.match(wet.stand, /^Dit is wet: afgekondigd als wet nr\. 2026-103 op 19 februari 2026/);
  assert.equal(datumNl("2026-12-04"), "4 december 2026");
  // Begroting: de motie van wantrouwen is geen hoofdstemming.
  assert.ok(hoofdStemmingen(laad("DLR5L17N52428")).every(s => !/motion/i.test(s.titelFr)));
});

test("schermen: kamerwoorden, Nederlandse namen, opschrift uit kamer en lezing, Senaat-noot, wat zonder herhaling", async () => {
  const w = await import("../lib/dossiers/weergave.mjs");
  assert.equal(w.ledenWoord({ kamer: "Sénat" }), "senatoren");
  assert.equal(w.ledenWoord({ kamer: "Assemblée nationale" }), "afgevaardigden");
  assert.equal(w.kamerNl("Assemblée nationale"), "Nationale Assemblee");
  const d = onzekerVan(laadVast("DLR5L17N54608"));
  assert.equal(w.stemOpschrift(hoofdStemmingen(d)[0], d), "Eindstemming over het hele wetsontwerp, eerste lezing, Nationale Assemblee");
  assert.match(w.senaatNoot(d), /senatoren per fractie/);
  assert.ok(w.onbekendLijst(d).some(t => /senatoren per fractie/.test(t)));
  assert.notEqual(w.watZonderHerhaling(d, "Een wetsontwerp over de relance en de decentralisatie van het wonen.", "woningbouw"), "Een wetsontwerp over de relance en de decentralisatie van het wonen.");
  assert.match(w.kortStand(d), /stand onzeker/);
});

test("herstelronde 2: 49.3-markering, meerderheidstekst, grammatica Senaatsnoot, themaweergave", async () => {
  const w = await import("../lib/dossiers/weergave.mjs");
  assert.equal(w.via493(laad("DLR5L17N52428")), true);
  assert.equal(w.via493(laad("DLR5L17N50453")), false);
  const begr = hoofdStemmingen(laad("DLR5L17N52428"))[0];
  assert.match(w.meerderheidTekst(begr), /1 van 405 uitgebrachte stemmen.*203 stemmen voor nodig.*Onthoudingen \(84\) tellen niet mee.*489 afgevaardigden/);
  assert.match(w.art493Tekst(laad("DLR5L17N52428")), /artikel 49.*6 moties van wantrouwen; geen enkele werd aangenomen/);
  assert.match(w.art493Deel(laad("DLR5L17N52428")), /eerste deel \(21 november 2025\) werd verworpen.*niet het eindresultaat/);
  assert.equal(w.art493Tekst(laad("DLR5L17N50453")), "");
  const pens = laad("DLR5L17N50453"), ps = hoofdStemmingen(pens)[0];
  const ng = w.nietGestemd(ps);
  assert.equal(ng.aantal, 241); assert.deepEqual(ng.hele.map(x => [x.afkorting, x.leden]), [["LFI-NFP", 71]]);
  assert.match(w.drieRegels(pens, "x").stand, /^Geen wet: verworpen in eerste lezing \(31 oktober 2024\)\./);
  assert.match(w.drieRegels(laadVast("DLR5L17N54608"), "x").stand, /^Nog geen wet: nieuwe lezing in de Nationale Assemblee\./);
  const vt = w.voorTegen(pens, ps);
  assert.deepEqual(vt.groepen.map(g => g.richting), ["voor", "tegen", "geen"]);
  assert.equal(vt.groepen[0].fracties[0].afkorting, "RN"); assert.equal(vt.groepen[0].fracties[0].geenCitaat, true); // regelversie 4: geen zin die aan alle uitsluitingen voldoet, dus alleen de spreker en de link
  assert.ok(vt.groepen[1].fracties.some(f => f.vertalingNl));
  assert.equal(vt.groepen[2].fracties[0].afkorting, "LFI-NFP"); assert.equal(vt.groepen[2].fracties[0].geenLetterlijk, true);
  assert.equal(w.senaatHoofd(laad("DLR5L17N52428")).stemming.id, "senat-2025-81");
  assert.ok(w.fractieRijen(ps).some(r => r.afkorting === "LFI-NFP" && r.geenStem && r.nietStemmend === 71));
  assert.equal(w.isoNl("op 2026-02-19 en 2026-02-20"), "op 19 februari 2026 en 20 februari 2026");
  assert.doesNotMatch(w.drieRegels(laad("DLR5L17N51039"), "x", "immigratie").wat, /immigratie/);
});
