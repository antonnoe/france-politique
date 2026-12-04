// Weergavelogica van het dossierscherm: zuivere functies die uit de gevalideerde dossiergegevens (T1) maken wat
// het scherm toont. Geen eigen feiten: alles komt uit het dossier; wat ontbreekt gaat naar "Wat we (nog) niet weten".
const MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];

/** "2026-12-04" of een ISO-tijdstip naar "4 december 2026"; iets anders geeft "". */
export function datumNl(d) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? ""));
  return m ? `${Number(m[3])} ${MAANDEN[Number(m[2]) - 1]} ${m[1]}` : "";
}
const hoofdletter = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
/** Vervangt kale ISO-datums in een tekst door "4 december 2026". */
export const isoNl = (t) => String(t ?? "").replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m) => datumNl(m) || m);
/** Hoe het onderwerp in de zin "een wetsontwerp over ..." staat (de sleutel in de catalogus is soms te grof). */
const THEMA_NL = { immigratie: "de nationaliteit", woningbouw: "het wonen" };
const themaNl = (t) => THEMA_NL[t] ?? t;
const isOnbekend = (x) => !x || x.onbekend === true;
export const isMotie = (s) => /motion de censure|motion/i.test(s?.titelFr ?? "");

/** Nederlandse kamernaam eerst; de Franse naam volgt waar de plek het toelaat. */
export const kamerNl = (k) => (/s[ée]na{1,2}t/i.test(k ?? "") ? "Senaat" : /assembl/i.test(k ?? "") ? "Nationale Assemblee" : k ?? "");
export const kamerFr = (k) => (/s[ée]na{1,2}t/i.test(k ?? "") ? "Sénat" : /assembl/i.test(k ?? "") ? "Assemblée nationale" : "");
export const kamerMetFr = (k) => `${kamerNl(k)} (${kamerFr(k)})`;
/** "senatoren" bij de Senaat, "afgevaardigden" bij de Nationale Assemblee. Het veld ledenNl van de gegevensbouwer gaat voor. */
export const ledenWoord = (s) => s?.ledenNl ?? (kamerNl(s?.kamer) === "Senaat" ? "senatoren" : "afgevaardigden");

/** Nederlandse naam van een procedurestap; de Franse naam staat tussen haakjes waar die niet voor zich spreekt. */
const STAPNAMEN = {
  SN1: "Senaat, eerste lezing", AN1: "Nationale Assemblee, eerste lezing", CMP: "Paritaire commissie (commission mixte paritaire)",
  ANNLEC: "Nationale Assemblee, nieuwe lezing", SNNLEC: "Senaat, nieuwe lezing", ANLDEF: "Nationale Assemblee, laatste woord (lecture définitive)",
  CMPTEKST: "Stemmingen over de tekst van de gezamenlijke commissie", CC: "Grondwettelijke raad (Conseil constitutionnel)", PROM: "Afkondiging en publicatie"
};
const naamStap = (s) => STAPNAMEN[s.code] ?? String(s.naamNl ?? "").replace(/Assemblée nationale/g, "Nationale Assemblee").replace(/Sénat/g, "Senaat");

/** Nederlands opschrift van een stemming, uit kamer, lezing en onderwerp (niet uit de Franse titel overgenomen). Het veld opschriftNl gaat voor. */
export function stemOpschrift(s, dossier) {
  if (s?.opschriftNl) return s.opschriftNl;
  const t = s?.titelFr ?? "";
  const lezing = /lecture d[ée]finitive/i.test(t) ? "laatste woord" : /nouvelle lecture/i.test(t) ? "nieuwe lezing" : /deuxi[eè]me lecture/i.test(t) ? "tweede lezing" : /premi[eè]re lecture/i.test(t) ? "eerste lezing" : /commission mixte paritaire/i.test(t) ? "gezamenlijke tekst van de paritaire commissie" : "";
  const soort = dossier?.oorsprong?.soort === "regering" ? "wetsontwerp" : dossier?.oorsprong?.soort === "parlementslid" ? "wetsvoorstel" : "wetgevingsdossier";
  const deel = /premi[eè]re partie/i.test(t) ? `het eerste deel van het ${soort}` : /ensemble/i.test(t) ? `het hele ${soort}` : `het ${soort}`;
  return `Eindstemming over ${deel}${lezing ? `, ${lezing}` : ""}, ${kamerNl(s?.kamer)}`;
}

/**
 * Het onderwerp van een stemming als vraagzin zonder slotpunt, uit onderwerpNl van de gegevensbouwer
 * ("Of de Nationale Assemblee het hele wetsontwerp aanneemt, in eerste lezing"). Een algemene zin zonder inhoud
 * ("Een stemming over het wetsontwerp; ...") telt niet: dan "".
 */
export function onderwerpVraag(s) {
  const t = tekstUitVeld(s?.onderwerpNl).replace(/[.\s]+$/, "");
  if (!t || /^een stemming over\b/i.test(t)) return "";
  return t;
}
/** Zelfde vraag met kleine beginletter, voor midden in een zin na een dubbele punt ("of de Nationale Assemblee ..."). */
export function onderwerpZin(s) {
  const t = onderwerpVraag(s);
  return t ? t[0].toLowerCase() + t.slice(1) : "";
}
/** Kop boven een stemming: "Stemming: of de Nationale Assemblee ... aanneemt" uit onderwerpNl, anders het opschrift. */
export function stemKop(s, dossier) {
  const z = onderwerpZin(s);
  return z ? `Stemming: ${z}` : stemOpschrift(s, dossier);
}

