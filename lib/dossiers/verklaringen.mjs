// Stemverklaringen ("Voor en tegen"): per fractie ALLEEN de stemaankondiging van de spreker, LETTERLIJK uit het
// officiële compte rendu van de Assemblée nationale (open data "Comptes rendus des débats", Syceron XML). Besluiten opdrachtgever 04-12-2026 (22:42: keuze B; 22:58: nooit inkorten, alleen zinnen over het eigen stemgedrag, bij meerdere de eerste),
// geen kernzin, geen onderwerp-zin, geen terugvalzin: anders blijft er een risico dat de onafhankelijke neutraliteit wordt betwijfeld.
// Geen samenvatting, geen herschrijving, geen model, geen sleutel: alleen een vaste, hieronder beschreven regel.
//
// REGEL (versie REGEL_VERSIE; wijzigt de regel, dan wijzigt het versienummer). De tekst hieronder is woordelijk dezelfde als REGEL_TEKST
// (die het scherm toont) en als de sectie "Voor en tegen: de regel" in docs/implementation.md; een test bewaakt dat ze gelijk blijven.
//  Per fractie staat alleen de stemaankondiging van de spreker, woordelijk en volledig uit het verslag, met de naam van de spreker, een link naar de alinea in het verslag en een Nederlandse vertaling. De Franse tekst staat achter een klik.
//  Een stemaankondiging is een zin waarin de spreker zegt hoe de eigen fractie stemt: voor of tegen stemmen, zich onthouden, de tekst steunen, goedkeuren, verwerpen of zich ertegen verzetten, of kort en klaar "voor ons is het ja of nee". Alleen zinnen over het eigen stemgedrag tellen. Een zin over de uitkomst of een oordeel over de tekst ("deze begroting wordt niet aangenomen", "ze verdient het om te worden verworpen", "niemand zal ervoor stemmen"), een zin over een andere tekst of een ander moment, een voorwaardelijke of algemene zin, en een vraag, telt niet.
//  Staan er in het betoog meerdere zinnen die aankondigen hoe de fractie stemt, dan telt de eerste. Is de stem van de fractie verdeeld en zegt de spreker dat in twee zinnen (bijvoorbeeld een deel voor en de rest onthouding), dan staan beide zinnen er, in de volgorde van het verslag.
//  Een aankondiging wordt nooit ingekort: de zin staat er volledig, in de eigen woorden van de fractie, ook als er een verwijt aan anderen in staat. Het teken […] markeert alleen nog een weggelaten tussenroep van een ander in het betoog van de spreker, nooit iets uit de zin zelf.
//  Er staat geen kernzin, geen zin over het onderwerp en geen samenvatting: France Politique kiest geen argumenten en weegt niet.
//  Sprak een fractie wel maar kondigde zij niet in een zin aan hoe ze stemt, dan staan de spreker en een link naar het verslag er, met de melding "Geen letterlijke stemaankondiging gevonden; lees het betoog in het verslag."
//  Een fractie die niet sprak in de stemverklaringen, staat vermeld met "Sprak niet in de stemverklaringen."
//  Er wordt niets herschreven; alleen regie-aanwijzingen zoals (Applaudissements) zijn weggelaten. Het Nederlands is een vertaling door Claude (AI); de Franse tekst is leidend.
// Techniek: koppeling stemming-verslag via seanceRef; sectie "Explications de vote"; interventies per fractie (alinea's van dezelfde spreker, ook na een
// onderbreking); aankondigingen worden herkend in `aankondigingRichtingen` en getoetst in `aankondigingAfwijzing` (andere tekst, ander moment, voorwaardelijk,
// algemeen of een vraag: afgewezen en bewaard in afgewezenAankondigingen); nooit inkorten; de EERSTE geldige zin telt, bij een verdeelde stem (`verdeeldeStem`) ook een tweede;
// verslagUrl eindigt op #<paragraaf> van de aankondiging (zonder aankondiging: van de eerste alinea van de spreker); elke zin moet letterlijk in de brontekst staan;
// vertalingen horen bij de hash van de Franse tekst.
import { load } from "cheerio";
import { createHash } from "node:crypto";

