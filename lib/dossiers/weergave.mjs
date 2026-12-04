// Weergavelogica van het dossierscherm: zuivere functies die uit de gevalideerde dossiergegevens (T1) maken wat
// het scherm toont. Geen eigen feiten: alles komt uit het dossier; wat ontbreekt gaat naar "Wat we (nog) niet weten".
const MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];

/** "2026-12-04" of een ISO-tijdstip naar "4 december 2026"; iets anders geeft "". */
export function datumNl(d) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? ""));
  return m ? `${Number(m[3])} ${MAANDEN[Number(m[2]) - 1]} ${m[1]}` : "";
}
const hoofdletter = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const isOnbekend = (x) => !x || x.onbekend === true;
export const isMotie = (s) => /motion de censure|motion/i.test(s?.titelFr ?? "");

/** Nodig voor een gewone meerderheid van de uitgebrachte stemmen (voor + tegen; onthoudingen tellen niet mee). */
export const meerderheid = (t) => ({ uitgebracht: t.voor + t.tegen, nodig: Math.floor((t.voor + t.tegen) / 2) + 1, deelnemers: t.voor + t.tegen + t.onthouding });

/** De stemmingen over het geheel (rol "besluit", geen motie), nieuwste eerst. Leeg als er geen zijn. */
export function hoofdStemmingen(dossier) {
  const lijst = dossier?.stemmingen?.lijst ?? [];
  return lijst.filter((s) => s.rol === "besluit" && !isMotie(s)).sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
}

/** Alle stemmingen als lichte regels voor de doorzoekbare, ingeklapte lijst (geen fractiegegevens). */
export function stemmingRegels(dossier) {
  return (dossier?.stemmingen?.lijst ?? []).map((s) => ({
    id: s.id, datum: s.datum, kamer: s.kamer, titelFr: s.titelFr, rol: s.rol, uitkomst: s.uitkomstNl ?? null,
    voor: s.totaal?.voor ?? 0, tegen: s.totaal?.tegen ?? 0, onthouding: s.totaal?.onthouding ?? 0, url: s.bron?.url ?? null
  })).sort((a, b) => String(b.datum).localeCompare(String(a.datum)) || a.id.localeCompare(b.id));
}

/** Fracties van een stemming gesorteerd op het aantal deelnemende leden (groot naar klein), met balkbreedte in procenten. */
export function fractieRijen(stemming) {
  const f = stemming?.fracties;
  if (!Array.isArray(f)) return [];
  const rijen = f.map((x) => {
    const totaal = x.voor + x.tegen + x.onthouding + x.nietStemmend;
    return { afkorting: x.fractie?.afkorting ?? "?", naam: x.fractie?.naam ?? "Fractie niet vast te stellen", voor: x.voor, tegen: x.tegen, onthouding: x.onthouding, nietStemmend: x.nietStemmend, totaal, afwijkend: x.fractieOpStemdatum?.status && x.fractieOpStemdatum.status !== "bevestigd" };
  }).filter((r) => r.totaal > 0).sort((a, b) => b.totaal - a.totaal || a.afkorting.localeCompare(b.afkorting));
  const max = Math.max(1, ...rijen.map((r) => r.totaal));
  return rijen.map((r) => ({ ...r, breedte: Math.round((r.totaal / max) * 1000) / 10 }));
}

