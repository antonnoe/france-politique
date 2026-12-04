// Contextlinks bij nieuwsberichten: koppelt alleen op volledige herkenningstermen uit het register.
// Geen losse woorden, geen delen van woorden. Bij twijfel geen link.
import { bouwRegister } from "./register.mjs";

const normaal = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const ontsnap = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Het register is statisch; één keer opbouwen met de vooraf klaargemaakte zoekpatronen.
// `actief` wordt hier zonder datum bepaald (nu = 1970); de geldigheidsperiode (`actiefTot`) wordt per aanroep getoetst. Een inactief item (bijvoorbeeld een dossier zonder scherm) krijgt nooit een link.
const items = bouwRegister(new Date(0)).items.map((i) => ({
  id: i.id, titel: i.titel, bestemming: i.bestemming, actief: i.actief, actiefTot: i.actiefTot ?? null,
  patronen: [...i.herkenningstermen.fr, ...i.herkenningstermen.nl].map((t) => new RegExp("(?<![a-z0-9])" + ontsnap(normaal(t)) + "(?![a-z0-9])"))
}));

/** Geeft de registeritems terug waarvan een volledige term letterlijk in de tekst voorkomt. */
export function contextItemsVoor(tekst, nu = new Date()) {
  const t = " " + normaal(tekst) + " ";
  const vandaag = nu.toISOString().slice(0, 10);
  // Alleen actieve items; een dossier met `actiefTot` (afgerond plus 6 maanden) matcht daarna niet meer op nieuwe berichten.
  return items.filter((i) => i.actief && (i.actiefTot === null || vandaag <= i.actiefTot) && i.patronen.some((p) => p.test(t))).map(({ id, titel, bestemming }) => ({ id, titel, bestemming }));
}
