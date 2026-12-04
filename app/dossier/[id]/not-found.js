// Geen dossier: er wordt nooit een dossier getoond waarvan het verband niet vaststaat (mock-up, scherm 4).
import { metBasis } from "../../../lib/pad.mjs";

export default function GeenDossier() {
  return <div className="fp"><div className="fpkop"><a className="brand" href={metBasis("/")}><span className="emblem">FP</span><span>France Politique<small>De Franse politiek begrijpen</small></span></a></div>
    <main className="fpmain"><section className="kortweg"><span className="eyebrow">Achtergrond bij het nieuws</span><h1>Dit wetsdossier is er (nog) niet</h1>
      <div className="geendossier"><b>Bij dit adres hoort (nog) geen wetsdossier.</b> We koppelen een dossier alleen als het verband vaststaat in de officiële gegevens. Een vermoed of verzonnen dossier tonen we niet.</div></section>
      <section className="blok"><h2>Wel beschikbaar</h2><p><a className="link" href={metBasis("/#instituties")}>Wie beslist? De instituties</a> · <a className="link" href={metBasis("/#abc")}>Politiek ABC</a></p></section></main></div>;
}
