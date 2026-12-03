"use client";
// Politiek landschap: zetelverdeling per fractie en nieuws met letterlijke naamsvermelding.
import { assemblyMembers, glossary } from "../../../lib/knowledge.mjs";
import { Source, Status } from "../Bron.js";
import Knowledge from "../Kennis.js";
import NewsList from "../Nieuws.js";
import { groupAliases, normal } from "../hulp.js";

export default function Landschap({ seats, refreshSeats, news, selected, setSelected }) {
  const selectedNews = (news?.items || []).filter(n => selected && [selected, ...(groupAliases[selected] || [])].some(a => normal(n.title + " " + n.summary).includes(normal(a))));
  return <>
    <p>De fracties van de Assemblée nationale. Een fractie is geen partij: leden kunnen uit verschillende partijen komen.</p>
    <Status data={seats} retry={refreshSeats} />
    {seats?.rows && <>
      <div className="metrics">
        <div><b>{seats.total}</b><span>zetels</span></div>
        <div><b>{seats.total - seats.vacant}</b><span>bezet</span></div>
        <div><b>{seats.vacant}</b><span>vacant</span></div>
      </div>
      <div className="panel">
        <h2>De zetelverdeling</h2>
        {seats.rows.map(r => <button key={r.name} className={"bar-row " + (selected === r.name ? "active" : "")} onClick={() => setSelected(r.name === selected ? "" : r.name)} aria-pressed={selected === r.name}>
          <span>{r.name}</span><b>{r.seats}</b><span className="track"><span style={{ width: r.seats / seats.total * 100 + "%" }} /></span>
        </button>)}
        <p className="small"><Source href={seats.source}>Assemblée nationale · officiële telling</Source></p>
      </div>
      {selected && <article className="panel">
        <h2>{selected}</h2>
        <p><a href="#politici">Verken de afgevaardigden van deze fractie →</a></p>
        <p><Source href={assemblyMembers}>Officiële ledenlijst per fractie</Source></p>
        <p>Gerelateerde nieuwsberichten: alleen letterlijke naamsvermeldingen, geen afgeleide allianties.</p>
        {selectedNews.length ? <NewsList items={selectedNews} /> : <p>Geen passende naamsvermeldingen in de beschikbare berichten.</p>}
      </article>}
    </>}
    <Knowledge items={glossary.filter(i => i.id === "fractie")} query="" />
  </>;
}
