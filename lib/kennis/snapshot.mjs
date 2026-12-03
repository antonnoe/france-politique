// Laatste redmiddel: ingebouwde zeteltelling van 3 december 2026.
// Wordt alleen gebruikt als er nog nooit een gevalideerde versie is opgeslagen.
export const snapshot = [
  ["Rassemblement National", 120], ["Ensemble pour la République", 90], ["La France insoumise - Nouveau Front Populaire", 70],
  ["Socialistes et apparentés", 67], ["Droite Républicaine", 46], ["Écologiste et Social", 39], ["Les Démocrates", 37],
  ["Horizons & Indépendants", 35], ["Libertés, Indépendants, Outre-mer et Territoires", 24], ["Gauche Démocrate et Républicaine", 17],
  ["Union des droites pour la République", 17], ["Non inscrit", 12]
].map(([name, seats]) => ({ name, seats }));
