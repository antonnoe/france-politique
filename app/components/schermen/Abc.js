"use client";
// Politiek ABC: Franse begrippen in begrijpelijk Nederlands.
import { glossary } from "../../../lib/knowledge.mjs";
import { wetItem } from "../../../lib/kennis/wettotstandkoming.mjs";
import Knowledge from "../Kennis.js";
import WetTotstand from "../WetTotstand.js";
import { normal } from "../hulp.js";

export default function Abc({ query, setQuery }) {
  const toonWet = normal(wetItem.title + " " + wetItem.fr + " lezing paritaire commissie amendement navette").includes(normal(query));
  return <>
    <label>Zoek een begrip<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Bijvoorbeeld: 49.3, motie, lezing, cohabitation" /></label>
    <Knowledge items={glossary} query={query} />
    {toonWet && <div id={wetItem.id}><WetTotstand kop={wetItem.title} /></div>}
  </>;
}