/**
 * Bovenaan het stemblok de uitkomst, als de wet anders tot stand kwam dan via de getoonde stemming
 * (artikel 49.3, een verworpen deel, of een stemming die niet het eindresultaat is). Anders null.
 */
export function uitkomstBovenaan(dossier, stemming) {
  if (isOnbekend(dossier?.afkondiging) || !dossier.afkondiging.datum) return null;
  const via = via493(dossier);
  const afwijkend = via || stemming?.omvang === "deel" || (stemming?.uitkomstCode && stemming.uitkomstCode !== "adopté");
  if (!afwijkend) return null;
  const sinds = datumNl(dossier.afkondiging.datum);
  const kop = via ? `Dit is wet sinds ${sinds}, via artikel 49.3 zonder eindstemming.` : `Dit is wet sinds ${sinds}.`;
  const uitleg = via ? "De stemming hieronder is dus niet het eindresultaat: bij artikel 49.3 geldt de tekst als aangenomen als geen motie van wantrouwen wordt aangenomen." : "De stemming hieronder is niet de laatste stap van dit dossier.";
  return { kop, uitleg };
}

/** Zin over de meerderheid, uit de velden van de gegevensbouwer (meerderheid.uitlegNl, regelNl, vereistBerekend). */
export function meerderheidTekst(s) {
  const m = s?.meerderheid;
  const t = s?.totaal ?? {};
  const deelnemers = m?.votanten ?? (t.voor ?? 0) + (t.tegen ?? 0) + (t.onthouding ?? 0);
  if (!m?.uitlegNl) return `In totaal namen ${deelnemers} ${ledenWoord(s)} deel.`;
  return [m.uitlegNl, m.regelNl, m.vereistBerekend ? "Het vereiste aantal is berekend: de helft van de uitgebrachte stemmen, plus één." : "", `In totaal namen ${deelnemers} ${ledenWoord(s)} deel.`].filter(Boolean).join(" ");
}

/** Wie niet stemde: totaal aantal leden, fracties die helemaal geen stem uitbrachten en de uitleg van de bron. Alleen als de bron het aantal kent. */
export function nietGestemd(s) {
  const ng = s?.nietGestemd;
  if (!ng || !(ng.aantalZonderStemTotaal > 0)) return null;
  const hele = (ng.fractiesZonderStem ?? []).map((x) => ({ afkorting: x.fractie?.afkorting ?? "?", naam: x.fractie?.naam ?? "", leden: x.leden ?? 0 }));
  const perFractie = (Array.isArray(s.fracties) ? s.fracties : []).filter((x) => x.aantalZonderStem > 0 && !x.geenStemUitgebracht)
    .map((x) => ({ afkorting: x.fractie?.afkorting ?? "?", naam: x.fractie?.naam ?? "", aantal: x.aantalZonderStem })).sort((a, b) => b.aantal - a.aantal || a.afkorting.localeCompare(b.afkorting));
  return { aantal: ng.aantalZonderStemTotaal, ledenTotaal: ng.ledenTotaal ?? null, hele, perFractie, uitleg: ng.uitlegNl ?? "" };
}

export const ART493_TEKST = "Bij artikel 49.3 van de Grondwet verbindt de regering haar verantwoordelijkheid aan een tekst. Wordt daarna geen motie van wantrouwen aangenomen, dan geldt de wet als aangenomen zonder eindstemming, ook als een eerder deel in de Nationale Assemblee is verworpen.";
/** Geldt dit dossier als aangenomen via artikel 49.3? Uit artikel493.geldt van de gegevensbouwer. */
export const via493 = (dossier) => dossier?.artikel493?.geldt === true;
/** De 49.3-uitleg: de tekst van de gegevensbouwer plus wat er met de moties van wantrouwen gebeurde. */
export function art493Tekst(dossier) {
  const a = dossier?.artikel493;
  if (!a?.geldt) return "";
  const moties = Array.isArray(a.motiesVanWantrouwen) ? a.motiesVanWantrouwen : [];
  const verworpen = moties.filter((m) => /verworpen/i.test(m.uitkomstNl ?? "")).length;
  const motieZin = moties.length ? ` Er waren ${moties.length} moties van wantrouwen; ${verworpen === moties.length ? "geen enkele werd aangenomen" : `${verworpen} werden verworpen`}, dus de tekst geldt als aangenomen.` : "";
  return `${a.uitlegNl ?? ART493_TEKST}${motieZin}`;
}
/** Waarschuwing bij de stemming zelf: een verworpen deel is bij 49.3 niet het eindresultaat. Leeg als dat niet speelt. */
export function art493Deel(dossier) {
  const eerder = hoofdStemmingen(dossier)[0];
  return via493(dossier) && eerder?.uitkomstCode === "rejeté" && eerder.omvang === "deel" ? `De stemming over het eerste deel (${datumNl(eerder.datum)}) werd verworpen. Door artikel 49.3 is dat niet het eindresultaat: de tekst geldt toch als aangenomen.` : "";
}

/**
 * Uitkomst van een stemming voor het scherm. Staat de uitkomst in de bron, dan die. Ontbreekt ze (Sénat: de scrutins hebben geen uitkomstveld) maar is de telling
 * eenduidig (meerderheid gehaald of niet, aantal uitgebrachte stemmen klopt), dan wordt de uitkomst daaruit afgeleid en dat staat erbij. Anders null.
 * `goed`: de stemming is aangenomen (ook gewijzigd aangenomen).
 */
