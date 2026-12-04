"use client";
// Kaarten met de statische uitleg (instituties en Politiek ABC).
import { institutions, glossary } from "../../lib/knowledge.mjs";
import { Source } from "./Bron.js";
import { date, normal } from "./hulp.js";

export default function Knowledge({ items, query }) {
  return <div className="cards">{items.filter(i => normal(i.title + " " + i.fr + " " + i.body).includes(normal(query))).map(i =>
    <article className="panel" key={i.id} id={i.id}>
      <h3>{i.title}</h3>
      <p className="frnaam" lang="fr">{i.fr}</p>
      <p>{i.body}</p>
      <p className="small"><Source href={i.source}>{i.article ? "Grondwet, art. " + i.article : "Assemblée nationale"}</Source> · gecontroleerd {date(i.checked)}</p>
      <div className="chips">{i.related.map(id => {
        const target = [...institutions, ...glossary].find(x => x.id === id);
        return target ? <a key={id} href={"#" + (institutions.includes(target) ? "instituties" : "abc") + "/" + id}>{target.title}</a> : null;
      })}</div>
    </article>)}</div>;
}
