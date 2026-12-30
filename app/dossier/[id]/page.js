// Dossierscherm: een wetgevingsdossier volgens de goedgekeurde mock-up (docs/mockup-v1.html, scherm 2).
// Alle gegevens komen uit de gevalideerde opslag (T1); er wordt hier niets zelf bedacht. Server-component: werkt zonder JavaScript.
import { notFound } from "next/navigation";
import { leesDossier } from "../../../lib/dossiers/lezen.mjs";
import { DOSSIER_CATALOGUS } from "../../../lib/dossiers/catalogus.mjs";
import { uitkomstVoor, eersteDeelVerworpen, kamerNl, kamerFr, ledenWoord, stemOpschrift, senaatNoot, hoofdStemmingen, stemmingRegels, fractieRijen, fractieTekst, meerderheidTekst, nietGestemd, via493, art493Tekst, art493Deel, senaatHoofd, stappenlijn, drieRegels, voorTegen, keuzeVoorTegen, stemKop, uitkomstBovenaan, fractieLegenda, standMelding, onbekendLijst, bronnenLijst, datumNl } from "../../../lib/dossiers/weergave.mjs";
import { valideerTerugknop, leesTerugId } from "../../../lib/context/terugknop.mjs";
import { TerugBalk, GrootTerug } from "../../components/TerugBalk.js";
import StemmingenLijst from "../../components/StemmingenLijst.js";
import VoorTegen from "../../components/VoorTegen.js";
import Uit from "../../components/Uit.js";
import { BRONSTOP_AAN, BRONSTOP_MELDING } from "../../../lib/gedeeld/bronstop.mjs";
import { metBasis, publiekeUrl } from "../../../lib/pad.mjs";
import { isNieuwsId } from "../../../lib/validatie/nieuws.mjs";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const cat = DOSSIER_CATALOGUS.find(d => d.id === id);
  return { title: cat ? `${cat.titelNl} | France Politique` : "Dossier | France Politique", alternates: { canonical: publiekeUrl(`/dossier/${id}`) } };
}

const STIP = { klaar: "✓", mis: "×", nu: "●", onzeker: "?", later: "" };
const INSTELLINGEN = [
  ["assemblee", "Nationale Assemblee", "Assemblée nationale", "Rechtstreeks gekozen. Stemt over wetten en kan, als de kamers het oneens blijven, het laatste woord krijgen (artikel 45 Grondwet)."],
  ["senat", "Senaat", "Sénat", "Indirect gekozen. Beide kamers moeten dezelfde tekst aannemen."],
  ["premier", "Regering", "Gouvernement", "Kan wetsontwerpen indienen en kan de Nationale Assemblee het laatste woord laten geven."],
  ["conseil", "Grondwettelijke raad", "Conseil constitutionnel", "Toetst de wet aan de grondwet, als hij wordt ingeschakeld."]
];

function Baan({ v = 0, o = 0, t = 0, n = 0, breedte = 100 }) {
  const seg = (k, w, tekst) => w > 0 ? <span className={"seg " + k} style={{ flex: w }} title={`${w} ${tekst}`} /> : null;
  return <span className="baan" style={{ width: breedte + "%" }} role="img" aria-label={[v && `${v} voor`, o && `${o} onthouden`, t && `${t} tegen`, n && `${n} niet gestemd`].filter(Boolean).join(", ")}>
    {seg("v", v, "voor")}{seg("o", o, "onthouden")}{seg("t", t, "tegen")}{seg("n", n, "niet gestemd")}
  </span>;
}

