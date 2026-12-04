// Vast pad van France Politique op de nieuwssite: nieuws.infofrankrijk.com/politiek wijst via een rewrite
// naar deze app. Alle interne links, assets en fetches gaan via BASIS. De API blijft daarnaast ook zonder
// BASIS bereikbaar (zie next.config.mjs), voor Nieuwsvoorziening en de Cockpit.
export const BASIS = "/politiek";
/** Zet het basispad voor een intern pad dat met / begint. */
export const metBasis = (pad) => BASIS + (pad.startsWith("/") ? pad : "/" + pad);

/** Publieke basis van de nieuwssite waaronder France Politique draait; canonical en sitemap wijzen hiernaartoe, niet naar france-politique.vercel.app. */
export const PUBLIEK_ORIGIN = "https://nieuws.infofrankrijk.com";
/** Absolute publieke url ("https://nieuws.infofrankrijk.com/politiek/...") voor een intern pad dat met / begint (of leeg voor de startpagina). */
export const publiekeUrl = (pad = "") => PUBLIEK_ORIGIN + BASIS + (pad && pad !== "/" ? (pad.startsWith("/") ? pad : "/" + pad) : "");
