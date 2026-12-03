"use client";
// Franse leden van het Europees Parlement per Europese fractie (open data API).
import { useData } from "./gegevens.js";
import { Source, Status } from "./Bron.js";

export default function Europarlement() {
  const [data, retry] = useData("europarl", true);
  const toon = (data?.status === "live" || data?.status === "snapshot") && data.rows?.length > 0;
  return <section>
    <h2>Franse Europarlementariërs per Europese fractie</h2>
    <Status data={data} retry={retry} />
    {toon && <>
      <div className="metrics">{data.groups.map(g => <div key={g.name}><b>{g.count}</b><span>{g.name}</span></div>)}</div>
      <details className="panel"><summary>Alle {data.rows.length} leden</summary><ul>{data.rows.map(r => <li key={r.id}>{r.name} · {r.group}</li>)}</ul></details>
      <p className="small"><Source href="https://data.europarl.europa.eu/">Europees Parlement · open data</Source> · de afkortingen zijn die van het Europees Parlement zelf.</p>
    </>}
  </section>;
}
