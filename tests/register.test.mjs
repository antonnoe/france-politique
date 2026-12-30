import test from "node:test";
import assert from "node:assert/strict";
import { bouwRegister, controleerRegister } from "../lib/context/register.mjs";
import { institutions, glossary } from "../lib/knowledge.mjs";
import { valideerTerugknop } from "../lib/context/terugknop.mjs";
import { isNieuwsId } from "../lib/validation.mjs";

test("contextregister: versie, vaste id's, bestemmingen en termen in twee talen", () => {
  const reg = bouwRegister();
  assert.equal(reg.version, 1);
  assert.match(reg.registerVersie, /^\d+\.\d+\.\d+$/);
  assert.equal(controleerRegister(reg), null);
  const kennis = reg.items.filter(i => i.type !== "dossier");
  assert.equal(kennis.length, institutions.length + glossary.length + 1); // plus het begrip wet-totstandkoming
  assert.ok(reg.items.some(i => i.id === "wet-totstandkoming" && i.type === "begrip" && i.actief && i.bestemming === "/#abc/wet-totstandkoming"));
  assert.ok(kennis.every(i => i.actief === true && i.bestemming.startsWith("/#")));
  // De dossiers staan er ook in en zijn actief sinds het dossierscherm (T3) bestaat; zie tests/dossiers.test.mjs.
  assert.ok(reg.items.filter(i => i.type === "dossier").every(i => typeof i.actief === "boolean" && i.bestemming.startsWith("/dossier/")));
  assert.equal(reg.basis, "/politiek");
});

test("terugknop: alleen een gevalideerd nieuws-id, nooit een vrije url", async () => {
  const nieuws = async () => ({ status: "live", items: [{ id: "abc-123", title: "Titel" }] });
  assert.deepEqual(await valideerTerugknop("abc-123", nieuws), { geldig: true, id: "abc-123", titel: "Titel", url: "https://nieuws.infofrankrijk.com/bericht/abc-123#uitleg" });
  for (const kwaad of ["https://evil.example/x", "//evil.example", "javascript:alert(1)", "abc-123/../x", "abc-123?x=1", "", null, undefined, "onbekend-id"])
    assert.deepEqual(await valideerTerugknop(kwaad, nieuws), { geldig: false }, String(kwaad));
  assert.deepEqual(await valideerTerugknop("abc-123", async () => ({ status: "unavailable", items: [] })), { geldig: false });
  assert.equal(isNieuwsId("a/b"), false);
});

import fs from "node:fs";
test("register 1.5.0: dossier-items hebben laatsteStapDatum (ISO-datum), zodat de nieuwssite kan zien of een bericht is ingehaald", () => {
  const reg = bouwRegister(new Date("2026-12-04T12:00:00Z"));
  assert.equal(reg.registerVersie, "1.6.0");
  const dossiers = reg.items.filter((i) => i.type === "dossier");
  assert.ok(dossiers.length >= 7);
  for (const d of dossiers) assert.match(d.laatsteStapDatum, /^\d{4}-\d{2}-\d{2}$/, d.id);
  assert.ok(dossiers.find((d) => d.id === "DLR5L17N54629").laatsteStapDatum >= "2026-11-19"); // schuift mee met de nachtelijke verversing
});

test("het artikel-49.3-scherm en de wet-totstandkoming-link geven het dossier mee, zodat de terugbalk bericht én dossier bewaart", () => {
  const src = fs.readFileSync(new URL("../app/dossier/[id]/page.js", import.meta.url), "utf8");
  for (const a of ["artikel-49-3", "wet-totstandkoming"]) for (const m of src.matchAll(new RegExp(`eigen\\(([^)]*${a}[^)]*)\\)`, "g"))) assert.match(m[1], /\?dossier=\$\{id\}#abc\//, a);
});

test("register 1.6.0: afkondiging van wetten hoort bij 'Hoe een wet tot stand komt', zonder losse woorden", () => {
  const t = bouwRegister().items.find((i) => i.id === "wet-totstandkoming").herkenningstermen;
  for (const x of ["lois promulguées", "loi promulguée"]) assert.ok(t.fr.includes(x), x);
  for (const x of ["wetten bekendgemaakt", "wet afgekondigd"]) assert.ok(t.nl.includes(x), x);
  // Besluiten (décrets, arrêtés) staan ook in het Journal officiel: elke term noemt dus de wet of een andere specifieke uitdrukking.
  for (const x of [...t.fr, ...t.nl]) assert.match(x, /\bloi|\blois|\bwet|\bwetten|paritaire|législative/, x);
});
