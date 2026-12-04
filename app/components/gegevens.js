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
    set(null);
    fetch(metBasis("/api/v1/" + kind) + (channel ? "?channel=" + channel : ""), { signal: c.signal, cache: "no-store" })
      .then(r => { if (!r.ok) throw Error(); return r.json(); })
      .then(set)
      .catch(e => { if (e.name !== "AbortError") set({ status: "unavailable" }); });
    return () => c.abort();
  }, [kind, enabled, channel, retry]);
  return [state, () => R(x => x + 1)];
}