function Stemming({ s, dossier, noot = null, abc493 = "", ondergeschikt = false }) {
  const t = s.totaal, rijen = fractieRijen(s), ng = nietGestemd(s), legenda = fractieLegenda(s);
  const tegen493 = abc493 ? art493Deel(dossier) : "";
  const uitk = uitkomstVoor(s), deelUitleg = eersteDeelVerworpen(dossier, s);
  const uitslag = uitk ? uitk.nl[0].toUpperCase() + uitk.nl.slice(1) : null;
  const goed = !!uitk?.goed;
  return <div className="totaal">
    {ondergeschikt ? <><h3 className="stemkop">{stemKop(s, dossier)}</h3><p className="klein">{kamerNl(s.kamer)}, {datumNl(s.datum)}.</p></> : <p className="klein">{stemOpschrift(s, dossier)}, {datumNl(s.datum)}.</p>}
    {uitslag ? <div className="uitslag"><span className="vink">{goed ? "✓" : "×"}</span> {ondergeschikt ? "Uitslag van deze stemming: " + uitslag[0].toLowerCase() + uitslag.slice(1) : uitslag}{uitk.afgeleid && <small className="klein"> (afgeleid uit de telling)</small>}</div> : <div className="uitslag">Uitkomst niet vermeld in de bron</div>}
    {uitk?.afgeleid && <p className="klein">{uitk.uitleg}</p>}
    {deelUitleg && <p className="klein">{deelUitleg.tekst} <Uit href={deelUitleg.bron}>Bron: Assemblée nationale</Uit></p>}
    <div className="totbalk"><Baan v={t.voor} o={t.onthouding} t={t.tegen} n={ng?.aantal ?? 0} /></div>
    <div className="totcijfers"><span><i className="sw v" /><b>{t.voor}</b> voor</span><span><i className="sw o" /><b>{t.onthouding}</b> onthouden</span><span><i className="sw t" /><b>{t.tegen}</b> tegen</span>{ng && <span><i className="sw n" /><b>{ng.aantal}</b> niet gestemd</span>}</div>
    <p className="klein">{meerderheidTekst(s)}</p>
    {ng && <p className="klein"><b>Niet gestemd: {ng.aantal} {ng.aantal === 1 ? "lid" : "leden"}</b>{ng.ledenTotaal ? ` van ${ng.ledenTotaal}` : ""}.{ng.hele.length > 0 ? ` Een hele fractie bracht geen stem uit: ${ng.hele.map((x) => `${x.afkorting} (${x.leden} leden)`).join(", ")}.` : ""}{ng.perFractie.length > 0 ? ` Overige fracties: ${ng.perFractie.map((x) => `${x.afkorting} ${x.aantal}`).join(", ")}.` : ""} Wie niet stemde, telt niet mee voor de meerderheid. {ng.uitleg}</p>}
    {tegen493 && <p className="art493"><b>Let op:</b> {tegen493} <a href={abc493}>Uitleg bij artikel 49.3</a></p>}
    {rijen.length > 0 ? <>
      <h3>Per fractie</h3>
      <p className="klein">Gesorteerd op het aantal deelnemende leden, groot naar klein. De lengte van de balk is het aantal leden dat meestemde.</p>
      <div>{rijen.map(r => <div className="frij" key={r.afkorting + r.naam}>
        <div className="flabel"><b>{r.afkorting}</b><small>{r.naam}</small></div>
        <div className="fbar"><Baan v={r.voor} o={r.onthouding} t={r.tegen} n={r.nietStemmend} breedte={r.breedte} /><span className="fwaarde">{fractieTekst(r)}</span></div>
      </div>)}</div>
      <details className="tabel"><summary>Toon als tabel</summary>
        <table><thead><tr><th>Fractie</th><th>Voor</th><th>Tegen</th><th>Onthouden</th><th>Niet gestemd (leden)</th></tr></thead>
          <tbody>{rijen.map(r => <tr key={r.afkorting + r.naam}><td>{r.afkorting}</td><td>{r.voor}</td><td>{r.tegen}</td><td>{r.onthouding}</td><td>{r.nietStemmend}</td></tr>)}</tbody></table></details>
      {legenda.length > 0 && <details className="tabel legenda"><summary>Wie zijn deze fracties?</summary>
        <ul>{legenda.map((l) => <li key={l.afkorting + l.naam}><b>{l.afkorting}</b> {l.naam}{l.leden != null ? <span>, {l.leden} leden</span> : null}{l.status ? <span>. Officiële status: {l.status}</span> : null}</li>)}</ul>
        <p className="klein">Geordend op de grootte van de fractie bij deze stemming, niet op politieke richting.</p></details>}
    </> : <p className="senaat">{kamerNl(s.kamer) === "Senaat" ? "Hoe de senatoren per fractie stemden, staat niet in de open gegevens van de Senaat. Dat tonen we dus niet." : "De verdeling per fractie is voor deze stemming niet beschikbaar of niet gecontroleerd. Dat tonen we dus niet."}</p>}
    <p className="bronregel">Bron: {kamerNl(s.kamer)} ({kamerFr(s.kamer)}), open data{s.bron?.naam && !/open data|Assemblée|Sénat/.test(s.bron.naam) ? `, ${s.bron.naam}` : ""}{s.bron?.url ? <>, <Uit href={s.bron.url}>stemming {s.id}</Uit></> : null}.{s.fractieOpStemdatum?.status === "bevestigd" ? " Fractie op de stemdatum gecontroleerd: telling klopt per fractie." : ""}</p>
    {noot && <div className="senaat"><b>En de Senaat?</b> {noot}</div>}
  </div>;
}

