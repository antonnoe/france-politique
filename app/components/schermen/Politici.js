"use client";
// Wie is wie? Afgevaardigden en de externe kandidatenregistratie.
import Deputies from "../Afgevaardigden.js";
import Dataset from "../Dataset.js";

export default function Politici({ selected }) {
  return <>
    <p>Gebruik de officiële lijst van afgevaardigden en verken de externe kandidatenregistratie voor 2027.</p>
    <Deputies initialGroup={selected} />
    <h2>Gevolgde personen voor de presidentsverkiezingen</h2>
    <Dataset kind="candidates" />
  </>;
}