/** Tekst bij een fractie: altijd woord en getal ("11 voor, 1 tegen, 42 onthouden"). */
export function fractieTekst(r) {
  return [r.voor && `${r.voor} voor`, r.tegen && `${r.tegen} tegen`, r.onthouding && `${r.onthouding} onthouden`, r.nietStemmend && `${r.nietStemmend} niet gestemd`].filter(Boolean).join(", ");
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
    const datum = datumNl(besluit?.datum ?? s.laatsteDatum ?? s.eersteDatum);
    const uitkomst = besluit?.uitkomstNl ? hoofdletter(besluit.uitkomstNl) : "";
    if (uitkomst && AFGEROND_NEGATIEF.test(uitkomst)) return { soort: "mis", titel: s.naamNl, sub: [uitkomst, datum].filter(Boolean).join(", ") };
    if (laatste && !klaarAfkondiging && !uitkomst && s.code !== "PROM") return { soort: "nu", titel: s.naamNl, sub: `Loopt, sinds ${datumNl(s.eersteDatum) || datum}` };
    const cc = s.code === "CC" && !isOnbekend(dossier.conseilConstitutionnel) ? hoofdletter(dossier.conseilConstitutionnel.uitspraakNl ?? "") : "";
    return { soort: "klaar", titel: s.naamNl, sub: [cc || uitkomst || (s.code === "PROM" ? "Afgekondigd" : s.code === "CC" ? "Uitspraak" : "Afgerond"), datum].filter(Boolean).join(", ") };
  });
  const vervolg = [];
  const eindigt = codes.has("PROM") || (dossier?.uitkomst && dossier.uitkomst.definitief === false && dossier.uitkomst.fr && /rejet/i.test(dossier.uitkomst.fr) && !codes.has("SN1") && !codes.has("CMP"));
  if (!codes.has("PROM") && !eindigt) {
    if (codes.has("AN1") && !codes.has("SN1") && !codes.has("CMP")) vervolg.push({ titel: "Senaat, eerste lezing", sub: "Volgende stap volgens de grondwet: beide kamers moeten dezelfde tekst aannemen" });
    if (codes.has("SN1") && !codes.has("AN1") && !codes.has("CMP")) vervolg.push({ titel: "Assemblée nationale, eerste lezing", sub: "Volgende stap volgens de grondwet: beide kamers moeten dezelfde tekst aannemen" });
    if (!codes.has("CMP") && (codes.has("AN1") || codes.has("SN1"))) vervolg.push({ titel: "Eventueel: gezamenlijke commissie van beide kamers", sub: "Als de kamers niet dezelfde tekst hebben aangenomen (commission mixte paritaire)" });
    if (codes.has("CMP") && !codes.has("ANNLEC") && !codes.has("ANLDEF")) vervolg.push({ titel: "Bij akkoord: stemmen over de gezamenlijke tekst; anders nieuwe lezing", sub: "Zonder akkoord volgt een nieuwe lezing in beide kamers" });
    if (!codes.has("ANLDEF") && (codes.has("CMP") || codes.has("ANNLEC") || codes.has("SNNLEC"))) vervolg.push({ titel: "Eventueel: laatste woord voor de Assemblée nationale", sub: "Als de kamers het oneens blijven, kan de regering dat vragen (artikel 45 Grondwet)" });
    if (!codes.has("CC")) vervolg.push({ titel: "Eventueel: toetsing door de Grondwettelijke raad", sub: "Alleen als die wordt ingeschakeld" });
    vervolg.push({ titel: "Afkondiging door de president en publicatie", sub: "Daarna pas is het wet" });
  }
  return [...rijen, ...vervolg.map((v) => ({ soort: "later", ...v }))];
}

const oorsprongNl = (o) => (o?.soort === "regering" ? "wetsontwerp van de regering" : o?.soort === "parlementslid" ? "wetsvoorstel van een of meer parlementsleden" : "wetgevingsdossier");

/** De drie regels bovenaan: wat, van wie, waar staat het nu ("Nog geen wet" waar dat geldt). */
export function drieRegels(dossier, wat) {
  const o = dossier.oorsprong ?? {};
  const namen = Array.isArray(o.indieners) ? o.indieners : [];
  let vanWie;
  if (o.soort === "regering") {
    vanWie = `De regering${namen.length ? `, ingediend onder ${namen.map((n) => n.naam).filter(Boolean).slice(0, 3).join(", ")}` : ""}.`;
  } else if (o.soort === "parlementslid") {
    const fr = [...new Set(namen.map((n) => n.fractie && !n.fractie.onbekend && n.fractie.afkorting).filter(Boolean))];
    vanWie = `${namen.length ? namen.map((n) => n.naam).filter(Boolean).slice(0, 3).join(", ") : "Een parlementslid"}${fr.length ? ` (fractie ${fr.join(", ")})` : ""}.`;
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
    if (dossier.procedureStand?.mogelijkVerouderd) stand += ` Stand van de officiële gegevens op ${datumNl(dossier.procedureStand.bronversie)}, recentere stappen kunnen nog ontbreken.`;
  }
  return { soort: oorsprongNl(o), wat: wat ?? `Een ${oorsprongNl(o)}.`, vanWie, stand, wet };
}

