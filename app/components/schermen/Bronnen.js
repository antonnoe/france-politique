"use client";
// Bronnen en betrouwbaarheid.
import { sources } from "../../../lib/knowledge.mjs";
import { Source } from "../Bron.js";

export default function Bronnen() {
  return <>
    <p>De bronvermelding maakt onderscheid tussen officiële, externe en redactionele informatie. Een ophaaldatum is geen bewijs dat alle inhoud onafhankelijk is geverifieerd. De gezondheid per bron staat openbaar op <a href="/politiek/api/v1/gezondheid">/api/v1/gezondheid</a>.</p>
    <div className="cards">{sources.map(([name, href, desc, type]) => <article className="panel" key={name}>
      <p className="eyebrow">{type}</p><h3><Source href={href}>{name}</Source></h3><p>{desc}</p>
    </article>)}</div>
  </>;
}
