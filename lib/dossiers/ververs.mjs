// Haalt de officiële open data (AN en Sénat) op en bouwt per dossier één record. Geen sleutel, geen AI, geen nieuwe dienst.
// De datasetlinks worden bij elke run van de open-datapagina's zelf gehaald (niet hard gecodeerd), zodat een gewijzigde
// bestandsnaam of legislatuurmap niet stil breekt: ontbreekt de link, dan mislukt de run en blijft het oude bestand staan.
// Draaien gaat via scripts/ververs-gevalideerd.mjs. Downloads komen in een tijdelijke map en worden daarna verwijderd.
import { isGestopt } from "../gedeeld/bronstop.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { load } from "cheerio";
import Papa from "papaparse";
import { openZip } from "./zip.mjs";
import { verslagIndex, bouwStemverklaringenVoorDossier } from "./verklaringen.mjs";
import { leesCopyBlokken } from "./sql.mjs";
import { leesVertalingen } from "./vertalingen.mjs";
import { DOSSIER_CATALOGUS } from "./catalogus.mjs";
import {
  volledigeFractienaam, arr, dag, platteActes, bouwStemmingAN, bouwStemmingSenaat, bouwOorsprong, bouwSenaatStatus, bouwDossier,
  telAmendementenAN, telAmendementenSenaat, onbekend
} from "./bouw.mjs";

const AN = "https://data.assemblee-nationale.fr";
const SEN = "https://data.senat.fr";
const PAGINAS = [
  { sleutel: "dossiers", pagina: `${AN}/travaux-parlementaires/dossiers-legislatifs`, patroon: /Dossiers_Legislatifs\.json\.zip$/ },
  { sleutel: "scrutins", pagina: `${AN}/travaux-parlementaires/votes`, patroon: /\/loi\/scrutins\/Scrutins\.json\.zip$/ },
  { sleutel: "amendementen", pagina: `${AN}/travaux-parlementaires/amendements/tous-les-amendements`, patroon: /Amendements\.json\.zip$/ },
  { sleutel: "acteurs", pagina: `${AN}/acteurs/historique-des-deputes`, patroon: /AMO30_.*\.json\.zip$/ },
  { sleutel: "dosleg", pagina: `${SEN}/dosleg/`, patroon: /\/data\/dosleg\/dosleg\.zip$/ },
  { sleutel: "ameli", pagina: `${SEN}/ameli/`, patroon: /\/data\/ameli\/ameli\.zip$/ },
  { sleutel: "histogroupes", pagina: `${SEN}/les-senateurs/`, patroon: /ODSEN_HISTOGROUPES\.csv$/ },
  // Officiële groepsnamen van het Sénat (code, volledige naam en korte naam), vervangt de interne codes UMP, LREM, CRC, RTLI op het scherm.
  // Optioneel: valt deze bron uit, dan gebruiken we "Nom court du groupe politique" uit ODSEN_HISTOGROUPES.
  { sleutel: "sengroepen", url: "https://www.senat.fr/api-senat/senateurs.json", optioneel: true },
  // Comptes rendus (Syceron XML) voor de stemverklaringen. Optioneel: valt deze bron uit, dan blijven de vorige gevalideerde
  // stemverklaringen staan en wordt de rest van het dossier gewoon ververst.
  { sleutel: "verslagen", pagina: `${AN}/travaux-parlementaires/debats`, patroon: /syseron\.xml\.zip$/, optioneel: true }
];

async function haal(url, opties = {}) {
  if (isGestopt(url)) throw new Error("bron tijdelijk gestopt: " + new URL(url).hostname);
  let laatste;
  for (let poging = 1; poging <= 3; poging++) {
    // Geen tussentijds gecachte kopie: een tussenliggende cache (CDN of proxy, max-age=14400 op de open-datapagina's) leverde op 4-12-2026 een
    // download van 11:16 GMT terwijl de bron om 14:16 GMT was vernieuwd. Daarom altijd een verse kopie vragen.
    const koppen = { "Cache-Control": "no-cache, no-store, max-age=0", Pragma: "no-cache", ...(opties.headers ?? {}) };
    try { return await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(opties.timeout ?? 60000), ...opties, headers: koppen, cache: "no-store" }); }
    catch (e) { laatste = e; }
  }
  throw new Error(`ophalen mislukt: ${url}: ${laatste?.cause?.message ?? laatste?.message}`);
}

