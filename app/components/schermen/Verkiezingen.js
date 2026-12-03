"use client";
// Présidentielle 2027: externe datasets van Swipe Your President, duidelijk als extern gelabeld.
import { useState } from "react";
import { electionSets } from "../../../lib/knowledge.mjs";
import Dataset from "../Dataset.js";

export default function Verkiezingen() {
  const [kind, K] = useState("programmes");
  return <>
    <p>Ontdek de externe datasets over de campagne. Deze gegevens komen van Swipe Your President: een <b>externe bron, niet door de overheid gecontroleerd</b>.</p>
    <div className="switch">{Object.entries(electionSets).map(([k, v]) => <button key={k} aria-pressed={kind === k} onClick={() => K(k)}>{v.title}</button>)}</div>
    <Dataset key={kind} kind={kind} />
  </>;
}
