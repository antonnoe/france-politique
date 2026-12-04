import test from "node:test";
import assert from "node:assert/strict";
import { contextItemsVoor } from "../lib/context/koppeling.mjs";
import { bouwRegister, controleerRegister } from "../lib/context/register.mjs";

const ids = (t) => contextItemsVoor(t).map((i) => i.id);

test("geen contextlink op losse woorden of delen van woorden", () => {
  for (const t of [
    "Macron kondigt binnen enkele dagen acht extra kernreactoren aan",
    "Huiszoeking bij naaste medewerker Le Pen in onderzoek naar lekken",
    "Judoka Teddy Riner begint presidentscampagne met kritiek",
    "Barrot hekelt plannen van Le Pen en Mélenchon",
    "De regering en de premier overleggen met de fractie van de oppositie"
  ]) assert.deepEqual(ids(t), [], t);
});

test("contextlink op volledige termen uit het register, in beide talen", () => {
  assert.deepEqual(ids("Nationale Assemblee schrapt verhuurverbod voor energieslurpende woning"), ["assemblee"]);
  assert.deepEqual(ids("Macron vraagt Trump zich niet te mengen in Franse presidentsverkiezing"), ["verkiezingen"]);
  assert.deepEqual(ids("De Senaat stemt over de begroting"), ["senat"]);
  assert.deepEqual(ids("Le gouvernement active l'article 49.3 devant l'Assemblée nationale"), ["assemblee", "artikel-49-3"]);
  assert.deepEqual(ids("Motie van wantrouwen mislukt"), ["motie"]);
});

test("register: geen enkele term is een los algemeen woord", () => {
  const verboden = new Set(["president", "regering", "premier", "fractie", "gouvernement", "afgevaardigde", "afgevaardigden", "senator", "ontbinding"]);
  for (const i of bouwRegister().items) for (const t of [...i.herkenningstermen.fr, ...i.herkenningstermen.nl])
    assert.ok(!verboden.has(t.toLowerCase()), i.id + ": " + t);
  assert.equal(controleerRegister(bouwRegister()), null);
});
