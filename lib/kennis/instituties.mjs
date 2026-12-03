// Statische uitleg: de instituties (Wie beslist?).
import { entry } from "./entry.mjs";

export const institutions = [
  entry("president", "President", "Président de la République", "Het staatshoofd bewaakt de naleving van de grondwet en de continuïteit van de staat. De president benoemt de premier, zit de ministerraad voor en kan onder constitutionele voorwaarden de Assemblée nationale ontbinden.", "5, 8, 9 en 12", ["premier", "ontbinding"]),
  entry("premier", "Premier en regering", "Premier ministre / Gouvernement", "De regering bepaalt en voert het nationale beleid uit. De premier leidt het regeringswerk. De regering is tegenover het parlement verantwoordelijk volgens de grondwet; de Assemblée nationale kan haar via een motie van wantrouwen ten val brengen.", "20, 21, 49 en 50", ["president", "motie"]),
  entry("assemblee", "Nationale vergadering", "Assemblée nationale", "De rechtstreeks gekozen kamer van het parlement. Het parlement stemt over wetten en controleert de regering. Bij een gewone wet kan de regering onder voorwaarden de Assemblée nationale het laatste woord geven.", "24 en 45", ["senat", "motie", "artikel-49-3"]),
  entry("senat", "Senaat", "Sénat", "De tweede kamer van het parlement wordt indirect gekozen en vertegenwoordigt de territoriale overheden. Beide kamers nemen deel aan wetgeving en controle.", "24 en 45", ["assemblee"]),
  entry("conseil", "Grondwettelijke raad", "Conseil constitutionnel", "De raad controleert onder meer de grondwettigheid van wetten en ziet toe op het regelmatige verloop van de presidentsverkiezingen; hij stelt de uitslag vast.", "58, 61 en 61-1", ["president", "verkiezingen"])
];
