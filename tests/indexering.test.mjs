import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import sitemap from "../app/sitemap.js";
import { publiekeUrl } from "../lib/pad.mjs";
import { DOSSIER_CATALOGUS } from "../lib/dossiers/catalogus.mjs";
import config from "../next.config.mjs";

const lees = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("indexeren (besluit 04-12-2026): geen noindex op de publieke pagina's, wel op /api; layout robots index", async () => {
  const h = await config.headers();
  const publiek = h.find((x) => x.source === "/:path*");
  assert.ok(!publiek.headers.some((k) => /robots/i.test(k.key)), "publieke pagina's: geen X-Robots-Tag");
  const api = h.find((x) => x.source === "/api/:path*");
  assert.deepEqual(api.headers, [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]);
  assert.match(lees("app/layout.js"), /robots: \{ index: true, follow: true \}/);
});

test("sitemap: startpagina en alle dossierpagina's, absolute url's op nieuws.infofrankrijk.com/politiek", () => {
  const urls = sitemap().map((x) => x.url);
  assert.equal(urls[0], "https://nieuws.infofrankrijk.com/politiek");
  for (const d of DOSSIER_CATALOGUS) assert.ok(urls.includes(`https://nieuws.infofrankrijk.com/politiek/dossier/${d.id}`), d.id);
  assert.equal(urls.length, DOSSIER_CATALOGUS.length + 1);
  assert.ok(urls.every((u) => /^https:\/\/nieuws\.infofrankrijk\.com\/politiek(\/|$)/.test(u)));
  assert.equal(publiekeUrl("/dossier/x"), "https://nieuws.infofrankrijk.com/politiek/dossier/x");
});

test("canonical: startpagina en dossierpagina wijzen naar nieuws.infofrankrijk.com/politiek", () => {
  assert.match(lees("app/page.js"), /canonical: publiekeUrl\("\/"\)/);
  assert.match(lees("app/dossier/[id]/page.js"), /canonical: publiekeUrl\(`\/dossier\/\$\{id\}`\)/);
});
