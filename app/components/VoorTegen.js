// Blok "Voor en tegen": per fractie de stemaankondiging en de kernzin van de spreker, letterlijk, met de Franse tekst en een link
// naar het verslag. Geen samenvatting, geen eigen argumenten. Zonder vertaling staat er "vertaling volgt".
import { voorTegen, datumNl } from "../../lib/dossiers/weergave.mjs";

export default function VoorTegen({ dossier, stemming, anker = false }) {
  const vt = voorTegen(dossier, stemming);
  if (!vt) return null;
  const verslag = vt.verslag;
  return <div className="voortegen" id={anker ? "voor-tegen" : undefined}>
    <h3>Argumenten voor en tegen, in de woorden van de fracties</h3>
    <p className="klein">Vlak voor de eindstemming legt elke fractie in de Nationale Assemblee uit hoe en waarom zij stemt. Hieronder staan die stemverklaringen, letterlijk en toegeschreven, in het Frans. France Politique voegt geen eigen argumenten toe en weegt niet.</p>
    <div className="pgroepen">{vt.groepen.map((g) => <details className="pgroep" key={g.richting} open={g.richting !== "onthouding" ? true : undefined}>
      <summary><i className={"sw " + g.kleur} />{g.titel} <span className="teller">{g.fracties.length} {g.fracties.length === 1 ? "fractie" : "fracties"}</span></summary>
      {g.fracties.map((f) => <details className={"citaat fr-uitklap " + g.kleur} key={f.afkorting}>
        <summary><b>{f.afkorting}</b> <span className="fnaam">{f.naam}</span><small>{f.spreker.naam}, namens de fractie</small></summary>
        <blockquote lang="fr">« {f.tekstFr} »</blockquote>
        <p className="vertaling">{f.vertalingNl ? f.vertalingNl : "Nederlandse vertaling volgt."}</p>
        {verslag?.url && <p className="klein"><a href={verslag.url}>Verslag van de zitting van {datumNl(verslag.datum)}</a> (compte rendu {verslag.id})</p>}
      </details>)}
    </details>)}</div>
    {vt.ontbreekt.length > 0 && <p className="klein">Geen stemverklaring gevonden in het verslag: {vt.ontbreekt.map((f) => f.afkorting).join(", ")}.</p>}
    <p className="bronregel">Bron: {verslag?.naam ?? "Nationale Assemblee (Assemblée nationale), compte rendu"}{verslag?.url ? <>, <a href={verslag.url}>{verslag.id}</a></> : null}. De fractie staat bij wat zij in de stemming feitelijk meestemde; de zinnen zijn letterlijk uit het verslag gehaald met een vaste regel (de laatste zin waarin de fractie haar stem aankondigt, plus de zin die daar direct aan voorafgaat), zonder samenvatting.{vt.behouden ? " Dit blok is de laatste gecontroleerde versie; de verslagen waren bij de laatste verversing niet bereikbaar." : ""}</p>
  </div>;
}
