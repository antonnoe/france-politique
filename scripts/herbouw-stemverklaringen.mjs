// Bouwt alleen de stemverklaringen opnieuw uit een lokale kopie van syseron.xml.zip, voor de dossiers die al zijn opgeslagen (zonder de 700 MB aan andere bronnen).
// Gebruik: node scripts/herbouw-stemverklaringen.mjs <pad naar syseron.xml.zip> [--schrijf]
// De verslag-id's komen uit de bestaande stemverklaringen (de koppeling stemming-verslag staat daar al). Zonder --schrijf alleen een rapport.
import { openZip } from "../lib/dossiers/zip.mjs";
import { bouwStemverklaringenVoorDossier, verslagKop } from "../lib/dossiers/verklaringen.mjs";
import { leesVertalingen } from "../lib/dossiers/vertalingen.mjs";
import { DOSSIER_CATALOGUS, dossierNaam } from "../lib/dossiers/catalogus.mjs";
import { leesGevalideerd, schrijfGevalideerd } from "../lib/opslag/gevalideerd.mjs";
import { kiesVoorTegenStemming } from "../lib/dossiers/voortegen-keuze.mjs";
import { valideerDossier } from "../lib/dossiers/bouw.mjs";

const [pad, vlag] = process.argv.slice(2);
if (!pad) { console.error("gebruik: node scripts/herbouw-stemverklaringen.mjs <syseron.xml.zip> [--schrijf]"); process.exit(1); }
const zip = openZip(pad);
const perUid = new Map();
for (const naam of zip.namen()) if (/\.xml$/.test(naam)) { const kop = verslagKop(zip.lees(naam).subarray(0, 4000).toString("utf8")); if (kop.uid) perUid.set(kop.uid, { naam, uid: kop.uid }); }
const vertalingen = leesVertalingen();
for (const cat of DOSSIER_CATALOGUS) {
  const rec = leesGevalideerd(dossierNaam(cat.id));
  if (!rec) continue;
  const d = rec.data, oud = d.stemverklaringen ?? {};
  const ref = (id) => oud[id]?.verslag?.id ?? null;
  const nieuw = bouwStemverklaringenVoorDossier(d.stemmingen.lijst, { index: perUid, seanceRefVan: ref, leesVerslag: (n) => zip.lees(n).toString("utf8"), vertalingen, onderwerp: [cat.onderwerp ?? [], d.titelFr ?? ""] });
  for (const [id, sv] of Object.entries(nieuw)) if (sv.status === "geen-verslag" && oud[id]) delete nieuw[id]; // geen verslag-id bekend: de oude vermelding blijft
  d.stemverklaringen = { ...oud, ...nieuw };
  d.voorTegenKeuze = kiesVoorTegenStemming(d);
  const problemen = valideerDossier(d, cat);
  console.log(cat.id, Object.entries(nieuw).map(([k, v]) => `${k}:${v.status}:${v.fracties?.length ?? 0}`).join(" "), problemen.length ? "PROBLEMEN " + problemen.slice(0, 5).join("; ") : "ok");
  if (vlag === "--schrijf" && !problemen.length) schrijfGevalideerd(dossierNaam(cat.id), { bron: rec.bron, gecontroleerdOp: rec.gecontroleerdOp, geldigheidsdatum: rec.geldigheidsdatum, data: d });
}
