"use client";
import { date } from "./hulp.js";
import { isGestopt } from "../../lib/gedeeld/bronstop.mjs";

/** Link naar een bron, altijd in een nieuw tabblad. */
export function Source({ href, children }) {
  if (isGestopt(href)) return <span className="linkuit">{children} (link tijdelijk uit)</span>;
  return <a className="source" href={href} target="_blank" rel="noopener noreferrer">{children} ↗</a>;
}

/** Statusbalk boven gegevens uit een bron. */
export function Status({ data, retry }) {
  if (!data) return <p role="status">Bron wordt gecontroleerd…</p>;
  const warn = !data.bijwerken && ["unavailable", "snapshot", "afwijking"].includes(data.status);
  let tekst;
  if (data.bijwerken) tekst = "Laatst bekende stand, gecontroleerd op " + date(data.checked || data.updated) + ". De bron wordt nu opnieuw gecontroleerd…";
  else if (data.status === "unavailable") tekst = "Bron momenteel niet beschikbaar. Er worden geen onbevestigde gegevens getoond.";
  else if (data.status === "snapshot") tekst = "Bron niet bereikbaar. Laatst gevalideerde versie, laatst gecontroleerd op " + date(data.checked) + ".";
  else if (data.status === "afwijking") tekst = "Let op: bronnen spreken elkaar tegen. " + data.fractiecontrole.afwijkingen.map(a => `${a.fractie}: zeteltabel ${a.zeteltabel ?? "ontbreekt"}, ledenlijst ${a.ledenlijst ?? "ontbreekt"}`).join("; ") + ". Gecontroleerd op " + date(data.checked) + ".";
  else if (data.status === "external") tekst = "Externe bron, niet door de overheid gecontroleerd. Bronversie " + date(data.updated);
  else tekst = "Bron opgehaald op " + date(data.checked);
  return <div className={"status " + (warn ? "warn" : "")} role="status">{tekst} {retry && <button className="subtle" onClick={retry}>Opnieuw controleren</button>}</div>;
}
