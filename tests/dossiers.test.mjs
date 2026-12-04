import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { bouwProcedureStand, bouwStemmingAN, bouwStemmingSenaat, reconcilieer, bouwAfkondiging, bouwProcedure, bouwStatus, dossierGezondheid, valideerDossier, telAmendementenAN, arr, dag } from "../lib/dossiers/bouw.mjs";
import { verwerkResultaten } from "../lib/dossiers/verwerk.mjs";
import { DOSSIER_CATALOGUS, DOSSIER_IDS } from "../lib/dossiers/catalogus.mjs";
import { bouwRegister, controleerRegister } from "../lib/context/register.mjs";
import { contextItemsVoor } from "../lib/context/koppeling.mjs";
import { lijstDossiers, leesDossier } from "../lib/dossiers/lezen.mjs";

// Echte momentopnamen (3 en 4 december 2026) uit de open data van de Assemblée nationale, zie tests/fixtures.
const fx = (n) => JSON.parse(fs.readFileSync(new URL("./fixtures/" + n, import.meta.url), "utf8"));
function ctxVoor(uid) {
  const m = fx(`mandaten-${uid}.json`);
  return {
    organe: (ref) => (m.organen[ref] ? { afkorting: m.organen[ref].libelleAbrev, naam: m.organen[ref].libelle } : null),
    fractieOp: (ref, datum) => {
      const l = m.acteurs[ref];
      if (!l) return { status: "acteur-ontbreekt" };
      const g = l.filter((x) => (!x.begin || dag(x.begin) <= datum) && (!x.eind || datum <= dag(x.eind)));
      const refs = [...new Set(g.map((x) => x.organeRef))];
      return refs.length === 0 ? { status: "geen" } : refs.length > 1 ? { status: "dubbel" } : { status: "ok", ref: refs[0] };
    }
  };
}

test("reconciliatie: fractietotalen van een echte stemming (pensioenen, 31-10-2024) tellen exact op tot het totaal", () => {
  const st = bouwStemmingAN(fx("scrutin-VTANR5L17V217.json"), ctxVoor("VTANR5L17V217"), "besluit");
  assert.deepEqual(st.totaal, { voor: 119, tegen: 197, onthouding: 18, nietStemmend: 2 });
  assert.equal(st.reconciliatie.status, "ok");
  assert.equal(st.fracties.length, 12);
  const som = (k) => st.fracties.reduce((t, f) => t + f[k], 0);
  assert.equal(som("voor"), 119); assert.equal(som("tegen"), 197); assert.equal(som("onthouding"), 18);
  const rn = st.fracties.find((f) => f.fractie.afkorting === "RN");
  assert.deepEqual([rn.voor, rn.tegen, rn.onthouding], [118, 0, 3]);
  // Fractie op de stemdatum: alle 12 groepen bevestigd via de GP-mandaten.
  assert.equal(st.fractieOpStemdatum.status, "bevestigd");
  assert.equal(st.fractieOpStemdatum.bevestigd, 12);
});

test("reconciliatie: een fractietotaal dat niet optelt geeft status afwijking en wordt niet als waarheid getoond", () => {
  const kapot = fx("scrutin-VTANR5L17V217.json");
  kapot.scrutin.ventilationVotes.organe.groupes.groupe[0].vote.decompteVoix.pour = "119"; // was 118
  const st = bouwStemmingAN(kapot, ctxVoor("VTANR5L17V217"));
  assert.equal(st.reconciliatie.status, "afwijking");
  assert.deepEqual(st.reconciliatie.verschil.voor, { totaal: 119, somFracties: 120 });
  assert.equal(st.fracties.onbekend, true);
  assert.match(st.fracties.reden, /niet als waarheid/);
  assert.equal(reconcilieer({ voor: 1, tegen: 0, onthouding: 0 }, [{ voor: 1, tegen: 0, onthouding: 0 }]).status, "ok");
  assert.equal(reconcilieer({ voor: 1, tegen: 0, onthouding: 0 }, [{ voor: NaN, tegen: 0, onthouding: 0 }]).status, "afwijking");
});

