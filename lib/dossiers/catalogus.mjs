// De vijf dossiers van versie 1 (uit docs/proef-dossiers.md). Vaste id's; de Nederlandse titel is één keer
// geschreven en gekeurd (statisch) en bevat geen oordeel. De Franse titel komt bij elke verversing uit de bron.
// De herkenningstermen zijn bewust specifiek (precisie boven bereik): geen losse woorden als "begroting" of "pensioen".
// Sinds 16-12-2026 staan er ook de gewone krantentermen bij ("Budget 2027", "budget de la Sécurité sociale"): met alleen de formele namen kreeg geen
// van de 20 laatste politieke berichten een wetsdossier. "budget voor 2027" hoort er bewust niet bij (slaat ook op budgetten van instellingen).

export const BRON_BESCHRIJVING = "Assemblée nationale en Sénat, open data";

export const DOSSIER_CATALOGUS = [
  {
    id: "DLR5L17N52428", onderwerp: ["budget", "begroting", "finances publiques", "impôt", "taxe", "déficit", "dépenses", "recettes", "dette", "économies", "prélèvements", "fiscal"], wat: "De jaarlijkse begrotingswet: de ontvangsten en uitgaven van de Franse staat voor 2026.", thema: "begroting", titelNl: "Begrotingswet (projet de loi de finances) voor 2026",
    termen: {
      fr: ["projet de loi de finances pour 2026", "loi de finances pour 2026", "loi de finances 2026", "PLF 2026"],
      nl: ["Franse begroting voor 2026", "Franse begrotingswet 2026", "begrotingswet voor 2026", "begroting 2026 van Frankrijk"]
    }
  },
  {
    id: "DLR5L17N50453", onderwerp: ["retraite", "retraites", "pension", "âge de départ", "cotisation", "trimestres", "annuités", "64 ans", "62 ans", "réforme des retraites"], wat: "Een voorstel om de recente hervormingen van de pensioenleeftijd en het aantal bijdragejaren ongedaan te maken.", thema: "pensioenen", titelNl: "Wetsvoorstel over de pensioenleeftijd en het aantal bijdragejaren (annulering van de laatste hervormingen)",
    termen: {
      fr: ["Restaurer un système de retraite plus juste", "annulant les dernières réformes portant sur l'âge de départ", "proposition de loi visant à restaurer un système de retraite plus juste"],
      nl: ["wetsvoorstel Restaurer un système de retraite plus juste"]
    }
  },
  {
    id: "DLR5L17N55122", onderwerp: ["nucléaire", "réacteurs", "électricité", "énergie", "sûreté", "centrales", "EDF"], wat: "Een wetsontwerp met diverse bepalingen over de kernenergiesector.", thema: "kernenergie", titelNl: "Wetsontwerp met diverse bepalingen over de kernenergiesector",
    termen: {
      fr: ["projet de loi portant diverses dispositions relatives au secteur nucléaire", "dispositions relatives au secteur nucléaire", "projet de loi sur le secteur nucléaire"],
      nl: ["wetsontwerp over de nucleaire sector", "wetsontwerp over de kernenergiesector"]
    }
  },
  {
    id: "DLR5L17N51039", onderwerp: ["nationalité", "Mayotte", "naturalisation", "droit du sol", "étrangers", "immigration", "titre de séjour"], wat: "Een wetsvoorstel over de voorwaarden voor toegang tot de Franse nationaliteit op Mayotte.", thema: "immigratie", titelNl: "Wetsvoorstel over de toegang tot de Franse nationaliteit op Mayotte",
    termen: {
      fr: ["conditions d'accès à la nationalité française à Mayotte", "nationalité française à Mayotte", "visant à renforcer les conditions d'accès à la nationalité française à Mayotte"],
      nl: ["Franse nationaliteit op Mayotte", "nationaliteit op Mayotte"]
    }
  },
  {
    id: "DLR5L17N54608", onderwerp: ["logement", "logements", "loyer", "locataires", "bailleurs", "propriétaires", "construction", "HLM", "habitat", "permis de construire", "foncier"], wat: "Een wetsontwerp van de regering om de woningmarkt en de woningbouw nieuw leven in te blazen (relance) en het woonbeleid te decentraliseren, dat wil zeggen naar lagere overheden te brengen.", thema: "woningbouw", titelNl: "Wetsontwerp over de relance en decentralisatie van het wonen",
    termen: {
      fr: ["relance et la décentralisation du logement", "décentralisation du logement", "projet de loi de relance du logement", "projet de loi relance du logement", "loi logement"],
      nl: ["decentralisatie van het wonen", "relance en decentralisatie van het wonen", "wetsontwerp woningbouw", "Franse woningwet"]
    }
  },
  {
    id: "DLR5L17N54629", wat: "De jaarlijkse begrotingswet: de ontvangsten en uitgaven van de Franse staat voor 2027.", thema: "begroting", titelNl: "Begrotingswet (projet de loi de finances) voor 2027",
    onderwerp: ["budget", "begroting", "finances publiques", "impôt", "taxe", "déficit", "dépenses", "recettes", "dette", "économies", "prélèvements", "fiscal"],
    termen: {
      fr: ["projet de loi de finances pour 2027", "loi de finances pour 2027", "loi de finances 2027", "PLF 2027", "budget 2027", "budgets 2027", "budget pour 2027"],
      nl: ["Franse begroting voor 2027", "Franse begrotingswet 2027", "begrotingswet voor 2027", "begroting 2027 van Frankrijk", "begroting 2027", "begroting voor 2027"]
    }
  },
  {
    id: "DLR5L17N54951", wat: "De jaarlijkse wet die de financiering van de Franse sociale zekerheid voor 2027 vaststelt.", thema: "sociale zekerheid", titelNl: "Financieringswet sociale zekerheid (projet de loi de financement de la sécurité sociale) voor 2027",
    onderwerp: ["sécurité sociale", "assurance maladie", "retraites", "cotisations", "prestations", "santé", "hôpitaux", "branche famille", "déficit"],
    termen: {
      fr: ["projet de loi de financement de la sécurité sociale pour 2027", "loi de financement de la sécurité sociale pour 2027", "PLFSS pour 2027", "PLFSS 2027", "budget de la sécurité sociale", "budget de la Sécu", "budget de la « Sécu »"],
      nl: ["Franse sociale-zekerheidsbegroting voor 2027", "financieringswet sociale zekerheid 2027", "begroting sociale zekerheid 2027", "begroting sociale zekerheid", "begroting voor de sociale zekerheid", "begroting van de sociale zekerheid", "sociale zekerheidsbegroting"]
    }
  }
];

export const DOSSIER_IDS = DOSSIER_CATALOGUS.map(d => d.id);
export const dossierNaam = (id) => "dossier-" + id;
export const geldigDossierId = (id) => typeof id === "string" && DOSSIER_IDS.includes(id);
