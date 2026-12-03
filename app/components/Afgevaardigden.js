"use client";
// Officiële lijst van afgevaardigden, met zoeken op naam en fractie.
import { useState } from "react";
import { useData } from "./gegevens.js";
import { Source, Status } from "./Bron.js";
import { normal } from "./hulp.js";

export default function Deputies({ initialGroup = "" }) {
  const [data, retry] = useData("deputies", true);
  const [q, Q] = useState("");
  const [group, G] = useState(initialGroup);
  const [page, P] = useState(0);
  const groups = [...new Set((data?.rows || []).map(r => r.group))].sort((a, b) => a.localeCompare(b, "fr"));
  const matched = groups.find(g => normal(g) === normal(group));
  const results = (data?.rows || []).filter(r => (!group || normal(r.group).includes(normal(group)) || normal(group).includes(normal(r.group))) && normal([r.name, r.department, r.region, r.group, r.abbreviation, r.district].join(" ")).includes(normal(q)));
  const toonLijst = ["live", "afwijking", "snapshot"].includes(data?.status) && data.rows?.length > 0;
  return <section>
    <h2>Afgevaardigden in de Assemblée nationale</h2>
    <Status data={data} retry={retry} />
    <p className="small"><Source href="https://data.assemblee-nationale.fr/acteurs/deputes-en-exercice">Assemblée nationale · open data</Source> · Fractie is niet hetzelfde als partij.{data?.legislatuur && <> · legislatuur {data.legislatuur}</>}</p>
    {toonLijst && <>
      <div className="filter">
        <label>Zoek op naam of regio<input value={q} onChange={e => { Q(e.target.value); P(0); }} placeholder="Naam, departement, regio…" /></label>
        <label>Fractie<select value={matched || group} onChange={e => { G(e.target.value); P(0); }}><option value="">Alle fracties</option>{group && !matched && <option value={group}>{group}</option>}{groups.map(g => <option key={g}>{g}</option>)}</select></label>
      </div>
      <p>{results.length} van {data.rows.length} afgevaardigden</p>
      <div className="cards">{results.slice(page * 18, page * 18 + 18).map(r => <article className="panel" key={r.id}><h3>{r.name}</h3><p>{r.group}</p><p className="small">{r.department}{r.district ? " · kiesdistrict " + r.district : ""}{r.region ? " · " + r.region : ""}</p></article>)}</div>
      <div className="pagination">
        <button disabled={page === 0} onClick={() => P(p => p - 1)}>Vorige</button>
        <span>Pagina {page + 1} van {Math.max(1, Math.ceil(results.length / 18))}</span>
        <button disabled={(page + 1) * 18 >= results.length} onClick={() => P(p => p + 1)}>Volgende</button>
      </div>
    </>}
  </section>;
}
