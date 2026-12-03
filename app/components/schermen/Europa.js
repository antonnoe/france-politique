"use client";
// Frankrijk & Europa: officiële links en de Franse leden per Europese fractie.
import { euMembers, euGroups } from "../../../lib/knowledge.mjs";
import { Source } from "../Bron.js";
import Europarlement from "../Europarlement.js";

export default function Europa() {
  return <>
    <p>Europese fracties verenigen Europarlementariërs op basis van politieke verwantschap, niet nationaliteit. Fractielidmaatschap is geen algemene maatstaf voor steun aan de EU.</p>
    <Europarlement />
    <div className="cards">
      <article className="panel"><h2>Franse Europarlementariërs</h2><p>Bekijk de vertegenwoordigers, nationale partijen en Europese fracties in het officiële register.</p><Source href={euMembers}>Europees Parlement · Franse leden</Source></article>
      <article className="panel"><h2>Europese fracties</h2><Source href={euGroups}>Officiële uitleg en overzicht</Source></article>
      <article className="panel"><h2>Stemgedrag en besluitvorming</h2><p>Geen zelfbedachte EU-score; raadpleeg de geregistreerde gegevens.</p><Source href="https://data.europarl.europa.eu/">Europees Parlement · open data</Source></article>
    </div>
    <p className="status warn">Een geïntegreerd partijprofiel met stemgedrag is niet beschikbaar en wordt niet gesimuleerd.</p>
  </>;
}