/** Zoekt de downloadlinks op de open-datapagina's en downloadt de bestanden naar `map`. */
export async function downloadBronnen(map, alleen = null) {
  const bestanden = {};
  for (const p of PAGINAS) {
    if (alleen && !alleen.includes(p.sleutel)) continue;
    try { await downloadEen(p, map, bestanden); }
    catch (e) { if (!p.optioneel) throw e; bestanden[p.sleutel] = { uitval: String(e?.message ?? e).slice(0, 300) }; }
  }
  return bestanden;
}

async function downloadEen(p, map, bestanden) {
  {
    let url = p.url;
    if (!url) {
      const r = await haal(p.pagina);
      if (!r.ok) throw new Error(`pagina ${p.pagina}: status ${r.status}`);
      const $ = load(await r.text());
      const link = $("a[href]").map((_, e) => $(e).attr("href")).get().find((h) => p.patroon.test(h));
      if (!link) throw new Error(`datasetlink ${p.sleutel} niet gevonden op ${p.pagina}`);
      url = new URL(link, p.pagina).href;
    }
    // De CDN van data.assemblee-nationale.fr bewaart elk bestand 4 uur (cache-control max-age=14400, x-cacheable "Matched cache") en negeert onze
    // no-cache-kop: op 4-12-2026 kwam zo de versie van 11:16 GMT terwijl de bron om 14:16 en 17:16 was vernieuwd (nieuwe CMP-uitkomst en nieuwe
    // lezing ontbraken). Een unieke queryparameter omzeilt die cache; de server negeert de parameter.
    const vers = /assemblee-nationale\.fr/.test(new URL(url).hostname) ? `${url}${url.includes("?") ? "&" : "?"}nocache=${Date.now()}` : url;
    const pad = path.join(map, path.basename(url));
    let res, laatsteFout;
    for (let poging = 1; poging <= 4; poging++) {
      try {
        res = await haal(vers, { timeout: 900000 });
        if (!res.ok) throw new Error(`download ${url}: status ${res.status}`);
        await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(pad));
        const verwacht = Number(res.headers.get("content-length"));
        if (verwacht && fs.statSync(pad).size !== verwacht) throw new Error(`download ${url} onvolledig`);
        laatsteFout = null; break;
      } catch (e) { laatsteFout = e; await new Promise((r) => setTimeout(r, 3000 * poging)); }
    }
    if (laatsteFout) throw laatsteFout;
    bestanden[p.sleutel] = { url, pad, lastModified: res.headers.get("last-modified"), grootte: fs.statSync(pad).size };
  }
}

