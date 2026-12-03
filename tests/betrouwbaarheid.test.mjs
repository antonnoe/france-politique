import test from "node:test";
import assert from "node:assert/strict";
import { vergelijkFracties } from "../lib/validation.mjs";
import { snapshot } from "../lib/knowledge.mjs";
import { bepaalLegislatuur, deputyCsv } from "../lib/bronnen/assemblee-afgevaardigden.mjs";
import { parseEuroparl } from "../lib/bronnen/europarl.mjs";
import { gezondheidsRegel } from "../lib/gezondheid.mjs";

const leden = snapshot.flatMap(r => Array.from({ length: r.seats }, () => ({ group: r.name })));

test("fractiecontrole: gelijk totaal maar afwijkende fractie wordt gemeld", () => {
  assert.equal(vergelijkFracties(snapshot, leden).ok, true);
  const verschoven = [...leden]; const i = verschoven.findIndex(l => l.group === "Non inscrit"); verschoven[i] = { group: "Rassemblement National" };
  const r = vergelijkFracties(snapshot, verschoven);
  assert.equal(r.ok, false);
  assert.deepEqual(r.afwijkingen.map(a => [a.fractie, a.zeteltabel, a.ledenlijst]), [["Rassemblement National", 120, 121], ["Non inscrit", 12, 11]]);
  assert.equal(vergelijkFracties(snapshot, [...leden, { group: "Onbekende fractie" }]).ok, false);
});

test("legislatuurwissel wordt automatisch herkend", async () => {
  const bestaat = new Set([17, 18]);
  const haal = async (u) => { const n = Number(u.match(/repository\/(\d+)\//)[1]); if (!bestaat.has(n)) throw Error("HTTP 404"); return "csv" + n; };
  assert.equal((await bepaalLegislatuur(17, haal)).nummer, 18);
  bestaat.delete(18);
  assert.equal((await bepaalLegislatuur(17, haal)).nummer, 17);
  assert.match(deputyCsv(18), /repository\/18\//);
});

test("Europees Parlement: open data API-schema", () => {
  const lid = (id, g) => ({ id: "person/" + id, label: "Naam " + id, "api:country-of-representation": "FR", "api:political-group": g });
  const r = parseEuroparl({ data: [lid(1, "PfE"), lid(2, "PfE"), lid(3, "Renew")] });
  assert.deepEqual(r.groups, [{ name: "PfE", count: 2 }, { name: "Renew", count: 1 }]);
  assert.throws(() => parseEuroparl({ data: [] }));
  assert.throws(() => parseEuroparl({ data: [lid(1, "PfE"), lid(1, "PfE")] }));
  assert.throws(() => parseEuroparl({ data: [{ ...lid(1, "PfE"), "api:country-of-representation": "DE" }] }));
});

test("gezondheidsregel: ok, afwijking, terugval en uitval", () => {
  const ok = gezondheidsRegel("x", "X", "https://x.example/", { status: "live", checked: "2026-12-03T10:00:00Z", updated: "2026-11-30" });
  assert.deepEqual([ok.status, ok.geldigheidsdatum, ok.geldigheidBasis], ["ok", "2026-11-30", "bron"]);
  const afw = gezondheidsRegel("x", "X", "https://x.example/", { status: "afwijking", checked: "2026-12-03T10:00:00Z", fractiecontrole: { afwijkingen: [{ fractie: "A", zeteltabel: 1, ledenlijst: 2 }] } }, "2026-12-01T00:00:00Z");
  assert.equal(afw.status, "afwijking"); assert.equal(afw.laatsteGeslaagdeControle, "2026-12-01T00:00:00Z");
  const t = gezondheidsRegel("x", "X", "https://x.example/", { status: "snapshot", checked: "2026-11-01T00:00:00Z" });
  assert.deepEqual([t.status, t.laatsteGeslaagdeControle], ["terugval", "2026-11-01T00:00:00Z"]);
  const u = gezondheidsRegel("x", "X", "https://x.example/", { status: "unavailable" });
  assert.deepEqual([u.status, u.laatsteGeslaagdeControle], ["uitval", null]);
});
