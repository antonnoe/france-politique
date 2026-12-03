"use client";
// Politiek ABC: Franse begrippen in begrijpelijk Nederlands.
import { glossary } from "../../../lib/knowledge.mjs";
import Knowledge from "../Kennis.js";

export default function Abc({ query, setQuery }) {
  return <>
    <label>Zoek een begrip<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Bijvoorbeeld: 49.3, motie, cohabitation" /></label>
    <Knowledge items={glossary} query={query} />
  </>;
}