test("bekende bronfout: groep-id PO0 (echte stemming 2-12-2024) wordt als onbekende fractie gemarkeerd, de optelling blijft kloppen", () => {
  const st = bouwStemmingAN(fx("scrutin-VTANR5L17V501.json"), ctxVoor("VTANR5L17V501"));
  assert.equal(st.reconciliatie.status, "ok");
  assert.ok(st.fracties.every((f) => f.fractie.onbekend === true && f.fractie.id === "PO0" && f.fractie.afkorting === null));
  assert.ok(st.fracties.every((f) => f.fractieOpStemdatum.status === "onbekend" && /PO0/.test(f.fractieOpStemdatum.reden)));
  assert.equal(st.fractieOpStemdatum.status, "gedeeltelijk-bevestigd");
  assert.equal(st.fractieOpStemdatum.onbekend, st.fracties.length);
});

test("overgangsmandaat: een stem die op de stemdatum volgens de mandaten in een andere fractie valt maakt de groep afwijkend (niet bevestigd)", () => {
  const ctx = ctxVoor("VTANR5L17V217");
  const echt = ctx.fractieOp;
  // Eerste stemmer van de eerste groep krijgt een eendaags mandaat in een andere fractie.
  const j = fx("scrutin-VTANR5L17V217.json");
  const g = j.scrutin.ventilationVotes.organe.groupes.groupe[0];
  const eerste = ["pours", "contres", "abstentions"].flatMap((p) => arr(g.vote.decompteNominatif[p]?.votant))[0].acteurRef;
  const st = bouwStemmingAN(j, { ...ctx, fractieOp: (ref, d) => (ref === eerste ? { status: "ok", ref: "PO_ANDERS" } : echt(ref, d)) });
  assert.equal(st.reconciliatie.status, "ok"); // het gepubliceerde totaal blijft optellen
  assert.equal(st.fracties[0].fractieOpStemdatum.status, "afwijkend");
  assert.equal(st.fractieOpStemdatum.status, "gedeeltelijk-bevestigd");
});

test("Sénat: berekende fractietotalen moeten exact optellen; anders afwijking en onbekend", () => {
  const scr = { sesann: 2026, scrnum: 1, datum: "2026-01-01", titel: "sur l'ensemble", pour: 2, contre: 1, votants: 4, exprimes: 3 };
  const fractie = (m) => ({ status: "ok", code: m === "c" ? "B" : "A", naam: m === "c" ? "Groep B" : "Groep A" });
  const goed = bouwStemmingSenaat(scr, [["a", "1"], ["b", "1"], ["c", "2"], ["d", "3"]], fractie, "besluit");
  assert.equal(goed.reconciliatie.status, "ok");
  assert.equal(goed.berekend, true);
  assert.deepEqual(goed.totaal, { voor: 2, tegen: 1, onthouding: 1, nietStemmend: null });
  const fout = bouwStemmingSenaat(scr, [["a", "1"], ["c", "2"], ["d", "3"]], fractie);
  assert.equal(fout.reconciliatie.status, "afwijking");
  assert.equal(fout.fracties.onbekend, true);
  const zonder = bouwStemmingSenaat(scr, [], fractie);
  assert.equal(zonder.fracties.onbekend, true);
  const onbekendeSenator = bouwStemmingSenaat(scr, [["a", "1"], ["b", "1"], ["c", "2"], ["x", "3"]], (m) => (m === "x" ? { status: "geen" } : fractie(m)));
  assert.equal(onbekendeSenator.reconciliatie.status, "ok");
  assert.equal(onbekendeSenator.fractieOpStemdatum.senatorenZonderFractieOpDatum, 1);
  assert.ok(onbekendeSenator.fracties.some((f) => f.fractie.onbekend));
});