export function uitkomstVoor(s) {
  if (s?.uitkomstNl) return { nl: s.uitkomstNl, afgeleid: false, goed: /^(gewijzigd )?aangenomen/.test(s.uitkomstNl), uitleg: "" };
  const m = s?.meerderheid;
  if (m && typeof m.gehaald === "boolean" && m.uitgebrachtKlopt !== false && Number.isFinite(m.voor) && Number.isFinite(m.tegen))
    return { nl: m.gehaald ? "aangenomen" : "verworpen", afgeleid: true, goed: m.gehaald, uitleg: `Afgeleid uit de telling (${m.voor} voor, ${m.tegen} tegen): de bron vermeldt de uitkomst zelf niet.` };
  return null;
}

/**
 * Staatsrechtelijke uitleg bij een verworpen eerste deel van een begrotingswet in eerste lezing in de Assemblée (alleen waar de bron het bevestigt).
 * Bron: de Assemblée nationale, "Rejet, en première lecture, du projet de loi de finances pour 2027": "L'Assemblée nationale n'ayant pas adopté la première partie du projet
 * de loi, celui-ci est considéré comme rejeté en première lecture en application du troisième alinéa de l'article 119 du Règlement." Het dossier laat de Senaat daarna de tekst behandelen.
 */
export const EERSTE_DEEL_BRON = { DLR5L17N54629: "https://www.assemblee-nationale.fr/dyn/actualites-accueil-hub/rejet-en-premiere-lecture-du-projet-de-loi-de-finances-pour-2027" };
export function eersteDeelVerworpen(dossier, s) {
  if (!s || s.omvang !== "deel" || s.uitkomstCode !== "rejeté" || !/premi[èe]re partie/i.test(s.titelFr ?? "") || !/Assembl|Nationale/.test(`${s.kamerFr ?? ""} ${s.kamer ?? ""}`) || via493(dossier)) return null;
  const bron = EERSTE_DEEL_BRON[dossier?.id];
  if (!bron) return null;
  return { tekst: "Omdat de Nationale Assemblee het eerste deel van de begrotingswet in eerste lezing niet heeft aangenomen, geldt de hele tekst als verworpen in eerste lezing (artikel 119, derde lid, van het reglement van de Assemblée nationale). De tekst gaat daarna naar de Senaat.", bron };
}

/** Tekst uit een veld dat een string kan zijn of een object met nl/tekst/melding. Leeg of onbekend geeft "". */
export function tekstUitVeld(x) {
  if (typeof x === "string") return x.trim();
  if (x && typeof x === "object") for (const k of ["nl", "tekst", "melding", "omschrijving"]) if (typeof x[k] === "string" && x[k].trim()) return x[k].trim();
  return "";
}

/** De stand-melding van de gegevensbouwer (standMelding): rustige zin bij een dossier waarvan de open data achterlopen. */
export function standMelding(dossier) {
  const m = dossier?.standMelding;
  if (!m || m.geldt === false || m.actief === false) return null;
  const tekst = tekstUitVeld(m);
  if (!tekst) return null;
  const kort = (m && typeof m === "object" && tekstUitVeld(m.kort ?? m.label)) || "Actuele stand volgt";
  return { tekst: isoNl(tekst), kort };
}

/** Is dit dossier nog lopend (geen wet, niet afgelopen)? */
export function isLopend(dossier) {
  return isOnbekend(dossier?.afkondiging) && !dossier?.afloop && !dossier?.afgerondOp;
}

/** Kaartje op de startpagina: soort wet, jaar van indiening, stand, eventueel een label en de sorteerdatum. */
export function dossierKaart(dossier) {
  const o = dossier?.oorsprong ?? {};
  const jaar = String(dossier?.jaar ?? "").match(/^\d{4}$/)?.[0] ?? /^(\d{4})/.exec(o.depotDatum ?? "")?.[1] ?? "";
  const soort = tekstUitVeld(dossier?.soortNl) ? hoofdletter(tekstUitVeld(dossier.soortNl)) : o.soort === "regering" ? "Wetsontwerp van de regering" : o.soort === "parlementslid" ? "Wetsvoorstel van een parlementslid" : "Wetgevingsdossier";
  const lopend = isLopend(dossier);
  const datum = lopend
    ? ([dossier?.laatsteStemming?.datum, dossier?.procedureStand?.laatsteStapInBron?.datum].filter(Boolean).sort().at(-1) ?? dossier?.procedureStand?.bronversie ?? o.depotDatum ?? "")
    : (dossier?.afkondiging?.datum ?? dossier?.afgerondOp ?? dossier?.afloop?.datum ?? o.depotDatum ?? "");
  return { soort, jaar, stand: kortStand(dossier), label: standMelding(dossier)?.kort ?? "", lopend, sorteer: String(datum).slice(0, 10) };
}

/** Startlijst: lopende dossiers eerst, dan afgeronde; binnen elk de nieuwste eerst (op de datum van de laatste stap of de wet). */
export function sorteerKaarten(kaarten) {
  return [...kaarten].sort((a, b) => (b.lopend === true) - (a.lopend === true) || String(b.sorteer ?? "").localeCompare(String(a.sorteer ?? "")) || String(a.titel ?? "").localeCompare(String(b.titel ?? "")));
}

/** De stemmingen over het geheel (rol "besluit", geen motie), nieuwste eerst. Leeg als er geen zijn. */
export function hoofdStemmingen(dossier) {
  const lijst = dossier?.stemmingen?.lijst ?? [];
  return lijst.filter((s) => s.rol === "besluit" && !isMotie(s)).sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
}

