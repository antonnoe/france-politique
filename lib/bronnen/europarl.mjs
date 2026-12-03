// Franse Europarlementariërs via de Open Data API van het Europees Parlement (geen HTML).
import { haalOp, nu } from "../gedeeld/http.mjs";
import { terugval } from "../opslag/gevalideerd.mjs";
import { euOpenData } from "../kennis/links.mjs";

export const EP_API = "https://data.europarl.europa.eu/api/v2/meps/show-current?country-of-representation=FR&format=application%2Fld%2Bjson&limit=500";
const LIMIET = 500;

/**
 * Controleert de JSON-respons en maakt er rijen en tellingen per Europese fractie van.
 * Een lijst die de limiet bereikt kan afgekapt zijn en wordt afgekeurd.
 */
export function parseEuroparl(json) {
  const lijst = json?.data;
  if (!Array.isArray(lijst) || !lijst.length || lijst.length >= LIMIET) throw Error("Onverwacht EP-schema");
  const rows = lijst.map(m => {
    if (!m || typeof m.id !== "string" || typeof m.label !== "string" || !m.label.trim()
      || m["api:country-of-representation"] !== "FR" || typeof m["api:political-group"] !== "string" || !m["api:political-group"].trim())
      throw Error("Onvolledig EP-record");
    return { id: m.id, name: m.label.trim(), group: m["api:political-group"].trim() };
  });
  if (new Set(rows.map(r => r.id)).size !== rows.length) throw Error("Dubbele EP-id's");
  const tel = new Map();
  for (const r of rows) tel.set(r.group, (tel.get(r.group) || 0) + 1);
  const groups = [...tel].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return { rows: rows.sort((a, b) => a.name.localeCompare(b.name, "fr")), groups };
}

/** Franse leden en hun Europese fractie; bij uitval de laatst gevalideerde versie. */
export async function getEuroparl() {
  const basis = { source: euOpenData };
  try {
    const data = parseEuroparl(JSON.parse(await haalOp(EP_API, 3000000, "application/ld+json,application/json")));
    return { status: "live", checked: nu(), ...basis, ...data };
  } catch {
    return terugval("europarl", basis) || { status: "unavailable", checked: nu(), ...basis, rows: [], groups: [] };
  }
}
