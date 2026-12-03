// Algemene controles: veilige url's en datums.

/** Geeft de url terug als die https is en geen wachtwoord bevat, anders null. */
export function safeUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}

/** Een datum in JJJJ-MM-DD-vorm die niet meer dan een dag in de toekomst ligt. */
export function dateOk(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value) && Number.isFinite(Date.parse(value)) && Date.parse(value) < Date.now() + 86400000;
}