test("onbekend-markering: wat niet in de bron staat blijft expliciet onbekend (inwerkingtreding, afkondiging, CC)", () => {
  const lopend = fx("dossier-DLR5L17N55122.json").dossierParlementaire; // nog in eerste lezing in het Sénat
  const a = bouwAfkondiging(lopend);
  assert.equal(a.afkondiging.onbekend, true);
  assert.equal(a.conseilConstitutionnel.onbekend, true);
  assert.equal(a.inwerkingtreding.onbekend, true);
  assert.match(a.inwerkingtreding.reden, /niet in de open data/);
  const p = bouwProcedure(lopend);
  assert.equal(p.length, 1);
  assert.equal(p[0].instelling, "Sénat");
  assert.match(bouwStatus({ procedure: p, afkondiging: a.afkondiging, senaat: null }).nl, /nog geen besluit in de bron/);

  const wet = fx("dossier-DLR5L17N51039.json").dossierParlementaire; // Mayotte: afgekondigd
  const b = bouwAfkondiging(wet);
  assert.equal(b.afkondiging.wetNummer, "2025-412");
  assert.equal(b.afkondiging.datum, "2025-05-12");
  assert.equal(b.afkondiging.jo.nummer, "111");
  assert.equal(b.afkondiging.jo.nor, "MOMX2503465L");
  assert.equal(b.conseilConstitutionnel.datum, "2025-05-07");
  assert.equal(b.inwerkingtreding.onbekend, true); // ook bij een afgekondigde wet
  const stappen = bouwProcedure(wet).map((s) => s.code);
  assert.deepEqual(stappen, ["AN1", "SN1", "CMP", "CC", "PROM"]);
  assert.match(bouwStatus({ procedure: bouwProcedure(wet), afkondiging: b.afkondiging, senaat: null }).nl, /Afgekondigd als wet nr\. 2025-412/);
});

test("amendementen: som van de statussen is gelijk aan het totaal", () => {
  const r = telAmendementenAN([{ sort: "Adopté" }, { sort: "Rejeté" }, { sort: null, etat: "Irrecevable 40" }, { sort: null, etat: "En traitement" }, { sort: null, etat: null }]);
  assert.equal(r.totaal, 5);
  assert.equal(r.somKlopt, true);
  assert.equal(r.perStatus.find((x) => x.fr === "Adopté").nl, "aangenomen");
});

// --- verversing: poort naar de opslag ---
const geheugen = () => { const m = new Map(); return { m, lees: (n) => m.get(n) ?? null, schrijf: (n, r) => m.set(n, JSON.parse(JSON.stringify(r))) }; };
function geldigRecord(cat, extra = {}) {
  const wet = fx("dossier-DLR5L17N51039.json").dossierParlementaire;
  const procedurestappen = bouwProcedure(wet);
  return { schemaVersie: 1, id: cat.id, thema: cat.thema, titelFr: "Titel", titelNl: cat.titelNl, procedurestappen, amendementen: { assembleeNationale: telAmendementenAN([{ sort: "Adopté" }]), senat: { onbekend: true, reden: "x" } }, stemmingen: { aantal: 0, afwijkingen: 0, lijst: [] }, status: { nl: "uitleg" }, controleStatus: "ok", ...extra };
}
const cat1 = DOSSIER_CATALOGUS[0];
const catalogus = [cat1];

