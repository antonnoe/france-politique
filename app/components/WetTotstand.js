// Statische uitleg "Zo komt een Franse wet tot stand" (zonder hooks: werkt in server- en clientcomponenten).
import { wetStappen, wetBegrippen, LEGIFRANCE_GRONDWET, CONSEIL_URL } from "../../lib/kennis/wettotstandkoming.mjs";

export default function WetTotstand({ kop = "Zo komt een Franse wet tot stand", id }) {
  return <section className="blok" id={id}>
    <h2>{kop}</h2>
    <p className="klein">Een staatsrechtelijke duiding van de procedure, zoals de Grondwet die beschrijft (artikelen 39 tot 46 en 61). Geen oordeel over een wet.</p>
    <ol className="stappen">{wetStappen.map((s) => <li key={s.titel} className="later"><span className="stip" aria-hidden="true" /><span><b>{s.titel}</b><small>{s.tekst}</small></span></li>)}</ol>
    <h3>Drie begrippen</h3>
    <dl className="begrippen">{wetBegrippen.map(([t, u]) => <div key={t}><dt>{t}</dt><dd>{u}</dd></div>)}</dl>
    <p className="bronregel">Bronnen: <a href={LEGIFRANCE_GRONDWET}>Grondwet van de Vijfde Republiek (Légifrance)</a> en <a href={CONSEIL_URL}>Grondwettelijke raad (Conseil constitutionnel)</a>.</p>
  </section>;
}
