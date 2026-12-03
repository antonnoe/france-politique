// Bronnenlijst voor het scherm "Bronnen": naam, url, wat de bron levert, soort.
import { assembly, assemblyMembers, constitution, euMembers } from "./links.mjs";

export const sources = [
  ["Assemblée nationale", assembly, "Fracties en zetels", "officieel"],
  ["Assemblée nationale – afgevaardigden", assemblyMembers, "Leden per fractie", "officieel"],
  ["Sénat", "https://data.senat.fr/", "Senaat en parlementaire werkzaamheden", "officieel"],
  ["Légifrance", constitution, "Tekst van de Grondwet", "officieel"],
  ["Vie publique", "https://www.vie-publique.fr/", "Politieke uitleg", "officieel"],
  ["Conseil constitutionnel", "https://www.conseil-constitutionnel.fr/", "Het instituut zelf, zoals beschreven in Wie beslist?", "officieel"],
  ["Europees Parlement", euMembers, "Franse Europarlementariërs (open data)", "officieel"],
  ["Swipe Your President", "https://www.data.gouv.fr/organizations/swipe-your-president", "Kandidaten en programma's; externe bron, niet door de overheid gecontroleerd", "extern"],
  ["Nieuwsvoorziening", "https://nieuws.infofrankrijk.com/", "Nederlandstalig nieuws", "redactioneel"]
];