test("verversing: een geslaagde controle schrijft het dossier en de index; ongewijzigde inhoud wordt niet opnieuw geschreven", () => {
  const o = geheugen();
  verwerkResultaten({ resultaten: { [cat1.id]: { dossier: geldigRecord(cat1) } }, catalogus, opslag: o, nu: new Date("2026-12-04T03:00:00Z"), bronVersie: { dossiers: "Fri, 04 Dec 2026 11:16:26 GMT" } });
  assert.ok(o.m.get("dossier-" + cat1.id));
  assert.equal(o.m.get("dossiers").data.dossiers[cat1.id].laatsteGeslaagdeControle, "2026-12-04T03:00:00.000Z");
  assert.equal(o.m.get("dossiers").data.dossiers[cat1.id].geldigheidsdatum, "2026-12-04");
  verwerkResultaten({ resultaten: { [cat1.id]: { dossier: geldigRecord(cat1) } }, catalogus, opslag: o, nu: new Date("2026-12-05T03:00:00Z") });
  assert.equal(o.m.get("dossier-" + cat1.id).gecontroleerdOp, "2026-12-04T03:00:00.000Z"); // bestand ongemoeid
  assert.equal(o.m.get("dossiers").data.dossiers[cat1.id].laatsteGeslaagdeControle, "2026-12-05T03:00:00.000Z"); // index wel bijgewerkt
});

test("verversing: een mislukte controle of bouw laat het oude bestand staan en meldt de mislukking", () => {
  const o = geheugen();
  verwerkResultaten({ resultaten: { [cat1.id]: { dossier: geldigRecord(cat1) } }, catalogus, opslag: o, nu: new Date("2026-12-04T03:00:00Z") });
  const oud = JSON.stringify(o.m.get("dossier-" + cat1.id));
  // 1. record dat de controle niet haalt (geen procedurestappen)
  const regels = verwerkResultaten({ resultaten: { [cat1.id]: { dossier: geldigRecord(cat1, { procedurestappen: [] }) } }, catalogus, opslag: o, nu: new Date("2026-12-05T03:00:00Z") });
  assert.match(regels[0], /NIET bewaard/);
  assert.equal(JSON.stringify(o.m.get("dossier-" + cat1.id)), oud);
  let e = o.m.get("dossiers").data.dossiers[cat1.id];
  assert.equal(e.laatsteVerversing, "mislukt");
  assert.equal(e.laatsteGeslaagdeControle, "2026-12-04T03:00:00.000Z"); // niet opgeschoven
  // 2. bron onbereikbaar
  verwerkResultaten({ resultaten: { [cat1.id]: { fout: "bronnen niet beschikbaar: HTTP 503" } }, catalogus, opslag: o, nu: new Date("2026-12-06T03:00:00Z") });
  assert.equal(JSON.stringify(o.m.get("dossier-" + cat1.id)), oud);
  e = o.m.get("dossiers").data.dossiers[cat1.id];
  assert.equal(e.laatsteGeslaagdeControle, "2026-12-04T03:00:00.000Z");
  assert.match(e.laatsteFout, /503/);
  // 3. dubbele stemming en een som die niet klopt halen de controle ook niet
  const dubbel = geldigRecord(cat1, { stemmingen: { aantal: 2, afwijkingen: 0, lijst: [{ id: "a", datum: "2026-01-01", titelFr: "t", reconciliatie: { status: "ok" }, fracties: [] }, { id: "a", datum: "2026-01-01", titelFr: "t", reconciliatie: { status: "ok" }, fracties: [] }] } });
  assert.ok(valideerDossier(dubbel, cat1).includes("dubbele stemming"));
  const somFout = geldigRecord(cat1); somFout.amendementen.assembleeNationale.somKlopt = false;
  assert.ok(valideerDossier(somFout, cat1).some((p) => /som van de statussen/.test(p)));
});

test("gezondheid van een dossier: ok, afwijking, terugval (verouderd of mislukt) en uitval", () => {
  const nu = new Date("2026-12-05T12:00:00Z");
  const idx = { A: { laatsteGeslaagdeControle: "2026-12-05T03:00:00Z", geldigheidsdatum: "2026-12-04", laatsteVerversing: "geslaagd", controleStatus: "ok", afwijkingen: 0 } };
  assert.equal(dossierGezondheid(idx, "A", nu).status, "ok");
  assert.equal(dossierGezondheid(idx, "A", nu).geldigheidBasis, "bron");
  assert.equal(dossierGezondheid({ A: { ...idx.A, controleStatus: "afwijking", afwijkingen: 2 } }, "A", nu).status, "afwijking");
  assert.equal(dossierGezondheid({ A: { ...idx.A, laatsteVerversing: "mislukt" } }, "A", nu).status, "terugval");
  assert.equal(dossierGezondheid(idx, "A", new Date("2026-12-12T12:00:00Z")).status, "terugval");
  assert.equal(dossierGezondheid(idx, "B", nu).status, "uitval");
});

