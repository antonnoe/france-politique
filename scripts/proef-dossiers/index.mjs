// README: haalbaarheidsproef wetgevingsdossiers (AN en Sénat). Draai met `node scripts/proef-dossiers/index.mjs`
// (optioneel PROEF_CACHE=<map> voor de downloads, standaard <tmp>/proef-dossiers-cache); schrijft resultaat.json naast dit bestand.
// Het script downloadt de officiële open data, meet per dossier en per geval, en vult NIETS aan: wat niet in de bron staat wordt "niet in de bron".
// Alle cijfers in docs/proef-dossiers.md komen uit resultaat.json, dat uit dit script volgt.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { createRequire } from 'node:module';
import { openZip } from './zip.mjs';
import { leesCopyBlokken } from './sql.mjs';

const require = createRequire(import.meta.url);
const Papa = require('papaparse');
const cheerio = require('cheerio');

const MAP = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = 'scripts/proef-dossiers/index.mjs';

// Node-fetch gebruikt de proxy alleen met NODE_USE_ENV_PROXY=1 bij het starten van het proces.
if (process.env.NODE_USE_ENV_PROXY !== '1' && (process.env.HTTPS_PROXY || process.env.https_proxy)) {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2)], {
    stdio: 'inherit',
    env: { ...process.env, NODE_USE_ENV_PROXY: '1', NODE_NO_WARNINGS: '1' },
  });
  process.exit(r.status ?? 1);
}

const CACHE = process.env.PROEF_CACHE ?? path.join(os.tmpdir(), 'proef-dossiers-cache');
fs.mkdirSync(CACHE, { recursive: true });

// ---------------------------------------------------------------------------
// Keuze van dossiers (officiële id's uit Dossiers_Legislatifs.json)
// ---------------------------------------------------------------------------
const DOSSIERS = [
  { thema: 'begroting', id: 'DLR5L17N52428', reden: 'Projet de loi de finances pour 2026: volledige levenscyclus (AN, Sénat, CMP, nieuwe lezing, definitieve lezing, CC, promulgatie).' },
  { thema: 'pensioenen', id: 'DLR5L17N50453', reden: 'PPL "Restaurer un système de retraite plus juste ...": door de AN verworpen in eerste lezing, met aangenomen amendementen.' },
  { thema: 'kernenergie', id: 'DLR5L17N55122', reden: 'Projet de loi portant diverses dispositions relatives au secteur nucléaire: enige L17-dossier met "nucléaire" in de titel van een regeringsontwerp; nog in eerste lezing in de Sénat.' },
  { thema: 'kernenergie-ref', id: 'DLR5L16N49849', reden: 'Referentie met stemmingen: PPL "Programmation nationale et simplification normative dans le secteur économique de l\'énergie" (titel noemt geen kernenergie; inhoud niet getoetst).' },
  { thema: 'immigratie', id: 'DLR5L17N51039', reden: 'PPL "Renforcer les conditions d\'accès à la nationalité française à Mayotte" (nationaliteit/migratie); gepromulgeerd, met CC-uitspraak.' },
  { thema: 'woningbouw', id: 'DLR5L17N54608', reden: 'Projet de loi "La relance et la décentralisation du logement": lopend, AN-lezing gestemd, CMP-verslag gedeponeerd.' },
];

// ---------------------------------------------------------------------------
// Hulpfuncties
// ---------------------------------------------------------------------------
const metingen = [];
const t0 = new Date().toISOString();
function meet({ id, groep, onderwerp, bron, waarde, auto, bewijs }) {
  metingen.push({ id, groep, onderwerp, bronUrl: bron, waarde, tijdstip: new Date().toISOString(), volledigAutomatisch: auto, bewijs, script: SCRIPT });
}
const arr = (x) => (x === undefined || x === null || (typeof x === 'object' && !Array.isArray(x) && x['@xsi:nil']) ? [] : Array.isArray(x) ? x : [x]);
const nul = (x) => (x && typeof x === 'object' && !Array.isArray(x) && x['@xsi:nil'] ? null : x ?? null);
const dag = (s) => (typeof s === 'string' ? s.slice(0, 10) : null);
const trim = (s) => (typeof s === 'string' ? s.trim() : s);
const tel = (lijst, sleutel) => { const o = {}; for (const x of lijst) { const k = sleutel(x); o[k] = (o[k] ?? 0) + 1; } return o; };
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function haalOp(url, opties = {}) {
  let laatste;
  for (let poging = 1; poging <= 3; poging++) {
    try {
      const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(opties.timeout ?? 60000), ...opties });
      return r;
    } catch (e) { laatste = e; }
  }
  throw new Error(`fetch mislukt: ${url}: ${laatste?.cause?.message ?? laatste?.message}`);
}

// ---------------------------------------------------------------------------
// 1. Ontdekken en downloaden van de datasets
// ---------------------------------------------------------------------------
const AN = 'https://data.assemblee-nationale.fr';
const SEN = 'https://data.senat.fr';
const PAGINAS = [
  { sleutel: 'dossiers', pagina: `${AN}/travaux-parlementaires/dossiers-legislatifs`, patroon: /Dossiers_Legislatifs\.json\.zip$/ },
  { sleutel: 'scrutins', pagina: `${AN}/travaux-parlementaires/votes`, patroon: /\/loi\/scrutins\/Scrutins\.json\.zip$/ },
  { sleutel: 'amendementen', pagina: `${AN}/travaux-parlementaires/amendements/tous-les-amendements`, patroon: /Amendements\.json\.zip$/ },
  { sleutel: 'acteurs', pagina: `${AN}/acteurs/historique-des-deputes`, patroon: /AMO30_.*\.json\.zip$/ },
  { sleutel: 'dosleg', pagina: `${SEN}/dosleg/`, patroon: /\/data\/dosleg\/dosleg\.zip$/ },
  { sleutel: 'ameli', pagina: `${SEN}/ameli/`, patroon: /\/data\/ameli\/ameli\.zip$/ },
  { sleutel: 'histogroupes', pagina: `${SEN}/les-senateurs/`, patroon: /ODSEN_HISTOGROUPES\.csv$/ },
];
const bestanden = {};

async function ontdek() {
  for (const p of PAGINAS) {
    const r = await haalOp(p.pagina);
    const html = await r.text();
    const $ = cheerio.load(html);
    const links = [...new Set($('a[href]').map((_, e) => $(e).attr('href')).get())];
    const treffer = links.find((h) => p.patroon.test(h));
    if (!r.ok || !treffer) {
      meet({ id: `bron.${p.sleutel}`, groep: 'bronnen', onderwerp: `Datasetlink ${p.sleutel}`, bron: p.pagina, waarde: `mislukt: status ${r.status}, link ${treffer ?? 'niet gevonden'}`, auto: 'nee', bewijs: null });
      throw new Error(`Dataset ${p.sleutel} niet gevonden op ${p.pagina}`);
    }
    const url = new URL(treffer, p.pagina).href;
    const kop = await haalOp(url, { method: 'HEAD' });
    const lengte = Number(kop.headers.get('content-length'));
    const pad = path.join(CACHE, path.basename(url));
    bestanden[p.sleutel] = { url, pad, lengte, gewijzigd: kop.headers.get('last-modified'), pagina: p.pagina };
    meet({ id: `bron.${p.sleutel}`, groep: 'bronnen', onderwerp: `Datasetlink ${p.sleutel}`, bron: url, waarde: { downloadUrl: url, gevondenOpPagina: p.pagina, bytes: lengte, lastModified: kop.headers.get('last-modified') }, auto: 'ja', bewijs: `href op ${p.pagina}` });
  }
}

async function download() {
  for (const [sleutel, b] of Object.entries(bestanden)) {
    const bestaat = fs.existsSync(b.pad);
    // De bronbestanden worden door de uitgever geregeld ververst. PROEF_HERBRUIK=1 gebruikt een bestaande kopie ongeacht de grootte.
    if (bestaat && (fs.statSync(b.pad).size === b.lengte || process.env.PROEF_HERBRUIK === '1')) {
      b.gebruiktBytes = fs.statSync(b.pad).size; b.herbruikt = true; log('cache', sleutel); continue;
    }
    log('download', b.url);
    const deel = `${b.pad}.part`;
    fs.rmSync(deel, { force: true });
    let totaal = null;
    for (let poging = 1; poging <= 8 && totaal === null; poging++) {
      const al = fs.existsSync(deel) ? fs.statSync(deel).size : 0;
      try {
        const r = await haalOp(b.url, { timeout: 900000, headers: al ? { Range: `bytes=${al}-`, ...(b.etag ? { 'If-Range': b.etag } : {}) } : {} });
        if (r.status === 416) { fs.rmSync(deel, { force: true }); continue; }
        if (!(r.status === 200 || r.status === 206)) throw new Error(`status ${r.status}`);
        const verwacht = r.status === 206 ? Number(/\/(\d+)$/.exec(r.headers.get('content-range') ?? '')?.[1]) : Number(r.headers.get('content-length'));
        b.etag = r.headers.get('etag') ?? b.etag;
        await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(deel, { flags: r.status === 206 ? 'a' : 'w' }));
        if (fs.statSync(deel).size === verwacht) totaal = verwacht;
      } catch (e) { log(`download onderbroken (poging ${poging}): ${e.cause?.code ?? e.message}`); }
    }
    if (totaal === null) throw new Error(`download ${b.url} mislukt of onvolledig`);
    b.lengte = totaal;
    fs.renameSync(deel, b.pad);
    b.gebruiktBytes = b.lengte;
  }
}

// ---------------------------------------------------------------------------
// 2. Laden: AN-dossiers, organen, acteurs
// ---------------------------------------------------------------------------
let zipDossiers, zipActeurs, zipAmend, zipScrutins;
const dossiers = new Map();
function laadDossiers() {
  zipDossiers = openZip(bestanden.dossiers.pad);
  for (const naam of zipDossiers.namen()) {
    if (!naam.startsWith('json/dossierParlementaire/')) continue;
    const d = zipDossiers.leesJson(naam).dossierParlementaire;
    dossiers.set(d.uid, d);
  }
  log('dossiers geladen', dossiers.size);
}

