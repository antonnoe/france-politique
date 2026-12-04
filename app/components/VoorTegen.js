// Blok "Voor en tegen": per fractie de stemaankondiging en, als er een geschikte zin is, één zin uit hetzelfde betoog (regelversie 4), letterlijk,
// met de Franse tekst en een link naar het verslag. Geen samenvatting, geen eigen argumenten. De regel op het scherm is REGEL_TEKST (verklaringen.mjs).
// Zonder vertaling staat er "vertaling volgt".
import { voorTegen, datumNl, stemOpschrift } from "../../lib/dossiers/weergave.mjs";
import { REGEL_TEKST } from "../../lib/dossiers/verklaringen.mjs";

/** Hoofdschakelaar (regie 04-12-2026): uit tot een nieuwe keuring de selectie en vertaling goedkeurt (zie REGIE.md, bevindingen Z1, Z2, M1-M3). */
export const VOOR_TEGEN_AAN = false;

export default function VoorTegen({ dossier, stemming, anker = false, melding = "" }) {
  if (!VOOR_TEGEN_AAN) return voorTegen(dossier, stemming) ? <p className="klein" id={anker ? "voor-tegen" : undefined}>De stemverklaringen van de fracties tonen we tijdelijk niet: de selectie en vertaling worden nog gekeurd.</p> : null;
  const vt = voorTegen(dossier, stemming);
  if (!vt) return null;
  const verslag = vt.verslag;
  return <div className="voortegen" id={anker ? "voor-tegen" : undefined}>
    <h3>Argumenten voor en tegen, in de woorden van de fracties</h3>
    {melding && <p className="klein standmelding">{melding}</p>}
    <p className="klein"><b>{stemOpschrift(stemming, dossier)}, {datumNl(stemming.datum)}.</b>{vt.onderwerp ? ` De vraag bij deze stemming: ${vt.onderwerp}.` : ""}</p>
    <p className="klein">Vlak voor de stemming legt elke fractie in de Nationale Assemblee uit hoe en waarom zij stemt. Hieronder staan die stemverklaringen, toegeschreven aan de spreker. Waar een Nederlandse vertaling beschikbaar is, staat die bovenaan; de Franse tekst is leidend en staat achter de knop Franse tekst, met een link naar het verslag. France Politique voegt geen eigen argumenten toe en weegt niet.</p>
    <details className="regel klein" open><summary>Hoe zijn deze zinnen gekozen?</summary><ul>{REGEL_TEKST.map((r) => <li key={r}>{r}</li>)}</ul></details>
    <div className="pgroepen">{vt.groepen.map((g) => <details className="pgroep" key={g.richting} open>
      <summary><i className={"sw " + g.kleur} />{g.titel} <span className="teller">{g.fracties.length} {g.fracties.length === 1 ? "fractie" : "fracties"}</span></summary>
      {g.fracties.map((f) => <details className={"citaat fr-uitklap " + g.kleur} key={f.afkorting}>
        <summary><span className="fkop"><b>{f.afkorting}</b> <span className="fnaam">{f.naamVoluit ?? f.naam}</span></span>
          <small>{f.spreker?.naam ? `${f.spreker.naam}, namens de fractie` : "namens de fractie"}</small>
          {f.statusOfficieel && <small className="fstatus">Officiële status: {f.statusOfficieel}</small>}
          <span className="knop" aria-hidden="true" /></summary>
        {f.onderwerpNl && <p className="klein waarover"><b>Waar ging het over?</b> {f.onderwerpNl}</p>}
        {f.geenArgument && <p className="klein geenletterlijk"><b>Geen argument in één zin te citeren.</b> Alleen de stemaankondiging staat hier; een zin uit het betoog zou volgens de vaste regel iemand aanspreken of beschuldigen, of gaat niet over het onderwerp.</p>}
        {f.geenLetterlijk && <p className="klein geenletterlijk"><b>Geen letterlijke stemaankondiging.</b> {f.opmerkingNl ? f.opmerkingNl.replace(/^Geen letterlijke stemaankondiging in het verslag;?\s*/i, "").replace(/^./, (c) => c.toUpperCase()) : f.citaatSoort === "onderwerp-zin" ? "Dit is de zin uit het betoog die het meest over het onderwerp gaat." : f.citaatSoort === "eerste-zin" ? "Dit is de eerste volledige zin van het betoog." : "De fractie kondigde haar stem niet in zo veel woorden aan. Dit is een zin uit haar betoog, geen samenvatting."}</p>}
        {f.tegenspraak && <p className="klein geenletterlijk"><b>Let op:</b> {f.opmerkingNl || "wat de fractie aankondigde, komt niet overeen met hoe zij stemde."}</p>}
        {g.richting === "geen" && <p className="klein geenletterlijk">Deze fractie bracht bij deze stemming geen enkele stem uit.</p>}
        {f.geenCitaat ? ((f.verslagUrl ?? verslag?.url) ? <p className="klein"><a href={f.verslagUrl ?? verslag.url}>Verslag van de zitting van {datumNl(verslag?.datum)}</a> (compte rendu {verslag?.id})</p> : null) : f.vertalingNl ? <>
          <blockquote>“{f.vertalingNl}”</blockquote>
          {f.toelichtingNl && <p className="klein toelichting"><b>Toelichting:</b> {f.toelichtingNl}</p>}
          <p className="vertaling">Vertaald door Claude (AI); de Franse tekst is leidend.</p>
          <details className="frans"><summary><span className="knop2">Franse tekst</span></summary>
            <p lang="fr">« {f.tekstFr} »</p>
            {(f.verslagUrl ?? verslag?.url) && <p className="klein"><a href={f.verslagUrl ?? verslag.url}>Verslag van de zitting van {datumNl(verslag?.datum)}</a> (compte rendu {verslag?.id})</p>}
          </details>
        </> : <>
          <blockquote lang="fr">« {f.tekstFr} »</blockquote>
          <p className="vertaling">Nederlandse vertaling volgt.</p>
          {(f.verslagUrl ?? verslag?.url) && <p className="klein"><a href={f.verslagUrl ?? verslag.url}>Verslag van de zitting van {datumNl(verslag?.datum)}</a> (compte rendu {verslag?.id})</p>}
        </>}
      </details>)}
    </details>)}</div>
    {vt.ontbreekt.length > 0 && <p className="klein">Geen stemverklaring gevonden in het verslag: {vt.ontbreekt.map((f) => f.naamVoluit ?? f.naam ? `${f.naamVoluit ?? f.naam} (${f.afkorting})` : f.afkorting).join(", ")}.</p>}
    <p className="bronregel">Bron: {verslag?.naam ?? "Nationale Assemblee (Assemblée nationale), compte rendu"}{verslag?.url ? <>, <a href={verslag.url}>{verslag.id}</a></> : null}. De fractie staat bij wat zij in de stemming feitelijk meestemde.{vt.behouden ? " Dit blok is de laatste gecontroleerde versie; de verslagen waren bij de laatste verversing niet bereikbaar." : ""}</p>
  </div>;
}
