"use client";
// Terugweg voor de bestaande schermen (instituties, ABC): dezelfde vaste balk bovenaan als op het dossierscherm.
// De server bevestigt het bericht-id; er is geen vrije url. Hetzelfde tabblad: de link opent niet in een nieuw venster.
// Komt de lezer uit een dossier, dan staat daar ook "Terug naar het dossier" (id en titel uit onze eigen catalogus).
import { useEffect, useState } from "react";
import { metBasis } from "../../lib/pad.mjs";

export default function Terugknop({ id, dossier = null, onderaan = false }) {
  const [antwoord, set] = useState(null);
  useEffect(() => {
    set(null);
    if (!id) return;
    const c = new AbortController();
    fetch(metBasis("/api/v1/terugknop") + "?bericht=" + encodeURIComponent(id), { signal: c.signal, cache: "no-store" })
      .then(r => r.json()).then(set).catch(() => {});
    return () => c.abort();
  }, [id]);
  const bericht = antwoord?.geldig ? antwoord : null;
  const dossierUrl = dossier ? metBasis("/dossier/" + dossier.id) + (id ? "?bericht=" + encodeURIComponent(id) : "") : null;
  if (!bericht && !dossier) return null;
  if (onderaan) return <>
    {dossier && <a className="grootterug" href={dossierUrl}>← Terug naar het dossier</a>}
    {bericht && <a className="grootterug" href={bericht.url}>← Terug naar het bericht</a>}
  </>;
  return <div className="terugbalk">
    {bericht && <a href={bericht.url}><span className="pijl" aria-hidden="true">←</span><span><b>Terug naar het bericht</b><small>{bericht.titel}</small></span></a>}
    {dossier && <a className="dossierterug" href={dossierUrl}><span className="pijl" aria-hidden="true">←</span><span><b>Terug naar het dossier</b><small>{dossier.titel}</small></span></a>}
  </div>;
}
