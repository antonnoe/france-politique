# France Politique

**De Franse politiek begrijpen, niet alleen volgen.**

France Politique is een onafhankelijke, Nederlandstalige verkenningstool voor iedereen die het Franse en Europese politieke landschap beter wil begrijpen, in het bijzonder Nederlanders en Vlamingen in Frankrijk.

De presidentsverkiezingen van 2027 vormen de aanleiding, niet de einddatum van het project.

## Twee harde eisen

1. **Eenvoud.** Een intuïtieve, mobielvriendelijke interface in begrijpelijk Nederlands. Franse politieke begrippen blijven herkenbaar en worden uitgelegd.
2. **Betrouwbaarheid.** Feiten zijn herleidbaar tot controleerbare bronnen, met geldigheidsdatum en laatste controle. Dekking, actualiteit en juistheid worden getoetst. Ontbrekende, tegenstrijdige of verouderde gegevens worden expliciet gemeld; absolute volledigheid wordt niet verondersteld.

Geen stemadvies, zelfbedachte politieke scores, speculatieve relaties of partijpolitieke voorkeur. Feiten, politieke uitspraken, voorstellen, stemgedrag en interpretaties blijven van elkaar gescheiden.

## De verkenningstool

| Module | Wat ontdekt de gebruiker? |
| --- | --- |
| Politiek landschap | Partijen, stromingen, fracties en gedocumenteerde onderlinge relaties |
| Wie is wie? | Politici, functies, mandaten en kandidaten |
| Wie beslist? | President, regering, Assemblée nationale, Sénat en overige instituties |
| Politiek ABC | Franse begrippen in begrijpelijk Nederlands |
| Frankrijk & Europa | Europese fracties, partijstandpunten, instituties en geregistreerd stemgedrag |
| Politiek vandaag | Actuele nieuwsberichten als ingang naar politieke achtergrondkennis |
| Présidentielle 2027 | Kandidaturen, verkiezingsprogramma's, verkiezingsproces en resultaten |
| Politieke geschiedenis | Historische machtsverhoudingen, gebeurtenissen en veranderingen |

De eerste versie wordt opgebouwd rond betrouwbare kerngegevens. Tijdgebonden verkiezingsdossiers blijven daarna als historisch archief beschikbaar. Vergelijkingen tussen Frankrijk, Nederland en België dienen ter uitleg, niet als politieke beoordeling.

## Nieuwsvoorziening: van nieuws naar kennis