const organen = new Map();
function organe(ref) {
  if (!organen.has(ref)) {
    const naam = `json/organe/${ref}.json`;
    organen.set(ref, zipActeurs.entries.has(naam) ? zipActeurs.leesJson(naam).organe : null);
  }
  return organen.get(ref);
}
const afk = (ref) => organe(ref)?.libelleAbrev ?? ref;

const acteurCache = new Map();
/** GP-mandaten (fractie) van een acteur uit AMO30, met begin- en einddatum. */
function fractiesVan(acteurRef) {
  if (acteurCache.has(acteurRef)) return acteurCache.get(acteurRef);
  const naam = `json/acteur/${acteurRef}.json`;
  let res = null;
  if (zipActeurs.entries.has(naam)) {
    const a = zipActeurs.leesJson(naam).acteur;
    res = arr(a.mandats?.mandat)
      .filter((m) => m.typeOrgane === 'GP')
      .map((m) => ({ mandaat: m.uid, organeRef: arr(m.organes?.organeRef)[0] ?? m.organes?.organeRef, begin: dag(m.dateDebut), eind: dag(m.dateFin) }));
  }
  acteurCache.set(acteurRef, res);
  return res;
}
/** Fractie op een datum: { status: 'ok'|'geen'|'dubbel'|'acteur-ontbreekt', ref } */
function fractieOp(acteurRef, datum) {
  const m = fractiesVan(acteurRef);
  if (m === null) return { status: 'acteur-ontbreekt' };
  const geldig = m.filter((x) => (!x.begin || x.begin <= datum) && (!x.eind || datum <= x.eind));
  const refs = [...new Set(geldig.map((x) => x.organeRef))];
  if (refs.length === 0) return { status: 'geen' };
  if (refs.length > 1) return { status: 'dubbel', refs };
  const m0 = geldig.find((x) => x.organeRef === refs[0]);
  return { status: 'ok', ref: refs[0], begin: m0.begin, eind: m0.eind };
}

// ---------------------------------------------------------------------------
// 3. Analyse van een AN-dossier
// ---------------------------------------------------------------------------
function platteActes(d) {
  const uit = [];
  (function lopen(a, bovenste) {
    for (const x of arr(a)) {
      uit.push({ ...x, _top: bovenste ?? x.codeActe });
      lopen(x.actesLegislatifs?.acteLegislatif, bovenste ?? x.codeActe);
    }
  })(d.actesLegislatifs?.acteLegislatif);
  return uit;
}
const KAMER = (code) => (/^(AN|ANLUNI|ANNLEC|ANLDEF)/.test(code) ? 'Assemblée nationale' : /^(SN|SNNLEC)/.test(code) ? 'Sénat' : code.startsWith('CMP') ? 'CMP' : code);

function tekstIds(acts) {
  const m = new Map();
  const voeg = (id, rol, lezing) => { if (id && !m.has(id)) m.set(id, { id, rol, lezing }); };
  for (const a of acts) {
    voeg(a.texteAssocie, a.codeActe, a._top);
    voeg(a.texteAdopte, a.codeActe + '/texteAdopte', a._top);
    voeg(a.texteLoiRef, a.codeActe + '/texteLoiRef', a._top);
    voeg(a.depotInitialLectureDefinitiveRef, a.codeActe + '/depotInitialLectureDefinitiveRef', a._top);
    for (const t of arr(a.textesAssocies?.texteAssocie)) voeg(t.refTexteAssocie, a.codeActe + '/' + t.typeTexte, a._top);
  }
  return [...m.values()];
}
function stemRefs(acts) {
  const uit = [];
  for (const a of acts) for (const v of arr(a.voteRefs?.voteRef)) uit.push({ uid: v, act: a.codeActe, datum: dag(a.dateActe), uitkomst: a.statutConclusion?.libelle ?? a.decision?.libelle ?? null, lezing: a._top });
  return uit;
}
function lezingenAN(d) {
  return arr(d.actesLegislatifs?.acteLegislatif)
    .filter((x) => !['CC', 'PROM'].includes(x.codeActe))
    .map((x) => {
      const sub = platteActes({ actesLegislatifs: { acteLegislatif: [x] } });
      const dep = sub.find((a) => /-DEPOT$/.test(a.codeActe));
      const besluiten = sub.filter((a) => /-DEC$/.test(a.codeActe) && a.statutConclusion).map((a) => ({ act: a.codeActe, datum: dag(a.dateActe), uitkomst: a.statutConclusion.libelle, voteRefs: arr(a.voteRefs?.voteRef) }));
      return { code: x.codeActe, naam: x.libelleActe?.nomCanonique ?? null, kamer: KAMER(x.codeActe), depot: dag(dep?.dateActe) ?? null, depotTekst: dep?.texteAssocie ?? null, besluiten };
    });
}
function promulgatie(d) {
  const a = platteActes(d);
  const p = a.find((x) => x.codeActe === 'PROM-PUB');
  const cc = a.find((x) => x.codeActe === 'CC-CONCLUSION');
  return {
    promulgatie: p ? { datum: dag(p.dateActe), codeLoi: p.codeLoi ?? null, titreLoi: p.titreLoi ?? null, texteLoiRef: p.texteLoiRef ?? null, dateJO: dag(p.infoJO?.dateJO), numJO: p.infoJO?.numJO ?? null, NOR: p.infoJO?.referenceNOR ?? null, urlLegifrance: p.infoJO?.urlLegifrance ?? null, urlEcheancierLoi: nul(p.urlEcheancierLoi) } : null,
    cc: cc ? { datum: dag(cc.dateActe), uitspraak: cc.statutConclusion?.libelle ?? null, url: cc.urlConclusion ?? null, nummer: cc.numDecision ?? null, jaar: cc.anneeDecision ?? null } : null,
  };
}

// ---------------------------------------------------------------------------
// 4. Amendementen AN
// ---------------------------------------------------------------------------
const AMD_STATUS = { 'Adopté': 'aangenomen', 'Rejeté': 'verworpen', 'Tombé': 'vervallen', 'Retiré': 'ingetrokken', 'Non soutenu': 'niet verdedigd' };
const AMD_ETAT = { 'Retiré': 'ingetrokken', 'Irrecevable': 'onontvankelijk', 'Irrecevable 40': 'onontvankelijk (art. 40)', 'En traitement': 'in behandeling', 'A discuter': 'nog te bespreken', 'effacé': 'gewist' };
const amdCache = new Map();
function amendementenAN(dossierId) {
  if (amdCache.has(dossierId)) return amdCache.get(dossierId);
  const voorvoegsel = `json/${dossierId}/`;
  const lijst = [];
  for (const [naam] of zipAmend.entries) {
    if (!naam.startsWith(voorvoegsel) || !naam.endsWith('.json')) continue;
    const a = zipAmend.leesJson(naam).amendement;
    const cv = a.cycleDeVie ?? {};
    const sortRaw = typeof cv.sort === 'string' ? cv.sort : null;
    const etat = cv.etatDesTraitements?.etat?.libelle ?? null;
    lijst.push({ uid: a.uid, tekst: a.texteLegislatifRef, nummer: a.identification?.numeroLong ?? null, organenPrefix: a.identification?.prefixeOrganeExamen ?? null, etat, sort: sortRaw, status: sortRaw ? (AMD_STATUS[sortRaw] ?? sortRaw) : (AMD_ETAT[etat] ?? etat), dateDepot: cv.dateDepot ?? null, dateSort: dag(nul(cv.dateSort)), groep: nul(a.signataires?.auteur?.groupePolitiqueRef) });
  }
  amdCache.set(dossierId, lijst);
  return lijst;
}
function samenvattingAmendementen(lijst, tekstNaarLezing) {
  const perStatus = tel(lijst, (x) => x.status);
  const perLezing = {};
  for (const x of lijst) {
    const l = tekstNaarLezing.get(x.tekst) ?? `tekst ${x.tekst}`;
    perLezing[l] ??= { totaal: 0, status: {} };
    perLezing[l].totaal++;
    perLezing[l].status[x.status] = (perLezing[l].status[x.status] ?? 0) + 1;
  }
  const voorbeeld = (st) => lijst.filter((x) => x.status === st).slice(0, 3).map((x) => x.uid);
  return { totaal: lijst.length, perStatus, perRuwEtatSort: tel(lijst, (x) => `${x.etat}|${x.sort ?? '-'}`), perLezing, perOrgaanPrefix: tel(lijst, (x) => x.organenPrefix), voorbeeldIds: { aangenomen: voorbeeld('aangenomen'), verworpen: voorbeeld('verworpen'), vervallen: voorbeeld('vervallen') } };
}

// ---------------------------------------------------------------------------
// 5. Scrutins AN: een doorloop van alle scrutins
// ---------------------------------------------------------------------------
const POS = ['pours', 'contres', 'abstentions', 'nonVotants'];
const POSNAAM = { pours: 'pour', contres: 'contre', abstentions: 'abstention', nonVotants: 'nonVotant' };
const scrutinIndex = new Map(); // uid -> metadata (alle scrutins)
const scrutinDetail = new Map(); // uid -> groepstabel (alleen geselecteerde)
const globaal = { oorzaakOnbekendOrgaan: 0, oorzaakGrens: 0, oorzaakOverig: 0, scrutinsOnbekendOrgaan: new Set(), voorbeeldenOverig: [], scrutins: 0, stemmen: 0, ok: 0, afwijking: 0, geen: 0, dubbel: 0, acteurOntbreekt: 0, voorbeeldenAfwijking: [], groepTotalenKloppen: 0, groepTotalenAfwijkend: 0, voorbeeldenTotalen: [] };
const wissels = new Map(); // acteurRef -> Map(groepRef -> {n, eerste, laatste})


