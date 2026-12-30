// Blok "Voor en tegen" (regelversie 6, besluiten van de opdrachtgever 04-12-2026): per fractie ALLEEN de letterlijke en volledige stemaankondiging (bij een verdeelde stem twee), met spreker, een link naar
// de alinea in het verslag en een Nederlandse vertaling (de Franse tekst achter een klik). Geen kernzin, geen zin over het onderwerp, geen terugvalzin, geen eigen argumenten.
// Zonder gevonden aankondiging: spreker, verslaglink en een vaste melding. Een fractie die niet sprak: "Sprak niet in de stemverklaringen." De regel op het scherm is REGEL_TEKST (verklaringen.mjs).
import { voorTegen, datumNl, stemOpschrift } from "../../lib/dossiers/weergave.mjs";
import { REGEL_TEKST, GEEN_AANKONDIGING } from "../../lib/dossiers/verklaringen.mjs";
import Uit from "./Uit.js";

/** Hoofdschakelaar (regie 04-12-2026): uit tot de regisseur hem aanzet na keuring van de selectie en vertaling. */
export const VOOR_TEGEN_AAN = true;

/** Eén aankondiging: de Nederlandse vertaling met de Franse tekst achter een klik; zonder vertaling de Franse tekst zelf. */
function Aankondiging({ a, verslagLink }) {
  return a.vertalingNl ? <>
    <blockquote>“{a.vertalingNl}”</blockquote>
    {a.toelichtingNl && <p className="klein toelichting"><b>Toelichting:</b> {a.toelichtingNl}</p>}
    <p className="vertaling">Vertaald door Claude (AI); de Franse tekst is leidend.</p>
    <details className="frans"><summary><span className="knop2">Franse tekst</span></summary>
      <p lang="fr">« {a.tekstFr} »</p>
    </details>
    {verslagLink}
  </> : <>
    <blockquote lang="fr">« {a.tekstFr} »</blockquote>
    <p className="vertaling">Nederlandse vertaling volgt.</p>
    {verslagLink}
  </>;
}

export default function VoorTegen({ dossier, stemming, anker = false, melding = "" }) {
  if (!VOOR_TEGEN_AAN) return voorTegen(dossier, stemming) ? <p className="klein" id={anker ? "voor-tegen" : undefined}>De stemverklaringen van de fracties tonen we tijdelijk niet: de selectie en vertaling worden nog gekeurd.</p> : null;
  const vt = voorTegen(dossier, stemming);
  if (!vt) return null;
  const verslag = vt.verslag;
  const naam = (f) => f.naamVoluit ?? f.naam;
  return <div className="voortegen" id={anker ? "voor-tegen" : undefined}>
    <h3>Voor en tegen: wat de fracties aankondigden</h3>
    {melding && <p className="klein standmelding">{melding}</p>}
    {/* Staat de stemming al in de melding erboven (bijv. Mayotte: "Hieronder staan de stemverklaringen bij een eerdere stemming: ..."), dan niet nog eens als eigen regel. */}
    {!(melding && melding.includes(stemOpschrift(stemming, dossier))) && <p className="klein"><b>{stemOpschrift(stemming, dossier)}, {datumNl(stemming.datum)}.</b></p>}
    {vt.onderwerp && <p className="klein">De vraag bij deze stemming: {vt.onderwerp}.</p>}
    <p className="klein">Vlak voor de stemming legt elke fractie in de Nationale Assemblee uit hoe zij stemt. Hieronder staat per fractie alleen de volledige zin waarin de spreker aankondigt hoe de fractie stemt (bij een verdeelde stem twee zinnen), woordelijk uit het verslag en toegeschreven aan de spreker. De Nederlandse vertaling staat bovenaan; de Franse tekst is leidend en staat achter de knop Franse tekst. France Politique kiest geen argumenten, voegt niets toe en weegt niet.</p>
    <details className="regel klein" open><summary>Hoe zijn deze zinnen gekozen?</summary><ul>{REGEL_TEKST.map((r) => <li key={r}>{r}</li>)}</ul></details>
    <div className="pgroepen">{vt.groepen.map((g) => <details className="pgroep" key={g.richting} open>
      <summary><i className={"sw " + g.kleur} />{g.titel} <span className="teller">{g.fracties.length} {g.fracties.length === 1 ? "fractie" : "fracties"}</span></summary>
      {g.fracties.map((f) => {
        const url = f.verslagUrl ?? verslag?.url;
        const verslagLink = url ? <p className="klein"><Uit href={url}>Verslag van de zitting van {datumNl(verslag?.datum)}, alinea van de spreker</Uit> (compte rendu {verslag?.id})</p> : null;
        return <details className={"citaat fr-uitklap " + g.kleur + (f.geenLetterlijk || f.geenCitaat ? " zonderaank" : "")} key={f.afkorting}>
          <summary><span className="fkop"><b>{f.afkorting}</b> <span className="fnaam">{naam(f)}</span></span>
            <small>{f.spreker?.naam ? `${f.spreker.naam}, namens de fractie` : "namens de fractie"}</small>
            {f.tweede && !(f.geenLetterlijk || f.geenCitaat) && <small className="fverdeeld">Verdeelde stem</small>}
            {f.statusOfficieel && <small className="fstatus">Officiële status: {f.statusOfficieel}</small>}
            <span className="knop" aria-hidden="true" /></summary>
          {f.tegenspraak && <p className="klein geenletterlijk"><b>Let op:</b> {f.opmerkingNl || "wat de fractie aankondigde, komt niet overeen met hoe zij stemde."}</p>}
          {g.richting === "geen" && <p className="klein geenletterlijk">Deze fractie bracht bij deze stemming geen enkele stem uit.</p>}
          {f.geenLetterlijk || f.geenCitaat ? <>
            <p className="klein geenletterlijk">{GEEN_AANKONDIGING}</p>
            {verslagLink}
          </> : <>
            <Aankondiging a={f} verslagLink={verslagLink} />
            {f.tweede && <div className="tweede"><Aankondiging a={f.tweede} verslagLink={f.tweede.verslagUrl ? <p className="klein"><Uit href={f.tweede.verslagUrl}>Verslag van de zitting van {datumNl(verslag?.datum)}, alinea van de spreker</Uit> (compte rendu {verslag?.id})</p> : null} /></div>}
          </>}
        </details>;
      })}
    </details>)}</div>
    {vt.ontbreekt.length > 0 && <div className="klein"><p><b>Sprak niet in de stemverklaringen:</b></p><ul>{vt.ontbreekt.map((f) => <li key={f.afkorting}>{naam(f) ? `${naam(f)} (${f.afkorting})` : f.afkorting}</li>)}</ul></div>}
    <p className="bronregel">Bron: {verslag?.naam ?? "Nationale Assemblee (Assemblée nationale), compte rendu"}{verslag?.url ? <>, <Uit href={verslag.url}>{verslag.id}</Uit></> : null}. De fractie staat bij wat zij in de stemming feitelijk meestemde.{vt.behouden ? " Dit blok is de laatste gecontroleerde versie; de verslagen waren bij de laatste verversing niet bereikbaar." : ""}</p>
  </div>;
}
