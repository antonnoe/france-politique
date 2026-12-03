// Controle van het schema van de Nieuwsvoorziening (alleen lezen).
import { safeUrl, dateOk } from "./algemeen.mjs";

/** Vaste basis van nieuwsberichten; id's worden nooit uit vrije url's overgenomen. */
export const NIEUWS_BERICHT_BASIS = "https://nieuws.infofrankrijk.com/bericht/";

/** Een nieuws-id mag alleen letters, cijfers, streepje en underscore bevatten. */
export const isNieuwsId = (id) => typeof id === "string" && /^[a-zA-Z0-9_-]{1,120}$/.test(id);

/** Valideert de ruwe respons en geeft alleen de berichten voor het gevraagde kanaal terug. */
export function validateNews(raw, channel) {
  if (!raw || !Array.isArray(raw.berichten) || raw.aantal !== raw.berichten.length) throw Error("Ongeldig nieuwsschema");
  const valid = raw.berichten.every(b =>
    b && typeof b.id === "string" && /^[a-zA-Z0-9_-]+$/.test(b.id)
    && typeof b.kop === "string" && b.kop.trim()
    && typeof b.samenvatting === "string"
    && b.categorie === "politiek"
    && dateOk(b.gepubliceerdOp)
    && Array.isArray(b.bronnen) && b.bronnen.length > 0
    && b.bronnen.every(s => s && typeof s.naam === "string" && safeUrl(s.url) && dateOk(s.datum))
    && b.kanalen && typeof b.kanalen.actueel === "boolean" && typeof b.kanalen.infofrankrijk === "boolean" && typeof b.kanalen.infopoche === "boolean"
    && ["pers", "overheid"].includes(b.soort));
  if (!valid) throw Error("Onvolledige nieuwsgegevens");
  const selected = raw.berichten.filter(b => b.kanalen.actueel === true && (!channel || b.kanalen[channel] === true));
  return selected.map(b => ({
    id: b.id, title: b.kop, summary: b.samenvatting, date: b.gepubliceerdOp, kind: b.soort,
    url: NIEUWS_BERICHT_BASIS + encodeURIComponent(b.id),
    sources: b.bronnen.map(s => ({ name: s.naam, url: safeUrl(s.url), date: s.datum }))
  }));
}
