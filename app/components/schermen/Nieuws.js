"use client";
// Politiek vandaag: nieuws als ingang naar Achtergrond.
import { Status } from "../Bron.js";
import NewsList from "../Nieuws.js";
import { normal } from "../hulp.js";

export default function Nieuws({ news, refreshNews, query, setQuery }) {
  return <>
    <p>Nieuwsvoorziening levert de berichten. France Politique voegt alleen herkenbare contextlinks toe naar de Achtergrond, geen nieuwe politieke conclusies.</p>
    <Status data={news} retry={refreshNews} />
    <label>Zoek in nieuws<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Onderwerp of naam…" /></label>
    <div className="cards"><NewsList items={(news?.items || []).filter(n => normal(n.title + " " + n.summary).includes(normal(query)))} /></div>
    {news?.status === "live" && !news.items.length && <p>Geen politieke berichten beschikbaar voor dit kanaal.</p>}
  </>;
}