// --- register en API ---
test("contextregister: de vijf dossiers staan erin als actief item met specifieke termen en een stabiel pad", () => {
  const reg = bouwRegister();
  assert.equal(controleerRegister(reg), null);
  const dossiers = reg.items.filter((i) => i.type === "dossier");
  assert.equal(dossiers.length, 5);
  assert.deepEqual(dossiers.map((i) => i.id).sort(), [...DOSSIER_IDS].sort());
  for (const i of dossiers) {
    assert.equal(i.actief, true); // het dossierscherm (T3) bestaat
    assert.equal(i.bestemming, `/dossier/${i.id}`);
    assert.ok(i.herkenningstermen.fr.length >= 1 && i.herkenningstermen.nl.length >= 1);
    for (const t of [...i.herkenningstermen.fr, ...i.herkenningstermen.nl]) assert.ok(t.trim().split(/\s+/).length >= 2, "term te algemeen: " + t);
  }
});

test("contextkoppeling: een dossier krijgt een link bij een volledige term en niet bij een los woord", () => {
  assert.deepEqual(contextItemsVoor("Het Parlement bespreekt het projet de loi de finances pour 2026 en de Franse begroting voor 2026.").map(i => i.bestemming), ["/dossier/DLR5L17N52428"]);
  assert.deepEqual(contextItemsVoor("De begroting en de pensioenen staan op de agenda."), []);
  assert.ok(contextItemsVoor("Het Conseil constitutionnel heeft gesproken").some((i) => i.id === "conseil")); // bestaande koppeling blijft werken
});

test("API-lezer: lijst en detail komen uit de gevalideerde opslag; onbekende id's worden geweigerd", () => {
  const lijst = lijstDossiers();
  assert.deepEqual(lijst.map((d) => d.id), DOSSIER_IDS);
  for (const d of lijst) { assert.ok(d.titelNl); assert.match(d.pad, /^\/api\/v1\/dossiers\/DLR5L17N\d+$/); assert.ok(["ok", "afwijking", "terugval", "uitval"].includes(d.controle.status)); }
  assert.equal(leesDossier("../../etc/passwd").status, 404);
  assert.equal(leesDossier("DLR5L17N99999").status, 404);
  const r = leesDossier(DOSSIER_IDS[0]);
  if (r.dossier) { assert.equal(r.dossier.version, 1); assert.ok(r.dossier.controle); assert.ok(r.dossier.stemmingen.lijst.every((s) => s.reconciliatie.status !== "ok" || Array.isArray(s.fracties))); }
});

test("procedurestand: een lopend dossier zonder besluit in de laatste stap is mogelijk verouderd; een afgekondigd dossier niet", () => {
  const lopend = bouwProcedure(fx("dossier-DLR5L17N55122.json").dossierParlementaire);
  const a = bouwProcedureStand(lopend, { onbekend: true }, "Fri, 04 Dec 2026 11:16:26 GMT");
  assert.equal(a.mogelijkVerouderd, true);
  assert.equal(a.bronversie, "2026-12-04");
  const wet = fx("dossier-DLR5L17N51039.json").dossierParlementaire;
  const b = bouwProcedureStand(bouwProcedure(wet), bouwAfkondiging(wet).afkondiging, "Fri, 04 Dec 2026 11:16:26 GMT");
  assert.equal(b.mogelijkVerouderd, false);
});
