"use client";
// Terugweg voor de bestaande schermen (instituties, ABC): dezelfde vaste balk bovenaan als op het dossierscherm.
// De server bevestigt het id; er is geen vrije url. Hetzelfde tabblad: de link opent niet in een nieuw venster.
import { useEffect, useState } from "react";
import { metBasis } from "../../lib/pad.mjs";

export default function Terugknop({ id, onderaan = false }) {
  const [antwoord, set] = useState(null);
  useEffect(() => {
    set(null);
    if (!id) return;
    const c = new AbortController();
    fetch(metBasis("/api/v1/terugknop") + "?bericht=" + encodeURIComponent(id), { signal: c.signal, cache: "no-store" })
      .then(r => r.json()).then(set).catch(() => {});
    return () => c.abort();
  }, [id]);
  if (!antwoord?.geldig) return null;
  if (onderaan) return <a className="grootterug" href={antwoord.url}>← Terug naar het bericht</a>;
  return <div className="terugbalk"><a href={antwoord.url}><span className="pijl" aria-hidden="true">←</span><span><b>Terug naar het bericht</b><small>{antwoord.titel}</small></span></a></div>;
}
