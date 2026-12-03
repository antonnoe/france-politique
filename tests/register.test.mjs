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
  assert.equal(reg.items.length, institutions.length + glossary.length);
  assert.ok(reg.items.every(i => i.actief === true && i.bestemming.startsWith("/#")));
});

test("terugknop: alleen een gevalideerd nieuws-id, nooit een vrije url", async () => {
  const nieuws = async () => ({ status: "live", items: [{ id: "abc-123", title: "Titel" }] });
  assert.deepEqual(await valideerTerugknop("abc-123", nieuws), { geldig: true, id: "abc-123", titel: "Titel", url: "https://nieuws.infofrankrijk.com/bericht/abc-123" });
  for (const kwaad of ["https://evil.example/x", "//evil.example", "javascript:alert(1)", "abc-123/../x", "abc-123?x=1", "", null, undefined, "onbekend-id"])
    assert.deepEqual(await valideerTerugknop(kwaad, nieuws), { geldig: false }, String(kwaad));
  assert.deepEqual(await valideerTerugknop("abc-123", async () => ({ status: "unavailable", items: [] })), { geldig: false });
  assert.equal(isNieuwsId("a/b"), false);
});
