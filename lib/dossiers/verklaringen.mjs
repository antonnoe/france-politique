// Stemverklaringen ("Voor en tegen"): per fractie de stemaankondiging en de kernzin van de spreker, LETTERLIJK uit het
// officiële compte rendu van de Assemblée nationale (open data "Comptes rendus des débats", Syceron XML).
// Geen samenvatting, geen herschrijving, geen model, geen sleutel: alleen een vaste, hieronder beschreven regel.
//
// REGEL (versie REGEL_VERSIE; wijzigt de regel, dan wijzigt het versienummer):
//  1. Koppeling: de stemming (scrutin) heeft een seanceRef; het verslag met dezelfde seanceRef is het verslag van die zitting.
//  2. Sectie: het punt in het verslag waarvan de eigen titel exact "Explications de vote" is. Zijn het er meer dan één, dan kiezen
//     we dat waarvan de titel van het voorafgaande hoofdpunt (bijv. "Relance et décentralisation du logement") alleen woorden bevat
//     die ook in de titel van de stemming staan; lukt dat niet eenduidig, dan tonen we niets (liever geen blok dan een fout blok).
//  3. Elke fractie met een interventie in die sectie krijgt een vermelding (voor en tegen worden zo gelijk behandeld). Een interventie is een
//     alinea of reeks alinea's van een spreker met een fractieafkorting tussen haakjes (bijv. "M. Iñaki Echaniz (SOC)"); vervolgalinea's van
//     dezelfde spreker (zelfde acteur-id, na tussenwerpsels) horen erbij. Tussenwerpsels van anderen, de voorzitter en regeringsleden worden niet
//     meegenomen. Regie-aanwijzingen in cursief (bijv. "(Applaudissements ...)") worden weggelaten; verder blijft de tekst woordelijk.
//     Spreekt een fractie meer dan één keer, dan zoeken we in de volgorde van het verslag; de vermelding noemt de spreker van het citaat.
//  4. Stemaankondiging: de LAATSTE zin van de eerste interventie van de fractie waarin de eigen fractie (of "nous", "notre groupe", "je") een
//     stem aankondigt: votera/voterons/voteront/votons, "voter contre/pour", "ne votera pas", "s'abstiendra", of lijdend "ne sera pas voté".
//     Is er in de eerste interventie geen aankondiging, dan de eerste latere interventie van dezelfde fractie die er wel een heeft.
//  5. Kernzin: de dichtstbijzijnde volledige zin vóór de stemaankondiging (hoogstens vijf zinnen terug) die minstens 8 woorden en hoogstens 600
//     tekens telt, geen stemaankondiging is, niet eindigt op een dubbele punt of een weglatingsteken, niet met "…" of een kleine letter begint, geen inhoudsloze overgangszin is ("je vais vous expliquer
//     pourquoi", "voilà pourquoi") en niet begint met een voornaamwoord zonder antecedent ("elles", "ils", "ceux", "le reste", "cela", ...).
//     Liggen kernzin en aankondiging niet direct naast elkaar, dan staat tussen beide het teken "[…]".
//  6. Geen letterlijke stemaankondiging: dan citeren we de eerste volledige zin van minstens 12 woorden (hoogstens 600 tekens, geen fragment
//     dat met "…" of een kleine letter begint of op "…" eindigt, geen dank- of beleefdheidsformule) van de eerste interventie van de fractie, en de vermelding is gemarkeerd met letterlijkeStemaankondiging=false en citaatSoort="eerste-zin".
//  7. Controle: komt de aankondiging niet overeen met wat de fractie in de stemming feitelijk meestemde, dan blijft de vermelding staan met
//     komtOvereenMetStemming=false (we verbergen niets). Alle tekst moet letterlijk in de brontekst staan.
//  8. Alleen een fractie die in de sectie niet het woord voerde krijgt "geen stemverklaring gevonden in het verslag".
//  9. Vertaling: het Nederlands is door een model gemaakt en staat los van de Franse tekst (vertalingNl, vertalingBron, vertalingHash = hash van
//     de Franse tekst). Wijzigt de Franse tekst, dan past de hash niet meer en vervalt de vertaling (vertalingNl: null, "vertaling volgt").
import { load } from "cheerio";
import { createHash } from "node:crypto";

