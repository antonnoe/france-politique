// Datasets van Swipe Your President op data.gouv.fr: een externe bron, niet door de overheid gecontroleerd.
import Papa from "papaparse";
import { electionSets } from "../kennis/verkiezingsdatasets.mjs";
import { safeUrl, dateOk } from "../validatie/algemeen.mjs";
import { validateCsv } from "../validatie/csv.mjs";
import { haalOp, nu } from "../gedeeld/http.mjs";
import { terugval } from "../opslag/gevalideerd.mjs";

export const EXTERN_LABEL = "Externe bron, niet door de overheid gecontroleerd";
const licenties = { lov2: "Licence Ouverte 2.0" };

/** Licentie zoals de bron zelf opgeeft (data.gouv.fr-id wordt vertaald, onbekende ids blijven staan). */
export const licentieNaam = (id) => (typeof id === "string" && id ? licenties[id] || id : null);

/** Haalt een van de drie vaste datasets op; de resource-id staat vast in de code. */
export async function getElection(key) {
  const cfg = electionSets[key];
  if (!cfg) throw Error("Onbekende dataset");
  const source = "https://www.data.gouv.fr/datasets/" + cfg.slug;
  const basis = { source, title: cfg.title, publisher: "Swipe Your President", label: EXTERN_LABEL };
  try {
    const meta = JSON.parse(await haalOp("https://www.data.gouv.fr/api/1/datasets/" + cfg.slug + "/", 3000000, "application/json"));
    const resource = meta.resources?.find(r => r.id === cfg.id && String(r.format).toLowerCase() === "csv");
    const updated = resource?.last_modified || meta.last_modified;
    if (!resource || !dateOk(updated) || !safeUrl(resource.url)) throw Error("Bronmetadata ontbreekt");
    const raw = await haalOp("https://www.data.gouv.fr/api/1/datasets/r/" + cfg.id, 6000000, "text/csv,application/octet-stream");
    const data = validateCsv(Papa.parse(raw.replace(/^﻿/, ""), { header: true, skipEmptyLines: "greedy", transformHeader: h => h.trim() }));
    return { status: "external", ...basis, licence: licentieNaam(meta.license), updated, checked: nu(), ...data };
  } catch {
    return terugval(key, basis) || { status: "unavailable", ...basis, checked: nu(), columns: [], rows: [] };
  }
}
