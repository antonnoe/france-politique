// Officiële CSV van de actieve afgevaardigden (open data Assemblée nationale).
import Papa from "papaparse";
import { validateCsv } from "../validatie/csv.mjs";
import { vergelijkFracties } from "../validatie/zetels.mjs";
import { haalOp, nu, alleenDatum } from "../gedeeld/http.mjs";
import { leesGevalideerd, terugval } from "../opslag/gevalideerd.mjs";
import { getAssembly } from "./assemblee-zetels.mjs";

export const deputySource = "https://data.assemblee-nationale.fr/acteurs/deputes-en-exercice";
/** Laatst bekende legislatuur als er nog niets is opgeslagen. */
export const LEGISLATUUR_START = 17;
/** Hoeveel nummers boven de bekende legislatuur we proberen. */
const LEGISLATUUR_RUIMTE = 3;

/** De url van de lijst met actieve afgevaardigden voor een legislatuur. */
export const deputyCsv = (legislatuur) => `https://data.assemblee-nationale.fr/static/openData/repository/${legislatuur}/amo/deputes_actifs_csv_opendata/liste_deputes_libre_office.csv`;

/**
 * Herkent een wisseling van legislatuur automatisch: probeert de volgende nummers
 * en kiest het hoogste nummer waarvan de lijst bestaat. Het resultaat wordt daarna
 * nog tegen de zeteltabel gecontroleerd; een nog lege of onvolledige nieuwe lijst
 * wordt dus nooit als geldig getoond.
 * `haal` is vervangbaar voor tests.
 */
export async function bepaalLegislatuur(start = LEGISLATUUR_START, haal = haalOp) {
  let beste = null;
  for (let n = start + 1; n <= start + LEGISLATUUR_RUIMTE; n++) {
    const meta = {};
    try { beste = { nummer: n, raw: await haal(deputyCsv(n), 3000000, "text/csv", meta), meta }; } catch { break; }
  }
  if (beste) return beste;
  const meta = {};
  return { nummer: start, raw: await haal(deputyCsv(start), 3000000, "text/csv", meta), meta };
}

/** Leest de CSV en controleert schema en totaal tegen de live zeteltabel. */
export function parseDeputies(raw, assemblyData) {
  const parsed = validateCsv(Papa.parse(raw.replace(/^﻿/, ""), { header: true, skipEmptyLines: "greedy", transformHeader: h => h.trim() }));
  const required = ["identifiant", "Prénom", "Nom", "Région", "Département", "Numéro de circonscription", "Groupe politique (complet)", "Groupe politique (abrégé)"];
  if (required.some(k => !parsed.columns.includes(k))) throw Error("Onbekend schema afgevaardigden");
  const rows = parsed.rows.map(r => ({
    id: r.identifiant.trim(), name: r["Prénom"].trim() + " " + r["Nom"].trim(), region: r["Région"].trim(),
    department: r["Département"].trim(), district: r["Numéro de circonscription"].trim(),
    group: r["Groupe politique (complet)"].trim(), abbreviation: r["Groupe politique (abrégé)"].trim()
  }));
  if (assemblyData.status !== "live" || rows.length !== assemblyData.total - assemblyData.vacant || new Set(rows.map(r => r.id)).size !== rows.length || rows.some(r => !r.id || !r.name.trim() || !r.group))
    throw Error("Afgevaardigden niet volledig bevestigd");
  return rows.sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

/**
 * Afgevaardigden, gecontroleerd per fractie (niet alleen het totaal).
 * status "live": alles klopt. status "afwijking": totaal klopt maar een of meer fracties
 * wijken af van de zeteltabel; de lijst wordt getoond met melding en niet opgeslagen.
 * Bij uitval: laatst gevalideerde versie (status "snapshot").
 * `assemblyData` kan worden meegegeven om dubbel ophalen te voorkomen.
 */
export async function getDeputies(assemblyData) {
  const basis = { source: deputySource };
  try {
    const zetels = assemblyData ?? await getAssembly();
    const opgeslagen = leesGevalideerd("deputies");
    const { nummer, raw, meta } = await bepaalLegislatuur(opgeslagen?.data?.legislatuur ?? LEGISLATUUR_START);
    const rows = parseDeputies(raw, zetels);
    const fractiecontrole = vergelijkFracties(zetels.rows, rows);
    const vorige = opgeslagen?.data?.legislatuur;
    return {
      status: fractiecontrole.ok ? "live" : "afwijking", checked: nu(), ...basis,
      legislatuur: nummer, legislatuurWissel: vorige && vorige !== nummer ? { van: vorige, naar: nummer } : null,
      updated: alleenDatum(meta.lastModified), fractiecontrole, rows
    };
  } catch {
    return terugval("deputies", basis) || { status: "unavailable", checked: nu(), ...basis, rows: [] };
  }
}