/** Alle stemmingen als lichte regels voor de doorzoekbare, ingeklapte lijst (geen fractiegegevens). */
export function stemmingRegels(dossier) {
  return (dossier?.stemmingen?.lijst ?? []).map((s) => ({
    id: s.id, datum: s.datum, kamer: s.kamer, titelFr: s.titelFr, rol: s.rol, uitkomst: s.uitkomstNl ?? null, gecomprimeerd: s.gecomprimeerd === true,
    voor: s.totaal?.voor ?? 0, tegen: s.totaal?.tegen ?? 0, onthouding: s.totaal?.onthouding ?? 0, url: s.bron?.url ?? null
  })).sort((a, b) => String(b.datum).localeCompare(String(a.datum)) || a.id.localeCompare(b.id));
}

/** Fracties van een stemming gesorteerd op het aantal deelnemende leden (groot naar klein), met balkbreedte in procenten. */
export function fractieRijen(stemming) {
  const f = stemming?.fracties;
  if (!Array.isArray(f)) return [];
  const rijen = f.map((x) => {
    const zonder = Number.isFinite(x.aantalZonderStem) ? x.aantalZonderStem : (x.nietStemmend ?? 0);
    const totaal = (x.voor ?? 0) + (x.tegen ?? 0) + (x.onthouding ?? 0) + zonder;
    return { afkorting: x.fractie?.afkorting ?? "?", naam: x.fractie?.naam ?? "Fractie niet vast te stellen", naamVoluit: tekstUitVeld(x.naamVoluit ?? x.fractie?.naamVoluit) || null, statusOfficieel: tekstUitVeld(x.statusOfficieel ?? x.fractie?.statusOfficieel) || null, leden: Number.isFinite(x.leden) ? x.leden : null, voor: x.voor ?? 0, tegen: x.tegen ?? 0, onthouding: x.onthouding ?? 0, nietStemmend: zonder, geenStem: x.geenStemUitgebracht === true, totaal, afwijkend: x.fractieOpStemdatum?.status && x.fractieOpStemdatum.status !== "bevestigd" };
  }).filter((r) => r.totaal > 0).sort((a, b) => b.totaal - a.totaal || a.afkorting.localeCompare(b.afkorting));
  const max = Math.max(1, ...rijen.map((r) => r.totaal));
  return rijen.map((r) => ({ ...r, breedte: Math.round((r.totaal / max) * 1000) / 10 }));
}

/** Legenda "Wie zijn deze fracties?": afkorting, volledige naam, aantal leden en officiële status (alleen wat de data geeft), op grootte. */
export function fractieLegenda(stemming) {
  return fractieRijen(stemming).map((r) => ({ afkorting: r.afkorting, naam: r.naamVoluit ?? r.naam, leden: r.leden, status: r.statusOfficieel }));
}

/** Tekst bij een fractie: altijd woord en getal ("11 voor, 1 tegen, 42 onthouden"). */
export function fractieTekst(r) {
  return [r.voor && `${r.voor} voor`, r.tegen && `${r.tegen} tegen`, r.onthouding && `${r.onthouding} onthouden`, r.nietStemmend && (r.geenStem ? `geen enkele stem uitgebracht (${r.nietStemmend} leden)` : `${r.nietStemmend} niet gestemd`)].filter(Boolean).join(", ");
}

const AFGEROND_NEGATIEF = /verworpen|geen akkoord/i;

/**
 * Stappenlijn: de vastgelegde stappen (klaar, mislukt, nu) gevolgd door de mogelijke vervolgstappen volgens artikel 45
 * van de Grondwet, in grijs. Een vervolgstap is nooit een voorspelling: er staat "eventueel" of de voorwaarde bij.
 */
