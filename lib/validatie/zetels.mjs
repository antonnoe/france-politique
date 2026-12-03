// Controle van de zeteltabel van de Assemblée nationale en vergelijking met de ledenlijst.

/**
 * Controleert een zeteltabel: unieke fracties, "Non inscrit" aanwezig,
 * en het totaal van fracties plus vacatures is precies het totaal aantal zetels (577).
 */
export function validSeats(rows, vacant, total) {
  return Array.isArray(rows) && rows.length >= 2
    && rows.some(r => r.name === "Non inscrit")
    && new Set(rows.map(r => r.name)).size === rows.length
    && rows.every(r => typeof r.name === "string" && r.name.trim() && Number.isInteger(r.seats) && r.seats >= 0)
    && Number.isInteger(vacant) && vacant >= 0
    && total === 577
    && rows.reduce((s, r) => s + r.seats, 0) + vacant === total;
}

/**
 * Vergelijkt per fractie het aantal zetels in de zeteltabel met het aantal
 * afgevaardigden in de ledenlijst. Niet alleen het totaal telt.
 * Geeft ok=true alleen als elke fractie exact gelijk is en er geen fractie aan één kant ontbreekt.
 */
export function vergelijkFracties(zetelRijen, afgevaardigden) {
  const lijst = new Map();
  for (const a of afgevaardigden) lijst.set(a.group, (lijst.get(a.group) || 0) + 1);
  const tabel = new Map(zetelRijen.map(r => [r.name, r.seats]));
  const namen = [...new Set([...tabel.keys(), ...lijst.keys()])];
  const afwijkingen = [];
  for (const fractie of namen) {
    const inTabel = tabel.has(fractie) ? tabel.get(fractie) : null;
    const inLijst = lijst.get(fractie) ?? null;
    if (inTabel !== inLijst) afwijkingen.push({ fractie, zeteltabel: inTabel, ledenlijst: inLijst });
  }
  return { ok: afwijkingen.length === 0, gecontroleerdeFracties: namen.length, afwijkingen };
}
