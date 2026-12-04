// Alleen-lezen toegang tot de opgeslagen dossiers (data/gevalideerd). Geen live bron per bezoek.
import { leesGevalideerd } from "../opslag/gevalideerd.mjs";
import { DOSSIER_CATALOGUS, dossierNaam, geldigDossierId } from "./catalogus.mjs";
import { dossierGezondheid } from "./bouw.mjs";

const index = () => leesGevalideerd("dossiers")?.data?.dossiers ?? {};

/** Controle-informatie voor een dossier, voor API en gezondheid. */
export function dossierControle(id, nu = new Date()) {
  const g = dossierGezondheid(index(), id, nu);
  return { status: g.status, laatsteGeslaagdeControle: g.laatsteGeslaagdeControle, geldigheidsdatum: g.geldigheidsdatum, geldigheidBasis: g.geldigheidBasis, toelichting: g.toelichting };
}

/** Lijst van alle dossiers met de kerngegevens. Een dossier zonder opgeslagen versie staat erbij met status uitval. */
export function lijstDossiers(nu = new Date()) {
  return DOSSIER_CATALOGUS.map((cat) => {
    const rec = leesGevalideerd(dossierNaam(cat.id));
    const d = rec?.data;
    return {
      id: cat.id, thema: cat.thema, titelFr: d?.titelFr ?? null, titelNl: cat.titelNl,
      status: d?.status ? { fr: d.status.fr, nl: d.status.nl } : null,
      oorsprong: d ? d.oorsprong.soort : null,
      aantalStemmingen: d?.stemmingen?.aantal ?? null,
      pad: `/api/v1/dossiers/${cat.id}`,
      controle: dossierControle(cat.id, nu)
    };
  });
}

/** Volledig dossier, of null als het id onbekend is of er nog geen gevalideerde versie is. */
export function leesDossier(id, nu = new Date()) {
  if (!geldigDossierId(id)) return { fout: "onbekend", status: 404 };
  const rec = leesGevalideerd(dossierNaam(id));
  if (!rec) return { fout: "nog-niet-beschikbaar", status: 503 };
  return { dossier: { version: 1, ...rec.data, controle: dossierControle(id, nu), opgeslagenOp: rec.gecontroleerdOp } };
}
