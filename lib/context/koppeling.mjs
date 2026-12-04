// Contextlinks bij nieuwsberichten: koppelt alleen op volledige herkenningstermen uit het register.
// Geen losse woorden, geen delen van woorden. Bij twijfel geen link.
import { bouwRegister } from "./register.mjs";

const normaal = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const ontsnap = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Het register is statisch; één keer opbouwen met de vooraf klaargemaakte zoekpatronen.
// Alleen actieve items: een inactief item (bijvoorbeeld een dossier zonder scherm) krijgt nooit een link.
const items = bouwRegister().items.filter((i) => i.actief).map((i) => ({
  id: i.id, titel: i.titel, bestemming: i.bestemming,
  patronen: [...i.herkenningstermen.fr, ...i.herkenningstermen.nl].map((t) => new RegExp("(?<![a-z0-9])" + ontsnap(normaal(t)) + "(?![a-z0-9])"))
}));

/** Geeft de registeritems terug waarvan een volledige term letterlijk in de tekst voorkomt. */
export function contextItemsVoor(tekst) {
  const t = " " + normaal(tekst) + " ";
  return items.filter((i) => i.patronen.some((p) => p.test(t))).map(({ id, titel, bestemming }) => ({ id, titel, bestemming }));
}
