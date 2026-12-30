import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { isGestopt } from "../lib/gedeeld/bronstop.mjs";

test("bronstop: alle adressen van de Assemblée, niets anders", () => {
  for (const u of ["https://www.assemblee-nationale.fr/dyn/17", "https://www2.assemblee-nationale.fr/x", "https://data.assemblee-nationale.fr/", "http://assemblee-nationale.fr"]) assert.equal(isGestopt(u, true), true, u);
  for (const u of ["https://www.senat.fr/", "https://assemblee-nationale.fr.voorbeeld.com/", "https://voorbeeld.com/?u=assemblee-nationale.fr", "#x", null]) assert.equal(isGestopt(u, true), false, String(u));
  assert.equal(isGestopt("https://www.assemblee-nationale.fr/", false), false);
});

test("bronstop: bronlinks in de schermen lopen via Uit of Source", () => {
  for (const f of ["app/components/VoorTegen.js", "app/components/StemmingenLijst.js", "app/dossier/[id]/page.js"])
    assert.doesNotMatch(fs.readFileSync(f, "utf8"), /<a href=\{(url|r\.url|b\.url|s\.bron\.url|verslag\.url|f\.tweede\.verslagUrl|deelUitleg\.bron|d\.titelBron)/, f);
});