export const REGEL_VERSIE = 6;
/** De regel in gewone taal: dezelfde regels staan in de code-opmerking bovenaan, op het scherm (VoorTegen.js) en in docs/implementation.md. */
export const REGEL_TEKST = [
  "Per fractie staat alleen de stemaankondiging van de spreker, woordelijk en volledig uit het verslag, met de naam van de spreker, een link naar de alinea in het verslag en een Nederlandse vertaling. De Franse tekst staat achter een klik.",
  "Een stemaankondiging is een zin waarin de spreker zegt hoe de eigen fractie stemt: voor of tegen stemmen, zich onthouden, de tekst steunen, goedkeuren, verwerpen of zich ertegen verzetten, of kort en klaar \"voor ons is het ja of nee\". Alleen zinnen over het eigen stemgedrag tellen. Een zin over de uitkomst of een oordeel over de tekst (\"deze begroting wordt niet aangenomen\", \"ze verdient het om te worden verworpen\", \"niemand zal ervoor stemmen\"), een zin over een andere tekst of een ander moment, een voorwaardelijke of algemene zin, en een vraag, telt niet.",
  "Staan er in het betoog meerdere zinnen die aankondigen hoe de fractie stemt, dan telt de eerste. Is de stem van de fractie verdeeld en zegt de spreker dat in twee zinnen (bijvoorbeeld een deel voor en de rest onthouding), dan staan beide zinnen er, in de volgorde van het verslag.",
  "Een aankondiging wordt nooit ingekort: de zin staat er volledig, in de eigen woorden van de fractie, ook als er een verwijt aan anderen in staat. Het teken […] markeert alleen nog een weggelaten tussenroep van een ander in het betoog van de spreker, nooit iets uit de zin zelf.",
  "Er staat geen kernzin, geen zin over het onderwerp en geen samenvatting: France Politique kiest geen argumenten en weegt niet.",
  "Sprak een fractie wel maar kondigde zij niet in een zin aan hoe ze stemt, dan staan de spreker en een link naar het verslag er, met de melding \"Geen letterlijke stemaankondiging gevonden; lees het betoog in het verslag.\"",
  "Een fractie die niet sprak in de stemverklaringen, staat vermeld met \"Sprak niet in de stemverklaringen.\"",
  "Er wordt niets herschreven; alleen regie-aanwijzingen zoals (Applaudissements) zijn weggelaten. Het Nederlands is een vertaling door Claude (AI); de Franse tekst is leidend."
];
export const VERTALING_BRON = "Claude, Franse tekst is leidend";
export const VERSLAG_URL = (uid) => `https://www.assemblee-nationale.fr/dyn/17/comptes-rendus/seance/${uid}`;
export const GEEN_VERKLARING = "sprak niet in de stemverklaringen";
export const GEEN_AANKONDIGING = "Geen letterlijke stemaankondiging gevonden; lees het betoog in het verslag.";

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
    .replace(/\s*\((?:M\.|Mme|MM\.|Mmes)\s[^()]*?\b(?:applaudi\w*|s['’]exclam\w*|protest\w*|interromp\w*|rit|rient|sourit|répond\w*)\b[^()]*\)/g, "")
    .replace(/\s*\((?:Applaudissements|Exclamations|Murmures|Rires|Protestations|Vives?\b|Sourires|Mouvements|Plusieurs|Quelques|Les députés|Mmes et MM|M\. [^()]*\bse lève)[^()]*\)/g, "")
    .replace(/[ \t\u00a0]+/g, " ").replace(/ *\n */g, "\n").replace(/ ,/g, ",").trim();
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
const STEM_TOEKOMST = /\b(voteron[st]?|votera|voterai|voterons|voteront|voterions)\b/;
// Tegenwoordige tijd "votons" alleen als de zin zelf zegt hoe er gestemd wordt ("nous votons contre", "nous ne votons pas ce texte"); "le texte sur lequel nous votons" en "nous ne votons pas sur la copie finale" beschrijven het stemmoment en kondigen niets aan (regelversie 6).
const STEM_PRESENT = /\bvotons(?=\s+(?:\w+\s+){0,3}?(?:contre|pour|en faveur|oui|non)\b)|(?<=\bne\s)votons(?=\s+pas\s+(?:ce|cette|le|la|ces|son|sa|notre|votre)\b)/;
const STEM_INFINITIEF = /\bvoter\b(?=\s+(?:\w+\s+){0,2}(?:contre|pour|en faveur|favorablement)\b)|\bne\s+(?:\w+\s+){0,2}pas\s+voter\b|\bne\s+pouvons\s+(?:pas\s+)?voter\b/;
const STEM_LIJDEND = /\b(?:ne\s+sera\s+pas|sera|ne\s+seront\s+pas|seront)\s+vot(?:e|ee|es|ees)\b/;
const STEM_ONTHOUDING = /\bs'abstien(?:dra|dront|drons|drai)\b|\babstien(?:dra|dront|drons|drai)\b|\babstenons\b|\bnous\s+abstiendrons\b/;
// Regelversie 4 (Z1): ook "participer au rejet", rejeter, soutenir, approuver, s'opposer à (met de tekst als lijdend voorwerp) en "mérite d'être rejeté/adopté".
// Elke vorm geldt alleen met de eigen fractie als onderwerp (nous, notre groupe, les députés du groupe X, de naam van de fractie) en, behalve bij "participer au rejet",
// met een object dat de tekst zelf is (ce texte, ce budget, cette loi ...): "nous soutenons les agriculteurs" kondigt geen stem aan.
const STEM_DEELNAME = /\bparticipe(?:r|ra|rai|rons|ront)\s+(?:a|au)\s+(?:(?:ce|son|le|un|notre)\s+)?rejet\b/;
const STEM_VERWERP = /\brejett?(?:era|erai|erons|eront)\b|\brejetons\b|\brejeter\b/;
const STEM_STEUN = /\bsoutien(?:dra|drai|drons|dront)\b|\bsoutenons\b|\bsoutenir\b|\bapprouv(?:era|erai|erons|eront|ons)\b|\bapprouver\b/;
const STEM_VERZET = /\bs'oppos(?:era|erai|erons|eront|er)\b|\bnous\s+(?:nous\s+)?oppos(?:erons|ons)\b/;
const STEM_VERDIENT = /\b(ne\s+)?merite(?:nt)?\s+(?:pas\s+|donc\s+)?d'etre\s+(rejete|adopte|vote)(?:e|s|es)?\b/;
const TEKST_OBJECT = /^\W*(?:\w+\s+){0,2}?(?:ce|cet|cette|ces|le|la|l'|les|un|une|son|sa|notre|ledit|ladite)\s*(?:\w+\s+){0,4}(?:texte|projet|budget|loi|proposition|plfss?|reforme|dispositif|mesure|article|amendement)\b/;
// Regelversie 5: korte vorm "pour nous, c'est non" / "c'est oui"; alleen met de eigen fractie als onderwerp (nous, notre groupe) en nooit in een vraag.
const STEM_BINAIR = /\bc'est\s+(non|oui)\b/;
const STEM_OUD = new RegExp([STEM_TOEKOMST, STEM_PRESENT, STEM_INFINITIEF, STEM_LIJDEND, STEM_ONTHOUDING].map((r) => r.source).join("|"));
const STEM_WERKWOORD = new RegExp([STEM_TOEKOMST, STEM_PRESENT, STEM_INFINITIEF, STEM_LIJDEND, STEM_ONTHOUDING, STEM_DEELNAME, STEM_VERWERP, STEM_STEUN, STEM_VERZET, STEM_VERDIENT, STEM_BINAIR].map((r) => r.source).join("|"));
const EIGEN = /\b(notre groupe|nous|nos|je|mon groupe|nos collegues|mes collegues(?!\s+(?:du|de la|de l'|des)\b)|les deputes du groupe|les deputes de notre groupe)\b/;
const VOORWAARDE = /\b(si|quand|lorsque|lorsqu'|des lors que)\b/;
/** Richting ("voor" | "tegen") van een aankondiging met de nieuwe werkwoorden (regelversie 4), of null. Negatie ("ne ... pas") keert de richting om. */
function nieuweRichting(deel) {
  const na = (m) => deel.slice(m.index + m[0].length, m.index + m[0].length + 90);
  const voor = (m) => deel.slice(Math.max(0, m.index - 30), m.index);
  // Ontkenning (regelversie 6, herstel): "ne pas X-er", "ne pouvons pas/plus X-er", "ne pouvons X-er" (literair), "ne X-ons pas/plus" (zoals bij voter).
  const neg = (m) => /\bne\s+(?:\w+\s+){0,2}(?:pas|plus)\s+$/.test(voor(m)) || /\bne\s+(?:pouvons|pourrons|saurions|saurons)\s+$/.test(voor(m)) || (/\bne\s+(?:nous\s+)?$/.test(voor(m)) && /^\s*(?:pas|plus)\b/.test(na(m)));
  const uit = new Set();
  let m;
  if ((m = deel.match(STEM_DEELNAME)) && !VOORWAARDE.test(voor(m))) uit.add(neg(m) ? "voor" : "tegen");
  for (const [re, richting] of [[STEM_VERWERP, "tegen"], [STEM_STEUN, "voor"], [STEM_VERZET, "tegen"]]) {
    m = deel.match(re);
    if (!m || VOORWAARDE.test(voor(m)) || !TEKST_OBJECT.test(na(m).replace(/^\s*a\s+/, ""))) continue;
    uit.add(neg(m) ? (richting === "tegen" ? "voor" : "tegen") : richting);
  }
  return uit;
}

/** Stemrichtingen (Set van "voor" | "tegen" | "onthouding") in een zin; leeg als de zin geen stem van de eigen fractie aankondigt. */
export function aankondigingRichtingen(zin, fractie) {
  // Een vraag ("Comment voulez-vous que nous votions pour du bidon ?") is geen aankondiging.
  if (/\?[\s»”"')\]]*$/.test(String(zin).trim())) return new Set();
  // "n'ont pas voulu voter pour ..." beschrijft het verleden en kondigt niets aan.
  const n0 = norm(zin).replace(/\b(?:voulu|pu|refuse|choisi|decide|ose|accepte)\s+(?:\w+\s+)?(?:voter|rejeter|soutenir|approuver)\b/g, " ");
  // Regelversie 6 (besluit 04-12-2026, 22:58): alleen zinnen over het EIGEN stemgedrag tellen. Uitkomst- of normatieve zinnen ("Ce budget ne sera pas voté",
  // "il mérite d'être rejeté", "personne ne le votera") worden uit de zin weggedacht; blijft er dan geen eigen-stemzin over, dan is het geen aankondiging.
  const n = n0.replace(/\b(?:personne|nul|aucun\w*)\s+(?:\w+\s+){0,2}ne\s+(?:\w+\s+){0,2}(?:votera|voteront|rejettera|soutiendra|approuvera)\b/g, " ")
    .replace(new RegExp(STEM_LIJDEND.source, "g"), " ").replace(new RegExp(STEM_VERDIENT.source, "g"), " ");
  if (!STEM_WERKWOORD.test(n)) return new Set();
  const uit = new Set();
  const eigenNaam = [fractie?.afkorting, fractie?.naam].filter(Boolean).map(norm)
    .flatMap((x) => [x, x.replace(/^(les|le|la|l')\s*/, "")]).filter((x) => x.length >= 2);
  const eerste = norm(fractie?.naam ?? "").replace(/^(les|le|la|l')\s*/, "").split(/[\s,]+/)[0];
  if (eerste && eerste.length >= 6) eigenNaam.push(eerste);
  // "le groupe" zonder naam erachter is de eigen fractie; "le groupe RN" is dat alleen als het de naam van de eigen fractie is (zie eigenNaam).
  const eigen = EIGEN.test(n) || /\b(?:le|ce) groupe(?!\s+[\p{Lu}])(?!\s+(?:les|la|le|l')\b)/u.test(String(zin).replace(/’/g, "'")) || eigenNaam.some((x) => new RegExp(`(^|[^a-z])${x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`).test(n));
  if (!eigen) return new Set();
  for (const deel of n.split(/;|\bmais\b|\bcertains\b|\bd'autres\b/)) {
    for (const r of nieuweRichting(deel)) uit.add(r);
    const bin = deel.match(STEM_BINAIR);
    if (bin && !VOORWAARDE.test(deel.slice(0, bin.index))) uit.add(bin[1] === "non" ? "tegen" : "voor");
    const m = deel.match(STEM_OUD);
    if (!m) continue;
    if (STEM_ONTHOUDING.test(m[0])) { uit.add("onthouding"); continue; }
    const voor = deel.slice(0, m.index).split(/\s+/).slice(-4).join(" ");
    if (/\b(si|quand|lorsque|lorsqu'|des lors que)\b/.test(deel.slice(0, m.index))) continue; // voorwaardelijk ("si nous votons ..."): geen aankondiging
    const na = deel.slice(m.index + m[0].length).split(/\s+/).slice(0, 8).join(" ");
    const genegeerd = (/\bne\b/.test(voor) && /^\s*(?:\w+\s+){0,2}pas\b/.test(na)) || /\bne\s+(?:\w+\s+){0,2}pas\s+voter\b/.test(m[0]) || /\bne\s+pouvons\b/.test(m[0]);
    // "ne pouvons pas voter pour ce budget": niet voor, dus tegen of onthouding (de zin zelf zegt niet welke van de twee)
    if (genegeerd && !/\bcontre\b/.test(na) && /\b(pour|en faveur|favorablement)\b/.test(na)) { uit.add("tegen"); uit.add("onthouding"); }
    else if (/\bcontre\b/.test(na) || (genegeerd && !/\b(pour|en faveur|favorablement)\b/.test(na))) uit.add("tegen");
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

  // Interventies per fractie, in de volgorde van het verslag. Een interventie = alle alinea's van één spreker (zelfde acteur-id) in één beurt.
  // Het verslag toont het fractielabel alleen bij de eerste alinea; na een onderbreking (voorzitter, tussenwerpsel van een ander lid) volgen
  // alinea's van dezelfde spreker zonder label. Die horen bij dezelfde interventie (regelversie 3, bevinding Z1): ze worden gezocht via het
  // acteur-id van de laatste interventie met een label, en gemarkeerd als "na een onderbreking" (dan staat er [...] tussen de zinnen).
  const perGroep = new Map();
  const laatstePerId = new Map();
  let paraNr = 0;
  for (const para of $(sectie).children("paragraphe").toArray()) {
    paraNr++;
    const a = $(para);
    const code = a.attr("code_grammaire") ?? "";
    const o = a.children("orateurs").children("orateur").first();
    const naam = o.children("nom").text().trim(), id = o.children("id").text().trim();
    if (a.attr("roledebat") === "president" || /^(M\. le président|Mme la présidente|M\. le vice-président|Mme la vice-présidente)/.test(naam) || /^ANN_|^SUSP|^PRES/.test(code)) continue;
    if (/^INTERRUPTION/.test(code)) continue;
    const label = /\(([^()]+)\)\s*$/.exec(naam)?.[1];
    let iv;
    if (label) {
      const sleutel = norm(label);
      iv = { sleutel, id, naam: naam.replace(/\s*\([^()]+\)\s*$/, ""), label, alineas: [], laatsteParaNr: 0 };
      if (!perGroep.has(sleutel)) perGroep.set(sleutel, []);
      perGroep.get(sleutel).push(iv);
      laatstePerId.set(id, iv);
    } else if (id && laatstePerId.has(id)) iv = laatstePerId.get(id); // vervolg van dezelfde spreker, na een onderbreking
    else continue;
    iv.alineas.push({ ref: a.attr("id_syceron"), tekst: tekstVan($, a.children("texte")), naOnderbreking: iv.alineas.length > 0 && iv.laatsteParaNr < paraNr - 1 });
    iv.laatsteParaNr = paraNr;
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
    const lijsten = ivs.map(interventieZinnen);
    // 4. Regelversie 6: de EERSTE geldige aankondigingszin in het betoog (interventies en zinnen in de volgorde van het verslag). Zinnen over een andere tekst,
    //    een ander moment of een ander voorstel, en hypothetische zinnen, tellen niet en worden bewaard als afgewezen. Alleen bij een verdeelde stem komt er een
    //    tweede aankondiging bij (zie `verdeeldeStem`), in verslagvolgorde.
    const geldig = []; const afgewezen = [];
    for (let k = 0; k < ivs.length; k++) {
      const lijst = lijsten[k];
      for (let i = 0; i < lijst.length; i++) {
        const r = aankondigingRichtingen(lijst[i].tekst, fractie);
        if (!r.size) continue;
        const reden = aankondigingAfwijzing(lijst[i].tekst, { datum: stemming.datum });
        if (reden) { if (afgewezen.length < 3) afgewezen.push({ tekst: lijst[i].tekst, reden }); continue; }
        geldig.push({ k, idx: i, richt: r });
      }
    }
    const gekozen = geldig[0] ?? null;
    const tweedeKeuze = gekozen ? geldig.slice(1).find((g) => verdeeldeStem(lijsten[gekozen.k][gekozen.idx].tekst, gekozen.richt, lijsten[g.k][g.idx].tekst, g.richt)) ?? null : null;
    const feit = f ? feitelijkeRichting(f) : null;
    // Geen aankondiging gevonden: spreker en verslaglink, zonder zin uit het betoog.
    let aank = null, tekstFr = null, richt = null, sprekerIv, paragraaf;
    const volledig = norm(ivs.flatMap((iv) => iv.alineas.map((x) => x.tekst)).join(" "));
    const controleer = (tekst) => { for (const stuk of tekst.split("[…]")) if (stuk.trim().length >= 10 && !volledig.includes(norm(stuk.trim()).slice(0, 60))) throw new Error(`citaat niet terug te vinden in de brontekst (${fractie.afkorting})`); };
    if (gekozen) {
      const lijst = lijsten[gekozen.k]; sprekerIv = ivs[gekozen.k]; richt = gekozen.richt;
      aank = { ...lijst[gekozen.idx] };
      tekstFr = aank.tekst;
      paragraaf = { aankondiging: aank.ref, citaat: aank.ref };
      controleer(aank.tekst);
    } else {
      sprekerIv = ivs[0];
      paragraaf = { aankondiging: null, citaat: sprekerIv.alineas[0]?.ref ?? null };
    }
    let tweede = null;
    if (tweedeKeuze) {
      const z = lijsten[tweedeKeuze.k][tweedeKeuze.idx];
      controleer(z.tekst);
      tweede = { aankondiging: z.tekst, tekstFr: z.tekst, aangekondigd: [...tweedeKeuze.richt], spreker: { naam: ivs[tweedeKeuze.k].naam, id: ivs[tweedeKeuze.k].id },
        paragraaf: { aankondiging: z.ref, citaat: z.ref }, verslagUrl: verslagUrlMetAnker(basis.verslag.url, z.ref), vertalingNl: null, toelichtingNl: null, vertalingBron: null, vertalingHash: null };
    }
    const aangekondigd = [...new Set([...(richt ? [...richt] : []), ...(tweede?.aangekondigd ?? [])])];
    resultaat.push({
      afkorting: fractie.afkorting, naam: fractie.naam, fractieInStemming: !!f, richting: feit,
      letterlijkeStemaankondiging: !!gekozen, citaatSoort: gekozen ? "stemaankondiging" : "geen-aankondiging", aangekondigd,
      komtOvereenMetStemming: gekozen && feit ? aangekondigd.includes(feit) : null,
      opmerkingNl: gekozen ? null : GEEN_AANKONDIGING,
      ...(afgewezen.length ? { afgewezenAankondigingen: afgewezen } : {}),
      spreker: { naam: sprekerIv.naam, id: sprekerIv.id }, aantalInterventiesVanGroep: ivs.length,
      aankondiging: aank?.tekst ?? null, tekstFr,
      paragraaf, verslagUrl: verslagUrlMetAnker(basis.verslag.url, paragraaf.aankondiging ?? paragraaf.citaat),
      ...(tweede ? { tweedeAankondiging: tweede } : {}),
      vertalingNl: null, toelichtingNl: null, vertalingBron: null, vertalingHash: null
    });
  }
  for (const r of resultaat) { zetVertaling(r, opties.vertalingen); if (r.tweedeAankondiging) zetVertaling(r.tweedeAankondiging, opties.vertalingen); }
  return { ...basis, status: resultaat.length ? "ok" : "geen-verklaringen", sectieRef: $(sectie).attr("id_syceron") ?? null, fracties: resultaat, ontbreekt, meldingen };
}

// ---- Regelversie 3: interventies, toetsing van de aankondiging, terugvalzin, anker ----

/** Platte lijst zinnen van één interventie. Een zin die aan het eind van een alinea afbreekt op "…" en na een onderbreking in de volgende alinea
 *  met "…" verdergaat, wordt één zin met "[…]" op de plek van de onderbreking (M2). */
export function interventieZinnen(iv) {
  const l = [];
  for (const al of iv.alineas) {
    zinnen(al.tekst).forEach((z, i) => {
      if (i === 0 && l.length && al.naOnderbreking && /(?:…|\.\.\.)$/.test(l.at(-1).tekst) && /^(?:…|\.\.\.)/.test(z)) {
        const v = l.at(-1);
        v.tekst = v.tekst.replace(/\s*(?:…|\.\.\.)$/, "") + " […] " + z.replace(/^(?:…|\.\.\.)\s*/, "");
        return;
      }
      l.push({ tekst: z, ref: al.ref, naOnderbreking: i === 0 && !!al.naOnderbreking });
    });
  }
  return l;
}

const MAANDEN_FR = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
/**
 * Toets (Z2): een zin met een stemwerkwoord is alleen een aankondiging over DE tekst van de stemming. Afgewezen (met reden) als de zin
 *  - naar een ander moment verwijst ("en novembre", "d'ici décembre", "prochainement") terwijl dat niet de maand van de stemming is;
 *  - over een andere of toekomstige tekst gaat ("une proposition de loi", "un autre texte", "le texte que ...", "compte faire examiner");
 *  - hypothetisch is ("Voter contre ce texte reviendrait à ...").
 * Voorwaardelijke zinnen met "si/quand" worden al door `aankondigingRichtingen` uitgesloten.
 */
export function aankondigingAfwijzing(zin, { datum = null } = {}) {
  const n = norm(zin);
  const maand = datum ? Number(String(datum).slice(5, 7)) : null;
  for (const [i, m] of MAANDEN_FR.entries()) {
    if (new RegExp(`\\b(?:en|au mois de|d'ici|dans le courant de|a partir de|fin|debut|mi)\\s+${m}\\b`).test(n) && i + 1 !== maand) return `verwijst naar een ander moment (${m})`;
  }
  if (/\bvot(?:er|erons|ons|e|ent|erai)\b[^.;]{0,50}\b(?:cet|l'|un|ces|les|des|leur)\s*amendements?\b/.test(n)) return "gaat over een amendement, niet over deze stemming";
  if (/\b(?:prochainement|ulterieurement|a venir|dans quelques semaines|dans les prochains)\b/.test(n)) return "verwijst naar een later moment";
  if (/\b(?:une|une autre|une nouvelle|un autre|un nouveau|la prochaine|le prochain|une future|un futur)\s+(?:\w+\s+){0,2}(?:proposition de loi|projet de loi|texte|loi|reforme)\b/.test(n)
    || /\b(?:le texte|la proposition|le projet|la loi|la reforme)\s+que\b/.test(n)
    || /\bcompte\s+(?:faire|deposer|inscrire|examiner|presenter)\b/.test(n)) return "gaat over een andere of toekomstige tekst";
  if (/^(?:et |mais |car |alors |donc )?(?:ne pas )?voter\b/.test(n.replace(/^[«"“\s-]+/, "")) || /\bvoter\s+(?:contre|pour|en faveur)[^.;:]{0,100}\b\w+(?:rait|raient)\b/.test(n)) return "hypothetisch of algemeen (geen aankondiging van de eigen stem)";
  return null;
}

// Verdeelde stem (besluit 04-12-2026: "een fractie mag twee aankondigingen hebben als de stem verdeeld is"): een tweede geldige aankondigingszin telt alleen als
// zij een andere richting aankondigt dan de eerste EN een van de twee zinnen zelf zegt dat de fractie verdeeld stemt ("le reste de notre groupe", "certains", "d'autres" ...).
const VERDEELD = /\b(?:le reste|les autres|certains|certaines|d'autres|une partie|une minorite|une majorite|la majorite|la minorite|majoritairement|plusieurs d'entre|quelques[- ]uns|a titre personnel|a titre individuel)\b/;
export function verdeeldeStem(eersteZin, eersteRichting, tweedeZin, tweedeRichting) {
  const verschillend = [...tweedeRichting].some((r) => !eersteRichting.has(r));
  return verschillend && (VERDEELD.test(norm(eersteZin)) || VERDEELD.test(norm(tweedeZin)));
}
/** Anker naar de alinea in het verslag van de Assemblée nationale: de pagina heeft per alinea een element met id = id_syceron (gecontroleerd op een echte verslagpagina). */
export const verslagUrlMetAnker = (url, ref) => (url && ref ? `${url}#${ref}` : url);

/** Hash van de Franse tekst waaraan een vertaling gekoppeld is. */
export const tekstHash = (t) => createHash("sha256").update(String(t ?? "").normalize("NFC").replace(/\s+/g, " ").trim()).digest("hex").slice(0, 32);

/** Koppelt een bestaande vertaling aan de vermelding, alleen als de hash van de Franse tekst klopt; anders blijft het "vertaling volgt" (null). */
function zetVertaling(r, vertalingen) {
  r.vertalingHash = r.tekstFr ? tekstHash(r.tekstFr) : null;
  const v = r.vertalingHash ? vertalingen?.[r.vertalingHash] : null;
  if (v?.vertalingNl && v.vertalingBron === VERTALING_BRON) { r.vertalingNl = v.vertalingNl; r.vertalingBron = VERTALING_BRON; r.toelichtingNl = typeof v.toelichtingNl === "string" && v.toelichtingNl.trim() ? v.toelichtingNl.trim() : null; }
  else { r.vertalingNl = null; r.vertalingBron = null; r.toelichtingNl = null; }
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
    if (!String(r.verslagUrl ?? "").startsWith(sv.verslag?.url ?? "\u0000")) p.push("verslaglink hoort niet bij het verslag: " + r.afkorting);
    else if (r.verslagUrl.includes("#") && r.verslagUrl.split("#")[1] !== (r.paragraaf?.aankondiging ?? r.paragraaf?.citaat)) p.push("verslaganker hoort niet bij de paragraaf: " + r.afkorting);
    if (r.citaatSoort === "stemaankondiging") {
      if (!r.aankondiging || r.tekstFr !== r.aankondiging || !r.paragraaf?.aankondiging || r.letterlijkeStemaankondiging !== true) p.push("onvolledige stemaankondiging: " + r.afkorting);
      if (r.kernzin) p.push("kernzin niet toegestaan (regelversie 5): " + r.afkorting);
      if (f && r.komtOvereenMetStemming !== (feitelijkeRichting(f) ? r.aangekondigd?.includes(feitelijkeRichting(f)) : null)) p.push("overeenstemming met de stemming klopt niet: " + r.afkorting);
    } else if (r.citaatSoort === "geen-aankondiging") {
      if (r.tekstFr || r.aankondiging || r.kernzin || r.letterlijkeStemaankondiging !== false || !r.paragraaf?.citaat) p.push("onvolledige vermelding zonder aankondiging: " + r.afkorting);
    } else p.push("onbekende citaatsoort: " + r.afkorting);
    const t2 = r.tweedeAankondiging;
    if (t2) {
      if (r.citaatSoort !== "stemaankondiging") p.push("tweede aankondiging zonder eerste: " + r.afkorting);
      else {
        if (!t2.aankondiging || t2.tekstFr !== t2.aankondiging || !t2.paragraaf?.aankondiging || t2.paragraaf.aankondiging === r.paragraaf?.aankondiging) p.push("onvolledige tweede aankondiging: " + r.afkorting);
        if (!String(t2.verslagUrl ?? "").startsWith(sv.verslag?.url ?? "\u0000") || String(t2.verslagUrl).split("#")[1] !== t2.paragraaf?.aankondiging) p.push("verslaganker van de tweede aankondiging klopt niet: " + r.afkorting);
        if (!t2.spreker?.naam) p.push("tweede aankondiging zonder spreker: " + r.afkorting);
        if (t2.vertalingNl !== null) {
          if (typeof t2.vertalingNl !== "string" || !t2.vertalingNl.trim()) p.push("lege vertaling (tweede): " + r.afkorting);
          else if (t2.vertalingBron !== VERTALING_BRON) p.push("vertaling zonder bronvermelding (tweede): " + r.afkorting);
          else if (!t2.tekstFr || t2.vertalingHash !== tekstHash(t2.tekstFr)) p.push("vertaling hoort niet bij de huidige Franse tekst (tweede): " + r.afkorting);
        }
      }
    }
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
export function bouwStemverklaringenVoorDossier(stemmingen, { index, seanceRefVan, leesVerslag, vertalingen = {}, onderwerp = [] }) {
  const uit = {};
  for (const st of stemmingen.filter(heeftStemverklaringen)) {
    try {
      const ref = seanceRefVan(st.id), v = ref ? index.get(ref) : null;
      if (!v) { uit[st.id] = { regelVersie: REGEL_VERSIE, status: "geen-verslag", fracties: [], ontbreekt: [], meldingen: ["Er is in de open data geen verslag van deze zitting gevonden."], verslag: null }; continue; }
      const sv = bouwStemverklaringen(leesVerslag(v.naam), st, { vertalingen, onderwerp });
      const problemen = valideerStemverklaringen(sv, st);
      uit[st.id] = problemen.length ? { regelVersie: REGEL_VERSIE, status: "controle-mislukt", fracties: [], ontbreekt: [], meldingen: problemen, verslag: sv.verslag } : sv;
    } catch (e) {
      uit[st.id] = { regelVersie: REGEL_VERSIE, status: "controle-mislukt", fracties: [], ontbreekt: [], meldingen: ["verwerking mislukt: " + String(e?.message ?? e).slice(0, 200)], verslag: null };
    }
  }
  return uit;
}
