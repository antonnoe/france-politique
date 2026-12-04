// Stemverklaringen ("Voor en tegen"): per fractie de stemaankondiging en de kernzin van de spreker, LETTERLIJK uit het
// officiële compte rendu van de Assemblée nationale (open data "Comptes rendus des débats", Syceron XML).
// Geen samenvatting, geen herschrijving, geen model, geen sleutel: alleen een vaste, hieronder beschreven regel.
//
// REGEL (versie REGEL_VERSIE; wijzigt de regel, dan wijzigt het versienummer):
//  1. Koppeling: de stemming (scrutin) heeft een seanceRef; het verslag met dezelfde seanceRef is het verslag van die zitting.
//  2. Sectie: het punt in het verslag waarvan de eigen titel exact "Explications de vote" is. Zijn het er meer dan één, dan kiezen
//     we dat waarvan de titel van het voorafgaande hoofdpunt (bijv. "Relance et décentralisation du logement") alleen woorden bevat
//     die ook in de titel van de stemming staan; lukt dat niet eenduidig, dan tonen we niets (liever geen blok dan een fout blok).
//  3. Spreker per fractie: de eerste interventie in die sectie waarvan de sprekersnaam een fractieafkorting tussen haakjes heeft
//     (bijv. "M. Iñaki Echaniz (SOC)"). Vervolgalinea's van dezelfde spreker (zelfde acteur-id, na tussenwerpsels) horen erbij.
//     Tussenwerpsels van anderen, de voorzitter en regeringsleden worden niet meegenomen. Regie-aanwijzingen in cursief
//     (bijv. "(Applaudissements ...)") worden weggelaten; verder blijft de tekst woordelijk.
//  4. Stemaankondiging: de LAATSTE zin van die interventie waarin de eigen fractie (of "nous", "notre groupe", "je") een stem
//     aankondigt met votera/voterons/votons/voterai/voteront (voor, tegen) of s'abstiendra/abstiendrons (onthouden).
//  5. Kernzin: de zin die direct vóór de stemaankondiging staat (de zin die haar motiveert), mits die minstens 8 woorden en
//     hoogstens 600 tekens telt en zelf geen stemaankondiging is; anders geen kernzin. De eerste zin wordt dus niet gebruikt.
//  6. Controle: de aankondiging moet overeenkomen met wat de fractie in de stemming feitelijk meestemde (de meerderheidsrichting
//     van de fractie moet in de aankondiging voorkomen), anders tonen we die fractie niet. Alles moet letterlijk in de brontekst staan.
//  7. Per fractie waarvoor niets betrouwbaars te vinden is: weglaten met de melding "geen stemverklaring gevonden in het verslag".
import { load } from "cheerio";

export const REGEL_VERSIE = 1;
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

const STEM_WERKWOORD = /\b(voteron[st]?|votera|voterai|voterons|votons|voteront|voterions)\b|\bvoter(?:ons|a|ai|ont)\b|\bs'abstien(?:dra|dront|drons|drai)\b|\babstien(?:dra|dront|drons|drai)\b|\babstenons\b/;
const EIGEN = /\b(notre groupe|nous|nos|je|mon groupe|nos collegues|les deputes du groupe)\b/;