// Oorzaak van een afwijking tussen "fractie volgens ventilatie van het scrutin" en "fractie volgens AMO30 op de scrutindatum".
function classificeerAfwijking(acteurRef, ventilatieRef, datum, scrutinUid) {
  if (!organe(ventilatieRef)) { globaal.oorzaakOnbekendOrgaan++; globaal.scrutinsOnbekendOrgaan.add(`${scrutinUid}:${ventilatieRef}`); return; }
  const dagen = (a, b) => Math.abs((Date.parse(a) - Date.parse(b)) / 864e5);
  const m = (fractiesVan(acteurRef) ?? []).filter((x) => x.organeRef === ventilatieRef);
  if (m.some((x) => (x.begin && dagen(x.begin, datum) <= 2) || (x.eind && dagen(x.eind, datum) <= 2))) globaal.oorzaakGrens++;
  else { globaal.oorzaakOverig++; if (globaal.voorbeeldenOverig.length < 5) globaal.voorbeeldenOverig.push({ scrutin: scrutinUid, datum, acteur: acteurRef, ventilatie: ventilatieRef, amoMandaten: (fractiesVan(acteurRef) ?? []).map((x) => `${x.organeRef} ${x.begin}..${x.eind}`) }); }
}

function verwerkScrutin(naam, houdDetail) {
  const s = zipScrutins.leesJson(naam).scrutin;
  const datum = s.dateScrutin;
  const meta = { uid: s.uid, datum, titre: s.titre, seanceRef: s.seanceRef, dossierRef: nul(s.objet?.dossierLegislatif)?.dossierRef ?? (typeof s.objet?.dossierLegislatif === 'string' ? s.objet.dossierLegislatif : null), sort: s.sort?.code, soortStem: s.typeVote?.libelleTypeVote, publicatie: s.modePublicationDesVotes, decompte: s.syntheseVote?.decompte, nombreVotants: s.syntheseVote?.nombreVotants, suffragesExprimes: s.syntheseVote?.suffragesExprimes };
  scrutinIndex.set(s.uid, meta);
  globaal.scrutins++;
  const groepen = [];
  for (const g of arr(s.ventilationVotes?.organe?.groupes?.groupe)) {
    const gv = g.vote ?? {};
    const pub = gv.decompteVoix ?? {};
    const rij = { ref: g.organeRef, afk: null, leden: Number(g.nombreMembresGroupe), gepubliceerd: { pour: Number(pub.pour), contre: Number(pub.contre), abstention: Number(pub.abstentions), nonVotant: Number(pub.nonVotants) }, nominatiefAantal: { pour: 0, contre: 0, abstention: 0, nonVotant: 0 }, viaAmo: {} };
    const nom = gv.decompteNominatif ?? {};
    const viaAmo = {};
    for (const pos of POS) {
      for (const v of arr(nom[pos]?.votant)) {
        const k = POSNAAM[pos];
        rij.nominatiefAantal[k]++;
        globaal.stemmen++;
        const f = fractieOp(v.acteurRef, datum);
        // fractiewissel-registratie (op basis van de ventilatie van het scrutin zelf)
        let m = wissels.get(v.acteurRef);
        if (!m) { m = new Map(); wissels.set(v.acteurRef, m); }
        const e = m.get(g.organeRef);
        if (!e) m.set(g.organeRef, { n: 1, eerste: { datum, uid: s.uid }, laatste: { datum, uid: s.uid } });
        else { e.n++; if (datum < e.eerste.datum) e.eerste = { datum, uid: s.uid }; if (datum > e.laatste.datum) e.laatste = { datum, uid: s.uid }; }
        if (f.status === 'ok') {
          if (f.ref === g.organeRef) globaal.ok++;
          else { globaal.afwijking++; classificeerAfwijking(v.acteurRef, g.organeRef, datum, s.uid); if (globaal.voorbeeldenAfwijking.length < 8) globaal.voorbeeldenAfwijking.push({ scrutin: s.uid, datum, acteur: v.acteurRef, ventilatie: g.organeRef, amo: f.ref }); }
          viaAmo[f.ref] ??= { pour: 0, contre: 0, abstention: 0, nonVotant: 0 };
          viaAmo[f.ref][k]++;
        } else if (f.status === 'geen') globaal.geen++;
        else if (f.status === 'dubbel') globaal.dubbel++;
        else globaal.acteurOntbreekt++;
      }
    }
    rij.viaAmoPerFractie = viaAmo;
    groepen.push(rij);
  }
  // groepstotalen: vergelijk gepubliceerde totalen per groep met de som van de nominatieve lijsten, en met de AMO-gebaseerde indeling
  let amoTotaalAfwijkend = 0;
  const amoPerFractie = {};
  for (const r of groepen) for (const [ref, t] of Object.entries(r.viaAmoPerFractie)) { amoPerFractie[ref] ??= { pour: 0, contre: 0, abstention: 0, nonVotant: 0 }; for (const k of Object.keys(t)) amoPerFractie[ref][k] += t[k]; }
  for (const r of groepen) {
    const a = amoPerFractie[r.ref] ?? { pour: 0, contre: 0, abstention: 0, nonVotant: 0 };
    const gelijk = ['pour', 'contre', 'abstention'].every((k) => a[k] === r.gepubliceerd[k]);
    if (!gelijk) amoTotaalAfwijkend++;
  }
  if (amoTotaalAfwijkend === 0) globaal.groepTotalenKloppen++;
  else { globaal.groepTotalenAfwijkend++; if (globaal.voorbeeldenTotalen.length < 5) globaal.voorbeeldenTotalen.push({ scrutin: s.uid, datum, afwijkendeGroepen: amoTotaalAfwijkend }); }
  const somPub = groepen.reduce((t, r) => ({ pour: t.pour + r.gepubliceerd.pour, contre: t.contre + r.gepubliceerd.contre, abstention: t.abstention + r.gepubliceerd.abstention }), { pour: 0, contre: 0, abstention: 0 });
  meta.somGroepenKloptMetSynthese = somPub.pour === Number(s.syntheseVote?.decompte?.pour) && somPub.contre === Number(s.syntheseVote?.decompte?.contre) && somPub.abstention === Number(s.syntheseVote?.decompte?.abstentions);
  meta.nominatiefKloptMetGroepsdecompte = groepen.every((r) => ['pour', 'contre', 'abstention'].every((k) => r.nominatiefAantal[k] === r.gepubliceerd[k]));
  meta.amoKloptPerFractie = amoTotaalAfwijkend === 0;
  if (houdDetail(meta)) {
    scrutinDetail.set(s.uid, { ...meta, groepen: groepen.map((r) => ({ fractie: r.ref, afk: null, leden: r.leden, gepubliceerd: r.gepubliceerd, nominatief: r.nominatiefAantal, viaAmo: amoPerFractie[r.ref] ?? { pour: 0, contre: 0, abstention: 0, nonVotant: 0 } })) });
  }
}

// ---------------------------------------------------------------------------
// 6. Sénat: dosleg (loi, lecture, scrutins), ameli (amendementen), groepen
// ---------------------------------------------------------------------------
const dl = { loi: [], lecture: [], lecass: [], date_seance: [], scr: [], typlec: [], etaloi: [], deccoc: [], texte: [] };
async function laadDosleg() {
  const z = openZip(bestanden.dosleg.pad);
  const naam = z.namen()[0];
  const v = {};
  for (const t of Object.keys(dl)) v[t] = (r) => dl[t].push(Object.fromEntries(Object.entries(r).map(([k, x]) => [k, trim(x)])));
  await leesCopyBlokken(z.stroom(naam), v, 'utf-8');
  z.sluit();
  log('dosleg', Object.fromEntries(Object.entries(dl).map(([k, x]) => [k, x.length])));
}
async function laadVotsen(sleutelsToegestaan) {
  const z = openZip(bestanden.dosleg.pad);
  const perScrutin = new Map();
  await leesCopyBlokken(z.stroom(z.namen()[0]), {
    votsen: (r) => {
      const k = `${r.sesann}-${r.scrnum}`;
      if (sleutelsToegestaan && !sleutelsToegestaan.has(k)) return;
      let l = perScrutin.get(k);
      if (!l) { l = []; perScrutin.set(k, l); }
      l.push([trim(r.senmat), r.posvotcod]);
    },
  });
  z.sluit();
  return perScrutin;
}
const ameli = { amd: [], sor: [], txt: [], lec: [] };
async function laadAmeli() {
  const z = openZip(bestanden.ameli.pad);
  await leesCopyBlokken(z.stroom(z.namen()[0]), {
    amd: (r) => ameli.amd.push([r.id, r.txtid, r.sorid, r.typ, r.num, r.etaid, r.datdep]),
    sor: (r) => ameli.sor.push(r),
    txt_ameli: (r) => ameli.txt.push({ id: r.id, lecid: r.lecid, num: r.num, signet: trim(r.doslegsignet), txttyp: r.txttyp, datdep: r.datdep, int: r.int }),
    lec_ameli: (r) => ameli.lec.push(r),
  }, 'windows-1252');
  z.sluit();
  log('ameli', { amd: ameli.amd.length, txt: ameli.txt.length });
}
const senatoren = new Map(); // matricule -> [{code, naam, begin, eind}]
async function laadSenatoren() {
  const tekst = new TextDecoder('windows-1252').decode(fs.readFileSync(bestanden.histogroupes.pad));
  const body = tekst.split(/\r?\n/).filter((l) => !l.startsWith('%')).join('\n');
  const { data } = Papa.parse(body, { header: true, skipEmptyLines: true });
  const gezien = new Set();
  for (const r of data) {
    const sl = `${r.Matricule}|${r['Id appartenance']}`;
    if (gezien.has(sl)) continue;
    gezien.add(sl);
    const l = senatoren.get(r.Matricule) ?? [];
    l.push({ code: r['Code du groupe politique'], naam: r['Nom court du groupe politique'], begin: dag(r["Date de début d'appartenance"]) || null, eind: dag(r["Date de fin d'appartenance"]) || null });
    senatoren.set(r.Matricule, l);
  }
}
function senaatFractieOp(mat, datum) {
  const l = senatoren.get(mat);
  if (!l) return { status: 'senator-ontbreekt' };
  const g = l.filter((x) => (!x.begin || x.begin <= datum) && (!x.eind || datum <= x.eind));
  const codes = [...new Set(g.map((x) => x.code))];
  if (codes.length === 0) return { status: 'geen' };
  if (codes.length > 1) return { status: 'dubbel', codes };
  return { status: 'ok', code: codes[0] };
}

