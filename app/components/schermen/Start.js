"use client";
// Startscherm: introductie, tegels en de eerste nieuwsberichten.
import { Status } from "../Bron.js";
import NewsList from "../Nieuws.js";

export default function Start({ tabs, news, refreshNews }) {
  return <>
    <section className="hero">
      <p className="eyebrow">Een onafhankelijke politieke verkenner</p>
      <h1>Begrijp het land<br />waarin je woont.</h1>
      <p>Wie beslist? Wie werkt samen? Wat betekenen de Franse politieke begrippen? Ontdek de politiek achter het nieuws.</p>
      <a className="primary" href="#landschap">Verken het politieke landschap →</a>
    </section>
    <div className="tiles">{tabs.slice(1, -1).map(([id, title, sub], i) =>
      <a href={"#" + id} className="tile" key={id}><span className="number">{String(i + 1).padStart(2, "0")}</span><h2>{title}</h2><p>{sub}</p><span className="arrow">→</span></a>)}</div>
    <div className="section-heading"><h2>Politiek vandaag</h2><a href="#nieuws">Alle berichten →</a></div>
    <Status data={news} retry={refreshNews} />
    <div className="cards"><NewsList items={(news?.items || []).slice(0, 3)} /></div>
  </>;
}