export function stappenlijn(dossier) {
  const stappen = dossier?.procedurestappen ?? [];
  const codes = new Set(stappen.map((s) => s.code));
  const klaarAfkondiging = !isOnbekend(dossier?.afkondiging);
  const rijen = stappen.map((s, i) => {
    const laatste = i === stappen.length - 1;
    const besluit = [...(s.besluiten ?? [])].reverse().find((b) => b.uitkomstNl) ?? (s.besluiten ?? []).at(-1);
    const datum = s.stapDatumNl || datumNl(s.stapDatum ?? besluit?.datum ?? s.laatsteDatum ?? s.eersteDatum);
    const handeling = s.stapDatumSoort === "laatste-handeling";
    const uitkomst = besluit?.uitkomstNl ? hoofdletter(besluit.uitkomstNl) : "";
    const titelNl = naamStap(s);
    if (s.code === "CMPTEKST") {
      // Eén regel per kamer, met datum: de Senaat en de Nationale Assemblee stemmen apart over dezelfde tekst.
      const regels = (s.besluiten ?? []).filter((b) => b.uitkomstNl).map((b) => `${b.kamer ? kamerNl(b.kamer) + ": " : ""}${b.uitkomstNl.replace(/ \(tekst van de gezamenlijke commissie, artikel 45 Grondwet\)/, "")} op ${datumNl(b.datum)}`);
      const slecht = (s.besluiten ?? []).some((b) => AFGEROND_NEGATIEF.test(b.uitkomstNl ?? ""));
      return { soort: slecht ? "mis" : "klaar", titel: titelNl, sub: regels.length ? regels.join("; ") : datum };
    }
    if (besluit?.datumSoort === "rapport" && uitkomst) return { soort: AFGEROND_NEGATIEF.test(uitkomst) ? "mis" : "klaar", titel: titelNl, sub: `${uitkomst} (rapport van ${datumNl(besluit.datum)})` };
    if (uitkomst && AFGEROND_NEGATIEF.test(uitkomst)) return { soort: "mis", titel: titelNl, sub: [uitkomst, datum].filter(Boolean).join(", ") };
    if (laatste && !klaarAfkondiging && !uitkomst && s.code !== "PROM") {
      // Stand onzeker: nooit "Loopt" tonen, alleen wat de gegevens leveren.
      const stem = dossier?.laatsteStemming?.datum ? dossier.laatsteStemming : null; // nieuwer dan de laatst vastgelegde stap: de procedurestand loopt achter
      const stemTekst = stem ? `laatste vastgelegde stemming op ${datumNl(stem.datum)}${stem.kamer ? ` (${kamerNl(stem.kamer)})` : ""}` : "";
      if (dossier?.procedureStand?.mogelijkVerouderd) return { soort: "onzeker", titel: titelNl, sub: `Laatste stap in de bron, laatste handeling op ${datum}${stemTekst ? `, ${stemTekst}` : ""}, nog zonder vastgelegd besluit. Stand onzeker` };
      return { soort: "nu", titel: titelNl, sub: stem ? `Loopt, laatste handeling op ${datum}; ${stemTekst}` : handeling ? `Loopt, laatste handeling op ${datum}` : `Loopt, sinds ${datum}` };
    }
    const cc = s.code === "CC" && !isOnbekend(dossier.conseilConstitutionnel) ? hoofdletter(dossier.conseilConstitutionnel.uitspraakNl ?? "") : "";
    return { soort: "klaar", titel: titelNl, sub: [cc || uitkomst || (s.code === "PROM" ? "Afgekondigd" : s.code === "CC" ? "Uitspraak" : "Afgerond"), datum].filter(Boolean).join(", ") };
  });
  const vervolg = [];
  const eindigt = codes.has("PROM") || !!dossier?.afloop || (dossier?.uitkomst && dossier.uitkomst.definitief === false && dossier.uitkomst.fr && /rejet/i.test(dossier.uitkomst.fr) && !codes.has("SN1") && !codes.has("CMP"));
  if (!codes.has("PROM") && !eindigt) {
    if (codes.has("AN1") && !codes.has("SN1") && !codes.has("CMP")) vervolg.push({ titel: "Senaat, eerste lezing", sub: "Volgende stap volgens de grondwet: beide kamers moeten dezelfde tekst aannemen" });
    if (codes.has("SN1") && !codes.has("AN1") && !codes.has("CMP")) vervolg.push({ titel: "Nationale Assemblee, eerste lezing", sub: "Volgende stap volgens de grondwet: beide kamers moeten dezelfde tekst aannemen" });
    if (!codes.has("CMP") && (codes.has("AN1") || codes.has("SN1"))) vervolg.push({ titel: "Eventueel: paritaire commissie (commission mixte paritaire)", sub: "Een gezamenlijke commissie van beide kamers, als de kamers niet dezelfde tekst hebben aangenomen" });
    const cmpBesluit = (stappen.find((x) => x.code === "CMP")?.besluiten ?? []).map((b) => b.uitkomstNl ?? "").join(" ");
    const cmpAkkoord = /akkoord/i.test(cmpBesluit) && !/geen akkoord/i.test(cmpBesluit);
    if (codes.has("CMP") && !cmpAkkoord && !codes.has("CMPTEKST") && !codes.has("ANNLEC") && !codes.has("ANLDEF")) vervolg.push({ titel: "Bij akkoord: stemmen over de gezamenlijke tekst; anders nieuwe lezing", sub: "Zonder akkoord volgt een nieuwe lezing in beide kamers" });
    if (cmpAkkoord && !codes.has("CMPTEKST") && !codes.has("CC")) vervolg.push({ titel: "Stemmen over de tekst van de gezamenlijke commissie", sub: "Beide kamers stemmen over de tekst waarover de commissie het eens werd" });
    if (!codes.has("ANLDEF") && !codes.has("CMPTEKST") && !cmpAkkoord && (codes.has("CMP") || codes.has("ANNLEC") || codes.has("SNNLEC"))) vervolg.push({ titel: "Eventueel: laatste woord voor de Nationale Assemblee", sub: "Als de kamers het oneens blijven, kan de regering dat vragen (artikel 45 Grondwet)" });
    if (!codes.has("CC")) vervolg.push({ titel: "Eventueel: toetsing door de Grondwettelijke raad (Conseil constitutionnel)", sub: "Alleen als die wordt ingeschakeld" });
    vervolg.push({ titel: "Afkondiging door de president en publicatie", sub: "Daarna pas is het wet" });
  }
  return [...rijen.map((r) => ({ ...r, sub: isoNl(r.sub) })), ...vervolg.map((v) => ({ soort: "later", ...v }))];
}

const oorsprongNl = (o) => (o?.soort === "regering" ? "wetsontwerp van de regering" : o?.soort === "parlementslid" ? "wetsvoorstel van een of meer parlementsleden" : "wetgevingsdossier");

const woorden = (t) => new Set(String(t ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9]+/).filter((w) => w.length > 2));
/** "Wat" mag de titel niet herhalen: lijkt het veld wat te veel op de titel, dan staat er een korte, niet-herhalende regel. */
export function watZonderHerhaling(dossier, wat, thema) {
  const o = dossier?.oorsprong ?? {};
  const kort = `Een ${oorsprongNl(o)}${thema ? ` over ${themaNl(thema)}` : ""}.`;
  if (!wat) return kort;
  const a = woorden(wat), b = woorden(dossier?.titelNl);
  const gem = [...a].filter((w) => b.has(w)).length;
  return gem / Math.max(1, Math.min(a.size, b.size)) > 0.7 ? kort : wat;
}

