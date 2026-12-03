export const checked = "2026-12-03";
export const constitution = "https://www.legifrance.gouv.fr/loda/id/JORFTEXT000000571356/";
export const assembly = "https://www2.assemblee-nationale.fr/instances/liste/groupes_politiques/effectif";
export const assemblyMembers = "https://www2.assemblee-nationale.fr/deputes/liste/groupe-politique";
export const euMembers = "https://www.europarl.europa.eu/meps/nl/search/advanced?countryCode=FR";
export const euGroups = "https://www.europarl.europa.eu/about-parliament/nl/organisation-and-rules/organisation/political-groups";
export const snapshot = [
["Rassemblement National",120],["Ensemble pour la République",90],["La France insoumise - Nouveau Front Populaire",70],["Socialistes et apparentés",67],["Droite Républicaine",46],["Écologiste et Social",39],["Les Démocrates",37],["Horizons & Indépendants",35],["Libertés, Indépendants, Outre-mer et Territoires",24],["Gauche Démocrate et Républicaine",17],["Union des droites pour la République",17],["Non inscrit",12]
].map(([name,seats])=>({name,seats}));
const entry=(id,title,fr,body,article,related=[])=>({id,title,fr,body,article,related,source:constitution,checked});
export const institutions=[
entry("president","President","Président de la République","Het staatshoofd bewaakt de naleving van de grondwet en de continuïteit van de staat. De president benoemt de premier, zit de ministerraad voor en kan onder constitutionele voorwaarden de Assemblée nationale ontbinden.","5, 8, 9 en 12",["premier","ontbinding"]),
entry("premier","Premier en regering","Premier ministre / Gouvernement","De regering bepaalt en voert het nationale beleid uit. De premier leidt het regeringswerk. De regering is tegenover het parlement verantwoordelijk volgens de grondwet; de Assemblée nationale kan haar via een motie van wantrouwen ten val brengen.","20, 21, 49 en 50",["president","motie"]),
entry("assemblee","Nationale vergadering","Assemblée nationale","De rechtstreeks gekozen kamer van het parlement. Het parlement stemt over wetten en controleert de regering. Bij een gewone wet kan de regering onder voorwaarden de Assemblée nationale het laatste woord geven.","24 en 45",["senat","motie","artikel-49-3"]),
entry("senat","Senaat","Sénat","De tweede kamer van het parlement wordt indirect gekozen en vertegenwoordigt de territoriale overheden. Beide kamers nemen deel aan wetgeving en controle.","24 en 45",["assemblee"]),
entry("conseil","Grondwettelijke raad","Conseil constitutionnel","De raad controleert onder meer de grondwettigheid van wetten en ziet toe op het regelmatige verloop van de presidentsverkiezingen; hij stelt de uitslag vast.","58, 61 en 61-1",["president","verkiezingen"])
];
export const glossary=[
entry("artikel-49-3","Artikel 49.3","Engagement de responsabilité","De premier kan na beraad in de ministerraad de verantwoordelijkheid van de regering verbinden aan een financieel wetsvoorstel of een wetsvoorstel voor de financiering van de sociale zekerheid, en aan één ander wetsvoorstel of initiatiefvoorstel per zitting. De tekst geldt als aangenomen tenzij binnen 24 uur een motie van wantrouwen wordt ingediend en vervolgens aangenomen.","49",["motie","premier","assemblee"]),
entry("motie","Motie van wantrouwen","Motion de censure","De Assemblée nationale kan de regering tot aftreden dwingen. Een gewone motie moet door minstens een tiende van de afgevaardigden worden ondertekend en kan pas na 48 uur in stemming worden gebracht; voor aanvaarding is de meerderheid van de leden vereist.","49 en 50",["artikel-49-3","assemblee"]),
entry("ontbinding","Ontbinding van het parlement","Dissolution","De president kan na raadpleging van de premier en de voorzitters van beide kamers de Assemblée nationale ontbinden. Nieuwe verkiezingen vinden 20 tot 40 dagen later plaats. Een nieuwe ontbinding is binnen een jaar na die verkiezingen uitgesloten.","12",["president","assemblee"]),
entry("verkiezingen","Presidentsverkiezingen","Élection présidentielle","De president wordt rechtstreeks voor vijf jaar gekozen. Wanneer niemand in de eerste ronde een absolute meerderheid van de uitgebrachte stemmen behaalt, volgt een tweede ronde met de twee kandidaten die na eventuele terugtrekkingen het hoogst eindigen.","6 en 7",["president","conseil"]),
{id:"fractie",title:"Parlementaire fractie",fr:"Groupe politique",body:"Een fractie groepeert afgevaardigden op basis van politieke verwantschap. Fractielidmaatschap is niet hetzelfde als lidmaatschap van een politieke partij. Een fractie kan vertegenwoordigers van verschillende partijen bevatten.",source:"https://www.assemblee-nationale.fr/dyn/les-groupes-politiques",checked,related:["assemblee"]},
{id:"cohabitation",title:"Cohabitation",fr:"Cohabitation",body:"Situatie waarin de president en de regering steunen op verschillende politieke kampen, doorgaans doordat de parlementaire meerderheid tegenover de president staat. De constitutionele bevoegdheden van president en regering blijven gelden.",source:constitution,article:"8, 20, 21 en 49",checked,related:["president","premier","assemblee"]}
];
export const sources=[
["Assemblée nationale",assembly,"Fracties en zetels","officieel"],["Assemblée nationale – afgevaardigden",assemblyMembers,"Leden per fractie","officieel"],["Sénat","https://data.senat.fr/","Senaat en parlementaire werkzaamheden","officieel"],["Légifrance",constitution,"Grondwet","officieel"],["Vie publique","https://www.vie-publique.fr/","Politieke uitleg","officieel"],["Conseil constitutionnel","https://www.conseil-constitutionnel.fr/","Formele verkiezingsinformatie","officieel"],["Europees Parlement",euMembers,"Franse Europarlementariërs","officieel"],["Swipe Your President","https://www.data.gouv.fr/organizations/swipe-your-president","Kandidaten en programma's; externe uitgever","extern"],["Nieuwsvoorziening","https://nieuws.infofrankrijk.com/","Nederlandstalig nieuws","redactioneel"]
];
export const electionSets={
candidates:{slug:"candidats-a-lelection-presidentielle-2027-liste-statut-date-de-chaque-candidature-parti-et-famille-politique",id:"d288f1e9-b7eb-41a4-b315-ff0244351e5c",title:"Gevolgde personen en kandidaturen"},
programmes:{slug:"programmes-presidentielle-2027-qui-a-publie-son-programme-quand-et-les-mesures-par-theme-swipe-your-president",id:"f659bac2-2259-4891-98de-85e53445cd3d",title:"Programma's: publicatiestatus"},
measures:{slug:"programmes-presidentielle-2027-qui-a-publie-son-programme-quand-et-les-mesures-par-theme-swipe-your-president",id:"a9e34f65-4a81-4fcb-b797-46cc271e88fd",title:"Maatregelen per thema"}
};
