// Nederlandse vertalingen van de Franse citaten uit de stemverklaringen. Opslag: data/vertalingen/citaten.json, sleutel = hash van de Franse tekst
// (zie tekstHash in verklaringen.mjs). Een vertaling hoort bij precies die Franse tekst: wijzigt de tekst, dan wijzigt de hash en vervalt de vertaling
// vanzelf ("vertaling volgt"). Franse tekst is leidend; de vertaling is door een model gemaakt en dat staat erbij (VERTALING_BRON).
import fs from "node:fs";
import path from "node:path";
import { VERTALING_BRON, tekstHash } from "./verklaringen.mjs";

export const VERTALINGEN_PAD = () => path.join(process.cwd(), "data", "vertalingen", "citaten.json");

/** {hash: {vertalingNl, vertalingBron, tekstFr}}; een onleesbaar of ontbrekend bestand geeft een leeg object (dan volgt de vertaling later). */
export function leesVertalingen() {
  try {
    const j = JSON.parse(fs.readFileSync(VERTALINGEN_PAD(), "utf8"));
    const uit = {};
    for (const [h, v] of Object.entries(j.vertalingen ?? {})) if (v?.vertalingNl && v.vertalingBron === VERTALING_BRON && v.tekstFr && tekstHash(v.tekstFr) === h) uit[h] = v;
    return uit;
  } catch { return {}; }
}

/** Voegt vertalingen toe: [{tekstFr, vertalingNl}]; de bronvermelding wordt vast gezet. Met `vervang` vervangt de lijst het hele bestand (alle citaten opnieuw vertaald). */
export function schrijfVertalingen(nieuw, { vervang = false } = {}) {
  const pad = VERTALINGEN_PAD();
  let huidig = {};
  if (!vervang) try { huidig = JSON.parse(fs.readFileSync(pad, "utf8")).vertalingen ?? {}; } catch { /* nieuw bestand */ }
  for (const { tekstFr, vertalingNl, toelichtingNl } of nieuw) {
    if (!tekstFr || !vertalingNl?.trim()) continue;
    huidig[tekstHash(tekstFr)] = { tekstFr, vertalingNl: vertalingNl.trim(), ...(toelichtingNl?.trim() ? { toelichtingNl: toelichtingNl.trim() } : {}), vertalingBron: VERTALING_BRON };
  }
  fs.mkdirSync(path.dirname(pad), { recursive: true });
  fs.writeFileSync(pad, JSON.stringify({ omschrijving: "Nederlandse vertalingen van Franse citaten uit stemverklaringen; sleutel = hash van de Franse tekst. Franse tekst is leidend.", vertalingen: huidig }, null, 1) + "\n");
}