France Politique maakt gebruik van de bestaande [Nieuwsvoorziening](https://nieuws.infofrankrijk.com/), in eerste instantie uitsluitend via de publieke lees-API:

[Politieke nieuwsberichten — JSON](https://nieuws.infofrankrijk.com/api/nieuws?categorie=politiek&limiet=20)

De [broncode van deze API](https://github.com/antonnoe/Nieuwsvoorziening/blob/main/app/api/nieuws/route.ts) bevestigt het bestaande categorie- en limietfilter. De live respons en het volledige integratiecontract moeten nog worden getest.

De beoogde gebruikerservaring werkt in twee richtingen:

- Van een nieuwsbericht naar de betrokken partijen, politici, instituties en begrippen.
- Van een kennisbankpagina naar relevante actuele nieuwsberichten.

Nieuws is een ingang naar kennis, niet automatisch bewijs voor een politieke relatie of gewijzigd standpunt. Contextlinks worden uitsluitend gelegd wanneer de relatie controleerbaar is. Bij onzekerheid wordt geen koppeling getoond.

De koppeling respecteert publicatiestatus, kanaalkeuzes en redactionele verwijderingen. De bestaande nieuwsmotor en het redactiescherm blijven ongemoeid. Een eventuele terugkoppeling vanuit Nieuwsvoorziening vereist afzonderlijke toestemming en afstemming.

## Bronnenregister

Onderstaande bronnen zijn geselecteerd voor nader technisch en inhoudelijk onderzoek. Automatische ontsluiting, gebruiksrechten, dekking en actualisering moeten per bron worden gevalideerd.

| Bron | Beoogde toepassing |
| --- | --- |
| [Assemblée nationale](https://data.assemblee-nationale.fr/) | Afgevaardigden, fracties, mandaten en stemmingen |
| [Sénat](https://data.senat.fr/) | Senatoren en parlementaire werkzaamheden |
| [Vie publique](https://www.vie-publique.fr/) | Instituties, politieke geschiedenis en actualiteit |
| [Info.gouv.fr](https://www.info.gouv.fr/) en [Élysée](https://www.elysee.fr/) | Officiële regerings- en presidentiële communicatie |
| [Légifrance](https://www.legifrance.gouv.fr/) | Wetgeving en juridische status |
| [Conseil constitutionnel](https://www.conseil-constitutionnel.fr/) | Constitutionele besluiten en formele verkiezingsinformatie |
| [Europees Parlement](https://data.europarl.europa.eu/) | Europese fracties, mandaten en stemgedrag |
| [Swipe Your President](https://www.data.gouv.fr/organizations/swipe-your-president) | Externe datasets over de presidentsverkiezingen van 2027 |
| [Nieuwsvoorziening](https://nieuws.infofrankrijk.com/) | Nederlandstalige politieke actualiteit |

Publicatie op data.gouv.fr betekent niet automatisch dat een dataset door de overheid inhoudelijk is gevalideerd. Externe gegevens worden gecontroleerd aan de hand van hun oorspronkelijke bronnen. Officiële communicatie wordt onderscheiden van onafhankelijke journalistiek.

## Architectuur

Beoogde opzet: een zelfstandige Next.js-applicatie op Vercel, met versieerbare gegevensstructuren, bronvalidatie en gecontroleerde actualisering. Voor de eerste versie zijn geen gebruikersaccounts, gedeelde database of AI-aanroepen per bezoek voorzien.

```mermaid
flowchart TD
    A["Franse en Europese bronnen"] --> V["Bronregister en validatie"]
    V --> F["France Politique"]
    N["Nieuwsvoorziening"] -->|"Publieke lees-API"| F
    F --> IF["Infofrankrijk.com — iframe"]
    F --> IP["InfoPoche.fr — toegang"]
    F --> NL["Nederlanders.fr — links"]
    F -. "Toekomstig API-contract" .-> S["SavoirFrance — inactief"]
```

**SavoirFrance-ready, maar onafhankelijk:** stabiele identifiers, versieerbare gegevensstructuren en een gedocumenteerd read-only API-contract. Geen actieve koppeling, gedeelde database of runtime-afhankelijkheid. PEIL blijft onaangeroerd.

### UX en toegankelijkheid

- Mobiel eerst, eenvoudige navigatie en duidelijke leesbare tekst.
- Poppins voor koppen, Mulish voor lopende tekst, accentkleur `#800000`.
- Bronnen en controledatums toegankelijk zonder de hoofdinterface te overladen.
- Eén applicatie met een responsieve embed-weergave voor Infofrankrijk en toegang vanuit InfoPoche.
- Bij bronuitval blijft de kennisbank bruikbaar; verouderde gegevens worden als zodanig gemarkeerd. Verwijderde nieuwsberichten worden niet blijvend getoond.

## Ontwikkeling en status

**Projectfase: eerste werkende build (3 december 2026).** De applicatie is gebouwd en gestart in GitHub Actions. Zeven tests, productiebuild, HTTP-smoketest en zes live broncontracten zijn geslaagd in [build 47081652310](https://github.com/antonnoe/france-politique/actions/runs/47081652310). Nog geen publieke Vercel-deployment.

- [x] Projectdoel en harde eisen vastgelegd.
- [x] GitHub-repository beschikbaar.
- [x] Publieke nieuws-API in de bestaande broncode geïdentificeerd.
- [x] Live broncontracten voor zetels, afgevaardigden, nieuws en drie verkiezingsdatasets testen.
- [ ] Alle bronlicenties, inhoudelijke dekking en individuele bronclaims verifiëren.
- [x] Eerste versie van gegevensmodel, validatie en live bronactualisering implementeren.
- [x] Eerste interactieve Next.js-verkenningstool ontwikkelen.
- [x] Read-only nieuws-API met echte gegevens en kanaalcontrole testen.
- [ ] Contextnavigatie in de browser en redactionele verwijderingen end-to-end testen.
- [ ] Mobiele toegankelijkheid, foutafhandeling en integratie testen.
- [ ] Vercel-preview en publieke versie afzonderlijk beoordelen.

**Gemeten bij de geslaagde build:** 574 afgevaardigden, 12 zetelcategorieën (11 fracties en niet-ingeschrevenen), 10 politieke nieuwsberichten voor het Infofrankrijk-kanaal, 34 gevolgde personen, 27 programmaregistraties en 1.331 maatregelen. Verkiezingsgegevens zijn externe bronclaims in het Frans; inhoudelijke vertaling en verificatie zijn nog niet voltooid. De EU-module bevat officiële links; de live ledenlijst is niet toegankelijk vanuit CI (HTTP 403). Partijrelaties en allianties zijn nog niet volledig gemodelleerd.

Zie [de implementatienotities](docs/implementation.md) en [het projectkader](docs/projectkader.md) voor de technische integratiegrenzen en betrouwbaarheidsafspraken.

## Regie en afbakening

France Politique wordt ontwikkeld in deze afzonderlijke repository. Geen wijzigingen in Nieuwsvoorziening, Infofrankrijk, InfoPoche, SavoirFrance, PEIL of andere repositories zonder expliciete toestemming. Voorkom dat meerdere ontwikkelaars of agents ongemerkt aan dezelfde code werken.

Onderhoud en technische uitbreiding dienen altijd het oorspronkelijke doel: een eenvoudige, betrouwbare politieke verkenningstool, geen nieuw nieuwsmedium of stemwijzer.
