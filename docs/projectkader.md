# France Politique — projectkader (3 december 2026)

Doel: een eenvoudige, Nederlandstalige en politiek neutrale verkenningstool voor Franse en Europese politiek. Présidentielle 2027 is een module, geen einddatum.

## Harde eisen
- Mobiel eerst, begrijpelijk Nederlands, Franse termen met uitleg; Poppins/Mulish, #800000.
- Elke feitelijke bewering heeft een bron, geldigheidsdatum en controledatum. Ontbrekende, tegenstrijdige en verouderde gegevens expliciet melden. Datasetdekking toetsen; absolute volledigheid niet beloven.
- Partij, fractie, kandidaat, functie, alliantie, programma en stemgedrag onderscheiden. Alleen gedocumenteerde relaties met tijdsperiode. Geen stemadvies of zelfbedachte politieke scores.
- Zelfstandige Next.js-applicatie, aanvankelijk zonder accounts of gedeelde database.
- Modules: partijen, politici, instituties, politiek ABC, politieke relaties, Frankrijk en EU, politieke actualiteit, Présidentielle 2027 (externe bron, niet door de overheid gecontroleerd).

## Nieuwsvoorziening — read-only
Volgens de bestaande broncode: GET https://nieuws.infofrankrijk.com/api/nieuws?categorie=politiek&limiet=20
Bronnen:
- https://github.com/antonnoe/Nieuwsvoorziening/blob/main/app/api/nieuws/route.ts
- https://github.com/antonnoe/Nieuwsvoorziening/blob/main/lib/motor/api.ts
- https://github.com/antonnoe/Nieuwsvoorziening/blob/main/lib/motor/types.ts

Respons bevat volgens de code aantal en berichten met id, kop, samenvatting, categorie, gepubliceerdOp, bronnen (naam, origineleKop, datum, url), soort en kanalen. Live respons niet geverifieerd. Politiek is een bestaande categorie; de nieuwsselectie is niet noodzakelijk volledig.

Server-side ophalen, schema en bronlinks controleren, publicatiestatus en toepasselijke kanaalkeuze respecteren. Verwijderde berichten niet blijven tonen. Link naar nieuwsbericht en oorspronkelijke bronnen. Nieuws als ingang naar kennis, niet automatisch bewijs voor een nieuwe partijrelatie. Bij twijfel geen contextlink. Bij bronuitval de kennisbank onafhankelijk beschikbaar houden. Geen toegang tot /redactie, geen redactiegeheimen en geen schrijfacties.

Optioneel later: contextlinks vanuit nieuwsberichten naar stabiele kennisbankpagina's. Alleen met afzonderlijke toestemming en afstemming met de beheerder van Nieuwsvoorziening.

## Bronnen voor structurele gegevens (technische verificatie nog nodig)
- https://data.assemblee-nationale.fr/
- https://data.senat.fr/
- https://www.vie-publique.fr/
- https://www.legifrance.gouv.fr/ (tekst van de Grondwet)
- https://www.conseil-constitutionnel.fr/ (het instituut)
- https://data.europarl.europa.eu/ (Open Data API, geen HTML)
- https://www.data.gouv.fr/organizations/swipe-your-president (externe bron, niet door de overheid gecontroleerd; licentie wordt uit de bronmetadata gelezen, Licence Ouverte 2.0).

## Integratiegrenzen
SavoirFrance-ready via stabiele identifiers, versieerbare datastructuren en gedocumenteerd read-only API-contract. Adapter standaard uitgeschakeld; geen runtime-afhankelijkheid of gedeelde database. PEIL onaangeroerd.
Infofrankrijk: responsieve embed-weergave met beperkte frame-ancestors. InfoPoche: toegang tot dezelfde applicatie. Nederlanders.fr: links. Geen wijzigingen in bestaande sites of andere repositories zonder expliciete toestemming.

## Status
Werkende applicatie met automatische bronvalidatie. Harde eis: geen terugkerend handwerk; alleen automatisch opgehaalde officiële open data of statische uitleg die één keer is geschreven en gekeurd. Zie docs/implementation.md.
