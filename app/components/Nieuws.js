"use client";
// Nieuwsberichten met herkenbare contextlinks naar de kennisbank.
import { contextItemsVoor } from "../../lib/context/koppeling.mjs";
import { Source } from "./Bron.js";
import { date } from "./hulp.js";

/** Links naar instituties of begrippen die met een volledige term uit het register in kop of samenvatting staan. */
const cardLinks = (n) => contextItemsVoor(n.title + " " + n.summary)
  .map(i => <a key={i.id} href={i.bestemming.slice(1)}>{i.titel}</a>);

export default function NewsList({ items }) {
  return items.map(n => <article className="panel news" key={n.id}>
    <p className="eyebrow">{date(n.date)} · {n.kind === "overheid" ? "Overheidsbericht" : "Persbericht"}</p>
    <h3><Source href={n.url}>{n.title}</Source></h3>
    <p>{n.summary}</p>
    <div className="chips">{cardLinks(n)}</div>
    <details><summary>Oorspronkelijke bronnen</summary>{n.sources.map((s, i) => <p key={i} className="small"><Source href={s.url}>{s.name}</Source> · {date(s.date)}</p>)}</details>
  </article>);
}