/** Korte stand voor de ingang op de startpagina. */
export function kortStand(dossier) {
  if (!isOnbekend(dossier?.afkondiging)) return `Wet, afgekondigd op ${datumNl(dossier.afkondiging.datum)}`;
  const rij = stappenlijn(dossier).filter((s) => s.soort !== "later");
  const nu = rij.at(-1);
  if (!nu) return "Nog geen wet; geen procedurestappen in de bron";
  if (nu.soort !== "onzeker" && typeof dossier?.stand === "string" && dossier.stand) return dossier.stand;
  if (nu.soort === "onzeker") return `Nog geen wet; laatste stap in de bron: ${nu.titel.replace(/ \(.*\)$/, "")} (stand onzeker)`;
  return `Nog geen wet; ${nu.titel.replace(/ \(.*\)$/, "")}: ${nu.sub.charAt(0).toLowerCase() + nu.sub.slice(1)}`;
}

/** De hoofdstemming van de Senaat (stemmingen.hoofdstemmingSenaat) met fractietotalen, of null. Staat niet dubbel als zij al bij de hoofdstemmingen zit. */
export function senaatHoofd(dossier) {
  const h = dossier?.stemmingen?.hoofdstemmingSenaat;
  if (!h?.id) return null;
  const s = (dossier.stemmingen.lijst ?? []).find((x) => x.id === h.id);
  if (!s || !Array.isArray(s.fracties) || !s.fracties.length) return null;
  return { stemming: s, omvang: h.omvang ?? s.omvang ?? null, reden: h.reden ?? null, alBijHoofd: hoofdStemmingen(dossier).some((x) => x.id === s.id) };
}

/** De Senaat-noot: er is in dit dossier een Senaatsbehandeling maar geen Senaatsstemming per fractie. Geeft tekst of null. */
export function senaatNoot(dossier) {
  const sn = (dossier?.procedurestappen ?? []).find((x) => /^SN/.test(x.code));
  const heeftFracties = !!senaatHoofd(dossier) || (dossier?.stemmingen?.lijst ?? []).some((s) => s.rol === "besluit" && /s[ée]na{1,2}t/i.test(s.kamer) && Array.isArray(s.fracties) && s.fracties.length);
  if (!sn || heeftFracties) return null;
  const b = (sn.besluiten ?? []).at(-1);
  const wat = /^SN1/.test(sn.code) ? "in eerste lezing" : "";
  const wet = oorsprongNl(dossier.oorsprong ?? {}).replace(/ van de regering| van een of meer parlementsleden/, "");
  const gewijzigd = /gewijzigd|amend/i.test(b?.uitkomstNl ?? "");
  const werkwoord = /verworpen/i.test(b?.uitkomstNl ?? "") ? "verwierp" : "nam";
  const aan = werkwoord === "nam" ? ` aan${gewijzigd ? ", met wijzigingen" : ""}` : "";
  const feit = b?.uitkomstNl ? `De Senaat ${werkwoord} het ${wet} op ${datumNl(b.datum)} ${wat ? wat + " " : ""}`.replace(/\s+/g, " ").trim() + `${aan}.` : `De Senaat heeft dit dossier behandeld${sn.laatsteDatum ? `, laatste stap op ${datumNl(sn.laatsteDatum)}` : ""}.`;
  return `${feit} Hoe de senatoren per fractie stemden, staat niet in de open gegevens van de Senaat. Dat tonen we dus niet.`;
}

/** De drie regels bovenaan: wat, van wie, waar staat het nu ("Nog geen wet" waar dat geldt). */
export function drieRegels(dossier, wat, thema) {
  const o = dossier.oorsprong ?? {};
  const namen = Array.isArray(o.indieners) ? o.indieners : [];
  let vanWie;
  if (o.soort === "regering") {
    vanWie = `De regering${namen.length ? `, ingediend onder ${namen.map((n) => n.naam).filter(Boolean).slice(0, 3).join(", ")}` : ""}.`;
  } else if (o.soort === "parlementslid") {
    const fr = [...new Set(namen.map((n) => n.fractie && !n.fractie.onbekend && n.fractie.afkorting).filter(Boolean))];
    const frNamen = [...new Set(namen.map((n) => n.fractie && !n.fractie.onbekend && (n.fractie.naam ? `${n.fractie.naam} (${n.fractie.afkorting})` : n.fractie.afkorting)).filter(Boolean))];
    vanWie = `${namen.length ? namen.map((n) => n.naam).filter(Boolean).slice(0, 3).join(", ") : "Een parlementslid"}${frNamen.length ? ` (fractie ${frNamen.join(", ")})` : ""}.`;
  } else vanWie = "Niet vast te stellen uit de bron.";
  if (o.depotDatum) vanWie += ` Ingediend op ${datumNl(o.depotDatum)}.`;
  const wet = !isOnbekend(dossier.afkondiging);
  let stand;
  if (wet) {
    const a = dossier.afkondiging;
    stand = `Dit is wet: afgekondigd${a.wetNummer ? ` als wet nr. ${a.wetNummer}` : ""} op ${datumNl(a.datum)}${a.jo?.datum ? `, gepubliceerd in het Journal officiel van ${datumNl(a.jo.datum)}` : ""}.`;
  }
  else {
    const rij = stappenlijn(dossier).filter((s) => s.soort !== "later");
    const nu = rij.find((s) => s.soort === "nu") ?? rij.at(-1);
    stand = `Nog geen wet. ${nu ? `${nu.titel}: ${nu.sub.charAt(0).toLowerCase() + nu.sub.slice(1)}.` : "Geen procedurestappen in de bron."}`;
    if (typeof dossier.stand === "string" && dossier.stand && nu?.soort !== "onzeker") {
      stand = `${dossier.stand}.`;
      // Een lopend dossier: de laatste vastgelegde stappen uit het statusveld erbij; bij een afgelopen dossier staat alles al in de stand.
      if (!dossier.afloop && dossier.status?.nl) stand += ` ${dossier.status.nl}`;
    }
    if (nu?.soort === "onzeker") stand = `Nog geen wet. Laatste stap in de bron: ${nu.titel.replace(/ \(.*\)$/, "")}, ${datumNl(dossier.procedureStand.laatsteStapInBron?.datum) || "datum onbekend"}, nog zonder vastgelegd besluit. De stand is onzeker: gegevens van ${datumNl(dossier.procedureStand.bronversie)}, recentere stappen kunnen nog ontbreken.`;
    else if (dossier.procedureStand?.mogelijkVerouderd) stand += ` Stand van de officiële gegevens op ${datumNl(dossier.procedureStand.bronversie)}, recentere stappen kunnen nog ontbreken.`;
  }
  return { soort: oorsprongNl(o), wat: watZonderHerhaling(dossier, wat, thema), vanWie: isoNl(vanWie), stand: isoNl(stand), wet, via493: via493(dossier) };
}