/** Bouwt alle dossiers uit de gedownloade bestanden. Geeft {resultaten, bronVersie}. */
export async function bouwUitBestanden(b) {
  const zipD = openZip(b.dossiers.pad), zipS = openZip(b.scrutins.pad), zipA = openZip(b.amendementen.pad), zipAct = openZip(b.acteurs.pad);
  const dossiers = new Map(DOSSIER_CATALOGUS.map((c) => [c.id, zipD.leesJson(`json/dossierParlementaire/${c.id}.json`).dossierParlementaire]));

  // --- AMO30: organen, acteurs, fractie op datum
  const organen = new Map();
  // Alle fractie-organen van de 17e legislatuur, alleen nodig als een organ als naam enkel de afkorting heeft (UDR tot 4-9-2025).
  let gp = null;
  const alleGroepen = () => gp ??= zipAct.namen().filter((n) => /^json\/organe\/PO\d+\.json$/.test(n)).map((n) => zipAct.leesJson(n).organe)
    .filter((o) => o.codeType === "GP" && String(o.legislature) === "17").map((o) => ({ uid: o.uid, libelle: o.libelle, libelleAbrev: o.libelleAbrev, dateDebut: o.viMoDe?.dateDebut ?? null, dateFin: o.viMoDe?.dateFin ?? null }));
  const organe = (ref) => {
    if (!organen.has(ref)) {
      const n = `json/organe/${ref}.json`; const o = zipAct.entries.has(n) ? zipAct.leesJson(n).organe : null;
      const info = o ? { uid: o.uid, libelle: o.libelle, libelleAbrev: o.libelleAbrev, dateDebut: o.viMoDe?.dateDebut ?? null, dateFin: o.viMoDe?.dateFin ?? null } : null;
      const naam = !info ? null : o.codeType === "GP" && info.libelle?.trim().toLowerCase() === String(info.libelleAbrev ?? "").trim().toLowerCase() ? volledigeFractienaam(info, alleGroepen()) : info.libelle ?? null;
      organen.set(ref, o ? { afkorting: o.libelleAbrev ?? null, naam, positie: typeof o.positionPolitique === "string" && o.positionPolitique.trim() ? o.positionPolitique.trim() : null } : null);
    }
    return organen.get(ref);
  };
  const acteurCache = new Map();
  const acteurData = (ref) => {
    if (!acteurCache.has(ref)) { const n = `json/acteur/${ref}.json`; acteurCache.set(ref, zipAct.entries.has(n) ? zipAct.leesJson(n).acteur : null); }
    return acteurCache.get(ref);
  };
  const fractiesVan = (ref) => {
    const a = acteurData(ref);
    return a === null ? null : arr(a.mandats?.mandat).filter((m) => m.typeOrgane === "GP").map((m) => ({ organeRef: arr(m.organes?.organeRef)[0] ?? m.organes?.organeRef, begin: dag(m.dateDebut), eind: dag(m.dateFin) }));
  };
  const fractieOp = (ref, datum) => {
    const m = fractiesVan(ref);
    if (m === null) return { status: "acteur-ontbreekt" };
    const g = m.filter((x) => (!x.begin || x.begin <= datum) && (!x.eind || datum <= x.eind));
    const refs = [...new Set(g.map((x) => x.organeRef))];
    return refs.length === 0 ? { status: "geen" } : refs.length > 1 ? { status: "dubbel" } : { status: "ok", ref: refs[0] };
  };
  const ctxAN = {
    organe, fractieOp,
    acteur: (ref) => { const a = acteurData(ref); return a ? { voornaam: a.etatCivil?.ident?.prenom ?? "", naam: a.etatCivil?.ident?.nom ?? "" } : null; }
  };

  // --- AN-scrutins: koppeling via voteRefs van de dossier-acts en via objet.dossierLegislatif
  const voteRefs = new Map(); // dossierId -> Map(uid -> rol)
  for (const [id, d] of dossiers) {
    const m = new Map();
    for (const a of platteActes(d)) for (const v of arr(a.voteRefs?.voteRef)) m.set(v, `${a._top}: ${a.codeActe}`);
    voteRefs.set(id, m);
  }
  const perDossierScrutins = new Map([...dossiers.keys()].map((id) => [id, new Map()]));
  for (const naam of zipS.namen()) {
    if (!naam.startsWith("json/") || !naam.endsWith(".json")) continue;
    const j = zipS.leesJson(naam);
    const s = j.scrutin;
    const dl = arr(s.objet?.dossierLegislatif)[0];
    const ref = typeof dl === "string" ? dl : dl?.dossierRef ?? null;
    for (const [id, m] of voteRefs) {
      if (m.has(s.uid)) perDossierScrutins.get(id).set(s.uid, { j, rol: "besluit" });
      else if (ref === id) perDossierScrutins.get(id).set(s.uid, { j, rol: "gekoppeld" });
    }
  }

  // --- Sénat: dosleg (loi, lecture, scr, votsen), ameli, groepen
  const dl = { loi: [], lecture: [], lecass: [], date_seance: [], scr: [], etaloi: [], deccoc: [] };
  const votsen = new Map();
  const zD = openZip(b.dosleg.pad);
  const verw = Object.fromEntries(Object.keys(dl).map((t) => [t, (r) => dl[t].push(Object.fromEntries(Object.entries(r).map(([k, x]) => [k, typeof x === "string" ? x.trim() : x])))]));
  verw.votsen = (r) => { const k = `${r.sesann}-${r.scrnum}`; let l = votsen.get(k); if (!l) votsen.set(k, l = []); l.push([String(r.senmat).trim(), r.posvotcod]); };
  await leesCopyBlokken(zD.stroom(zD.namen()[0]), verw, "utf-8");
  zD.sluit();
  const ameli = { amd: [], sor: [], txt: [] };
  const zAm = openZip(b.ameli.pad);
  await leesCopyBlokken(zAm.stroom(zAm.namen()[0]), {
    amd: (r) => ameli.amd.push([r.txtid, r.sorid]),
    sor: (r) => ameli.sor.push(r),
    txt_ameli: (r) => ameli.txt.push({ id: r.id, signet: (r.doslegsignet ?? "").trim() })
  }, "windows-1252");
  zAm.sluit();
  const sorLabel = Object.fromEntries(ameli.sor.map((s) => [s.id, (s.lib ?? "").trim()]));
  const amdPerTxt = new Map();
  for (const [txtid, sorid] of ameli.amd) { const l = amdPerTxt.get(txtid) ?? []; l.push(sorid); amdPerTxt.set(txtid, l); }

  const senatoren = new Map();
  const csv = new TextDecoder("windows-1252").decode(fs.readFileSync(b.histogroupes.pad)).split(/\r?\n/).filter((l) => !l.startsWith("%")).join("\n");
  const gezien = new Set();
  for (const r of Papa.parse(csv, { header: true, skipEmptyLines: true }).data) {
    const sl = `${r.Matricule}|${r["Id appartenance"]}`;
    if (gezien.has(sl)) continue; gezien.add(sl);
    const l = senatoren.get(r.Matricule) ?? [];
    l.push({ code: r["Code du groupe politique"], naam: r["Nom court du groupe politique"], begin: dag(r["Date de début d'appartenance"]) || null, eind: dag(r["Date de fin d'appartenance"]) || null });
    senatoren.set(r.Matricule, l);
  }
  // Officiële groepsnamen: code -> {naam, afkorting}. Bron 1: senat.fr api-senat (volledige en korte naam); bron 2: Nom court uit ODSEN_HISTOGROUPES.
  const groepNaam = new Map();
  if (b.sengroepen?.pad) {
    try {
      for (const s of JSON.parse(fs.readFileSync(b.sengroepen.pad, "utf8"))) {
        const g = s.groupe; if (g?.code && g.libelle && !groepNaam.has(g.code)) groepNaam.set(g.code, { naam: g.libelle, afkorting: g.libelleCourt ?? null });
      }
    } catch { /* optionele bron onleesbaar: terugval op de namen uit ODSEN_HISTOGROUPES */ }
  }
  const senaatFractieOp = (mat, datum) => {
    const l = senatoren.get(mat);
    if (!l) return { status: "senator-ontbreekt" };
    const g = l.filter((x) => (!x.begin || x.begin <= datum) && (!x.eind || datum <= x.eind));
    const codes = [...new Set(g.map((x) => x.code))];
    return codes.length === 0 ? { status: "geen" } : codes.length > 1 ? { status: "dubbel" } : (() => { const csvNaam = g.find((x) => x.code === codes[0]).naam, off = groepNaam.get(codes[0]); return { status: "ok", code: codes[0], naam: off?.naam ?? csvNaam, afkorting: off?.afkorting ?? csvNaam }; })();
  };

  const loiPerSignet = new Map(dl.loi.filter((l) => l.signet).map((l) => [l.signet, l]));
  const lecassPerLecture = new Map();
  for (const a of dl.lecass) { const x = lecassPerLecture.get(a.lecidt) ?? []; x.push(a); lecassPerLecture.set(a.lecidt, x); }

  // --- Comptes rendus (AN): index seanceRef -> verslag. Bij uitval van deze bron: markeren, de verwerker behoudt dan het vorige.
  let verslagen = null, verslagUitval = b.verslagen?.uitval ?? (b.verslagen ? null : "bron niet gedownload");
  if (b.verslagen?.pad) {
    try { const zipV = openZip(b.verslagen.pad); verslagen = { zip: zipV, index: verslagIndex(zipV) }; }
    catch (e) { verslagUitval = "verslagen onleesbaar: " + String(e?.message ?? e).slice(0, 200); }
  }

  const vertalingen = leesVertalingen();
  const resultaten = {};
  for (const cat of DOSSIER_CATALOGUS) {
    try {
      const d = dossiers.get(cat.id);
      const stemmingenAN = [...perDossierScrutins.get(cat.id).values()].map(({ j, rol }) => bouwStemmingAN(j, ctxAN, rol));
      // amendementen AN
      const voorv = `json/${cat.id}/`;
      const lijst = [];
      for (const naam of zipA.namen()) {
        if (!naam.startsWith(voorv) || !naam.endsWith(".json")) continue;
        const cv = zipA.leesJson(naam).amendement.cycleDeVie ?? {};
        lijst.push({ sort: typeof cv.sort === "string" ? cv.sort : null, etat: cv.etatDesTraitements?.etat?.libelle ?? null });
      }
      // Sénat-dossier: via senatChemin, anders via loi.url_an
      const cp = d.titreDossier?.senatChemin;
      let loi = cp ? loiPerSignet.get(cp.replace(/^.*\/dossier-legislatif\//, "").replace(/\.html$/, "")) : null;
      if (!loi && d.titreDossier?.titreChemin) loi = dl.loi.find((x) => x.url_an && x.url_an.endsWith(`/17/dossiers/${d.titreDossier.titreChemin}.asp`)) ?? null;
      let senaat = null, amdS = null, stemS = [];
      if (loi) {
        const etaloi = dl.etaloi.find((e) => e.etaloicod === loi.etaloicod)?.etaloilib;
        const deccoc = loi.deccoccod ? dl.deccoc.find((e) => e.deccoccod === loi.deccoccod)?.deccoclib : null;
        const lecIds = new Set(dl.lecture.filter((x) => x.loicod === loi.loicod).map((x) => x.lecidt));
        const assIds = new Set();
        for (const id of lecIds) for (const a of lecassPerLecture.get(id) ?? []) assIds.add(a.lecassidt);
        const codes = new Set(dl.date_seance.filter((x) => assIds.has(x.lecidt)).map((x) => x.code));
        const scrutins = dl.scr.filter((s) => codes.has(s.code)).map((s) => ({ sesann: s.sesann, scrnum: s.scrnum, datum: dag(s.scrdat), titel: String(s.scrint ?? "").trim(), pour: Number(s.scrpou), contre: Number(s.scrcon), votants: Number(s.scrvot), exprimes: Number(s.scrsuf) }));
        stemS = scrutins.map((s) => bouwStemmingSenaat(s, votsen.get(`${s.sesann}-${s.scrnum}`), senaatFractieOp, /sur l.{0,2}ensemble/i.test(s.titel) ? "besluit" : "gekoppeld"));
        const txts = ameli.txt.filter((t) => t.signet === loi.signet);
        const labels = txts.flatMap((t) => (amdPerTxt.get(t.id) ?? []).map((sorid) => (sorid ? sorLabel[sorid] ?? null : null)));
        amdS = labels.length ? telAmendementenSenaat(labels) : null;
        senaat = { ...bouwSenaatStatus(loi, etaloi, deccoc), joUrls: [loi.url_jo, loi.url_jo2, loi.url_jo3].filter(Boolean), dossierUrl: loi.signet ? `https://www.senat.fr/dossier-legislatif/${loi.signet}.html` : onbekend("Geen signet in dosleg."), koppeling: cp ? "senatChemin" : "url_an" };
      }
      const dossier = bouwDossier({
        cat, d, bronversieAN: b.dossiers.lastModified, bronnen: { dossierenAN: b.dossiers.url, scrutinsAN: b.scrutins.url, amendementenAN: b.amendementen.url, mandatenAN: b.acteurs.url, doslegSenaat: b.dosleg.url, ameliSenaat: b.ameli.url, groepenSenaat: b.histogroupes.url },
        stemmingenAN, stemmingenSenaat: stemS, amendementenAN: lijst.length ? telAmendementenAN(lijst) : null, amendementenSenaat: amdS, senaat, oorsprong: bouwOorsprong(d, ctxAN)
      });
      if (verslagen) {
        const seanceVan = (id) => perDossierScrutins.get(cat.id).get(id)?.j?.scrutin?.seanceRef ?? null;
        dossier.stemverklaringenBronversie = b.verslagen.lastModified ?? null;
        dossier.stemverklaringen = bouwStemverklaringenVoorDossier(dossier.stemmingen.lijst, { index: verslagen.index, seanceRefVan: seanceVan, leesVerslag: (n) => verslagen.zip.lees(n).toString("utf8"), vertalingen, onderwerp: [cat.onderwerp ?? [], dossier.titelFr ?? ""] });
      } else dossier.stemverklaringenUitval = verslagUitval;
      resultaten[cat.id] = { dossier };
    } catch (e) { resultaten[cat.id] = { fout: String(e?.message ?? e) }; }
  }
  return { resultaten, bronVersie: Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v?.lastModified ?? null])) };
}

/** Volledige run: downloaden, bouwen, opruimen. */
export async function haalEnBouwDossiers() {
  const map = fs.mkdtempSync(path.join(os.tmpdir(), "fp-dossiers-"));
  try { return await bouwUitBestanden(await downloadBronnen(map)); }
  finally { fs.rmSync(map, { recursive: true, force: true }); }
}
