"use client";
// Nieuwsberichten met herkenbare contextlinks naar de kennisbank.
import { contextItemsVoor } from "../../lib/context/koppeling.mjs";
import { Source } from "./Bron.js";
import { date } from "./hulp.js";

import { metBasis } from "../../lib/pad.mjs";

// Rangorde zoals op de nieuwssite: eerst het wetsdossier, dan het begrip, dan de instelling.
const soort = (i) => (i.bestemming.startsWith("/dossier/") ? 0 : i.bestemming.startsWith("/#abc") ? 1 : 2);
const LABEL = ["Wetsdossier", "Begrip", "Instelling"];

/** Links naar dossiers, begrippen of instellingen die met een volledige term uit het register in kop of samenvatting staan, in vaste rangorde. */
const cardLinks = (n) => contextItemsVoor(n.title + " " + n.summary)
  .sort((a, b) => soort(a) - soort(b))
  .map(i => <a key={i.id} href={soort(i) === 0 ? metBasis(i.bestemming) + "?bericht=" + encodeURIComponent(n.id) : i.bestemming.slice(1)}><small>{LABEL[soort(i)]}: </small>{i.titel}</a>);

export default function NewsList({ items }) {
  return items.map(n => <article className="panel news" key={n.id}>
    <p className="eyebrow">{date(n.date)} · {n.kind === "overheid" ? "Overheidsbericht" : "Nieuws"}</p>
    <h3><Source href={n.url}>{n.title}</Source></h3>
    <p>{n.summary}</p>
    <div className="chips">{cardLinks(n)}</div>
    <details><summary>Oorspronkelijke bronnen</summary>{n.sources.map((s, i) => <p key={i} className="small"><Source href={s.url}>{s.name}</Source> · {date(s.date)}</p>)}</details>
  </article>);
}
