"use client";
// Doorzoekbare, ingeklapte lijst van alle stemmingen (ook amendementen) van een dossier. Geen lange lijst open:
// eerst een klein aantal, de rest achter "Toon meer". De titels zijn de Franse officiële titels uit de bron.
import { useMemo, useState } from "react";
import Uit from "./Uit.js";

const STAP = 25;
import { datumNl } from "../../lib/dossiers/weergave.mjs";
const nl = datumNl;

export default function StemmingenLijst({ regels }) {
  const [q, setQ] = useState(""), [aantal, setAantal] = useState(STAP);
  const gefilterd = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? regels.filter(r => `${r.titelFr} ${r.kamer} ${nl(r.datum)} ${r.datum} ${r.uitkomst ?? ""}`.toLowerCase().includes(t)) : regels;
  }, [q, regels]);
  const zichtbaar = gefilterd.slice(0, aantal);
  return <div className="stemlijst">
    <label className="zoek"><span>Zoek in de stemmingen</span><input type="search" value={q} onChange={e => { setQ(e.target.value); setAantal(STAP); }} placeholder="Artikel, nummer van een amendement, datum" /></label>
    <p className="klein" aria-live="polite">{gefilterd.length} van {regels.length} stemmingen{gefilterd.length > zichtbaar.length ? `, ${zichtbaar.length} getoond` : ""}.</p>
    <ul>{zichtbaar.map(r => <li key={r.id}>
      <b>{nl(r.datum)} · {r.kamer}{r.uitkomst ? ` · ${r.uitkomst}` : ""}</b>
      <span lang="fr">{r.titelFr}</span>
      <small>{r.voor} voor, {r.tegen} tegen, {r.onthouding} onthouden{r.url ? <> · <Uit href={r.url}>bron</Uit></> : null}</small>
    </li>)}</ul>
    {gefilterd.length > zichtbaar.length && <button type="button" className="meerknop" onClick={() => setAantal(a => a + STAP)}>Toon meer</button>}
  </div>;
}
