// Politiek nieuws uit de Nieuwsvoorziening (alleen lezen, geen opslag, geen terugval:
// verwijderde berichten mogen niet blijven staan).
import { validateNews } from "../validatie/nieuws.mjs";
import { haalOp, nu } from "../gedeeld/http.mjs";

export const NIEUWS_API = "https://nieuws.infofrankrijk.com/api/nieuws?categorie=politiek&limiet=30";

/** Gevalideerde nieuwsberichten voor een kanaal; bij uitval een lege lijst. */
export async function getNews(channel) {
  try {
    const raw = JSON.parse(await haalOp(NIEUWS_API, 3000000, "application/json"));
    return { status: "live", checked: nu(), items: validateNews(raw, channel) };
  } catch {
    return { status: "unavailable", checked: nu(), items: [] };
  }
}