export default async function DossierPagina({ params, searchParams }) {
  const { id } = await params;
  const r = leesDossier(id);
  if (r.fout) notFound();
  const d = r.dossier;
  const cat = DOSSIER_CATALOGUS.find(c => c.id === id);
  const sp = await searchParams;
  let terug = { geldig: false };
  try { terug = await valideerTerugknop(leesTerugId(sp)); } catch { /* nieuws onbereikbaar: dan geen terugknop, de uitleg blijft werken */ }
  const berichtId = terug.geldig ? terug.id : (isNieuwsId(leesTerugId(sp)) ? leesTerugId(sp) : "");
  const kort = drieRegels(d, cat?.wat, cat?.thema);
  const noot = senaatNoot(d);
  const stappen = stappenlijn(d);
  const hoofd = hoofdStemmingen(d);
  const sn = senaatHoofd(d);
  const regels = stemmingRegels(d);
  const uitk = hoofd.length ? uitkomstBovenaan(d, hoofd[0]) : null;
  const melding = standMelding(d);
  const vtKeuze = keuzeVoorTegen(d);
  const soortKop = [d.soortNl ? d.soortNl[0].toUpperCase() + d.soortNl.slice(1) : "", /^\d{4}$/.test(String(d.jaar ?? "")) ? d.jaar : ""].filter(Boolean).join(" · ");
  const onbekend = onbekendLijst(d);
  const bronnen = bronnenLijst(d);
  const controleDatum = datumNl(d.controle?.laatsteGeslaagdeControle);
  // Het bericht-id gaat overal mee, zodat de terugbalk blijft (ook als het nieuws even onbereikbaar is).
  const eigen = (pad) => { const [voor, anker] = pad.split("#"); return metBasis(voor) + (berichtId ? (voor.includes("?") ? "&" : "?") + "bericht=" + encodeURIComponent(berichtId) : "") + (anker ? "#" + anker : ""); };

  return <div className="fp">
    <TerugBalk terug={terug} />
    <div className="fpkop"><a className="brand" href={eigen("/")}><span className="emblem">FP</span><span>France Politique<small>De Franse politiek begrijpen</small></span></a></div>
    <main className="fpmain"><div className="fpraster"><div className="hoofdkolom">
      <section className="kortweg">
        <span className="eyebrow">{soortKop ? `Wetsdossier · ${soortKop}` : "Wetsdossier"}</span>
        <h1>{d.titelNl}</h1>
        {d.titelFr && <p className="frtitel" lang="fr">{d.titelFr}</p>}
        <dl>
          <div><dt>Wat</dt><dd>{kort.wat}</dd></div>
          <div><dt>Van wie</dt><dd>{kort.vanWie}</dd></div>
          <div><dt>Stand</dt><dd>{kort.stand}{kort.via493 && <span className="art493-regel"> {art493Tekst(d)} <a href={eigen(`/?dossier=${id}#abc/artikel-49-3`)}>Uitleg bij artikel 49.3</a></span>}</dd></div>
        </dl>
        {BRONSTOP_AAN && <p className="standmelding"><b>Let op.</b> {BRONSTOP_MELDING} De gegevens hieronder zijn van vóór 30 december 2026 en worden nu niet ververst.</p>}
        {melding && <p className="standmelding"><b>Over de stand van dit dossier.</b> {melding.tekst}</p>}
        <div className="sprong" role="navigation" aria-label="Op deze pagina">
          <a href="#procedure">Procedure</a><a href="#stemming">Stemming</a><a href="#wie">Wie beslist</a><a href="#onbekend">Wat we (nog) niet weten</a><a href="#bronnen">Bronnen</a>
        </div>
      </section>

      <section className="blok" id="procedure">
        <h2>Waar staat het nu?</h2>
        {stappen.length ? <ol className="stappen">{stappen.map((s, i) => <li key={i} className={s.soort}>
          <span className="stip" aria-hidden="true">{STIP[s.soort]}</span><span><b>{s.titel}</b><small>{s.sub}</small></span>
        </li>)}</ol> : <p>Er zijn nog geen procedurestappen vastgelegd in de bron.</p>}
        <h3 className="woordkop">Woorden die je hier tegenkomt</h3>
        <dl className="begrippen woorden"><div><dt>Lezing</dt><dd>Een ronde waarin een kamer de tekst behandelt en erover stemt.</dd></div>
          <div><dt>Paritaire commissie (commission mixte paritaire)</dt><dd>Een gezamenlijke commissie van Assemblée en Senaat die een compromis zoekt als de kamers verschillende teksten hebben aangenomen.</dd></div>
          <div><dt>Fractie</dt><dd>De parlementaire groep waarin leden samen optreden. Een fractie is niet hetzelfde als een partij.</dd></div>
          <div><dt>Afkondiging</dt><dd>De ondertekening door de president waarmee een aangenomen wet kracht krijgt; daarna volgt de publicatie in het Journal officiel. <a href={eigen(`/?dossier=${id}#abc/wet-totstandkoming`)}>Meer in het ABC</a></dd></div></dl>
        <details className="meer"><summary>Waarom deze stappen?</summary>
          <p>Een wet moet in dezelfde tekst door beide kamers worden aangenomen. Zijn de kamers het niet eens, dan zoekt een gezamenlijke commissie van beide kamers een compromis. Lukt dat niet, dan volgt een nieuwe lezing en kan de regering de Nationale Assemblee het laatste woord geven (artikel 45 van de Grondwet). Een aangenomen wet kan nog worden getoetst door de Grondwettelijke raad (Conseil constitutionnel) en wordt daarna afgekondigd door de president. De grijze stappen zijn mogelijke vervolgstappen, geen voorspelling.</p>
          {d.amendementen?.assembleeNationale && !d.amendementen.assembleeNationale.onbekend && <p>In de Nationale Assemblee werden {d.amendementen.assembleeNationale.totaal.toLocaleString("nl-NL")} amendementen ingediend{(() => { const a = d.amendementen.assembleeNationale.perStatus.find(x => x.fr === "Adopté"); return a ? `, waarvan er ${a.aantal} werden aangenomen` : ""; })()} (stand open data {datumNl(d.procedureStand?.bronversie)}).</p>}
        </details>
        <p className="bronregel">Bron: <Uit href={d.titelBron?.url}>Nationale Assemblee (Assemblée nationale), dossierpagina</Uit> en open data dossiers législatifs; stand {datumNl(d.procedureStand?.bronversie)}.</p>
      </section>

      <section className="blok" id="stemming">
        {hoofd.length ? <>
          <h2>{hoofd.length === 1 ? `Hoe stemde de ${kamerNl(hoofd[0].kamer)}?` : "Hoe is er gestemd?"}</h2>
          {uitk && <div className="uitkomst"><span className="eyebrow">Uitkomst</span><p className="uitkomstkop">{uitk.kop}</p><p className="klein">{uitk.uitleg}</p></div>}
          <Stemming s={hoofd[0]} dossier={d} noot={noot} abc493={eigen(`/?dossier=${id}#abc/artikel-49-3`)} ondergeschikt={!!uitk} />
          {vtKeuze.stemming && <VoorTegen dossier={d} stemming={vtKeuze.stemming} melding={vtKeuze.melding} anker />}
          {sn && !sn.alBijHoofd && <details className="meer stemextra" open><summary>{kamerNl(sn.stemming.kamer)} ({kamerFr(sn.stemming.kamer)}), {datumNl(sn.stemming.datum)}: {sn.stemming.uitkomstNl ?? "stemming over het eerste deel"}</summary>{sn.reden && <p className="klein">{sn.reden}</p>}<Stemming s={sn.stemming} dossier={d} /></details>}
          {hoofd.slice(1).map(s => <details className="meer stemextra" key={s.id}><summary>{kamerNl(s.kamer)} ({kamerFr(s.kamer)}), {datumNl(s.datum)}: {s.uitkomstNl ?? "uitkomst niet vermeld"}</summary><Stemming s={s} dossier={d} /></details>)}
          {d.stemmingen.aantal > hoofd.length && <details className="meer"><summary>Alle {d.stemmingen.aantal} stemmingen over dit dossier (ook amendementen en moties)</summary>
            <p className="klein">Doorzoekbaar. Dit zijn de stemmingen in de officiële bronnen, met de Franse titel.</p><StemmingenLijst regels={regels} /></details>}
        </> : <>
          <h2>Hoe is er gestemd?</h2>
          <p>{d.stemmingen?.aantal > 0 ? "Er is geen stemming over het hele dossier in de bron." : "Er zijn in de bron nog geen stemmingen over dit dossier."}</p>
          {noot && <div className="senaat"><b>En de Senaat?</b> {noot}</div>}
          {d.stemmingen?.aantal > 0 && <details className="meer"><summary>Alle {d.stemmingen.aantal} stemmingen</summary><StemmingenLijst regels={regels} /></details>}
        </>}
      </section>

      <section className="blok bronnen" id="bronnen"><details><summary><h2>Bronnen en controle</h2></summary>
        <ol>{bronnen.map(b => <li key={b.url}><Uit href={b.url}>{b.titel}</Uit><small>{b.url.replace(/^https?:\/\//, "")}</small></li>)}</ol>
        <p className="klein">Gegevens automatisch opgehaald{controleDatum ? ` en gecontroleerd op ${controleDatum}` : ""}. Fout gezien? Meld het, dan kijken we het na.</p>
      </details></section>

    </div><aside className="zijkolom">
      <section className="blok" id="wie">
        <h2>Wie beslist?</h2>
        <div className="insts">{INSTELLINGEN.map(([k, nlNaam, frNaam, tekst]) => <a className="inst" key={k} href={eigen(`/?dossier=${id}#instituties/${k}`)}><b>{nlNaam}</b><small lang="fr">{frNaam}</small><span>{tekst}</span></a>)}</div>
        <p className="klein">Tik op een instelling voor de uitleg onder “Wie beslist?”.</p>
      </section>

      <section className="blok onbekend" id="onbekend">
        <h2>Wat we (nog) niet weten</h2>
        {onbekend.length ? <ul>{onbekend.map((t, i) => <li key={i}>{t}</li>)}</ul> : <p>Over dit dossier ontbreekt in de bronnen geen gegeven dat we hier moeten melden.</p>}
        <p className="klein">We vatten de wettekst zelf niet samen. De officiële tekst staat bij de bronnen.</p>
      </section>

    </aside></div>
      <GrootTerug terug={terug} />
      <p className="neutraal">France Politique · een staatsrechtelijke duiding, nooit een politieke mening · geen stemadvies</p>
    </main>
  </div>;
}