export const REGEL_VERSIE = 2;
export const VERTALING_BRON = "Claude, Franse tekst is leidend";
export const VERSLAG_URL = (uid) => `https://www.assemblee-nationale.fr/dyn/17/comptes-rendus/seance/${uid}`;
export const GEEN_VERKLARING = "geen stemverklaring gevonden in het verslag";

export const norm = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, " ").trim();
const woorden = (s) => (String(s).match(/[\p{L}\p{N}'-]+/gu) ?? []).length;

/**
 * Tekst van een element. Regie-aanwijzingen (tussen haakjes, deels cursief, bijv. "(Applaudissements sur les bancs du groupe X.)")
 * worden weggelaten; cursieve woorden in de gewone tekst (bijv. "statu quo") blijven staan. <br/> wordt een regeleinde.
 */
function tekstVan($, el) {
  const c = $(el).clone();
  c.find("italique").each((_, e) => { $(e).replaceWith("\u0001" + $(e).text() + "\u0002"); });
  c.find("br").replaceWith("\n");
  return c.text()
    .replace(/\u0001\s*\([^\u0001\u0002]*\)\s*\u0002/g, "")
    .replace(/\([^()]*\u0001[^()]*(?:\)|$)/gm, "")
    .replace(/[\u0001\u0002]/g, "")
    .replace(/\s*\((?:Applaudissements|Exclamations|Murmures|Rires|Protestations|Vives?\b|Sourires|Mouvements|Plusieurs|Quelques|Les députés|Mmes et MM|M\. [^()]*\bse lève)[^()]*\)/g, "")
    .replace(/[ \t\u00a0]+/g, " ").replace(/ *\n */g, "\n").trim();
}

const AFK = /^(?:M|Mme|Mmes|MM|Mlle|Dr|Pr|St|Ste|art|al|cf|n|nos|p|pp|vs|env)\.$/i;
/** Splitst op zinseinde (. ! ? …) gevolgd door een hoofdletter, « of regeleinde; afkortingen als "M." en "Mme" breken niet. */
export function zinnen(tekst) {
  const uit = [];
  for (const regel of String(tekst).split(/\n+/)) {
    const delen = regel.split(/(?<=[.!?…])\s+(?=[«"“A-ZÀ-ÝŒ\p{Lu}0-9])/u);
    let buf = "";
    for (const d of delen) {
      buf = buf ? buf + " " + d : d;
      const laatste = buf.split(/\s+/).at(-1);
      if (AFK.test(laatste)) continue;
      if (buf.trim()) uit.push(buf.trim());
      buf = "";
    }
    if (buf.trim()) uit.push(buf.trim());
  }
  return uit;
}

// Werkwoordsvormen van een stemaankondiging. "voter" (onbepaalde wijs) telt alleen met "contre/pour/en faveur" erachter of "ne pas" ervoor;
// het lijdend "(ne) sera (pas) voté" heeft de tekst zelf als onderwerp en heeft geen eigen-fractie-aanwijzing nodig.
const STEM_TOEKOMST = /\b(voteron[st]?|votera|voterai|voterons|votons|voteront|voterions)\b/;
const STEM_INFINITIEF = /\bvoter\b(?=\s+(?:\w+\s+){0,2}(?:contre|pour|en faveur|favorablement)\b)|\bne\s+(?:\w+\s+){0,2}pas\s+voter\b|\bne\s+pouvons\s+(?:pas\s+)?voter\b/;
const STEM_LIJDEND = /\b(?:ne\s+sera\s+pas|sera|ne\s+seront\s+pas|seront)\s+vot(?:e|ee|es|ees)\b/;
const STEM_ONTHOUDING = /\bs'abstien(?:dra|dront|drons|drai)\b|\babstien(?:dra|dront|drons|drai)\b|\babstenons\b|\bnous\s+abstiendrons\b/;
const STEM_WERKWOORD = new RegExp([STEM_TOEKOMST, STEM_INFINITIEF, STEM_LIJDEND, STEM_ONTHOUDING].map((r) => r.source).join("|"));
const EIGEN = /\b(notre groupe|nous|nos|je|mon groupe|nos collegues|les deputes du groupe)\b/;

/** Stemrichtingen (Set van "voor" | "tegen" | "onthouding") in een zin; leeg als de zin geen stem van de eigen fractie aankondigt. */
export function aankondigingRichtingen(zin, fractie) {
  // "n'ont pas voulu voter pour ..." beschrijft het verleden en kondigt niets aan.
  const n = norm(zin).replace(/\b(?:voulu|pu|refuse|choisi|decide|ose|accepte)\s+(?:\w+\s+)?voter\b/g, " ");
  if (!STEM_WERKWOORD.test(n)) return new Set();
  const uit = new Set();
  // Lijdende vorm: "Ce texte ne sera pas voté", de tekst is het onderwerp; de zin moet wel over de eigen stem gaan, dus "par notre groupe" of geen ander onderwerp.
  const lijdend = n.match(STEM_LIJDEND);
  if (lijdend && !/\b(si|quand|lorsque|des lors que)\b/.test(n.slice(0, lijdend.index))) { uit.add(/\bne\s+(?:sera|seront)\s+pas\b/.test(lijdend[0]) ? "tegen" : "voor"); return uit; }
  const eigenNaam = [fractie?.afkorting, fractie?.naam].filter(Boolean).map(norm)
    .flatMap((x) => [x, x.replace(/^(les|le|la|l')\s*/, "")]).filter((x) => x.length >= 2);
  const eerste = norm(fractie?.naam ?? "").replace(/^(les|le|la|l')\s*/, "").split(/[\s,]+/)[0];
  if (eerste && eerste.length >= 6) eigenNaam.push(eerste);
  // "le groupe" zonder naam erachter is de eigen fractie; "le groupe RN" is dat alleen als het de naam van de eigen fractie is (zie eigenNaam).
  const eigen = EIGEN.test(n) || /\b(?:le|ce) groupe(?!\s+[\p{Lu}])(?!\s+(?:les|la|le|l')\b)/u.test(String(zin).replace(/’/g, "'")) || eigenNaam.some((x) => new RegExp(`(^|[^a-z])${x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`).test(n));
  if (!eigen) return new Set();
  for (const deel of n.split(/;|\bmais\b|\bcertains\b|\bd'autres\b/)) {
    const m = deel.match(STEM_WERKWOORD);
    if (!m) continue;
    if (STEM_ONTHOUDING.test(m[0])) { uit.add("onthouding"); continue; }
    const voor = deel.slice(0, m.index).split(/\s+/).slice(-4).join(" ");
    if (/\b(si|quand|lorsque|lorsqu'|des lors que)\b/.test(deel.slice(0, m.index))) continue; // voorwaardelijk ("si nous votons ..."): geen aankondiging
    const na = deel.slice(m.index + m[0].length).split(/\s+/).slice(0, 8).join(" ");
    const genegeerd = (/\bne\b/.test(voor) && /^\s*(?:\w+\s+){0,2}pas\b/.test(na)) || /\bne\s+(?:\w+\s+){0,2}pas\s+voter\b/.test(m[0]) || /\bne\s+pouvons\b/.test(m[0]);
    if (/\bcontre\b/.test(na) || (genegeerd && !/\b(pour|en faveur|favorablement)\b/.test(na))) uit.add("tegen");
    else if (/\b(pour|en faveur|favorablement|oui)\b/.test(na)) uit.add("voor");
    else if (!genegeerd) uit.add("voor");
  }
  return uit;
}

/** Meerderheidsrichting van een fractie volgens de stemming; null bij gelijkstand of geen stemmen. */
export function feitelijkeRichting(f) {
  const l = [["voor", f.voor], ["tegen", f.tegen], ["onthouding", f.onthouding]].sort((a, b) => b[1] - a[1]);
  return l[0][1] > 0 && l[0][1] > l[1][1] ? l[0][0] : null;
}

const STOP = new Set(["de", "du", "des", "la", "le", "les", "l", "et", "en", "un", "une", "d", "au", "aux", "pour", "sur", "dans", "par", "projet", "loi", "proposition"]);
const kernwoorden = (s) => norm(s).replace(/[^a-z0-9' ]/g, " ").split(/[\s']+/).filter((w) => w.length >= 4 && !STOP.has(w));

/** Het verslag-id en de zitting-metadata uit een Syceron-XML (alleen kop). */
export function verslagKop(xml) {
  const g = (t) => new RegExp(`<${t}>([^<]*)</${t}>`).exec(xml.slice(0, 4000))?.[1] ?? null;
  return { uid: g("uid"), seanceRef: g("seanceRef"), datum: /^(\d{4})(\d{2})(\d{2})/.exec(g("dateSeance") ?? "")?.slice(1).join("-") ?? null };
}

/**
 * Bouwt de stemverklaringen van één stemming uit één verslag.
 * @param xml  de volledige Syceron-XML van het verslag
 * @param stemming  {id, datum, titelFr, fracties:[{fractie:{afkorting,naam}, voor,tegen,onthouding,nietStemmend}] | {onbekend}}
 * @returns {status, verslag, regelVersie, fracties:[], ontbreekt:[], meldingen:[]}
 */
export function bouwStemverklaringen(xml, stemming, opties = {}) {
  const kop = verslagKop(xml);
  const basis = { regelVersie: REGEL_VERSIE, verslag: { id: kop.uid, datum: kop.datum, url: kop.uid ? VERSLAG_URL(kop.uid) : null, naam: "Assemblée nationale, compte rendu intégral (open data)" }, fracties: [], ontbreekt: [], meldingen: [] };
  const fr = Array.isArray(stemming.fracties) ? stemming.fracties.filter((f) => f.fractie?.afkorting) : [];
  if (!fr.length) return { ...basis, status: "geen-fracties", meldingen: ["Fractietotalen van de stemming zijn niet beschikbaar of niet gecontroleerd."] };

  const $ = load(xml, { xmlMode: true });
  const punten = $("point").toArray();
  let hoofd = null; const kandidaten = [];
  for (const p of punten) {
    if ($(p).attr("nivpoint") === "1") hoofd = tekstVan($, $(p).children("texte"));
    if (norm(tekstVan($, $(p).children("texte"))) === "explications de vote") kandidaten.push({ p, hoofd });
  }
  let sectie = null;
  if (kandidaten.length === 1) sectie = kandidaten[0].p;
  else if (kandidaten.length > 1) {
    const titel = new Set(kernwoorden(stemming.titelFr));
    const pas = kandidaten.filter((k) => { const w = kernwoorden(k.hoofd ?? ""); return w.length > 0 && w.every((x) => titel.has(x)); });
    if (pas.length === 1) sectie = pas[0].p;
  }
  if (!sectie) return { ...basis, status: "geen-sectie", ontbreekt: fr.map((f) => ({ afkorting: f.fractie.afkorting, naam: f.fractie.naam, reden: "geen sectie met stemverklaringen voor deze stemming in het verslag" })), meldingen: [kandidaten.length ? "Meerdere secties 'Explications de vote' in het verslag en geen eenduidige koppeling aan deze stemming." : "Het verslag bevat geen sectie 'Explications de vote' voor deze stemming."] };

  // Interventies per fractie, in de volgorde van het verslag. Een interventie = alinea's van één spreker (zelfde acteur-id) achter elkaar.
  const perGroep = new Map();
  let huidig = null;
  for (const para of $(sectie).children("paragraphe").toArray()) {
    const a = $(para);
    const code = a.attr("code_grammaire") ?? "";
    const o = a.children("orateurs").children("orateur").first();
    const naam = o.children("nom").text().trim(), id = o.children("id").text().trim();
    if (a.attr("roledebat") === "president" || /^(M\. le président|Mme la présidente|M\. le vice-président|Mme la vice-présidente)/.test(naam) || /^ANN_|^SUSP|^PRES/.test(code)) { huidig = null; continue; }
    if (/^INTERRUPTION/.test(code)) continue;
    const label = /\(([^()]+)\)\s*$/.exec(naam)?.[1];
    if (label) {
      const sleutel = norm(label);
      huidig = { sleutel, id, naam: naam.replace(/\s*\([^()]+\)\s*$/, ""), label, alineas: [] };
      if (!perGroep.has(sleutel)) perGroep.set(sleutel, []);
      perGroep.get(sleutel).push(huidig);
    } else if (huidig && id && huidig.id === id) { /* vervolg van dezelfde spreker */ }
    else { huidig = null; continue; }
    huidig.alineas.push({ ref: a.attr("id_syceron"), tekst: tekstVan($, a.children("texte")) });
  }

  const meldingen = [];
  const perAfk = new Map((stemming.fracties ?? []).filter((f) => f.fractie?.afkorting).map((f) => [norm(f.fractie.afkorting), f]));
  const resultaat = []; const ontbreekt = [];
  // Alle fracties van de stemming (ook die niet stemden) die niet het woord voerden: eerlijk "geen stemverklaring gevonden".
  for (const f of Array.isArray(stemming.fracties) ? stemming.fracties : []) {
    if (!f.fractie?.afkorting || perGroep.has(norm(f.fractie.afkorting))) continue;
    ontbreekt.push({ afkorting: f.fractie.afkorting, naam: f.fractie.naam, reden: GEEN_VERKLARING, ...(f.voor + f.tegen + f.onthouding === 0 ? { geenStemmenUitgebracht: true } : {}) });
  }
  // Elke fractie met een interventie krijgt een vermelding, in vaste volgorde: eerst de fracties van de stemming (zoals daar), dan overige labels.
  const volgorde = [...(stemming.fracties ?? []).filter((f) => f.fractie?.afkorting).map((f) => norm(f.fractie.afkorting)), ...[...perGroep.keys()].filter((k) => !perAfk.has(k))].filter((k) => perGroep.has(k));
  for (const sleutel of volgorde) {
    const ivs = perGroep.get(sleutel);
    const f = perAfk.get(sleutel) ?? null;
    const fractie = f?.fractie ?? { afkorting: ivs[0].label, naam: null };
    if (!f) meldingen.push(`Spreker met fractielabel "${ivs[0].label}" staat niet in de stemming; vermelding zonder stemgegevens.`);
    const lijsten = ivs.map((iv) => { const l = []; for (const al of iv.alineas) for (const z of zinnen(al.tekst)) l.push({ tekst: z, ref: al.ref }); return l; });
    // 4. de eerste interventie met een stemaankondiging; daarin de laatste aankondigingszin
    let gekozen = null;
    for (let k = 0; k < ivs.length && !gekozen; k++) {
      const lijst = lijsten[k];
      for (let i = lijst.length - 1; i >= 0; i--) { const r = aankondigingRichtingen(lijst[i].tekst, fractie); if (r.size) { gekozen = { k, idx: i, richt: r }; break; } }
    }
    const feit = f ? feitelijkeRichting(f) : null;
    let aank = null, kern = null, tekstFr, citaat, paragraaf, soort, richt = null, sprekerIv;
    if (gekozen) {
      const lijst = lijsten[gekozen.k]; sprekerIv = ivs[gekozen.k]; richt = gekozen.richt;
      aank = lijst[gekozen.idx];
      for (let j = gekozen.idx - 1; j >= Math.max(0, gekozen.idx - 5) && !kern; j--) if (kernzinGeschikt(lijst[j].tekst)) kern = { ...lijst[j], j };
      tekstFr = kern ? `${kern.tekst}${kern.j === gekozen.idx - 1 ? " " : " […] "}${aank.tekst}` : aank.tekst;
      citaat = aank; paragraaf = { aankondiging: aank.ref, kernzin: kern?.ref ?? null, citaat: aank.ref }; soort = "stemaankondiging";
    } else {
      sprekerIv = ivs[0];
      const eerste = lijsten[0].find((z) => woorden(z.tekst) >= 12 && z.tekst.length <= 600 && !/^[(\[]/.test(z.tekst) && volledigeZin(z.tekst) && !BELEEFD.test(z.tekst));
      if (!eerste) { meldingen.push(`${fractie.afkorting}: de fractie sprak, maar de interventie bevat geen volledige zin van minstens 12 woorden; alleen de spreker is vermeld.`); }
      citaat = eerste ?? null; tekstFr = eerste?.tekst ?? null; paragraaf = { aankondiging: null, kernzin: null, citaat: eerste?.ref ?? null }; soort = eerste ? "eerste-zin" : "geen-citaat";
    }
    const volledig = norm(ivs.flatMap((iv) => iv.alineas.map((x) => x.tekst)).join(" "));
    for (const deel of [aank?.tekst, kern?.tekst, citaat?.tekst].filter(Boolean)) if (!volledig.includes(norm(deel).slice(0, 60))) throw new Error(`citaat niet terug te vinden in de brontekst (${fractie.afkorting})`);
    const aangekondigd = richt ? [...richt] : [];
    resultaat.push({
      afkorting: fractie.afkorting, naam: fractie.naam, fractieInStemming: !!f, richting: feit,
      letterlijkeStemaankondiging: !!gekozen, citaatSoort: soort, aangekondigd,
      komtOvereenMetStemming: gekozen && feit ? aangekondigd.includes(feit) : null,
      opmerkingNl: gekozen ? null : "Geen letterlijke stemaankondiging in het verslag; hieronder staat de eerste volledige zin van de spreker.",
      spreker: { naam: sprekerIv.naam, id: sprekerIv.id }, aantalInterventiesVanGroep: ivs.length,
      aankondiging: aank?.tekst ?? null, kernzin: kern?.tekst ?? null, tekstFr,
      paragraaf, verslagUrl: basis.verslag.url,
      vertalingNl: null, vertalingBron: null, vertalingHash: null
    });
  }
  for (const r of resultaat) zetVertaling(r, opties.vertalingen);
  return { ...basis, status: resultaat.length ? "ok" : "geen-verklaringen", sectieRef: $(sectie).attr("id_syceron") ?? null, fracties: resultaat, ontbreekt, meldingen };
}

/** Een volledige zin begint niet met een weglatingsteken of een kleine letter en eindigt niet op een weglatingsteken (dan is het een fragment rond een onderbreking). */
const volledigeZin = (z) => !/(?:…|\.\.\.)$/.test(z.trim()) && !/^(?:…|\.\.\.)/.test(z.trim()) && !/^[a-zà-ÿ]/.test(z.trim().replace(/^[«"“\s]+/, ""));
/** Beleefdheids- en dankformules zijn geen inhoud (alleen gebruikt bij de terugvalzin). */
const BELEEFD = /^(?:permettez-moi|je tiens à|je voudrais|cher |chère |chers |chères |madame |monsieur |mesdames |merci|à mon tour|mes chers)|\bremerci/i;
const KERN_VOORNAAMWOORD = /^(elles?|ils?|ceux|celles?|celui|cela|ça|ce dernier|cette dernière|le reste|les autres|le premier|la première|le second|la seconde|ainsi|c'est|ce sont)\b/;
const KERN_INHOUDSLOOS = /^(je vais vous expliquer|je vais vous dire|nous allons voir|voici pourquoi|voilà pourquoi|voila pourquoi|et pourquoi|pourquoi\b)/;
/** Een zin is geschikt als kernzin: minstens 8 woorden, hoogstens 600 tekens, geen stemaankondiging, geen overgangszin, geen voornaamwoord zonder antecedent. */
export function kernzinGeschikt(zin) {
  const n = norm(zin).replace(/^[«"“\s-]+/, "");
  return volledigeZin(zin) && woorden(zin) >= 8 && zin.length <= 600 && !STEM_WERKWOORD.test(n) && !/[:]$/.test(zin.trim()) && !KERN_INHOUDSLOOS.test(n) && !KERN_VOORNAAMWOORD.test(n);
}

/** Hash van de Franse tekst waaraan een vertaling gekoppeld is. */
export const tekstHash = (t) => createHash("sha256").update(String(t ?? "").normalize("NFC").replace(/\s+/g, " ").trim()).digest("hex").slice(0, 32);

/** Koppelt een bestaande vertaling aan de vermelding, alleen als de hash van de Franse tekst klopt; anders blijft het "vertaling volgt" (null). */
function zetVertaling(r, vertalingen) {
  r.vertalingHash = r.tekstFr ? tekstHash(r.tekstFr) : null;
  const v = r.vertalingHash ? vertalingen?.[r.vertalingHash] : null;
  if (v?.vertalingNl && v.vertalingBron === VERTALING_BRON) { r.vertalingNl = v.vertalingNl; r.vertalingBron = VERTALING_BRON; }
  else { r.vertalingNl = null; r.vertalingBron = null; }
}

/** Controle voor de poort naar de opslag: alles letterlijk, consistent met de stemming, vertaling alleen met bronvermelding en passende hash. */
export function valideerStemverklaringen(sv, stemming) {
  const p = [];
  if (!sv || typeof sv !== "object") return ["stemverklaringen ontbreken"];
  if (sv.regelVersie !== REGEL_VERSIE) p.push("onbekende regelversie");
  if (!sv.verslag?.id || !/^https:\/\/www\.assemblee-nationale\.fr\//.test(sv.verslag?.url ?? "")) p.push("verslag zonder id of officiële link");
  const groepen = new Map((Array.isArray(stemming?.fracties) ? stemming.fracties : []).map((f) => [f.fractie?.afkorting, f]));
  const gezien = new Set();
  for (const r of sv.fracties ?? []) {
    if (gezien.has(r.afkorting)) p.push("dubbele fractie " + r.afkorting); gezien.add(r.afkorting);
    const f = groepen.get(r.afkorting);
    if (!f && r.fractieInStemming) p.push("fractie niet in de stemming: " + r.afkorting);
    if (!r.spreker?.naam) p.push("vermelding zonder spreker: " + r.afkorting);
    if (r.citaatSoort === "stemaankondiging") {
      if (!r.aankondiging || !r.tekstFr?.includes(r.aankondiging) || !r.paragraaf?.aankondiging || r.letterlijkeStemaankondiging !== true) p.push("onvolledige stemaankondiging: " + r.afkorting);
      if (r.kernzin && !r.tekstFr?.includes(r.kernzin)) p.push("kernzin niet in tekst: " + r.afkorting);
      if (f && r.komtOvereenMetStemming !== (feitelijkeRichting(f) ? r.aangekondigd?.includes(feitelijkeRichting(f)) : null)) p.push("overeenstemming met de stemming klopt niet: " + r.afkorting);
    } else if (r.citaatSoort === "eerste-zin") {
      if (!r.tekstFr || r.aankondiging || r.letterlijkeStemaankondiging !== false || !r.paragraaf?.citaat) p.push("onvolledig citaat (eerste zin): " + r.afkorting);
    } else if (r.citaatSoort === "geen-citaat") {
      if (r.tekstFr) p.push("citaat aanwezig bij soort geen-citaat: " + r.afkorting);
    } else p.push("onbekende citaatsoort: " + r.afkorting);
    if (r.vertalingNl !== null) {
      if (typeof r.vertalingNl !== "string" || !r.vertalingNl.trim()) p.push("lege vertaling: " + r.afkorting);
      else if (r.vertalingBron !== VERTALING_BRON) p.push("vertaling zonder bronvermelding: " + r.afkorting);
      else if (!r.tekstFr || r.vertalingHash !== tekstHash(r.tekstFr)) p.push("vertaling hoort niet bij de huidige Franse tekst: " + r.afkorting);
    } else if (r.vertalingBron) p.push("vertalingbron zonder vertaling: " + r.afkorting);
  }
  return p;
}

/** Index seanceRef -> {naam (bestand in de zip), uid} over alle verslagen in de zip (alleen de kop wordt gelezen). */
export function verslagIndex(zip) {
  const m = new Map();
  for (const naam of zip.namen()) {
    if (!/\.xml$/.test(naam)) continue;
    const kop = verslagKop(zip.lees(naam).subarray(0, 4000).toString("utf8"));
    if (kop.seanceRef) m.set(kop.seanceRef, { naam, uid: kop.uid });
  }
  return m;
}

/** Hoofdstemmingen waarvoor stemverklaringen worden gezocht: Assemblée nationale, rol "besluit", geen motie. */
export const heeftStemverklaringen = (s) => (s?.kamerCode === "AN" || s?.kamer === "Assemblée nationale") && s.rol === "besluit" && !/motion/i.test(s.titelFr ?? "");

/**
 * Per stemming-id de stemverklaringen. `seanceRefVan(id)` geeft de seanceRef van het scrutin; `leesVerslag(naam)` de XML.
 * Een fout bij één stemming raakt de andere niet: die krijgt status "controle-mislukt" (de verwerker behoudt dan de vorige goede versie).
 */
export function bouwStemverklaringenVoorDossier(stemmingen, { index, seanceRefVan, leesVerslag, vertalingen = {} }) {
  const uit = {};
  for (const st of stemmingen.filter(heeftStemverklaringen)) {
    try {
      const ref = seanceRefVan(st.id), v = ref ? index.get(ref) : null;
      if (!v) { uit[st.id] = { regelVersie: REGEL_VERSIE, status: "geen-verslag", fracties: [], ontbreekt: [], meldingen: ["Er is in de open data geen verslag van deze zitting gevonden."], verslag: null }; continue; }
      const sv = bouwStemverklaringen(leesVerslag(v.naam), st, { vertalingen });
      const problemen = valideerStemverklaringen(sv, st);
      uit[st.id] = problemen.length ? { regelVersie: REGEL_VERSIE, status: "controle-mislukt", fracties: [], ontbreekt: [], meldingen: problemen, verslag: sv.verslag } : sv;
    } catch (e) {
      uit[st.id] = { regelVersie: REGEL_VERSIE, status: "controle-mislukt", fracties: [], ontbreekt: [], meldingen: ["verwerking mislukt: " + String(e?.message ?? e).slice(0, 200)], verslag: null };
    }
  }
  return uit;
}