/** "Wat we (nog) niet weten": uit de onbekend-markeringen, procedureStand.mogelijkVerouderd en de stemmingsgegevens. */
export function onbekendLijst(dossier) {
  const l = [];
  const wet = !isOnbekend(dossier.afkondiging);
  const nvt = (x) => x?.nietVanToepassing === true;
  if (!wet && !dossier.afloop) {
    if (isOnbekend(dossier.uitkomst)) l.push("Of en wanneer dit wet wordt: er is nog geen afkondiging in de bron.");
    else if (dossier.uitkomst.definitief === false) l.push(`Of de tekst nog verder wordt behandeld: ${isoNl(dossier.uitkomst.nl)}`);
    if (isOnbekend(dossier.conseilConstitutionnel) && !nvt(dossier.conseilConstitutionnel)) l.push("Of de Grondwettelijke raad (Conseil constitutionnel) wordt ingeschakeld: er is geen uitspraak in de bron.");
  }
  if (dossier.procedureStand?.mogelijkVerouderd) l.push(`Of er recentere stappen zijn: stand van de officiële gegevens op ${datumNl(dossier.procedureStand.bronversie)}, recentere stappen kunnen nog ontbreken. ${dossier.procedureStand.toelichting ?? ""}`.trim());
  if (isOnbekend(dossier.inwerkingtreding) && !nvt(dossier.inwerkingtreding)) l.push("Wanneer de regels ingaan: de bronnen noemen geen datum van inwerkingtreding.");
  if (isOnbekend(dossier.senaat) && !nvt(dossier.senaat) && dossier.senaat?.reden) l.push(`Wat de Senaat met dit dossier doet: ${dossier.senaat.reden.charAt(0).toLowerCase() + dossier.senaat.reden.slice(1)}`);
  for (const s of dossier.stemmingen?.lijst ?? []) {
    if (s.rol === "besluit" && !isMotie(s) && isOnbekend(s.fracties)) {
      l.push(kamerNl(s.kamer) === "Senaat"
        ? `Hoe de senatoren per fractie stemden op ${datumNl(s.datum)}: dat staat niet in de open gegevens van de Senaat.`
        : `Hoe de fracties stemden op ${datumNl(s.datum)} in de ${kamerNl(s.kamer)}: ${s.fracties?.reden ?? "niet in de bron"}`);
    }
  }
  if (senaatNoot(dossier)) l.push("Hoe de senatoren per fractie stemden: dat staat niet in de open gegevens van de Senaat.");
  if ((dossier.stemmingen?.afwijkingen ?? 0) > 0) l.push(`Bij ${dossier.stemmingen.afwijkingen} stemming(en) tellen de fractietotalen niet exact op; die tonen we niet als waarheid.`);
  if (!(dossier.stemmingen?.aantal > 0)) l.push("Hoe er gestemd is: er zijn in de bron nog geen stemmingen over dit dossier.");
  const k = keuzeVoorTegen(dossier);
  if (k.heeftVeld && !k.stemming && dossier.stemmingen?.aantal > 0) {
    l.push(`De stemverklaringen van de fracties (voor en tegen, in hun eigen woorden): ${k.reden ? k.reden.charAt(0).toLowerCase() + k.reden.slice(1).replace(/[.\s]+$/, "") + ". " : ""}Daarom staat er bij dit dossier geen blok met voor en tegen.`);
  } else if (k.stemming && !voorTegen(dossier, k.stemming)) {
    l.push(`De stemverklaringen van de fracties (voor en tegen, in hun eigen woorden) bij de stemming van ${datumNl(k.stemming.datum)}: die vonden we niet in het verslag van de Nationale Assemblee, of dit verslag is er nog niet. Daarom staat er bij dit dossier geen blok met voor en tegen.`);
  }
  return l.map(isoNl);
}

