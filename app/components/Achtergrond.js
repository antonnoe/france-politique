"use client";
// Scherm voor een bericht waarvoor alleen een instelling (of een begrip) de bestemming is: "Achtergrond bij het nieuws"
// (mock-up scherm 4). Geen dossier: dat staat er eerlijk bij. Het bericht blijft via de terugbalk bereikbaar.
import { institutions, glossary } from "../../lib/knowledge.mjs";
import WetTotstand from "./WetTotstand.js";
import { Source } from "./Bron.js";
import { date } from "./hulp.js";

export default function Achtergrond({ id, dossier = null }) {
  const item = [...institutions, ...glossary].find(x => x.id === id);
  if (!item) return null;
  const inst = institutions.includes(item);
  return <>
    <section className="kortweg">
      <span className="eyebrow">Achtergrond bij het nieuws</span>
      <h1>{inst ? `Wat doet ${item.title === "President" ? "de president" : item.title === "Premier en regering" ? "de premier met de regering" : "de " + item.title.toLowerCase()}?` : item.title}</h1>
      <p className="frtitel" lang="fr">{item.fr}</p>
      {inst && !dossier && <div className="geendossier"><b>Bij dit bericht hoort (nog) geen wetsdossier.</b> We koppelen een dossier alleen als het verband vaststaat in de officiële gegevens. Een vermoed of verzonnen dossier tonen we niet. Hieronder staat uitleg over de instelling die in het bericht wordt genoemd.</div>}
    </section>
    <section className="blok">
      <h2>{inst ? "De instelling" : "Het begrip"}</h2>
      <div className="inst groot"><b>{item.title}</b><small lang="fr">{item.fr}</small><span>{item.body}</span>
        <span className="klein">Grondwet, artikel {item.article}. <Source href={item.source}>Bron</Source> · gecontroleerd {date(item.checked)}</span></div>
      <p><a className="link" href={inst ? "#instituties" : "#abc"}>{inst ? "Meer in Wie beslist?" : "Meer in het Politiek ABC"}</a></p>
    </section>
    {inst && <WetTotstand />}
  </>;
}