const loiPerSignet = new Map();
const lecassPerLecture = new Map();
function indexeerDosleg() {
  for (const l of dl.loi) if (l.signet) loiPerSignet.set(l.signet, l);
  for (const a of dl.lecass) { const x = lecassPerLecture.get(a.lecidt) ?? []; x.push(a); lecassPerLecture.set(a.lecidt, x); }
}
function zoekSenaatLoi(d) {
  const cp = d.titreDossier?.senatChemin;
  if (cp) {
    const signet = cp.replace(/^.*\/dossier-legislatif\//, '').replace(/\.html$/, '');
    const l = loiPerSignet.get(signet);
    if (l) return { loi: l, methode: `senatChemin -> loi.signet "${signet}"` };
  }
  const tc = d.titreDossier?.titreChemin;
  if (tc) {
    const l = dl.loi.find((x) => x.url_an && x.url_an.endsWith(`/17/dossiers/${tc}.asp`));
    if (l) return { loi: l, methode: `loi.url_an eindigt op /17/dossiers/${tc}.asp` };
  }
  return null;
}
function senaatLezingen(loi) {
  const typ = Object.fromEntries(dl.typlec.map((t) => [t.typleccod, t.typleclib]));
  const ass = { A: 'AN', S: 'Sénat', I: 'onbepaald' };
  const uit = [];
  for (const lec of dl.lecture.filter((x) => x.loicod === loi.loicod)) {
    for (const a of lecassPerLecture.get(lec.lecidt) ?? []) {
      const datums = dl.date_seance.filter((d) => d.lecidt === a.lecassidt).map((d) => dag(d.date_s)).sort();
      const teksten = dl.texte.filter((t) => t.lecassidt === a.lecassidt).map((t) => ({ texcod: t.texcod, nummer: t.texnum, sessie: t.sesann, type: t.typtxtcod, datum: dag(t.txtoritxtdat) }));
      uit.push({ lecture: typ[lec.typleccod], lectureId: lec.lecidt, kamer: ass[a.codass], lecassId: a.lecassidt, zittingsdagen: datums.length ? [datums[0], datums.at(-1), datums.length] : null, teksten, depotOnly: a.depot_only });
    }
  }
  return uit;
}
function senaatScrutins(loi) {
  const lecIds = new Set(dl.lecture.filter((x) => x.loicod === loi.loicod).map((x) => x.lecidt));
  const assIds = new Set();
  for (const id of lecIds) for (const a of lecassPerLecture.get(id) ?? []) assIds.add(a.lecassidt);
  const codes = new Set(dl.date_seance.filter((d) => assIds.has(d.lecidt)).map((d) => d.code));
  return dl.scr.filter((s) => codes.has(s.code)).map((s) => ({ sleutel: `${s.sesann}-${s.scrnum}`, sesann: s.sesann, scrnum: s.scrnum, datum: dag(s.scrdat), titre: s.scrint, pour: Number(s.scrpou), contre: Number(s.scrcon), votants: Number(s.scrvot), exprimes: Number(s.scrsuf), url: `https://www.senat.fr/scrutin-public/${s.sesann}/scr${s.sesann}-${s.scrnum}.html` }));
}

// ---------------------------------------------------------------------------
// 7. Hoofdprogramma
// ---------------------------------------------------------------------------
async function main() {
  log('ontdekken');
  await ontdek();
  await download();
  laadDossiers();
  zipActeurs = openZip(bestanden.acteurs.pad);
  zipAmend = openZip(bestanden.amendementen.pad);
  zipScrutins = openZip(bestanden.scrutins.pad);

  // --- selectie van scrutins die we vasthouden
  const gekozen = DOSSIERS.map((x) => ({ ...x, d: dossiers.get(x.id) }));
  for (const g of gekozen) if (!g.d) throw new Error(`Dossier ${g.id} niet in Dossiers_Legislatifs`);
  const voteRefsPerDossier = {};
  const reunionPerDossier = {};
  for (const g of gekozen) {
    const acts = platteActes(g.d);
    voteRefsPerDossier[g.id] = new Set(stemRefs(acts).map((x) => x.uid));
    reunionPerDossier[g.id] = new Set(acts.filter((a) => /-SEANCE$/.test(a.codeActe)).map((a) => a.reunionRef).filter(Boolean));
  }
  const gekozenIds = new Set(DOSSIERS.map((x) => x.id));
  const alleVoteRefs = new Set(Object.values(voteRefsPerDossier).flatMap((s) => [...s]));
  const alleReunions = new Set(Object.values(reunionPerDossier).flatMap((s) => [...s]));

  // --- globale doorloop van alle scrutins
  log('scrutins doorlopen');
  const scrNamen = zipScrutins.namen().filter((n) => n.startsWith('json/') && n.endsWith('.json'));
  for (const naam of scrNamen) {
    verwerkScrutin(naam, (m) => alleVoteRefs.has(m.uid) || gekozenIds.has(m.dossierRef) || alleReunions.has(m.seanceRef));
  }
  log('scrutins klaar', globaal.scrutins, 'stemmen', globaal.stemmen);

  // --- Sénat
  log('dosleg laden');
  await laadDosleg();
  indexeerDosleg();
  await laadSenatoren();
  const senaatPerDossier = {};
  const senaatSleutels = new Set();
  for (const g of gekozen) {
    const z = zoekSenaatLoi(g.d);
    if (z) {
      const sc = senaatScrutins(z.loi);
      senaatPerDossier[g.id] = { ...z, scrutins: sc };
      for (const s of sc) senaatSleutels.add(s.sleutel);
    }
  }
  log('votsen laden (alle scrutins, voor geval 4)');
  const votsenAlle = await laadVotsen(null);
  log('ameli laden');
  await laadAmeli();

  meet({ id: 'bron.codering', groep: 'bronnen', onderwerp: 'Tekstcodering van de Sénat-dumps', bron: `${bestanden.dosleg.url} + ${bestanden.ameli.url}`, waarde: { doslegUtf8_accentenCorrectGelezen: dl.typlec.some((t) => t.typleclib === 'Première lecture'), ameliWindows1252_accentenCorrectGelezen: ameli.sor.some((s) => s.lib.trim() === 'Adopté') }, auto: 'ja', bewijs: 'dl.typlec "Première lecture" met UTF-8; ameli.sor "Adopté" met Windows-1252' });

  const amdPerTxt = new Map();
  for (const a of ameli.amd) { const l = amdPerTxt.get(a[1]) ?? []; l.push(a); amdPerTxt.set(a[1], l); }
  const sorLabel = Object.fromEntries(ameli.sor.map((s) => [s.id, s.lib]));
  const lecLabel = Object.fromEntries(ameli.lec.map((s) => [s.id, s.lib]));

  // ===== per dossier =====
  const perDossier = {};
  for (const g of gekozen) {
    const d = g.d;
    const grp = `dossier:${g.thema}`;
    const acts = platteActes(d);
    const lezingen = lezingenAN(d);
    const teksten = tekstIds(acts);
    const refs = stemRefs(acts);
    const tekstNaarLezing = new Map(teksten.map((t) => [t.id, t.lezing]));
    const senaat = senaatPerDossier[g.id] ?? null;
    perDossier[g.id] = { d, acts, lezingen, teksten, refs, tekstNaarLezing, senaat };

    // (a) id's
    meet({ id: `${g.id}.a.dossier`, groep: grp, onderwerp: 'Officieel dossier-id AN en titel', bron: `${bestanden.dossiers.url}#json/dossierParlementaire/${g.id}.json`, waarde: { uid: d.uid, titel: d.titreDossier.titre, titreChemin: d.titreDossier.titreChemin, senatChemin: d.titreDossier.senatChemin, procedure: d.procedureParlementaire, wetgevendeperiode: d.legislature, initiateur: nul(d.initiateur) }, auto: 'ja', bewijs: `pad dossierParlementaire.uid, .titreDossier, .procedureParlementaire` });
    meet({ id: `${g.id}.a.teksten`, groep: grp, onderwerp: 'Teksten (id) die aan het dossier hangen, AN-zijde', bron: `${bestanden.dossiers.url}#json/dossierParlementaire/${g.id}.json`, waarde: { aantal: teksten.length, perType: tel(teksten, (t) => t.id.replace(/\d+.*$/, '').replace(/ANR5L\d+B?$/, '')), voorbeeld: teksten.slice(0, 6) }, auto: 'ja', bewijs: 'actesLegislatifs.acteLegislatif[].texteAssocie / texteAdopte / textesAssocies.texteAssocie.refTexteAssocie / texteLoiRef' });
    if (senaat) {
      const L = senaat.loi;
      const sl = senaatLezingen(L);
      meet({ id: `${g.id}.a.senaat`, groep: grp, onderwerp: 'Sénat: dossier-id, tekst-id\'s en koppeling met AN-dossier', bron: `${bestanden.dosleg.url}#loi`, waarde: { loicod: L.loicod, signet: L.signet, koppelingsmethode: senaat.methode, url_an: L.url_an, titel: `${L.loient ?? ''} ${L.loiint ?? ''}`.trim(), dossierUrl: L.signet ? `https://www.senat.fr/dossier-legislatif/${L.signet}.html` : null, senaatTeksten: sl.flatMap((x) => x.teksten.map((t) => ({ lecture: x.lecture, kamer: x.kamer, nummer: t.nummer, sessie: t.sessie, type: t.type, datum: t.datum }))).slice(0, 12) }, auto: 'ja', bewijs: 'dosleg.sql: loi.loicod, loi.signet, loi.url_an; lecture -> lecass -> texte' });
      meet({ id: `${g.id}.b.senaatlezingen`, groep: grp, onderwerp: 'Lezingen volgens Sénat-dosleg (lecture, kamer, zittingsdagen)', bron: `${bestanden.dosleg.url}#lecture`, waarde: sl.map(({ lecture, kamer, zittingsdagen, depotOnly }) => ({ lecture, kamer, zittingsdagen: zittingsdagen && { van: zittingsdagen[0], tot: zittingsdagen[1], dagen: zittingsdagen[2] }, depotOnly })), auto: 'ja', bewijs: 'dosleg.sql: loi -> lecture(typleccod) -> lecass(codass) -> date_seance(date_s)' });
    } else {
      meet({ id: `${g.id}.a.senaat`, groep: grp, onderwerp: 'Sénat: koppeling met dosleg', bron: `${bestanden.dosleg.url}#loi`, waarde: 'niet in de bron: geen loi met signet uit senatChemin en geen loi.url_an die op dit AN-dossier wijst', auto: 'nee', bewijs: `senatChemin=${d.titreDossier.senatChemin}` });
    }

    // (b) lezingen AN
    meet({ id: `${g.id}.b.lezingen`, groep: grp, onderwerp: 'Lezingen volgens AN-dossier (kamer, depotdatum, besluit met datum)', bron: `${bestanden.dossiers.url}#json/dossierParlementaire/${g.id}.json`, waarde: lezingen, auto: 'ja', bewijs: 'actesLegislatifs.acteLegislatif[] (codeActe AN1, SN1, CMP, ANNLEC, ...), -DEC met statutConclusion.libelle en dateActe' });

    // (c) amendementen AN
    const am = amendementenAN(g.id);
    const sam = samenvattingAmendementen(am, tekstNaarLezing);
    meet({ id: `${g.id}.c.amendementenAN`, groep: grp, onderwerp: 'Amendementen AN: aantal en status', bron: `${bestanden.amendementen.url}#json/${g.id}/`, waarde: sam, auto: 'ja', bewijs: `${am.length ? '' : 'geen amendementen in de bron voor dit dossier (map ontbreekt in Amendements.json.zip); '}amendement.cycleDeVie.sort (Adopté/Rejeté/Tombé/Retiré/Non soutenu), amendement.cycleDeVie.etatDesTraitements.etat.libelle; id = amendement.uid` });
    if (senaat) {
      const signet = senaat.loi.signet;
      const txts = ameli.txt.filter((t) => t.signet === signet);
      const rijen = txts.flatMap((t) => (amdPerTxt.get(t.id) ?? []).map((a) => ({ a, t })));
      meet({ id: `${g.id}.c.amendementenSenaat`, groep: grp, onderwerp: 'Amendementen Sénat (Ameli): aantal en status', bron: `${bestanden.ameli.url}#amd,txt_ameli`, waarde: { teksten: txts.length, totaal: rijen.length, perStatus: tel(rijen, ({ a }) => sorLabel[a[2]] ?? (a[2] ? `code ${a[2]}` : 'geen sort')), perLezing: tel(rijen, ({ t }) => lecLabel[t.lecid] ?? t.lecid), perType: tel(rijen, ({ a }) => a[3]), voorbeeldIds: rijen.slice(0, 3).map(({ a }) => ({ amdId: a[0], nummer: a[4] })) }, auto: 'ja', bewijs: 'ameli.sql: txt_ameli.doslegsignet = loi.signet; amd.txtid; amd.sorid -> sor.lib' });
    } else meet({ id: `${g.id}.c.amendementenSenaat`, groep: grp, onderwerp: 'Amendementen Sénat', bron: bestanden.ameli.url, waarde: 'niet van toepassing: geen Sénat-dossier gekoppeld', auto: 'nee', bewijs: null });

    // scrutins koppelen
    const viaDossierRef = [...scrutinIndex.values()].filter((m) => m.dossierRef === g.id).map((m) => m.uid);
    const viaVoteRefs = [...voteRefsPerDossier[g.id]];
    const viaSeance = [...scrutinIndex.values()].filter((m) => reunionPerDossier[g.id].has(m.seanceRef)).map((m) => m.uid);
    const unie = new Set([...viaDossierRef, ...viaVoteRefs, ...viaSeance]);
    perDossier[g.id].scrutinen = { viaDossierRef, viaVoteRefs, viaSeance, unie };
    meet({ id: `${g.id}.a.scrutinsAN`, groep: grp, onderwerp: 'Scrutin-id\'s AN en hoe ze aan het dossier gekoppeld zijn', bron: `${bestanden.scrutins.url}`, waarde: { viaScrutinObjetDossierLegislatif: viaDossierRef.length, viaDossierActeVoteRefs: viaVoteRefs.length, viaSeanceRef: viaSeance.length, unie: unie.size, voorbeeldVoteRefs: refs.slice(0, 6), voorbeeldViaDossierRef: viaDossierRef.slice(0, 3), opmerking: 'objet.dossierLegislatif is niet in elk scrutin gevuld (zie algemeen.scrutinKoppeling); seanceRef is een groepering per zitting en kan scrutins van andere dossiers bevatten' }, auto: viaVoteRefs.length || viaDossierRef.length ? 'gedeeltelijk' : 'nee', bewijs: 'scrutin.objet.dossierLegislatif.dossierRef; dossier.actesLegislatifs[].voteRefs.voteRef; scrutin.seanceRef = acte.reunionRef' });

    // (d) fractietotalen voor hoofdstemmingen = scrutins uit voteRefs van besluit-acts
    const hoofd = refs.filter((r) => /-DEC$/.test(r.act));
    const hoofdDetail = hoofd.map((r) => ({ ...r, scrutin: scrutinDetail.get(r.uid) })).filter((x) => x.scrutin);
    meet({ id: `${g.id}.d.fractietotalen`, groep: grp, onderwerp: 'AN: stemtotalen per fractie voor de stemming(en) die via een besluit-act aan het dossier hangen', bron: `${bestanden.scrutins.url}#json/<scrutin>.json`, waarde: hoofdDetail.length ? hoofdDetail.map((x) => ({ scrutin: x.uid, datum: x.scrutin.datum, titre: x.scrutin.titre, uitkomstDossier: x.uitkomst, uitkomstScrutin: x.scrutin.sort, totaal: x.scrutin.decompte, somFractiesKloptMetTotaal: x.scrutin.somGroepenKloptMetSynthese, fracties: x.scrutin.groepen.map((r) => ({ fractie: r.fractie, afk: afk(r.fractie), pour: r.gepubliceerd.pour, contre: r.gepubliceerd.contre, abstention: r.gepubliceerd.abstention, nonVotant: r.gepubliceerd.nonVotant })) })) : 'geen stemming via voteRefs aan een besluit-act gekoppeld (niet in de bron)', auto: hoofdDetail.length ? 'ja' : 'nee', bewijs: 'scrutin.ventilationVotes.organe.groupes.groupe[].vote.decompteVoix{pour,contre,abstentions,nonVotants}; groep = groupe.organeRef' });
    // (e) fractie op datum
    meet({ id: `${g.id}.e.fractieOpDatum`, groep: grp, onderwerp: 'AN: lid -> fractie op de scrutindatum via AMO30-mandaten (GP) en vergelijking met gepubliceerde fractietotalen', bron: `${bestanden.acteurs.url}#json/acteur/*.json + ${bestanden.scrutins.url}`, waarde: hoofdDetail.length ? hoofdDetail.map((x) => ({ scrutin: x.uid, datum: x.scrutin.datum, nominatiefKloptMetGroepsdecompte: scrutinIndex.get(x.uid).nominatiefKloptMetGroepsdecompte, amoTotalenKloppenPerFractie: scrutinIndex.get(x.uid).amoKloptPerFractie, fracties: x.scrutin.groepen.map((r) => ({ afk: afk(r.fractie), gepubliceerd: r.gepubliceerd, viaAmo: r.viaAmo })) })) : 'geen hoofdstemming om te toetsen; zie algemeen.fractieOpDatum voor alle scrutins', auto: hoofdDetail.length ? (hoofdDetail.every((x) => scrutinIndex.get(x.uid).amoKloptPerFractie) ? 'ja' : 'gedeeltelijk') : 'ongetest', bewijs: 'acteur.mandats.mandat[typeOrgane=GP].{organes.organeRef,dateDebut,dateFin}' });

    // alle gekoppelde scrutins: afwijkingen
    const unieDetail = [...unie].map((u) => scrutinIndex.get(u)).filter(Boolean);
    meet({ id: `${g.id}.e.alleGekoppeldeScrutins`, groep: grp, onderwerp: 'AN: fractietotalen via AMO30 kloppen met gepubliceerde totalen, alle gekoppelde scrutins', bron: bestanden.scrutins.url, waarde: { scrutins: unieDetail.length, amoKloptPerFractie: unieDetail.filter((m) => m.amoKloptPerFractie).length, sommenKloppen: unieDetail.filter((m) => m.somGroepenKloptMetSynthese).length, nominatiefKlopt: unieDetail.filter((m) => m.nominatiefKloptMetGroepsdecompte).length }, auto: 'ja', bewijs: 'zie scripts/proef-dossiers/index.mjs verwerkScrutin()' });

    // Sénat-stemmingen
    if (senaat) {
      const sc = senaat.scrutins;
      const hoofdS = sc.filter((s) => /sur l.{0,2}ensemble/i.test(s.titre));
      const detail = hoofdS.map((s) => {
        const rijen = votsenAlle.get(s.sleutel) ?? [];
        const perGroep = {};
        let onbekend = 0;
        for (const [mat, pos] of rijen) {
          const f = senaatFractieOp(mat, s.datum);
          const c = f.status === 'ok' ? f.code : `(${f.status})`;
          if (f.status !== 'ok') onbekend++;
          perGroep[c] ??= { pour: 0, contre: 0, abstention: 0, nonVotant: 0 };
          perGroep[c][pos === '1' ? 'pour' : pos === '2' ? 'contre' : pos === '3' ? 'abstention' : 'nonVotant']++;
        }
        const som = Object.values(perGroep).reduce((t, x) => ({ pour: t.pour + x.pour, contre: t.contre + x.contre, abstention: t.abstention + x.abstention }), { pour: 0, contre: 0, abstention: 0 });
        return { scrutin: s.sleutel, datum: s.datum, titre: s.titre.slice(0, 160), url: s.url, gepubliceerdTotaal: { pour: s.pour, contre: s.contre, votants: s.votants, exprimes: s.exprimes }, viaVotsenTotaal: som, klopt: som.pour === s.pour && som.contre === s.contre, regelsVotsen: rijen.length, zonderFractieOpDatum: onbekend, perFractie: perGroep };
      });
      meet({ id: `${g.id}.d.senaatScrutins`, groep: grp, onderwerp: 'Sénat: scrutins van het dossier en fractietotalen per stemming "sur l\'ensemble"', bron: `${bestanden.dosleg.url}#scr,votsen,date_seance + ${bestanden.histogroupes.url}`, waarde: { scrutinsTotaal: sc.length, ensembleScrutins: hoofdS.length, details: detail.slice(0, 6) }, auto: sc.length ? 'gedeeltelijk' : 'nee', bewijs: 'dosleg.sql: scr.code = date_seance.code; date_seance.lecidt = lecass.lecassidt; votsen(senmat,posvotcod); fractie via ODSEN_HISTOGROUPES (Code du groupe politique, begin/einde); het Sénat publiceert geen fractietotalen in de open data, ze zijn hier berekend' });
    } else meet({ id: `${g.id}.d.senaatScrutins`, groep: grp, onderwerp: 'Sénat-stemmingen', bron: bestanden.dosleg.url, waarde: 'niet van toepassing: geen Sénat-dossier gekoppeld', auto: 'nee', bewijs: null });

    // (f) status en (g) promulgatie
    const pr = promulgatie(d);
    const laatsteBesluit = lezingen.flatMap((l) => l.besluiten.map((b) => ({ ...b, lezing: l.code }))).sort((a, b) => (a.datum ?? '').localeCompare(b.datum ?? '')).at(-1) ?? null;
    const etaloi = senaat ? dl.etaloi.find((e) => e.etaloicod === senaat.loi.etaloicod)?.etaloilib : null;
    const deccoc = senaat && senaat.loi.deccoccod ? dl.deccoc.find((e) => e.deccoccod === senaat.loi.deccoccod)?.deccoclib : null;
    meet({ id: `${g.id}.f.status`, groep: grp, onderwerp: 'Wetgevingsstatus', bron: `${bestanden.dossiers.url} + ${bestanden.dosleg.url}`, waarde: { AN: { expliciet_statusveld: 'niet in de bron (afleiden uit acts)', laatsteBesluit, aantalActs: acts.length }, Senaat: senaat ? { etaloicod: senaat.loi.etaloicod, etaloi: etaloi, deccoccod: senaat.loi.deccoccod, deccoc: deccoc } : 'niet in de bron (geen dosleg-loi gekoppeld)' }, auto: senaat ? 'gedeeltelijk' : 'gedeeltelijk', bewijs: 'AN: geen statusveld, wel acts; Sénat: dosleg.loi.etaloicod -> etaloi.etaloilib' });
    meet({ id: `${g.id}.g.promulgatie`, groep: grp, onderwerp: 'Promulgatie/publicatie JO (AN-acts en Sénat-dosleg)', bron: `${bestanden.dossiers.url} + ${bestanden.dosleg.url}`, waarde: { AN: pr, Senaat: senaat ? { numero: senaat.loi.numero, date_loi: dag(senaat.loi.date_loi), loidatjo: dag(senaat.loi.loidatjo), loinumjo: senaat.loi.loinumjo, url_jo: senaat.loi.url_jo, url_jo2: senaat.loi.url_jo2, num_decision: senaat.loi.num_decision, date_decision: dag(senaat.loi.date_decision) } : 'niet in de bron' }, auto: pr.promulgatie || senaat?.loi.date_loi ? 'ja' : 'nee', bewijs: pr.promulgatie || senaat?.loi.date_loi ? 'AN: acteLegislatif[codeActe=PROM-PUB].{dateActe,codeLoi,infoJO}; Sénat: loi.{numero,date_loi,loidatjo,url_jo}' : 'geen PROM-PUB-act en geen loi.date_loi: niet gepromulgeerd of niet in de bron' });
  }

  // ===== algemene metingen =====
  // inwerkingtreding: aanwezigheid in sleutels
  const sleutels = new Set();
  let echeancierGevuld = 0, promActs = 0, vigueurWaarden = 0;
  const lopen = (o) => {
    if (Array.isArray(o)) return o.forEach(lopen);
    if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { sleutels.add(k); lopen(v); } else if (typeof o === 'string' && /vigueur/i.test(o)) vigueurWaarden++;
  };
  for (const d of dossiers.values()) {
    lopen(d);
    for (const a of platteActes(d)) if (a.codeActe === 'PROM-PUB') { promActs++; if (nul(a.urlEcheancierLoi)) echeancierGevuld++; }
  }
  const vigueurSleutels = [...sleutels].filter((k) => /vigueur|application|effet|echeanc/i.test(k));
  const loiKolommen = Object.keys(dl.loi[0] ?? {});
  meet({ id: 'algemeen.inwerkingtreding', groep: 'algemeen', onderwerp: 'Inwerkingtreding (entrée en vigueur) machineleesbaar aanwezig?', bron: `${bestanden.dossiers.url} + ${bestanden.dosleg.url}`, waarde: { dossierbestanden: dossiers.size, sleutelsMetVigueurApplicationEffet: vigueurSleutels, waardenMetVigueurInDossierJson: vigueurWaarden, PROM_PUB_acts: promActs, urlEcheancierLoiGevuld: echeancierGevuld, doslegLoiKolommenMetVigueur: loiKolommen.filter((k) => /vigueur/i.test(k)), conclusie: 'Datum van inwerkingtreding staat niet in de bron; alleen promulgatiedatum, JO-datum en JO-nummer. Legifrance (www.legifrance.gouv.fr) valt buiten de toegestane hosts: ongetest.' }, auto: 'nee', bewijs: 'sleutelinventaris over alle dossier-JSON; kolommen van dosleg.loi' });

  // scrutinkoppeling globaal
  const metRef = [...scrutinIndex.values()].filter((m) => m.dossierRef).length;
  meet({ id: 'algemeen.scrutinKoppeling', groep: 'algemeen', onderwerp: 'Scrutins met ingevulde objet.dossierLegislatif', bron: bestanden.scrutins.url, waarde: { scrutinsTotaal: scrutinIndex.size, metDossierRef: metRef, zonderDossierRef: scrutinIndex.size - metRef }, auto: 'gedeeltelijk', bewijs: 'scrutin.objet.dossierLegislatif.dossierRef' });
  meet({ id: 'algemeen.fractieOpDatum', groep: 'algemeen', onderwerp: 'AN: alle nominatieve stemmen, fractie via AMO30 op de scrutindatum vs fractie in de ventilatie van het scrutin', bron: `${bestanden.acteurs.url} + ${bestanden.scrutins.url}`, waarde: { scrutins: globaal.scrutins, nominatieveStemmen: globaal.stemmen, fractieGelijk: globaal.ok, fractieAfwijkend: globaal.afwijking, oorzaak_ventilatiegroep_bestaat_niet_als_organe_in_AMO30: globaal.oorzaakOnbekendOrgaan, aantalScrutinGroepParenMetOnbekendeGroep: globaal.scrutinsOnbekendOrgaan.size, scrutinsMetDieOnbekendeGroep: [...globaal.scrutinsOnbekendOrgaan].slice(0, 10), onbekendeGroepIds: [...new Set([...globaal.scrutinsOnbekendOrgaan].map((x) => x.split(':')[1]))], oorzaak_mandaat_van_de_ventilatiegroep_begint_of_eindigt_binnen_2_dagen_van_scrutin: globaal.oorzaakGrens, oorzaak_overig: globaal.oorzaakOverig, voorbeeldenOverig: globaal.voorbeeldenOverig, geenFractieOpDatum: globaal.geen, meerdereFractiesOpDatum: globaal.dubbel, acteurOntbreektInAMO: globaal.acteurOntbreekt, scrutinsWaarbijAlleFractietotalenKloppen: globaal.groepTotalenKloppen, scrutinsMetAfwijkendeFractietotalen: globaal.groepTotalenAfwijkend, voorbeeldenAfwijkendeStem: globaal.voorbeeldenAfwijking, voorbeeldenAfwijkendTotaal: globaal.voorbeeldenTotalen, scrutinsDieSomVanFractiesGelijkAanSynthese: [...scrutinIndex.values()].filter((m) => m.somGroepenKloptMetSynthese).length, scrutinsDieNominatiefGelijkAanGroepsdecompte: [...scrutinIndex.values()].filter((m) => m.nominatiefKloptMetGroepsdecompte).length, publicatieWijzen: tel([...scrutinIndex.values()], (m) => m.publicatie) }, auto: globaal.afwijking === 0 && globaal.geen === 0 && globaal.dubbel === 0 && globaal.acteurOntbreekt === 0 ? 'ja' : 'gedeeltelijk', bewijs: 'AMO30: acteur.mandats.mandat[typeOrgane=GP]; scrutin: ventilationVotes...decompteNominatif.*.votant[].acteurRef' });

  // ===== gevallen =====
  const bronD = bestanden.dossiers.url;
  // Geval 1: voorstel nog niet in stemming
  {
    const wet = [...dossiers.values()].filter((d) => d.legislature === '17' && /^(Proposition|Projet) de loi/.test(d.procedureParlementaire?.libelle ?? ''));
    const zonder = wet.filter((d) => {
      const acts = platteActes(d);
      return !acts.some((a) => /-DEC$/.test(a.codeActe) && a.statutConclusion) && !acts.some((a) => arr(a.voteRefs?.voteRef).length);
    });
    const kernAls1 = perDossier['DLR5L17N55122'];
    const ppl = zonder.find((d) => platteActes(d).every((a) => /^(AN1|AN1-DEPOT|AN1-COM|AN1-COM-FOND|AN1-COM-FOND-SAISIE|AN1-COM-FOND-NOMIN)$/.test(a.codeActe) || /^AN1-COM-FOND-/.test(a.codeActe)) && platteActes(d).length <= 6);
    meet({ id: 'geval1.nogNietInStemming', groep: 'geval:1', onderwerp: 'Voorstel nog niet in stemming gebracht', bron: bronD, waarde: { L17_wetsvoorstellen_en_ontwerpen: wet.length, zonderEnigBesluitOfStemming: zonder.length, voorbeeldRegeringsontwerp: { dossier: 'DLR5L17N55122', titel: kernAls1.d.titreDossier.titre, lezingen: kernAls1.lezingen.map((l) => ({ code: l.code, kamer: l.kamer, depot: l.depot, besluiten: l.besluiten.length })), scrutinsViaDossierRef: kernAls1.scrutinen.viaDossierRef.length, senaatStatus: kernAls1.senaat ? dl.etaloi.find((e) => e.etaloicod === kernAls1.senaat.loi.etaloicod)?.etaloilib : null }, voorbeeldPPL: ppl ? { dossier: ppl.uid, titel: ppl.titreDossier.titre, acts: platteActes(ppl).map((a) => a.codeActe) } : null }, auto: 'gedeeltelijk', bewijs: 'Afgeleid uit afwezigheid van *-DEC-acts met statutConclusion en van voteRefs; de AN-data heeft geen veld "nog niet gestemd". Sénat: loi.etaloicod=01 "en cours de discussion".' });
  }
  // Geval 2: aangenomen amendement bij verworpen tekst
  {
    const verworpen = [...dossiers.values()].filter((d) => d.legislature === '17' && platteActes(d).some((a) => /-DEC$/.test(a.codeActe) && /^rejet/i.test(a.statutConclusion?.libelle ?? '') && /^(AN|ANLUNI|ANNLEC|ANLDEF)/.test(a.codeActe)));
    const rijen = [];
    for (const d of verworpen) {
      const am = amendementenAN(d.uid);
      const aang = am.filter((x) => x.status === 'aangenomen');
      if (aang.length) rijen.push({ dossier: d.uid, titel: d.titreDossier.titre.slice(0, 90), aangenomen: aang.length, totaal: am.length });
    }
    const p = perDossier['DLR5L17N50453'];
    const aang = amendementenAN('DLR5L17N50453').filter((x) => x.status === 'aangenomen');
    const verw = lezingenAN(p.d).flatMap((l) => l.besluiten.map((b) => ({ lezing: l.code, ...b })));
    meet({ id: 'geval2.aangenomenAmendementBijVerworpenTekst', groep: 'geval:2', onderwerp: 'Aangenomen amendement bij uiteindelijk verworpen tekst', bron: `${bestanden.amendementen.url} + ${bronD}`, waarde: { AN_dossiers_L17_met_verworpen_tekst_in_AN: verworpen.length, daarvan_met_minstens_een_aangenomen_amendement: rijen.length, voorbeeldenTop: rijen.sort((a, b) => b.aangenomen - a.aangenomen).slice(0, 5), uitgewerktVoorbeeld: { dossier: 'DLR5L17N50453', besluiten: verw, aangenomenAmendementen: aang.length, perTekst: tel(aang, (x) => `${x.tekst} (${p.tekstNaarLezing.get(x.tekst) ?? '?'})`), perOrgaan: tel(aang, (x) => x.organenPrefix), ids: aang.slice(0, 5).map((x) => x.uid), scrutinHoofdstemming: p.refs.filter((r) => /-DEC$/.test(r.act)).map((r) => ({ uid: r.uid, uitkomst: r.uitkomst })) } }, auto: 'ja', bewijs: 'amendement.cycleDeVie.sort="Adopté" + dossier acte *-DEBATS-DEC statutConclusion.libelle "rejetée" (fam_code TSORTF07)' });
  }
  // Geval 3: meerdere lezingen
  {
    const p = perDossier['DLR5L17N52428'];
    const telLez = [...dossiers.values()].filter((d) => d.legislature === '17').map((d) => lezingenAN(d).length);
    const sl = p.senaat ? senaatLezingen(p.senaat.loi) : [];
    meet({ id: 'geval3.meerdereLezingen', groep: 'geval:3', onderwerp: 'Meerdere lezingen van een dossier', bron: `${bronD} + ${bestanden.dosleg.url}`, waarde: { voorbeeld: 'DLR5L17N52428', lezingenAN: p.lezingen.map((l) => ({ code: l.code, naam: l.naam, kamer: l.kamer, depot: l.depot, besluiten: l.besluiten.map((b) => `${b.datum} ${b.uitkomst}`) })), lezingenSenaatDosleg: sl.map((x) => ({ lecture: x.lecture, kamer: x.kamer, dagen: x.zittingsdagen })), L17_dossiers_met_minstens_2_lezingsknopen: telLez.filter((n) => n >= 2).length, L17_dossiers_met_minstens_4_lezingsknopen: telLez.filter((n) => n >= 4).length, ook: ['DLR5L17N51429 (SN1, AN1, SN2)', 'DLR5L16N49849 (SN1, AN1, SN2, AN2)'] }, auto: 'ja', bewijs: 'actesLegislatifs.acteLegislatif[] topniveau-codes (AN1, SN1, CMP, ANNLEC, SNNLEC, ANLDEF); Sénat: lecture.typleccod (1=eerste, 2=tweede, 4=CMP, 5=nieuwe lezing, 6=definitieve lezing)' });
  }
  // Geval 4: fractiewissel
  {
    const wisselaars = [];
    for (const [ref, m] of wissels) if (m.size > 1) wisselaars.push({ ref, groepen: [...m.entries()].map(([g, v]) => ({ groep: g, afk: afk(g), eerste: v.eerste, laatste: v.laatste, stemmen: v.n })).sort((a, b) => a.eerste.datum.localeCompare(b.eerste.datum)) });
    const opeenvolgend = wisselaars.filter((w) => w.groepen.length === 2 && w.groepen[0].laatste.datum < w.groepen[1].eerste.datum);
    const echt = opeenvolgend.filter((w) => w.groepen[0].afk !== w.groepen[1].afk);
    const herregistratie = opeenvolgend.filter((w) => w.groepen[0].afk === w.groepen[1].afk);
    const uitleg = (k) => {
      if (!k) return null;
      const a = zipActeurs.leesJson(`json/acteur/${k.ref}.json`).acteur;
      const mand = fractiesVan(k.ref);
      const s1 = scrutinIndex.get(k.groepen[0].laatste.uid), s2 = scrutinIndex.get(k.groepen[1].eerste.uid);
      return { acteur: k.ref, naam: `${a.etatCivil?.ident?.prenom} ${a.etatCivil?.ident?.nom}`, scrutinA: { uid: s1.uid, datum: s1.datum, titre: s1.titre.slice(0, 100), fractie: k.groepen[0].afk, fractieRef: k.groepen[0].groep, amoOpDatum: fractieOp(k.ref, s1.datum) }, scrutinB: { uid: s2.uid, datum: s2.datum, titre: s2.titre.slice(0, 100), fractie: k.groepen[1].afk, fractieRef: k.groepen[1].groep, amoOpDatum: fractieOp(k.ref, s2.datum) }, amoGPmandaten: mand.map((x) => ({ ...x, afk: afk(x.organeRef) })).sort((a, b) => (a.begin ?? '').localeCompare(b.begin ?? '')) };
    };
    const rang = (w) => w.groepen[0].stemmen + w.groepen[1].stemmen;
    const kies = [...echt].sort((a, b) => rang(b) - rang(a))[0];
    // Sénat: stemmen per senator met datum
    const scrDatum = new Map(dl.scr.map((s) => [`${s.sesann}-${s.scrnum}`, dag(s.scrdat)]));
    const stemmenPerSenator = new Map();
    for (const [k2, rijen] of votsenAlle) for (const [mat] of rijen) { const l = stemmenPerSenator.get(mat) ?? []; l.push([scrDatum.get(k2), k2]); stemmenPerSenator.set(mat, l); }
    const senWissel = [...senatoren.entries()].map(([mat, l]) => ({ mat, l: [...l].sort((a, b) => (a.begin ?? '').localeCompare(b.begin ?? '')) })).filter((x) => new Set(x.l.map((y) => y.code)).size > 1);
    let senVoorbeeld = null;
    const kandidaten = [];
    for (const w of senWissel) for (let i = 1; i < w.l.length; i++) if (w.l[i - 1].code !== w.l[i].code && w.l[i].begin) kandidaten.push({ mat: w.mat, oud: w.l[i - 1], nieuw: w.l[i] });
    kandidaten.sort((a, b) => b.nieuw.begin.localeCompare(a.nieuw.begin));
    for (const c of kandidaten) {
      const v = (stemmenPerSenator.get(c.mat) ?? []).filter(([d]) => d);
      const voor = v.filter(([d]) => (!c.oud.begin || d >= c.oud.begin) && (!c.oud.eind || d <= c.oud.eind)).sort((x, y) => y[0].localeCompare(x[0]))[0];
      const na = v.filter(([d]) => d >= c.nieuw.begin && (!c.nieuw.eind || d <= c.nieuw.eind)).sort((x, y) => x[0].localeCompare(y[0]))[0];
      const echteStem = (x) => ['1', '2', '3'].includes(votsenAlle.get(x[1]).find(([m]) => m === c.mat)[1]);
      const voor2 = v.filter(([d]) => (!c.oud.begin || d >= c.oud.begin) && (!c.oud.eind || d <= c.oud.eind)).filter(echteStem).sort((x, y) => y[0].localeCompare(x[0]))[0];
      const na2 = v.filter(([d]) => d >= c.nieuw.begin && (!c.nieuw.eind || d <= c.nieuw.eind)).filter(echteStem).sort((x, y) => x[0].localeCompare(y[0]))[0];
      if (voor2 && na2) { const voor = voor2, na = na2; senVoorbeeld = { matricule: c.mat, scrutinA: { sleutel: voor[1], datum: voor[0], fractieOpDatum: senaatFractieOp(c.mat, voor[0]), positie: votsenAlle.get(voor[1]).find(([m]) => m === c.mat)[1] }, scrutinB: { sleutel: na[1], datum: na[0], fractieOpDatum: senaatFractieOp(c.mat, na[0]), positie: votsenAlle.get(na[1]).find(([m]) => m === c.mat)[1] }, appartenancesIngebruik: [c.oud, c.nieuw] }; break; }
    }
    meet({ id: 'geval4.fractiewissel', groep: 'geval:4', onderwerp: 'Fractiewissel van een lid tussen twee stemmingen', bron: `${bestanden.scrutins.url} + ${bestanden.acteurs.url} + ${bestanden.histogroupes.url}`, waarde: { AN_leden_met_meer_dan_1_fractie_in_scrutins: wisselaars.length, AN_leden_met_precies_2_fracties_in_nette_volgorde: opeenvolgend.length, daarvan_andere_afkorting: echt.length, daarvan_zelfde_afkorting_nieuw_organe_id: herregistratie.length, voorbeeldAN_andere_fractie: uitleg(kies), voorbeeldAN_zelfde_afkorting_nieuw_organe_id: uitleg(herregistratie[0]), Senaat_senatoren_met_meerdere_groepscodes_in_HISTOGROUPES: senWissel.length, voorbeeldSenaat: senVoorbeeld }, auto: 'ja', bewijs: 'AN: scrutin.ventilationVotes groepen per acteurRef op twee data, bevestigd door acteur.mandats.mandat[GP].dateDebut/dateFin; Sénat: ODSEN_HISTOGROUPES begin/einde per matricule + dosleg.votsen' });
  }
  // Geval 5: aanvaarding zonder (volledige) inwerkingtreding
  {
    const ccVoorbeeld = [];
    let verschil = 0, vergeleken = 0;
    const lijstPartieel = [], lijstNonConf = [], lijstZonderProm = [];
    const ccNaarSenaat = (lbl) => ({ 'Conforme': 'conforme', 'Partiellement conforme': 'partiellement conforme', 'Non conforme': 'non conforme', 'Conforme avec réserve': 'conforme' }[lbl] ?? lbl);
    for (const d of dossiers.values()) {
      if (d.legislature !== '17') continue;
      const acts = platteActes(d);
      const pr = promulgatie(d);
      const z = zoekSenaatLoi(d);
      if (pr.cc && pr.promulgatie) {
        if (z && z.loi.deccoccod) { vergeleken++; const sl = dl.deccoc.find((e) => e.deccoccod === z.loi.deccoccod)?.deccoclib; if (sl !== ccNaarSenaat(pr.cc.uitspraak)) { verschil++; ccVoorbeeld.push({ dossier: d.uid, AN: pr.cc.uitspraak, Senaat: sl }); } }
        if (pr.cc.uitspraak === 'Partiellement conforme') lijstPartieel.push(d.uid);
        if (pr.cc.uitspraak === 'Non conforme') lijstNonConf.push({ dossier: d.uid, promulgatie: pr.promulgatie.datum, codeLoi: pr.promulgatie.codeLoi, cc: pr.cc, Senaat: z ? { deccoc: dl.deccoc.find((e) => e.deccoccod === z.loi.deccoccod)?.deccoclib, numero: z.loi.numero, date_loi: dag(z.loi.date_loi) } : null });
      }
      const cmp = acts.find((a) => a.codeActe === 'CMP-DEC');
      if (cmp?.statutConclusion?.libelle === 'Accord' && !pr.promulgatie && !pr.cc) lijstZonderProm.push({ dossier: d.uid, titel: d.titreDossier.titre.slice(0, 90), cmp: dag(cmp.dateActe), senaatEtat: z ? dl.etaloi.find((e) => e.etaloicod === z.loi.etaloicod)?.etaloilib : null });
    }
    const d51429 = dossiers.get('DLR5L17N51429');
    const pr51429 = promulgatie(d51429);
    const z51429 = zoekSenaatLoi(d51429);
    meet({ id: 'geval5.aanvaardingZonderInwerkingtreding', groep: 'geval:5', onderwerp: 'Aanvaarding zonder (volledige) inwerkingtreding', bron: `${bronD} + ${bestanden.dosleg.url}`, waarde: { gedeeltelijkCensuur: { aantalPromulgeerdMetCC_PartiellementConforme: lijstPartieel.length, voorbeeld: { dossier: 'DLR5L17N51429', ...pr51429, SenaatEtat: z51429 ? { etaloi: dl.etaloi.find((e) => e.etaloicod === z51429.loi.etaloicod)?.etaloilib, deccoc: dl.deccoc.find((e) => e.deccoccod === z51429.loi.deccoccod)?.deccoclib, num_decision: z51429.loi.num_decision, url_cc: z51429.loi.deccocurl } : null, welkeArtikelenGecensureerd: 'niet in de bron (alleen url naar de CC-beslissing)' } }, ccNonConformeMaarWelPromulgatieAct: lijstNonConf, ccAN_versus_Senaat: { vergeleken, verschillen: verschil, voorbeelden: ccVoorbeeld.slice(0, 5) }, aangenomenMaarGeenPromulgatieOfCC_inAN_data: { aantal_CMP_akkoord_zonder_PROM_en_CC: lijstZonderProm.length, voorbeelden: lijstZonderProm }, inwerkingtreding: 'niet in de bron' }, auto: 'gedeeltelijk', bewijs: 'AN: CC-CONCLUSION.statutConclusion.libelle, PROM-PUB; Sénat: loi.deccoccod, loi.etaloicod. Geen veld voor inwerkingtreding of gedeeltelijke niet-inwerkingtreding per artikel.' });
  }

  // bereikbaarheid van pagina's uit de data (alleen statuscodes)
  for (const g of gekozen) {
    const p = perDossier[g.id];
    const urls = [];
    if (p.d.titreDossier.senatChemin) urls.push(p.d.titreDossier.senatChemin);
    if (p.senaat?.loi.url_an) urls.push(p.senaat.loi.url_an);
    const res = [];
    for (const u0 of urls) {
      const u = u0.replace(/^http:/, 'https:');
      try { const r = await haalOp(u, { method: 'GET', timeout: 20000 }); res.push({ urlInData: u0, gevraagd: u, status: r.status, eindUrl: r.url }); } catch (e) { res.push({ urlInData: u0, gevraagd: u, status: `mislukt: ${e.message.slice(0, 80)}` }); }
    }
    meet({ id: `${g.id}.h.paginas`, groep: `dossier:${g.thema}`, onderwerp: 'Bereikbaarheid van dossierpagina\'s genoemd in de data (alleen statuscode)', bron: urls.join(' | ') || 'geen url in de data', waarde: res.length ? res : 'geen url in de data', auto: 'ja', bewijs: 'titreDossier.senatChemin en dosleg.loi.url_an' });
  }

  // Sénat-HTML kruiscontrole: fractietotalen van één scrutin vs eigen berekening
  for (const g of gekozen) {
    const p = perDossier[g.id];
    const s = p.senaat?.scrutins.find((x) => /sur l.{0,2}ensemble/i.test(x.titre));
    if (!s) continue;
    try {
      const r = await haalOp(s.url);
      const $ = cheerio.load(await r.text());
      const html = $('.accordion-item').map((_, e) => {
        const titel = $(e).find('.accordion-title').text().replace(/\s+/g, ' ').trim();
        const t = $(e).find('ul.list-inline').first().text().replace(/\s+/g, ' ');
        const g1 = (re) => Number(re.exec(t)?.[1] ?? NaN);
        return { titel, pour: g1(/Pour\s*:\s*(\d+)/), contre: g1(/Contre\s*:\s*(\d+)/), abstention: g1(/Abstentions?\s*:\s*(\d+)/) };
      }).get();
      const eigen = {};
      for (const [mat, pos] of votsenAlle.get(s.sleutel) ?? []) {
        const f = senaatFractieOp(mat, s.datum); const c = f.status === 'ok' ? f.code : '(onbekend)';
        eigen[c] ??= { pour: 0, contre: 0, abstention: 0 };
        if (pos === '1') eigen[c].pour++; else if (pos === '2') eigen[c].contre++; else if (pos === '3') eigen[c].abstention++;
      }
      const sorteer = (l) => l.map((x) => `${x.pour}/${x.contre}/${x.abstention}`).sort().join(' ');
      const htmlL = html.filter((x) => !Number.isNaN(x.pour));
      meet({ id: `${g.id}.d.senaatHtmlKruiscontrole`, groep: `dossier:${g.thema}`, onderwerp: `Sénat: fractietotalen scrutin ${s.sleutel} uit HTML-pagina vs berekend uit votsen+HISTOGROUPES`, bron: s.url, waarde: { fractiesOpHtml: htmlL.length, htmlTotalen: htmlL.map((x) => ({ fractie: x.titel.replace(/\s*:\s*\d+\s*sénateurs?$/i, ''), pour: x.pour, contre: x.contre, abstention: x.abstention })), eigenBerekend: eigen, gelijkAlsMultiset: sorteer(htmlL) === sorteer(Object.values(eigen)) }, auto: 'gedeeltelijk', bewijs: 'HTML-pagina www.senat.fr/scrutin-public (geen open-datadataset); vergelijking multiset van pour/contre/abstention per fractie' });
    } catch (e) {
      meet({ id: `${g.id}.d.senaatHtmlKruiscontrole`, groep: `dossier:${g.thema}`, onderwerp: 'Sénat HTML-kruiscontrole', bron: s.url, waarde: `mislukt: ${e.message}`, auto: 'nee', bewijs: null });
    }
  }

  // ===== wegschrijven =====
  const uit = {
    gestart: t0,
    afgerond: new Date().toISOString(),
    node: process.version,
    dataVersies: Object.fromEntries(Object.entries(bestanden).map(([k, b]) => [k, { url: b.url, bytesOpServer: b.lengte, bytesGebruikt: b.gebruiktBytes, lastModifiedOpServer: b.gewijzigd, herbruiktCache: !!b.herbruikt }])),
    gekozenDossiers: DOSSIERS,
    aantalMetingen: metingen.length,
    metingen,
  };
  fs.writeFileSync(path.join(MAP, 'resultaat.json'), JSON.stringify(uit, null, 2));
  log('klaar:', metingen.length, 'metingen ->', path.join(MAP, 'resultaat.json'));
}

main().catch((e) => { console.error(e); process.exit(1); });
