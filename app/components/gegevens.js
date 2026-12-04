"use client";
// Haalt gegevens op bij onze eigen API en houdt de status bij.
import { useEffect, useState } from "react";
import { metBasis } from "../../lib/pad.mjs";

/** Geeft [gegevens, opnieuwProberen]. Gegevens zijn null zolang de bron wordt gecontroleerd. */
export function useData(kind, enabled, channel = "") {
  const [state, set] = useState(null);
  const [retry, R] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const c = new AbortController();
    // Tijdslimiet: blijft de bron hangen, dan volgt een nette melding met de knop om opnieuw te proberen.
    let verlopen = false;
    const timer = setTimeout(() => { verlopen = true; c.abort(); set(v => (v && v.status !== "unavailable" ? v : { status: "unavailable" })); }, 15000);
    // Laatst bekende stand direct tonen (met zijn eigen controledatum), terwijl de bron op de achtergrond wordt gecontroleerd.
    const sleutel = "fp:" + kind + ":" + channel;
    let bekend = null;
    try { bekend = JSON.parse(localStorage.getItem(sleutel) || "null"); } catch { /* geen opslag: dan wachten we op de bron */ }
    set(bekend && ["live", "external", "snapshot", "afwijking"].includes(bekend.status) ? { ...bekend, status: bekend.status === "live" ? "snapshot" : bekend.status, bijwerken: true } : null);
    fetch(metBasis("/api/v1/" + kind) + (channel ? "?channel=" + channel : ""), { signal: c.signal, cache: "no-store" })
      .then(r => { if (!r.ok) throw Error(); return r.json(); })
      .then(d => {
        clearTimeout(timer); set(d);
        try { if (["live", "external", "afwijking"].includes(d.status)) { const t = JSON.stringify(d); if (t.length < 900000) localStorage.setItem(sleutel, t); } } catch { /* opslag vol of niet beschikbaar */ }
      })
      .catch(e => { clearTimeout(timer); if (!verlopen && e.name !== "AbortError") set(v => (v && v.status !== "unavailable" ? v : { status: "unavailable" })); });
    return () => { clearTimeout(timer); c.abort(); };
  }, [kind, enabled, channel, retry]);
  return [state, () => R(x => x + 1)];
}
