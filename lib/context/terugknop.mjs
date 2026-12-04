// Terugknop naar een nieuwsbericht. Voorkomt een open redirect: er is geen vrije url-invoer.
// Alleen een id wordt geaccepteerd, en alleen als dat id nu bij een gepubliceerd politiek
// nieuwsbericht van nieuws.infofrankrijk.com hoort. De url wordt altijd zelf opgebouwd
// uit de vaste basis (met het anker #uitleg, de plek van het uitlegblok); er wordt nooit doorgestuurd.
import { isNieuwsId, NIEUWS_BERICHT_BASIS } from "../validatie/nieuws.mjs";
import { getNews } from "../bronnen/nieuws.mjs";

/** Query-parameter op de bestemmingen: ?bericht=<id> (oudere koppelingen gebruikten ?terug=<id>). */
export const TERUG_PARAMETER = "bericht";
export const TERUG_PARAMETER_OUD = "terug";

/** Leest het bericht-id uit zoekparameters (URLSearchParams of gewoon object); geeft een string of "". */
export function leesTerugId(params) {
  const haal = (k) => (typeof params?.get === "function" ? params.get(k) : params?.[k]);
  const v = haal(TERUG_PARAMETER) ?? haal(TERUG_PARAMETER_OUD);
  const eerste = Array.isArray(v) ? v[0] : v;
  return typeof eerste === "string" ? eerste : "";
}

/** Geeft {geldig:true, id, titel, url} of {geldig:false}. `haalNieuws` is vervangbaar voor tests. */
export async function valideerTerugknop(id, haalNieuws = getNews) {
  if (!isNieuwsId(id)) return { geldig: false };
  const nieuws = await haalNieuws();
  const bericht = nieuws.status === "live" ? nieuws.items.find(n => n.id === id) : null;
  if (!bericht) return { geldig: false };
  return { geldig: true, id: bericht.id, titel: bericht.title, url: NIEUWS_BERICHT_BASIS + encodeURIComponent(bericht.id) + "#uitleg" };
}
