// Toegangspoort: alle live bronnen op één plek (ongewijzigd importpad voor tests en routes).
export { parseAssembly, getAssembly } from "./bronnen/assemblee-zetels.mjs";
export { parseDeputies, getDeputies, bepaalLegislatuur } from "./bronnen/assemblee-afgevaardigden.mjs";
export { getNews } from "./bronnen/nieuws.mjs";
export { getElection } from "./bronnen/verkiezingen.mjs";
export { getEuroparl, parseEuroparl } from "./bronnen/europarl.mjs";
