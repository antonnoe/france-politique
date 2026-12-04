# Implementatienotities (bijgewerkt 4 december 2026)

Zelfstandige Next.js App Router-app. Geen andere repositories gewijzigd. Geen AI-aanroepen, accounts, schrijf-API of gedeelde database.

## Indeling van de code
- `lib/gedeeld`: ophalen met time-out en groottegrens.
- `lib/validatie`: controles (zetels en fracties, nieuws, CSV, url's en datums).
- `lib/bronnen`: één module per bron (zeteltabel, afgevaardigden, nieuws, verkiezingsdatasets, Europees Parlement).
- `lib/kennis`: de statische uitleg (instituties, Politiek ABC, bronnenlijst).
- `lib/opslag`: de laatst gevalideerde datasets (`data/gevalideerd/*.json`).
- `lib/dossiers`: wetgevingsdossiers (zie hieronder). `lib/context`: contextregister en terugknop. `lib/gezondheid.mjs`: gezondheid per bron.
- `lib/live.mjs`, `lib/knowledge.mjs`, `lib/validation.mjs`: toegangspoorten met de oorspronkelijke importpaden.
- `app/components`: weergave in kleine componenten; `app/explorer.js` bevat alleen navigatie en gedeelde toestand.

## API (alleen lezen, versie 1)
- `/api/v1/assembly`, `/deputies`, `/europarl`, `/news`, `/candidates`, `/programmes`, `/measures`, `/knowledge`.
- `/api/v1/gezondheid`: per bron `status` (ok, afwijking, terugval, uitval), `laatsteGeslaagdeControle`, `geldigheidsdatum` met `geldigheidBasis` (bron of controledatum), `toelichting`; bovenaan `legislatuur` en een totaalstatus. Openbaar, CORS open, 5 minuten gecachet.
- `/api/v1/dossiers` en `/api/v1/dossiers/<id>`: de vijf wetgevingsdossiers (zie Dossiers). Lezen uit de gevalideerde opslag, nooit live.
- `/api/v1/context`: contextregister met `registerVersie`; items met `id`, `titel`, `type`, `herkenningstermen.fr` en `.nl`, `bestemming` (relatief pad binnen France Politique), `gecontroleerdOp`, `actief`.
- `/api/v1/terugknop?id=`: bevestigt of het id bij een gepubliceerd politiek bericht van nieuws.infofrankrijk.com hoort. Geeft JSON, nooit een doorverwijzing; de url wordt uit de vaste basis opgebouwd.
- `/?embed=1&channel=infofrankrijk` en `channel=infopoche`: embedvarianten; frame-ancestors alleen toegestane hosts.

## Betrouwbaarheid
- **Controle per fractie** (`vergelijkFracties`): zeteltabel tegen ledenlijst per fractie. Bij afwijking status `afwijking`, zichtbaar in beeld, niet bewaard.
- **Opslag**: bestanden in de repo, ververst door `.github/workflows/ververs-data.yml` (dagelijks) met `scripts/ververs-gevalideerd.mjs`. Een bestand wordt alleen overschreven na een volledig geslaagde controle. Gekozen boven Vercel Blob omdat het geen extra dienst of sleutel vraagt en versiebeheer meebrengt. Beperking: de verversing gebeurt per dag en elke verversing is een commit en dus een deploy. GitHub zet geplande workflows uit na 60 dagen zonder activiteit in de repo; de bot-commits tellen als activiteit.
- **Legislatuur**: `bepaalLegislatuur` probeert de volgende nummers van de open-datamap van de Assemblée nationale en kiest het hoogste bestaande. De nieuwe lijst wordt pas getoond en bewaard als totaal en fracties kloppen met de zeteltabel. Een wissel staat in `legislatuur.wissel` van de gezondheidsroute.
- **Europees Parlement**: alleen de Open Data API (`meps/show-current`), geen HTML.
- **Externe bron**: Swipe Your President draagt overal het label "Externe bron, niet door de overheid gecontroleerd", met bronversie, controledatum en de licentie die de bronmetadata zelf opgeeft.

## Dossiers (T1, 4 december 2026)
- Vijf vaste dossiers in `lib/dossiers/catalogus.mjs` (id, Nederlandse titel, herkenningstermen). Een zesde toevoegen = één regel in de catalogus.
- Bronnen: open data van de Assemblée nationale (dossiers, scrutins, amendementen, mandaten AMO30) en het Sénat (dosleg, Ameli, groepslidmaatschap). De downloadlinks worden bij elke run van de open-datapagina's gehaald (`lib/dossiers/ververs.mjs`); geen sleutel, geen AI. Meetresultaten en bronkeuzes: `docs/proef-dossiers.md`.
- Bouwen is zuiver en deterministisch (`lib/dossiers/bouw.mjs`): oorsprong (regering of parlementslid met fractie op de depotdatum), procedurestappen per lezing, status in de taal van de bron plus Nederlandse uitleg, amendementen per status (som = totaal), stemmingen met totalen en per fractie, afkondiging, JO, CC-uitspraak, bronlink per feitengroep.
- Wat niet in de bron staat krijgt `{ "onbekend": true, "reden": ... }`: inwerkingtreding (altijd, staat nergens in de open data), afkondiging en CC-uitspraak bij een lopend dossier, ontbrekende Sénat-koppeling of -amendementen.
- Reconciliatie: fractietotalen moeten exact optellen tot het totaal (voor, tegen, onthouding). Lukt dat niet: `reconciliatie.status = "afwijking"`, `fracties` is dan onbekend en het dossier krijgt `controleStatus: "afwijking"` (gezondheid: afwijking). Fractie op de stemdatum wordt per groep bevestigd door de nominatieve stemmen opnieuw in te delen via de GP-mandaten (AMO30). Groep-id PO0 (bestaat niet in AMO30) staat als onbekende fractie; groepen met een eendaags overgangsmandaat staan als afwijkend. De gepubliceerde groepstotalen blijven staan, met die markering.
- Sénat: fractietotalen zijn berekend (de bron publiceert ze niet) uit de stemregels en `ODSEN_HISTOGROUPES`, en moeten ook exact optellen (abstentie = votants min exprimés).
- Opslag: `data/gevalideerd/dossier-<id>.json` (inhoud, alleen herschreven als die verandert) en `data/gevalideerd/dossiers.json` (kleine index met laatste geslaagde controle, bronversie en status per dossier, elke run bijgewerkt). Een dossier wordt alleen overschreven na een geslaagde bouw en controle (`valideerDossier`); bij uitval of een mislukte controle blijft het oude bestand staan en meldt de index `laatsteVerversing: "mislukt"`.
- Verversen: dezelfde dagelijkse workflow (`scripts/ververs-gevalideerd.mjs`, stap Dossiers; `DOSSIERS=0` slaat die over). De run downloadt circa 700 MB naar een tijdelijke map en ruimt op; time-out 45 minuten. Een fout in de dossierstap raakt de andere datasets niet.
- Gezondheid: per dossier een bron met `status` (ok, afwijking, terugval als de laatste geslaagde controle ouder is dan 3 dagen of de laatste verversing mislukte, uitval zonder opgeslagen versie), `laatsteGeslaagdeControle` en `geldigheidsdatum` (Last-Modified van het AN-dossierbestand).
- Contextregister (1.2.0): de vijf dossiers met `type: "dossier"`, specifieke Franse en Nederlandse termen, bestemming `/dossier/<id>` en **`actief: false`** tot het dossierscherm (T3) bestaat. De contextkoppeling slaat inactieve items over. Zet `DOSSIERS_ACTIEF` in `lib/context/register.mjs` op `true` bij het opleveren van T3.
- Tests: `tests/dossiers.test.mjs` met echte momentopnamen in `tests/fixtures` (pensioenstemming V217, PO0-stemming V501, dossiers Mayotte en kernenergie, mandatenuitsnede).

## Grenzen
- De zeteltabel en de ledenlijst kunnen kort uit de pas lopen. Bij de eerste meting op 3 december 2026 telde de zeteltabel Rassemblement National 120 en Non inscrit 12, de ledenlijst 121 en 11. De app meldt dat en bewaart die lijst niet.
- De zeteltabel en de EP-lijst vermelden zelf geen geldigheidsdatum; de gezondheidsroute geeft dan de controledatum met `geldigheidBasis: "controledatum"`.
- Partijen en fracties zijn nog niet volledig gescheiden in een datamodel; geen automatische allianties. Geen garantie op volledige politieke nieuwsdekking.
- Dossiers: kernenergie heeft nog geen stemmingen en geen AN-amendementen (nog in eerste lezing in het Sénat); de Sénat-eindstemming van het begrotingsdossier en van woningbouw staan niet in de bron. De scrutinkoppeling gebruikt `voteRefs` van de dossier-acts en `objet.dossierLegislatif`; de bredere `seanceRef`-koppeling uit de proef is bewust niet gebruikt (die levert scrutins van andere dossiers).
- Testcommando: `npm test`. Build: `npm run build`.
