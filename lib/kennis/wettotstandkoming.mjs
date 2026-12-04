// Statische uitleg, één keer geschreven: hoe een Franse wet tot stand komt (Grondwet, artikelen 39 tot 46 en 61).
// Een staatsrechtelijke duiding, geen politieke mening. Geen gegevens uit bronnen die verversen.
import { constitution, checked } from "./links.mjs";

export const WET_ID = "wet-totstandkoming";
export const LEGIFRANCE_GRONDWET = constitution;
export const CONSEIL_URL = "https://www.conseil-constitutionnel.fr/";

export const wetStappen = [
  { titel: "Indiening", tekst: "Een wetsontwerp (projet de loi) komt van de regering, een wetsvoorstel (proposition de loi) van parlementsleden (artikel 39). Ontwerpen over de financiën gaan eerst naar de Nationale Assemblee, ontwerpen over gemeenten en andere lagere overheden eerst naar de Senaat." },
  { titel: "Eerste lezing in beide kamers", tekst: "Een lezing is de behandeling van een tekst in één kamer: eerst in een commissie, dan in de plenaire zitting (artikelen 42 en 43). Parlementsleden en regering mogen amendementen indienen, voorstellen om de tekst te wijzigen (artikel 44). Een kamer neemt de tekst aan, wijzigt hem of verwerpt hem; daarna gaat de tekst naar de andere kamer. Dat heen en weer gaan heet in Frankrijk de navette." },
  { titel: "Dezelfde tekst in beide kamers", tekst: "Een wet kan pas worden afgerond als beide kamers precies dezelfde tekst hebben aangenomen (artikel 45)." },
  { titel: "Paritaire commissie", tekst: "Zijn de kamers het na twee lezingen per kamer oneens, of na één lezing als de regering de versnelde procedure (procédure accélérée) heeft gekozen, dan kan de premier een gezamenlijke commissie van beide kamers bijeenroepen: de commission mixte paritaire. Zij zoekt een compromistekst. Wordt die door beide kamers goedgekeurd, dan is de tekst klaar (artikel 45)." },
  { titel: "Nieuwe lezing en laatste woord", tekst: "Komt er geen compromis, of wordt het niet goedgekeurd, dan volgt een nieuwe lezing in beide kamers. Blijven de kamers het oneens, dan kan de regering de Nationale Assemblee laten beslissen: zij heeft dan het laatste woord (artikel 45)." },
  { titel: "Toetsing door de Grondwettelijke raad", tekst: "Voor de afkondiging kan de Grondwettelijke raad (Conseil constitutionnel) de tekst aan de grondwet toetsen. Dat gebeurt op verzoek van de president, de premier, de voorzitters van beide kamers, of van 60 afgevaardigden of 60 senatoren; bij organieke wetten is toetsing verplicht (artikelen 46 en 61). De raad beslist binnen een maand. Een bepaling die ongrondwettig is verklaard, kan niet worden afgekondigd." },
  { titel: "Afkondiging", tekst: "De president kondigt de wet af, in principe binnen vijftien dagen nadat de tekst definitief is aangenomen (artikel 10). Daarna volgt publicatie in het Journal officiel; pas dan geldt de wet." }
];

export const wetBegrippen = [
  ["Lezing (lecture)", "De behandeling van een wettekst in één kamer, van commissie tot eindstemming."],
  ["Amendement (amendement)", "Een voorstel om een bepaling uit een tekst te wijzigen, aan te vullen of te schrappen."],
  ["Paritaire commissie (commission mixte paritaire)", "Een gezamenlijke commissie van afgevaardigden en senatoren, in gelijk aantal, die een compromistekst zoekt."]
];

/** Het ABC-item "Hoe een wet tot stand komt" (zelfde vorm als de andere kennisitems; het register volgt via de gegevensbouwer). */
export const wetItem = {
  id: WET_ID, title: "Hoe een wet tot stand komt", fr: "La procédure législative",
  body: "Een wet komt tot stand doordat beide kamers dezelfde tekst aannemen, eventueel via een paritaire commissie, waarna de Grondwettelijke raad kan toetsen en de president afkondigt.",
  source: LEGIFRANCE_GRONDWET, article: "39 tot 46 en 61", checked, related: ["assemblee", "senat", "conseil"]
};
