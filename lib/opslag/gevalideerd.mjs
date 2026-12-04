// Duurzame opslag van de laatst gevalideerde datasets.
//
// Keuze: bestanden in de repo (data/gevalideerd/*.json). Het eenvoudigste dat werkt:
// geen extra dienst, geen sleutel, versiebeheer inbegrepen. Een geplande GitHub Action
// (scripts/ververs-gevalideerd.mjs) overschrijft een bestand alleen na een geslaagde,
// volledige controle. Bij bronuitval toont de app die versie met de controledatum.
import fs from "node:fs";
import path from "node:path";

import { DOSSIER_IDS, dossierNaam } from "../dossiers/catalogus.mjs";

// "dossiers" is de kleine controle-index van de wetgevingsdossiers; "dossier-<id>" de inhoud per dossier.
export const OPSLAG_NAMEN = ["assembly", "deputies", "europarl", "candidates", "programmes", "measures", "dossiers", ...DOSSIER_IDS.map(dossierNaam)];
const map = () => path.join(process.cwd(), "data", "gevalideerd");

/** Leest een opgeslagen record, of null als het ontbreekt of beschadigd is. */
export function leesGevalideerd(naam) {
  if (!OPSLAG_NAMEN.includes(naam)) return null;
  try {
    const rec = JSON.parse(fs.readFileSync(path.join(map(), naam + ".json"), "utf8"));
    return rec && rec.naam === naam && rec.gecontroleerdOp && rec.data ? rec : null;
  } catch {
    return null;
  }
}

/** Schrijft een gevalideerd record. Alleen aanroepen na een volledig geslaagde controle. */
export function schrijfGevalideerd(naam, record) {
  if (!OPSLAG_NAMEN.includes(naam)) throw Error("Onbekende dataset");
  fs.mkdirSync(map(), { recursive: true });
  fs.writeFileSync(path.join(map(), naam + ".json"), JSON.stringify({ naam, ...record }, null, 1) + "\n");
}

/**
 * Bouwt het terugvalantwoord uit de opgeslagen versie.
 * `checked` is dan de datum van de laatste geslaagde controle, niet van nu.
 * Geeft null als er nog geen opgeslagen versie is.
 */
export function terugval(naam, basis) {
  const rec = leesGevalideerd(naam);
  if (!rec) return null;
  return { ...basis, status: "snapshot", checked: rec.gecontroleerdOp, attempted: new Date().toISOString(), updated: rec.geldigheidsdatum ?? undefined, ...rec.data };
}
