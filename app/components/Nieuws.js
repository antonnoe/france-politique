"use client";
// Nieuwsberichten met herkenbare contextlinks naar de kennisbank.
import { institutions, glossary } from "../../lib/knowledge.mjs";
import { Source } from "./Bron.js";
import { date, normal } from "./hulp.js";

/** Links naar instituties of begrippen die letterlijk in kop of samenvatting voorkomen. */
const cardLinks = (n) => [...institutions, ...glossary]
  .filter(i => [i.fr, i.title].filter(s => s.length > 4).some(s => normal(n.title + " " + n.summary).includes(normal(s))))
  .map(i => <a key={i.id} href={"#" + (institutions.includes(i) ? "instituties" : "abc") + "/" + i.id}>{i.title}</a>);

export default function NewsList({ items }) {
  return items.map(n => <article className="panel news" key={n.id}>
    <p className="eyebrow">{date(n.date)} · {n.kind === "overheid" ? "Overheidsbericht" : "Persbericht"}</p>
    <h3><Source href={n.url}>{n.title}</Source></h3>
    <p>{n.summary}</p>
    <div className="chips">{cardLinks(n)}</div>
    <details><summary>Oorspronkelijke bronnen</summary>{n.sources.map((s, i) => <p key={i} className="small"><Source href={s.url}>{s.name}</Source> · {date(s.date)}</p>)}</details>
  </article>);
}