/** Stemrichtingen (Set van "voor" | "tegen" | "onthouding") in een zin; leeg als de zin geen stem van de eigen fractie aankondigt. */
export function aankondigingRichtingen(zin, fractie) {
  const n = norm(zin);
  if (!STEM_WERKWOORD.test(n)) return new Set();
  const eigenNaam = [fractie?.afkorting, fractie?.naam].filter(Boolean).map(norm)
    .flatMap((x) => [x, x.replace(/^(les|le|la|l')\s*/, "")]).filter((x) => x.length >= 3);
  const eerste = norm(fractie?.naam ?? "").replace(/^(les|le|la|l')\s*/, "").split(/[\s,]+/)[0];
  if (eerste && eerste.length >= 6) eigenNaam.push(eerste);
  const eigen = EIGEN.test(n) || eigenNaam.some((x) => new RegExp(`(^|[^a-z])${x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`).test(n));
  if (!eigen) return new Set();
  const uit = new Set();
  for (const deel of n.split(/;|\bmais\b|\bcertains\b|\bd'autres\b/)) {
    const m = deel.match(STEM_WERKWOORD);
    if (!m) continue;
    if (/abstien|abstenon/.test(m[0])) { uit.add("onthouding"); continue; }
    const voor = deel.slice(0, m.index).split(/\s+/).slice(-4).join(" ");
    if (/\b(si|quand|lorsque|lorsqu'|des lors que)\b/.test(deel.slice(0, m.index))) continue; // voorwaardelijk ("si nous votons ..."): geen aankondiging
    const na = deel.slice(m.index + m[0].length).split(/\s+/).slice(0, 8).join(" ");
    const genegeerd = /\bne\b/.test(voor) && /^\s*(?:\w+\s+){0,2}pas\b/.test(na);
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
export function bouwStemverklaringen(xml, stemming) {
  const kop = verslagKop(xml);
  const basis = { regelVersie: REGEL_VERSIE, verslag: { id: kop.uid, datum: kop.datum, url: kop.uid ? VERSLAG_URL(kop.uid) : null, naam: "Assemblée nationale, compte rendu intégral (open data)" }, fracties: [], ontbreekt: [], meldingen: [] };
  const fr = Array.isArray(stemming.fracties) ? stemming.fracties.filter((f) => f.fractie?.afkorting && f.voor + f.tegen + f.onthouding > 0) : [];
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
  if (!sectie) return { ...basis, status: "geen-sectie", ontbreekt: fr.map((f) => ({ afkorting: f.fractie.afkorting, naam: f.fractie.naam, reden: GEEN_VERKLARING })), meldingen: [kandidaten.length ? "Meerdere secties 'Explications de vote' in het verslag en geen eenduidige koppeling aan deze stemming." : "Het verslag bevat geen sectie 'Explications de vote' voor deze stemming."] };

  // Interventies per spreker (eerste per fractie).
  const perGroep = new Map(); const tel = new Map();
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
      tel.set(sleutel, (tel.get(sleutel) ?? 0) + 1);
      huidig = perGroep.has(sleutel) ? { sleutel, negeer: true } : { sleutel, id, naam: naam.replace(/\s*\([^()]+\)\s*$/, ""), label, alineas: [] };
      if (!huidig.negeer) perGroep.set(sleutel, huidig);
    } else if (huidig && id && huidig.id === id) { /* vervolg van dezelfde spreker */ }
    else { huidig = null; continue; }
    if (huidig.negeer) continue;
    huidig.alineas.push({ ref: a.attr("id_syceron"), tekst: tekstVan($, a.children("texte")) });
  }

  const meldingen = [];
  const alleAfk = new Set((stemming.fracties ?? []).map((f) => norm(f.fractie?.afkorting)));
  for (const [k] of perGroep) if (!alleAfk.has(k)) meldingen.push(`Spreker met onbekend fractielabel "${perGroep.get(k).label}" genegeerd.`);
  const resultaat = []; const ontbreekt = [];
  for (const f of fr) {
    const afk = f.fractie.afkorting, geen = (reden) => { ontbreekt.push({ afkorting: afk, naam: f.fractie.naam, reden: GEEN_VERKLARING }); if (reden) meldingen.push(`${afk}: ${reden}`); };
    const s = perGroep.get(norm(afk));
    if (!s) { geen(); continue; }
    const volledig = s.alineas.map((x) => x.tekst).join("\n");
    const lijst = []; // {tekst, ref}
    for (const al of s.alineas) for (const z of zinnen(al.tekst)) lijst.push({ tekst: z, ref: al.ref });
    let idx = -1, richt = null;
    for (let i = lijst.length - 1; i >= 0; i--) { const r = aankondigingRichtingen(lijst[i].tekst, f.fractie); if (r.size) { idx = i; richt = r; break; } }
    if (idx < 0) { geen("geen stemaankondiging in de interventie"); continue; }
    const feit = feitelijkeRichting(f);
    if (!feit || !richt.has(feit)) { geen(`stemaankondiging (${[...richt].join("/")}) komt niet overeen met de uitslag van de fractie (${feit ?? "geen meerderheid"})`); continue; }
    const aank = lijst[idx];
    const vorige = lijst[idx - 1];
    const kern = vorige && woorden(vorige.tekst) >= 8 && vorige.tekst.length <= 600 && !STEM_WERKWOORD.test(norm(vorige.tekst)) ? vorige : null;
    if (!volledig.includes(aank.tekst.replace(/\s+/g, " ").slice(0, 40).trim()) && !norm(volledig).includes(norm(aank.tekst).slice(0, 40))) { geen("aankondiging niet terug te vinden in de brontekst"); continue; }
    resultaat.push({
      afkorting: afk, naam: f.fractie.naam, richting: feit, aangekondigd: [...richt],
      spreker: { naam: s.naam, id: s.id }, aantalInterventiesVanGroep: tel.get(norm(afk)) ?? 1,
      aankondiging: aank.tekst, kernzin: kern?.tekst ?? null,
      tekstFr: kern ? `${kern.tekst} ${aank.tekst}` : aank.tekst,
      paragraaf: { aankondiging: aank.ref, kernzin: kern?.ref ?? null },
      vertalingNl: null
    });
  }
  return { ...basis, status: resultaat.length ? "ok" : "geen-verklaringen", sectieRef: $(sectie).attr("id_syceron") ?? null, fracties: resultaat, ontbreekt, meldingen };
}

/** Controle voor de poort naar de opslag: alles letterlijk, consistent met de stemming, geen vertaling verzonnen. */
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
    if (!f) { p.push("fractie niet in de stemming: " + r.afkorting); continue; }
    if (!r.aankondiging || !r.tekstFr || !r.spreker?.naam || !r.paragraaf?.aankondiging) p.push("onvolledige stemverklaring: " + r.afkorting);
    if (!r.tekstFr?.includes(r.aankondiging)) p.push("aankondiging niet in tekst: " + r.afkorting);
    if (r.richting !== feitelijkeRichting(f) || !r.aangekondigd?.includes(r.richting)) p.push("richting klopt niet met de stemming: " + r.afkorting);
    if (r.vertalingNl !== null) p.push("vertaling mag niet met de hand zijn ingevuld: " + r.afkorting);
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
export function bouwStemverklaringenVoorDossier(stemmingen, { index, seanceRefVan, leesVerslag }) {
  const uit = {};
  for (const st of stemmingen.filter(heeftStemverklaringen)) {
    try {
      const ref = seanceRefVan(st.id), v = ref ? index.get(ref) : null;
      if (!v) { uit[st.id] = { regelVersie: REGEL_VERSIE, status: "geen-verslag", fracties: [], ontbreekt: [], meldingen: ["Er is in de open data geen verslag van deze zitting gevonden."], verslag: null }; continue; }
      const sv = bouwStemverklaringen(leesVerslag(v.naam), st);
      const problemen = valideerStemverklaringen(sv, st);
      uit[st.id] = problemen.length ? { regelVersie: REGEL_VERSIE, status: "controle-mislukt", fracties: [], ontbreekt: [], meldingen: problemen, verslag: sv.verslag } : sv;
    } catch (e) {
      uit[st.id] = { regelVersie: REGEL_VERSIE, status: "controle-mislukt", fracties: [], ontbreekt: [], meldingen: ["verwerking mislukt: " + String(e?.message ?? e).slice(0, 200)], verslag: null };
    }
  }
  return uit;
}
