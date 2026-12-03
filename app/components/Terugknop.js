"use client";
// Terugknop naar een nieuwsbericht. De server bevestigt het id; er is geen vrije url.
import { useEffect, useState } from "react";

export default function Terugknop({ id }) {
  const [antwoord, set] = useState(null);
  useEffect(() => {
    set(null);
    if (!id) return;
    const c = new AbortController();
    fetch("/api/v1/terugknop?id=" + encodeURIComponent(id), { signal: c.signal, cache: "no-store" })
      .then(r => r.json()).then(set).catch(() => {});
    return () => c.abort();
  }, [id]);
  if (!antwoord?.geldig) return null;
  return <p><a className="primary" href={antwoord.url} target="_blank" rel="noopener noreferrer">← Terug naar het nieuwsbericht: {antwoord.titel}</a></p>;
}
