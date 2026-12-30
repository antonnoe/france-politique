// Contextregister: alleen lezen, met versie. Per item een vast id, herkenningstermen in het Frans
// en Nederlands, een vaste bestemming binnen France Politique, controledatum en een actief-vlag.
// Inhoud voorlopig alleen de instituties en het Politiek ABC.
import { institutions } from "../kennis/instituties.mjs";
import { glossary } from "../kennis/abc.mjs";
import { checked } from "../kennis/links.mjs";
import { BASIS } from "../pad.mjs";
import { DOSSIER_CATALOGUS } from "../dossiers/catalogus.mjs";
// De index (klein) wordt statisch ingelezen, zodat het register ook in de browser (contextkoppeling in het nieuwsscherm) zonder bestandstoegang werkt.
import dossierIndex from "../../data/gevalideerd/dossiers.json" with { type: "json" };
import { wetItem } from "../kennis/wettotstandkoming.mjs";

/** Versie van het register; verhoog bij elke wijziging van items of termen. */
export const REGISTER_VERSIE = "1.6.0";

// Herkenningstermen per item. Eén keer geschreven en gekeurd; geen automatisch afgeleide termen.
// Alleen specifieke termen: geen losse woorden als president, regering, premier of fractie, want die
// komen in elk politiek bericht voor en leveren verkeerde contextlinks op (zie tests/context-koppeling.test.mjs).
const termen = {
  president: { fr: ["Président de la République"], nl: ["Franse president", "president van de republiek"] },
  premier: { fr: ["Premier ministre"], nl: ["Franse premier", "Franse regering"] },
  assemblee: { fr: ["Assemblée nationale"], nl: ["Nationale vergadering", "Assemblée nationale", "Nationale Assemblee"] },
  senat: { fr: ["Sénat"], nl: ["Senaat"] },
  conseil: { fr: ["Conseil constitutionnel"], nl: ["Grondwettelijke raad", "Conseil constitutionnel"] },
  "artikel-49-3": { fr: ["article 49.3", "49.3", "49-3", "engagement de responsabilité"], nl: ["artikel 49.3", "49.3", "verantwoordelijkheid van de regering"] },
  motie: { fr: ["motion de censure"], nl: ["motie van wantrouwen", "wantrouwensmotie"] },
  ontbinding: { fr: ["dissolution de l'Assemblée", "dissoudre l'Assemblée nationale"], nl: ["ontbinding van het parlement", "ontbinding van de Assemblée nationale", "ontbinding van de Nationale Assemblee"] },
  verkiezingen: { fr: ["élection présidentielle", "présidentielle"], nl: ["presidentsverkiezingen", "presidentsverkiezing"] },
  fractie: { fr: ["groupe politique", "groupe parlementaire"], nl: ["parlementaire fractie"] },
  cohabitation: { fr: ["cohabitation"], nl: ["cohabitation"] },
  // Afkondiging (30-12-2026, akkoord eigenaar): hele uitdrukkingen in enkelvoud en meervoud; geen los "Journal officiel" of "gepubliceerd", want daar staan ook besluiten in.
  "wet-totstandkoming": {
    fr: ["procédure législative", "commission mixte paritaire", "loi promulguée", "lois promulguées", "loi est promulguée", "loi a été promulguée", "lois ont été promulguées", "promulgue la loi", "promulgué la loi", "promulgation de la loi", "promulgation des lois", "loi publiée au Journal officiel", "lois publiées au Journal officiel"],
    nl: ["paritaire commissie", "wet afgekondigd", "wetten afgekondigd", "wet is afgekondigd", "wetten zijn afgekondigd", "afgekondigde wet", "afgekondigde wetten", "afkondiging van de wet", "wet bekendgemaakt", "wetten bekendgemaakt", "wet in het staatsblad", "wetten in het staatsblad"]
  }
};

const item = (x, type, scherm) => ({
  id: x.id,
  titel: x.title,
  type,
  herkenningstermen: termen[x.id],
  // Vaste bestemming binnen France Politique (relatief pad, nooit een vrije url).
  bestemming: `/#${scherm}/${x.id}`,
  gecontroleerdOp: x.checked || checked,
  actief: true
});

// Wetgevingsdossiers. Bestemming /dossier/<id> (live /politiek/dossier/<id>); actief sinds het dossierscherm (T3) werkt.
export const DOSSIERS_ACTIEF = true;

// Geldigheidsperiode (precisierisico van brede termen als "loi logement"): een dossier matcht op nieuwe berichten zolang het loopt en
// NAAFRONDING_MAANDEN (6) maanden na afronding (afkondiging of definitieve verwerping). `actiefTot` is die einddatum (null = nog lopend);
// `actief` volgt daaruit op het moment van bouwen. Consumenten moeten `actiefTot` zelf tegen de datum van het bericht/vandaag toetsen.
// Zonder opgeslagen dossier (nog niet ververst) blijft het item actief en is `stand` null.
const dossierItem = (c, nu) => {
  const d = dossierIndex?.data?.dossiers?.[c.id];
  const actiefTot = d?.actiefTot ?? null;
  const dag = nu.toISOString().slice(0, 10);
  return {
    id: c.id, titel: c.titelNl, type: "dossier", herkenningstermen: c.termen,
    bestemming: `/dossier/${c.id}`, gecontroleerdOp: checked,
    stand: d?.stand ?? null, afgerondOp: d?.afgerondOp ?? null, actiefTot,
    // Registerversie 1.5.0: ISO-datum van de laatste procedurestap, zodat de nieuwssite kan zien of een bericht door het dossier is ingehaald (bericht ouder dan deze datum).
    laatsteStapDatum: d?.laatsteStapDatum ?? null,
    actief: DOSSIERS_ACTIEF && (actiefTot === null || dag <= actiefTot)
  };
};

/** Het volledige register. */
export function bouwRegister(nu = new Date()) {
  return {
    version: 1,
    // Bestemmingen zijn relatief aan basis: live is het adres https://nieuws.infofrankrijk.com + basis + bestemming.
    basis: BASIS,
    registerVersie: REGISTER_VERSIE,
    gegenereerdOp: new Date().toISOString(),
    items: [
      ...institutions.map(x => item(x, "instituut", "instituties")),
      ...[...glossary, wetItem].map(x => item(x, "begrip", "abc")),
      ...DOSSIER_CATALOGUS.map((c) => dossierItem(c, nu))
    ]
  };
}

/** Controle voor de tests: unieke id's, vaste bestemmingen, termen in beide talen. */
export function controleerRegister(reg) {
  const ids = reg.items.map(i => i.id);
  if (new Set(ids).size !== ids.length) return "dubbele id";
  for (const i of reg.items) {
    const geldigPad = i.type === "dossier" ? /^\/dossier\/DLR5L\d+N\d+$/ : /^\/#(instituties|abc)\/[a-z0-9-]+$/;
    if (!geldigPad.test(i.bestemming) || !i.bestemming.endsWith("/" + i.id)) return "bestemming " + i.id;
    if (!i.herkenningstermen?.fr?.length || !i.herkenningstermen?.nl?.length) return "termen " + i.id;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(i.gecontroleerdOp) || typeof i.actief !== "boolean") return "velden " + i.id;
  }
  return null;
}
