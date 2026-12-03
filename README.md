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
| Politiek vandaag | Actuele nieuwsberichten als ingang naar de Achtergrond |
| Présidentielle 2027 | Kandidaturen, verkiezingsprogramma's, verkiezingsproces en resultaten |

De eerste versie wordt opgebouwd rond betrouwbare kerngegevens. Vergelijkingen tussen Frankrijk, Nederland en België dienen ter uitleg, niet als politieke beoordeling.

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
| [Vie publique](https://www.vie-publique.fr/) | Instituties en Achtergrond |
| [Info.gouv.fr](https://www.info.gouv.fr/) en [Élysée](https://www.elysee.fr/) | Officiële regerings- en presidentiële communicatie |
| [Légifrance](https://www.legifrance.gouv.fr/) | Tekst van de Grondwet |
| [Conseil constitutionnel](https://www.conseil-constitutionnel.fr/) | Het instituut zelf, zoals beschreven in Wie beslist? |
| [Europees Parlement](https://data.europarl.europa.eu/) | Franse leden per Europese fractie, via de Open Data API (geen HTML) |
| [Swipe Your President](https://www.data.gouv.fr/organizations/swipe-your-president) | Externe datasets over de presidentsverkiezingen van 2027. Altijd gelabeld als externe bron, niet door de overheid gecontroleerd, met bronversie, controledatum en licentie (Licence Ouverte 2.0, zoals de bron die zelf opgeeft) |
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

## Betrouwbaarheid zonder handwerk

France Politique vraagt geen terugkerend handwerk. Alle gegevens zijn automatisch opgehaalde officiële open data, of statische uitleg die één keer is geschreven en gekeurd.

- **Controle per fractie.** Het aantal afgevaardigden per fractie wordt vergeleken met de officiële zeteltabel, niet alleen het totaal. Wijkt een fractie af, dan staat dat zichtbaar in beeld en in de gezondheidsroute.
- **Laatst gevalideerde versie.** Een dagelijkse GitHub Action (`.github/workflows/ververs-data.yml`) bewaart na een geslaagde controle de data in `data/gevalideerd/`. Valt een bron uit, dan toont de app die versie met "laatst gecontroleerd op [datum]". Nieuws wordt nooit bewaard, zodat verwijderde berichten niet terugkomen.
- **Gezondheid.** [`/api/v1/gezondheid`](https://france-politique.vercel.app/api/v1/gezondheid) toont per bron de status, de laatste geslaagde controle en de geldigheidsdatum, in JSON voor de Cockpit.
- **Legislatuur.** Een nieuwe legislatuur van de Assemblée nationale wordt automatisch herkend; de nieuwe lijst wordt pas getoond en bewaard als hij de controle tegen de zeteltabel doorstaat.
- **Contextregister.** [`/api/v1/context`](https://france-politique.vercel.app/api/v1/context) is een alleen-lezen register met versie: vast id, titel, herkenningstermen in het Frans en Nederlands, vaste bestemming binnen France Politique, controledatum en actief-vlag. Inhoud voorlopig alleen de instituties en het Politiek ABC. Een terugknop naar een nieuwsbericht accepteert alleen een gevalideerd id van nieuws.infofrankrijk.com, nooit een vrije url.

## Ontwikkeling en status

**Projectfase: werkende build met automatische controle (3 december 2026).** Tests, productiebuild en live broncontracten lopen in GitHub Actions. De code staat in leesbare modules met Nederlandstalig commentaar en een lockbestand (`package-lock.json`).

- [x] Projectdoel en harde eisen vastgelegd.
- [x] Live broncontracten voor zetels, afgevaardigden, Europees Parlement, nieuws en drie externe datasets.
- [x] Controle per fractie, opslag van de laatst gevalideerde versie en gezondheidsroute.
- [x] Contextregister met versie en veilige terugknop.
- [x] Haalbaarheidsproef politieke dossiers: zie [docs/proef-dossiers.md](docs/proef-dossiers.md).
- [ ] Alle bronlicenties, inhoudelijke dekking en individuele bronclaims verifiëren.
- [ ] Mobiele toegankelijkheid en integratie testen.

Zie [de implementatienotities](docs/implementation.md) en [het projectkader](docs/projectkader.md) voor de technische integratiegrenzen en betrouwbaarheidsafspraken.

## Regie en afbakening

France Politique wordt ontwikkeld in deze afzonderlijke repository. Geen wijzigingen in Nieuwsvoorziening, Infofrankrijk, InfoPoche, SavoirFrance, PEIL of andere repositories zonder expliciete toestemming. Voorkom dat meerdere ontwikkelaars of agents ongemerkt aan dezelfde code werken.

Onderhoud en technische uitbreiding dienen altijd het oorspronkelijke doel: een eenvoudige, betrouwbare politieke verkenningstool, geen nieuw nieuwsmedium of stemwijzer.
