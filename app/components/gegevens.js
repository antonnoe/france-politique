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
    const timer = setTimeout(() => { verlopen = true; c.abort(); set({ status: "unavailable" }); }, 15000);
    set(null);
    fetch(metBasis("/api/v1/" + kind) + (channel ? "?channel=" + channel : ""), { signal: c.signal, cache: "no-store" })
      .then(r => { if (!r.ok) throw Error(); return r.json(); })
      .then(d => { clearTimeout(timer); set(d); })
      .catch(e => { clearTimeout(timer); if (!verlopen && e.name !== "AbortError") set({ status: "unavailable" }); });
    return () => { clearTimeout(timer); c.abort(); };
  }, [kind, enabled, channel, retry]);
  return [state, () => R(x => x + 1)];
}
