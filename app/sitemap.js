// Sitemap van France Politique: de startpagina en alle dossierpagina's, met absolute url's op nieuws.infofrankrijk.com/politiek
// (de publieke plek; france-politique.vercel.app telt niet als duplicaat). Bereikbaar op /politiek/sitemap.xml.
import { DOSSIER_CATALOGUS } from "../lib/dossiers/catalogus.mjs";
import { publiekeUrl } from "../lib/pad.mjs";

export default function sitemap() {
  return [
    { url: publiekeUrl("/"), changeFrequency: "daily", priority: 1 },
    ...DOSSIER_CATALOGUS.map((d) => ({ url: publiekeUrl(`/dossier/${d.id}`), changeFrequency: "daily", priority: 0.8 }))
  ];
}
