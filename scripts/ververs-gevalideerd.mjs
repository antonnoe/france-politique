// Ververst data/gevalideerd/*.json met live bronnen.
// Een bestand wordt alleen overschreven na een volledig geslaagde controle:
// status "live" (afgevaardigden: ook per fractie gelijk aan de zeteltabel) of "external".
// Bij uitval of afwijking blijft de vorige gevalideerde versie staan.
// Draaien: NODE_USE_ENV_PROXY=1 node scripts/ververs-gevalideerd.mjs (de proxy alleen in de sandbox nodig).
import { getAssembly, getDeputies, getEuroparl, getElection } from "../lib/live.mjs";
import { schrijfGevalideerd } from "../lib/opslag/gevalideerd.mjs";
import { alleenDatum } from "../lib/gedeeld/http.mjs";
import { electionSets } from "../lib/kennis/verkiezingsdatasets.mjs";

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

console.log(uit.join("\n"));