/** Bronnenlijst voor het ingeklapte blok onderaan: [{titel, url}], zonder dubbelen. */
export function bronnenLijst(dossier) {
  const uit = [];
  const voeg = (titel, url) => { if (url && /^https?:\/\//.test(url) && !uit.some((x) => x.url === url)) uit.push({ titel, url }); };
  voeg("Nationale Assemblee (Assemblée nationale), wetsdossier", dossier.titelBron?.url ?? dossier.bronnen?.dossierAN);
  for (const s of hoofdStemmingen(dossier).slice(0, 3)) voeg(`${kamerMetFr(s.kamer)}, stemming van ${datumNl(s.datum)}`, s.bron?.url);
  voeg("Senaat (Sénat), wetsdossier", dossier.senaat?.dossierUrl);
  voeg(`Grondwettelijke raad (Conseil constitutionnel), beslissing ${dossier.conseilConstitutionnel?.nummer ?? ""} DC`.replace("  ", " "), dossier.conseilConstitutionnel?.url);
  voeg("Journal officiel, afkondiging", dossier.afkondiging?.jo?.url);
  voeg("Assemblée nationale, open data (amendementen)", dossier.amendementen?.assembleeNationale?.bron?.url);
  voeg("Assemblée nationale, open data (stemmingen)", dossier.bronnen?.scrutinsAN);
  return uit;
}

/**
 * Welke stemming krijgt het blok "Voor en tegen"? Het veld voorTegenKeuze van de gegevensbouwer beslist (niet automatisch de
 * hoofdstemming): { stemming, melding, reden, heeftVeld }. stemmingId null betekent: geen blok. Zonder het veld (oudere gegevens)
 * geldt de nieuwste hoofdstemming.
 */
export function keuzeVoorTegen(dossier) {
  const v = dossier?.voorTegenKeuze;
  if (!v || typeof v !== "object") return { heeftVeld: false, stemming: hoofdStemmingen(dossier)[0] ?? null, melding: "", reden: "" };
  const stemming = v.stemmingId ? (dossier?.stemmingen?.lijst ?? []).find((x) => x.id === v.stemmingId) ?? null : null;
  return { heeftVeld: true, stemming, melding: isoNl(tekstUitVeld(v.meldingNl)), reden: isoNl(tekstUitVeld(v.reden)) };
}

const GROEPEN = [["voor", "Stemden voor", "v", "fractie"], ["tegen", "Stemden tegen", "t", "fractie"], ["onthouding", "Onthielden zich", "o", "fractie"], ["geen", "Brachten geen stem uit", "n", "fractie"]];
/**
 * Het blok "Voor en tegen" voor een stemming: de fracties met een gevonden stemverklaring ingedeeld naar wat de fractie
 * feitelijk meestemde (voor, tegen, onthouden), in de volgorde van de fractiegrootte; plus de fracties zonder verklaring.
 * Geeft null als er niets te tonen is.
 */
export function voorTegen(dossier, stemming) {
  const sv = dossier?.stemverklaringen?.[stemming?.id];
  if (!sv || sv.status !== "ok" || !sv.fracties?.length) return null;
  const grootte = new Map(fractieRijen(stemming).map((r, i) => [r.afkorting, i]));
  const volledig = new Map(fractieRijen(stemming).map((r) => [r.afkorting, r]));
  const op = (a, b) => (grootte.get(a.afkorting) ?? 99) - (grootte.get(b.afkorting) ?? 99);
  const verrijk = (f) => ({
    ...f,
    vertalingNl: typeof f.vertalingNl === "string" && f.vertalingNl.trim() ? f.vertalingNl.trim() : null,
    toelichtingNl: typeof f.toelichtingNl === "string" && f.toelichtingNl.trim() ? f.toelichtingNl.trim() : null,
    citaatSoort: f.citaatSoort ?? null,
    geenLetterlijk: f.citaatSoort === "geen-aankondiging" || f.citaatSoort === "onderwerp-zin" || f.citaatSoort === "eerste-zin" || (!f.citaatSoort && f.letterlijkeStemaankondiging === false),
    geenCitaat: f.citaatSoort === "geen-citaat" || f.citaatSoort === "geen-aankondiging" || !String(f.tekstFr ?? "").trim(),
    tegenspraak: f.komtOvereenMetStemming === false,
    verslagUrl: f.verslagUrl ?? sv.verslag?.url ?? null,
    naamVoluit: tekstUitVeld(f.naamVoluit) || volledig.get(f.afkorting)?.naamVoluit || f.naam || null,
    statusOfficieel: tekstUitVeld(f.statusOfficieel) || volledig.get(f.afkorting)?.statusOfficieel || null,
    onderwerpNl: tekstUitVeld(f.onderwerpNl) || null,
    tweede: f.tweedeAankondiging?.tekstFr ? { ...f.tweedeAankondiging, vertalingNl: typeof f.tweedeAankondiging.vertalingNl === "string" && f.tweedeAankondiging.vertalingNl.trim() ? f.tweedeAankondiging.vertalingNl.trim() : null, toelichtingNl: typeof f.tweedeAankondiging.toelichtingNl === "string" && f.tweedeAankondiging.toelichtingNl.trim() ? f.tweedeAankondiging.toelichtingNl.trim() : null } : null
  });
  const groepen = GROEPEN.map(([richting, titel, kleur]) => ({ richting, titel, kleur, fracties: sv.fracties.filter((f) => (f.richting || "geen") === richting).sort(op).map(verrijk) })).filter((g) => g.fracties.length);
  const soorten = sv.fracties.reduce((t, f) => { const k = f.citaatSoort === "stemaankondiging" ? "aankondiging" : f.citaatSoort === "eerste-zin" ? "eersteZin" : f.citaatSoort === "onderwerp-zin" ? "onderwerpZin" : (f.citaatSoort === "geen-citaat" || f.citaatSoort === "geen-aankondiging") ? "geenCitaat" : "andere"; t[k] = (t[k] ?? 0) + 1; return t; }, {});
  return { groepen, soorten, onderwerp: onderwerpZin(stemming), ontbreekt: [...(sv.ontbreekt ?? [])].sort(op).map((f) => (typeof f === "string" ? { afkorting: f, naam: "" } : f)), verslag: sv.verslag, behouden: !!sv.behouden };
}
