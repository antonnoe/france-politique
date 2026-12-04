// Beheer van de Nederlandse vertalingen van de Franse citaten uit de stemverklaringen (data/vertalingen/citaten.json).
//   node scripts/vertalingen.mjs ontbrekend            toont alle Franse citaten in de opgeslagen dossiers zonder geldige vertaling (JSON: [{tekstFr}])
//   node scripts/vertalingen.mjs alle                  alle Franse citaten (voor een volledige hervertaling); vervang <bestand.json> vervangt het hele bestand
//   node scripts/vertalingen.mjs voeg <bestand.json>   voegt vertalingen toe uit een bestand [{tekstFr, vertalingNl}]; de bronvermelding wordt vast gezet
// De vertaling is door een model gemaakt, de Franse tekst is leidend. Een vertaling hoort bij de hash van de Franse tekst: wijzigt de tekst, dan vervalt ze.
import fs from "node:fs";
import { leesGevalideerd } from "../lib/opslag/gevalideerd.mjs";
import { DOSSIER_CATALOGUS, dossierNaam } from "../lib/dossiers/catalogus.mjs";
import { leesVertalingen, schrijfVertalingen } from "../lib/dossiers/vertalingen.mjs";
import { tekstHash } from "../lib/dossiers/verklaringen.mjs";

const [cmd, bestand] = process.argv.slice(2);
if (cmd === "ontbrekend") {
  const bekend = leesVertalingen(), uit = new Map();
  for (const cat of DOSSIER_CATALOGUS) {
    const sv = leesGevalideerd(dossierNaam(cat.id))?.data?.stemverklaringen ?? {};
    for (const v of Object.values(sv)) for (const f of v.fracties ?? []) for (const x of [f, f.tweedeAankondiging]) if (x?.tekstFr && !bekend[tekstHash(x.tekstFr)]) uit.set(tekstHash(x.tekstFr), { tekstFr: x.tekstFr });
  }
  console.log(JSON.stringify([...uit.values()], null, 1));
} else if (cmd === "voeg" && bestand) {
  const lijst = JSON.parse(fs.readFileSync(bestand, "utf8"));
  schrijfVertalingen(lijst);
  console.log(`${lijst.length} vertalingen verwerkt`);
} else if (cmd === "vervang" && bestand) {
  const lijst = JSON.parse(fs.readFileSync(bestand, "utf8"));
  schrijfVertalingen(lijst, { vervang: true });
  console.log(`${lijst.length} vertalingen, bestand vervangen`);
} else if (cmd === "alle") {
  // Alle Franse citaten in de opgeslagen dossiers (voor een volledige hervertaling)
  const uit = new Map();
  for (const cat of DOSSIER_CATALOGUS) {
    const sv = leesGevalideerd(dossierNaam(cat.id))?.data?.stemverklaringen ?? {};
    for (const v of Object.values(sv)) for (const f of v.fracties ?? []) for (const x of [f, f.tweedeAankondiging]) if (x?.tekstFr) uit.set(tekstHash(x.tekstFr), { tekstFr: x.tekstFr });
  }
  console.log(JSON.stringify([...uit.values()], null, 1));
} else { console.error("gebruik: ontbrekend | alle | voeg <bestand> | vervang <bestand>"); process.exit(1); }
