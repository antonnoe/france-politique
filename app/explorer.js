"use client";
// Hoofdscherm: navigatie, gedeelde toestand en de keuze van het scherm.
import { useEffect, useState } from "react";
import { useData } from "./components/gegevens.js";
import Terugknop from "./components/Terugknop.js";
import Start from "./components/schermen/Start.js";
import Landschap from "./components/schermen/Landschap.js";
import Instituties from "./components/schermen/Instituties.js";
import Politici from "./components/schermen/Politici.js";
import Europa from "./components/schermen/Europa.js";
import Verkiezingen from "./components/schermen/Verkiezingen.js";
import Nieuws from "./components/schermen/Nieuws.js";
import Abc from "./components/schermen/Abc.js";
import Bronnen from "./components/schermen/Bronnen.js";
import Achtergrond from "./components/Achtergrond.js";
import { institutions, glossary } from "../lib/knowledge.mjs";
import { metBasis } from "../lib/pad.mjs";
import { BRONSTOP_AAN, BRONSTOP_MELDING } from "../lib/gedeeld/bronstop.mjs";

// [sleutel, titel, ondertitel]
const tabs = [
  ["home", "Start", "Ontdek de Franse politiek"],
  ["landschap", "Politiek landschap", "Fracties en zetels"],
  ["instituties", "Wie beslist?", "President, regering en parlement"],
  ["politici", "Wie is wie?", "Afgevaardigden en kandidaten"],
  ["eu", "Frankrijk & Europa", "Europese politieke families"],
  ["verkiezingen", "Présidentielle 2027", "Kandidaten en programma's"],
  ["nieuws", "Politiek vandaag", "Nieuws en achtergrond"],
  ["abc", "Politiek ABC", "Franse begrippen uitgelegd"],
  ["bronnen", "Bronnen", "Controle en actualiteit"]
];
const labels = Object.fromEntries(tabs.map(([id, title]) => [id, title]));

export default function Explorer({ dossiers = [] }) {
  const [tab, T] = useState("home"), [query, Q] = useState(""), [focus, F] = useState(""), [channel, C] = useState(""), [embed, E] = useState(false), [selected, S] = useState(""), [terug, Terug] = useState(""), [vanDossier, VanDossier] = useState("");

  // Lees het scherm uit de url (#scherm/onderdeel), de embedvariant en het kanaal.
  useEffect(() => {
    const read = () => { const [t, f] = location.hash.slice(1).split("/"); T(labels[t] ? t : "home"); F(f || ""); Q(""); };
    read();
    window.addEventListener("hashchange", read);
    const p = new URLSearchParams(location.search);
    E(p.get("embed") === "1");
    const c = p.get("channel");
    if (["infofrankrijk", "infopoche"].includes(c)) C(c);
    // Alleen een id wordt overgenomen; de server bevestigt of het een nieuwsbericht is.
    Terug(p.get("bericht") || p.get("terug") || "");
    // Alleen een id uit onze eigen catalogus wordt overgenomen (nooit vrije invoer).
    VanDossier(p.get("dossier") || "");
    return () => window.removeEventListener("hashchange", read);
  }, []);
  useEffect(() => { if (focus) document.getElementById(focus)?.scrollIntoView({ block: "start" }); }, [tab, focus]);

  const [seats, refreshSeats] = useData("assembly", tab === "landschap" || tab === "politici");
  const [news, refreshNews] = useData("news", tab === "home" || tab === "nieuws" || tab === "landschap", channel);

  // Bij een bericht dat alleen een instelling of begrip als bestemming heeft: het scherm "Achtergrond bij het nieuws".
  const achtergrond = terug && (tab === "instituties" || tab === "abc") && [...institutions, ...glossary].some(x => x.id === focus);
  const herkomst = dossiers.find(d => d.id === vanDossier) || null;
  const dossierHref = (id) => metBasis("/dossier/" + id) + (terug ? "?bericht=" + encodeURIComponent(terug) : "");

  return <><Terugknop id={terug} dossier={herkomst} /><main className={embed ? "shell embed" : "shell"}>
    <header>
      <a href="#home" className="brand"><span className="emblem">FP</span><span>France Politique<small>De Franse politiek begrijpen</small></span></a>
      <span className="edition">FR · EU</span>
    </header>
    {BRONSTOP_AAN && <p className="status warn" role="status">{BRONSTOP_MELDING}</p>}
    {tab === "home" && dossiers.length > 0 && <section className="wetsdossiers" aria-labelledby="wd-kop">
      <h2 id="wd-kop">Wetsdossiers</h2>
      <p className="small">Wetten die nu lopen en wetten uit de afgelopen jaren, als voorbeeld van hoe een wet verloopt. Per dossier staat de procedure en de stemmingen per fractie. Lopende dossiers staan bovenaan. Het is geen selectie van wat het belangrijkst is en geen advies.</p>
      <div className="wdlijst">{dossiers.map(d => <a key={d.id} className="wdkaart" href={dossierHref(d.id)}><span className="soort">{d.soort}{d.jaar ? ` · ${d.jaar}` : ""}</span><b>{d.titel}</b><span>{d.stand}</span>{d.label && <em className="wdlabel">{d.label}</em>}</a>)}</div>
    </section>}
    <nav aria-label="Hoofdnavigatie">{tabs.map(([id, title]) => <a key={id} href={"#" + id} aria-current={tab === id ? "page" : undefined}>{title}</a>)}</nav>
    {achtergrond ? <div className="fp achtergrond"><Achtergrond id={focus} dossier={herkomst} /></div> : tab === "home" ? <Start tabs={tabs} news={news} refreshNews={refreshNews} /> : <>
      <div className="heading"><a href="#home" className="small">← Start</a><h1>{labels[tab]}</h1></div>
      {tab === "landschap" && <Landschap seats={seats} refreshSeats={refreshSeats} news={news} selected={selected} setSelected={S} />}
      {tab === "instituties" && <Instituties />}
      {tab === "politici" && <Politici selected={selected} />}
      {tab === "eu" && <Europa />}
      {tab === "verkiezingen" && <Verkiezingen />}
      {tab === "nieuws" && <Nieuws news={news} refreshNews={refreshNews} query={query} setQuery={Q} />}
      {tab === "abc" && <Abc query={query} setQuery={Q} />}
      {tab === "bronnen" && <Bronnen />}
    </>}
    <Terugknop id={terug} dossier={herkomst} onderaan />
    <footer><span>France Politique · Politiek neutraal · Geen stemadvies</span><a href="#bronnen">Bronnen en betrouwbaarheid</a></footer>
  </main></>;
}
