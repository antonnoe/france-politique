// Zeteltabel van de Assemblée nationale (officiële HTML-pagina, geen open-datastand beschikbaar).
import { load } from "cheerio";
import { assembly } from "../kennis/links.mjs";
import { snapshot } from "../kennis/snapshot.mjs";
import { checked } from "../kennis/links.mjs";
import { validSeats } from "../validatie/zetels.mjs";
import { haalOp, nu } from "../gedeeld/http.mjs";
import { terugval } from "../opslag/gevalideerd.mjs";

/**
 * Leest de zeteltabel uit de HTML en controleert alle totalen:
 * fracties + vacatures = 577, bezette zetels, en het totaal van de fracties.
 * De officiële tabel heeft een lege icoonkolom en lege cellen in de voetregels.
 */
export function parseAssembly(html) {
  const $ = load(html);
  let rows = [], vacant = null, total = null;
  $("table").each((_, t) => {
    const candidate = [];
    let v = null, n = null, occupied = null, groupTotal = null;
    $(t).find("tr").each((_, tr) => {
      const cells = $(tr).find("th,td").toArray().map(c => $(c).text().replace(/\s+/g, " ").trim());
      const trimmed = cells.filter(Boolean);
      const name = trimmed[0] || "", last = trimmed.at(-1), value = Number(last);
      if (!/^\d+$/.test(last || "")) return;
      if (/^Sièges vacants/i.test(name)) { v = value; return; }
      if (/^Total des sièges$/i.test(name)) { n = value; return; }
      if (/^Total des sièges pourvus$/i.test(name)) { occupied = value; return; }
      if (/^Total groupe$/i.test(name)) { groupTotal = value; return; }
      if (/^Total/i.test(name) || trimmed.length !== 4) return;
      // Een fractierij: naam, leden, apparentés en het totaal (leden + apparentés).
      if (!/^\d+$/.test(trimmed[1]) || !/^\d+$/.test(trimmed[2]) || Number(trimmed[1]) + Number(trimmed[2]) !== value) return;
      candidate.push({ name, seats: value });
    });
    if (validSeats(candidate, v, n) && occupied === n - v && groupTotal === candidate.filter(r => r.name !== "Non inscrit").reduce((sum, r) => sum + r.seats, 0)) {
      rows = candidate; vacant = v; total = n;
    }
  });
  if (!validSeats(rows, vacant, total)) throw Error("Zeteltelling niet verifieerbaar");
  return { rows, vacant, total };
}

/** Live zeteltelling; bij uitval de laatst gevalideerde versie, anders de ingebouwde stand. */
export async function getAssembly() {
  try {
    const meta = {};
    const html = await haalOp(assembly, 3000000, "text/html", meta);
    return { status: "live", checked: nu(), source: assembly, ...parseAssembly(html) };
  } catch {
    const basis = { source: assembly };
    return terugval("assembly", basis) || { status: "snapshot", checked, attempted: nu(), source: assembly, rows: snapshot, vacant: 3, total: 577 };
  }
}
