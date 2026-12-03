// Hulpfunctie voor een kennisitem met vaste velden.
import { constitution, checked } from "./links.mjs";

/** Maakt een item: vast id, Nederlandse titel, Franse term, uitleg, grondwetsartikel en verwante id's. */
export const entry = (id, title, fr, body, article, related = []) => ({ id, title, fr, body, article, related, source: constitution, checked });
