// Kleine hulpfuncties voor de weergave.

/** Zoeken zonder hoofdletters en accenten. */
export const normal = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Datum in Nederlandse notatie, tijdzone Parijs. */
export const date = s => s ? new Intl.DateTimeFormat("nl-NL", { dateStyle: "medium", timeZone: "Europe/Paris" }).format(new Date(s)) : "Onbekend";

/** Alleen https-url's mogen als link worden getoond. */
export const url = s => { try { const u = new URL(s); return u.protocol === "https:" ? u.href : null; } catch { return null; } };

/** Namen waarmee een fractie letterlijk in nieuwsberichten kan voorkomen. */
export const groupAliases = {
  "Rassemblement National": ["Rassemblement National"],
  "La France insoumise - Nouveau Front Populaire": ["La France insoumise", "Nouveau Front Populaire"],
  "Ensemble pour la République": ["Ensemble pour la République"],
  "Horizons & Indépendants": ["Horizons & Indépendants"]
};
