// Ververst data/gevalideerd/*.json met live bronnen.
// Een bestand wordt alleen overschreven na een volledig geslaagde controle:
// status "live" (afgevaardigden: ook per fractie gelijk aan de zeteltabel) of "external".
// Bij uitval of afwijking blijft de vorige gevalideerde versie staan.
// Draaien: NODE_USE_ENV_PROXY=1 node scripts/ververs-gevalideerd.mjs (de proxy alleen in de sandbox nodig).
import { getAssembly, getDeputies, getEuroparl, getElection } from "../lib/live.mjs";
import { schrijfGevalideerd } from "../lib/opslag/gevalideerd.mjs";
import { alleenDatum } from "../lib/gedeeld/http.mjs";
import { electionSets } from "../lib/kennis/verkiezingsdatasets.mjs";
import { haalEnBouwDossiers } from "../lib/dossiers/ververs.mjs";
import { verwerkResultaten } from "../lib/dossiers/verwerk.mjs";
import { DOSSIER_CATALOGUS } from "../lib/dossiers/catalogus.mjs";
import { leesGevalideerd } from "../lib/opslag/gevalideerd.mjs";
import { haalNieuws } from "../lib/dossiers/standmelding.mjs";

const uit = [];

/** Bewaart `data` onder `naam` als de status een geslaagde controle aangeeft. */
function bewaar(naam, resultaat, toegestaan, velden) {
  if (!toegestaan.includes(resultaat.status)) { uit.push(`${naam}: NIET bewaard (status ${resultaat.status})`); return; }
  const data = Object.fromEntries(velden.filter(v => resultaat[v] !== undefined).map(v => [v, resultaat[v]]));
  schrijfGevalideerd(naam, { bron: resultaat.source, gecontroleerdOp: resultaat.checked, geldigheidsdatum: alleenDatum(resultaat.updated), data });
  uit.push(`${naam}: bewaard (${resultaat.checked})`);
}

const zetels = await getAssembly();
bewaar("assembly", zetels, ["live"], ["rows", "vacant", "total", "source"]);
const afgevaardigden = await getDeputies(zetels);
if (afgevaardigden.legislatuurWissel) uit.push(`LEGISLATUURWISSEL herkend: ${afgevaardigden.legislatuurWissel.van} naar ${afgevaardigden.legislatuurWissel.naar}`);
bewaar("deputies", afgevaardigden, ["live"], ["rows", "legislatuur", "updated", "fractiecontrole"]);
bewaar("europarl", await getEuroparl(), ["live"], ["rows", "groups"]);
for (const sleutel of Object.keys(electionSets))
  bewaar(sleutel, await getElection(sleutel), ["external"], ["columns", "rows", "updated", "licence"]);

// Wetgevingsdossiers (AN en Sénat): zware download, daarom apart afgevangen. Een fout hier raakt de andere datasets niet
// en laat de bestaande dossierbestanden staan (verwerkResultaten schrijft alleen na een geslaagde controle).
// DOSSIERS=0 slaat deze stap over (bijvoorbeeld voor een snelle lokale run).
if (process.env.DOSSIERS !== "0") {
  let resultaten, bronVersie = {};
  try { ({ resultaten, bronVersie } = await haalEnBouwDossiers()); }
  catch (e) { resultaten = Object.fromEntries(DOSSIER_CATALOGUS.map((c) => [c.id, { fout: "bronnen niet beschikbaar: " + (e?.message ?? e) }])); }
  const nieuws = await haalNieuws(); // optioneel: bij storing alleen de andere aanwijzingen voor een achterlopende bron
  uit.push(...verwerkResultaten({ resultaten, catalogus: DOSSIER_CATALOGUS, bronVersie, nieuws, opslag: { lees: leesGevalideerd, schrijf: schrijfGevalideerd } }));
}

console.log(uit.join("\n"));
// Alarm: is er iets niet bewaard, dan wordt de run rood (GitHub meldt dat). De workflow bewaart de geslaagde delen eerst nog.
if (uit.some((r) => r.includes("NIET bewaard"))) process.exitCode = 1;