/** "Wat we (nog) niet weten": uit de onbekend-markeringen, procedureStand.mogelijkVerouderd en de stemmingsgegevens. */
export function onbekendLijst(dossier) {
  const l = [];
  const wet = !isOnbekend(dossier.afkondiging);
  if (!wet) {
    if (isOnbekend(dossier.uitkomst)) l.push("Of en wanneer dit wet wordt: er is nog geen afkondiging in de bron.");
    else if (dossier.uitkomst.definitief === false) l.push(`Of de tekst nog verder wordt behandeld: ${dossier.uitkomst.nl}`);
    if (isOnbekend(dossier.conseilConstitutionnel)) l.push("Of de Grondwettelijke raad wordt ingeschakeld: er is geen uitspraak in de bron.");
  }
  if (dossier.procedureStand?.mogelijkVerouderd) l.push(`Of er recentere stappen zijn: stand van de officiële gegevens op ${datumNl(dossier.procedureStand.bronversie)}, recentere stappen kunnen nog ontbreken. ${dossier.procedureStand.toelichting ?? ""}`.trim());
  if (isOnbekend(dossier.inwerkingtreding)) l.push("Wanneer de regels ingaan: de bronnen noemen geen datum van inwerkingtreding.");
  if (isOnbekend(dossier.senaat) && dossier.senaat?.reden) l.push(`Wat het Sénat met dit dossier doet: ${dossier.senaat.reden.charAt(0).toLowerCase() + dossier.senaat.reden.slice(1)}`);
  for (const s of dossier.stemmingen?.lijst ?? []) {
    if (s.rol === "besluit" && !isMotie(s) && isOnbekend(s.fracties)) {
      l.push(s.kamer === "Sénat"
        ? `Hoe de senatoren per fractie stemden op ${datumNl(s.datum)}: dat staat niet in de open gegevens van de Senaat.`
        : `Hoe de fracties stemden op ${datumNl(s.datum)} in de ${s.kamer}: ${s.fracties?.reden ?? "niet in de bron"}`);
    }
  }
  if ((dossier.stemmingen?.afwijkingen ?? 0) > 0) l.push(`Bij ${dossier.stemmingen.afwijkingen} stemming(en) tellen de fractietotalen niet exact op; die tonen we niet als waarheid.`);
  if (!(dossier.stemmingen?.aantal > 0)) l.push("Hoe er gestemd is: er zijn in de bron nog geen stemmingen over dit dossier.");
  const hoofd = hoofdStemmingen(dossier);
  if (hoofd.length && !hoofd.some((s) => dossier.stemverklaringen?.[s.id]?.status === "ok")) {
    l.push("De stemverklaringen van de fracties (voor en tegen, in hun eigen woorden): voor deze stemming vonden we ze niet in het verslag van de Assemblée nationale, of dit verslag is er nog niet.");
  }
  return l;
}

/** Bronnenlijst voor het ingeklapte blok onderaan: [{titel, url}], zonder dubbelen. */
export function bronnenLijst(dossier) {
  const uit = [];
  const voeg = (titel, url) => { if (url && /^https?:\/\//.test(url) && !uit.some((x) => x.url === url)) uit.push({ titel, url }); };
  voeg("Assemblée nationale, wetsdossier", dossier.titelBron?.url ?? dossier.bronnen?.dossierAN);
  for (const s of hoofdStemmingen(dossier).slice(0, 3)) voeg(`${s.kamer}, stemming van ${datumNl(s.datum)}`, s.bron?.url);
  voeg("Sénat, wetsdossier", dossier.senaat?.dossierUrl);
  voeg(`Conseil constitutionnel, beslissing ${dossier.conseilConstitutionnel?.nummer ?? ""} DC`.replace("  ", " "), dossier.conseilConstitutionnel?.url);
  voeg("Journal officiel, afkondiging", dossier.afkondiging?.jo?.url);
  voeg("Assemblée nationale, open data (amendementen)", dossier.amendementen?.assembleeNationale?.bron?.url);
  voeg("Assemblée nationale, open data (stemmingen)", dossier.bronnen?.scrutinsAN);
  return uit;
}

const GROEPEN = [["voor", "Stemden voor", "v", "fractie"], ["tegen", "Stemden tegen", "t", "fractie"], ["onthouding", "Onthielden zich", "o", "fractie"]];
/**
 * Het blok "Voor en tegen" voor een stemming: de fracties met een gevonden stemverklaring ingedeeld naar wat de fractie
 * feitelijk meestemde (voor, tegen, onthouden), in de volgorde van de fractiegrootte; plus de fracties zonder verklaring.
 * Geeft null als er niets te tonen is.
 */
export function voorTegen(dossier, stemming) {
  const sv = dossier?.stemverklaringen?.[stemming?.id];
  if (!sv || sv.status !== "ok" || !sv.fracties?.length) return null;
  const grootte = new Map(fractieRijen(stemming).map((r, i) => [r.afkorting, i]));
  const op = (a, b) => (grootte.get(a.afkorting) ?? 99) - (grootte.get(b.afkorting) ?? 99);
  const groepen = GROEPEN.map(([richting, titel, kleur]) => ({ richting, titel, kleur, fracties: sv.fracties.filter((f) => f.richting === richting).sort(op) })).filter((g) => g.fracties.length);
  return { groepen, ontbreekt: [...(sv.ontbreekt ?? [])].sort(op), verslag: sv.verslag, behouden: !!sv.behouden };
}
