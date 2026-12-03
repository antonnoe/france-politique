// Controle van de structuur van een ingelezen CSV-bestand.

/** Geeft kolommen en rijen terug of gooit een fout bij een onverwacht schema. */
export function validateCsv(parsed) {
  if (parsed.errors.length || !parsed.meta.fields || parsed.meta.fields.length < 2
    || new Set(parsed.meta.fields).size !== parsed.meta.fields.length
    || !parsed.data.length || parsed.data.length > 10000
    || parsed.data.some(r => Object.keys(r).length !== parsed.meta.fields.length || Object.values(r).some(v => typeof v !== "string")))
    throw Error("Onverwacht CSV-schema");
  return { columns: parsed.meta.fields, rows: parsed.data };
}
