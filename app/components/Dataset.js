"use client";
// Externe dataset van Swipe Your President, in de oorspronkelijke Franse taal.
import { useEffect, useState } from "react";
import { useData } from "./gegevens.js";
import { Source, Status } from "./Bron.js";
import { normal, url, date } from "./hulp.js";

export default function Dataset({ kind, channel }) {
  const [data, retry] = useData(kind, true, channel);
  const [q, Q] = useState("");
  const [page, P] = useState(0);
  const [theme, T] = useState("");
  useEffect(() => { Q(""); P(0); T(""); }, [kind]);
  const themeKey = data?.columns?.find(k => /^(theme|thematique|thème)$/i.test(k));
  const themes = themeKey ? [...new Set(data.rows.map(r => r[themeKey]).filter(Boolean))].sort() : [];
  const results = (data?.rows || []).filter(r => (!theme || r[themeKey] === theme) && normal(Object.values(r).join(" ")).includes(normal(q)));
  const heeftRijen = data?.columns?.length > 0;
  return <section>
    <Status data={data} retry={retry} />
    {heeftRijen && <p className="status warn" role="note"><b>Externe bron, niet door de overheid gecontroleerd.</b></p>}
    {data?.source && heeftRijen && <p className="small">
      Bron: <Source href={data.source}>Swipe Your President · dataset op data.gouv.fr</Source>
      {data.updated && <> · bronversie {date(data.updated)}</>}
      {data.licence && <> · {data.licence}</>}
      {" "}· gecontroleerd {date(data.checked)}
    </p>}
    {heeftRijen && <>
      <p>De oorspronkelijke Franse gegevens worden hieronder getoond, zonder automatische vertaling of beoordeling. Bronclaims zijn niet afzonderlijk door France Politique geverifieerd.</p>
      <div className="filter">
        <label>Zoek in de brongegevens<input value={q} onChange={e => { Q(e.target.value); P(0); }} placeholder="Naam, partij, onderwerp…" /></label>
        {themes.length > 0 && <label>Thema<select value={theme} onChange={e => { T(e.target.value); P(0); }}><option value="">Alle thema's</option>{themes.map(t => <option key={t}>{t}</option>)}</select></label>}
      </div>
      <p className="small">{results.length} van {data.rows.length} bronrecords</p>
      <div className="cards">{results.slice(page * 12, page * 12 + 12).map((r, i) => {
        const title = Object.entries(r).find(([k, v]) => /^(nom|candidat|nom_candidat|nom_complet|name|personne)$/i.test(k) && v)?.[1];
        return <details className="panel" key={page * 12 + i}>
          <summary>{title || Object.values(r).find(Boolean) || "Bronrecord"}</summary>
          <dl>{Object.entries(r).filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k.replaceAll("_", " ")}</dt><dd>{url(v) ? <Source href={url(v)}>Oorspronkelijke link</Source> : v}</dd></div>)}</dl>
        </details>;
      })}</div>
      <div className="pagination">
        <button disabled={page === 0} onClick={() => P(p => p - 1)}>Vorige</button>
        <span>Pagina {page + 1} van {Math.max(1, Math.ceil(results.length / 12))}</span>
        <button disabled={(page + 1) * 12 >= results.length} onClick={() => P(p => p + 1)}>Volgende</button>
      </div>
    </>}
  </section>;
}
