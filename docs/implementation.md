# Implementatienotities (bijgewerkt 3 december 2026)

Zelfstandige Next.js App Router-app. Geen andere repositories gewijzigd. Geen AI-aanroepen, accounts, schrijf-API of gedeelde database.

## Indeling van de code
- `lib/gedeeld`: ophalen met time-out en groottegrens.
- `lib/validatie`: controles (zetels en fracties, nieuws, CSV, url's en datums).
- `lib/bronnen`: één module per bron (zeteltabel, afgevaardigden, nieuws, verkiezingsdatasets, Europees Parlement).
- `lib/kennis`: de statische uitleg (instituties, Politiek ABC, bronnenlijst).
- `lib/opslag`: de laatst gevalideerde datasets (`data/gevalideerd/*.json`).
- `lib/context`: contextregister en terugknop. `lib/gezondheid.mjs`: gezondheid per bron.
- `lib/live.mjs`, `lib/knowledge.mjs`, `lib/validation.mjs`: toegangspoorten met de oorspronkelijke importpaden.
- `app/components`: weergave in kleine componenten; `app/explorer.js` bevat alleen navigatie en gedeelde toestand.

## API (alleen lezen, versie 1)
- `/api/v1/assembly`, `/deputies`, `/europarl`, `/news`, `/candidates`, `/programmes`, `/measures`, `/knowledge`.
- `/api/v1/gezondheid`: per bron `status` (ok, afwijking, terugval, uitval), `laatsteGeslaagdeControle`, `geldigheidsdatum` met `geldigheidBasis` (bron of controledatum), `toelichting`; bovenaan `legislatuur` en een totaalstatus. Openbaar, CORS open, 5 minuten gecachet.
- `/api/v1/context`: contextregister met `registerVersie`; items met `id`, `titel`, `type`, `herkenningstermen.fr` en `.nl`, `bestemming` (relatief pad binnen France Politique), `gecontroleerdOp`, `actief`.
- `/api/v1/terugknop?id=`: bevestigt of het id bij een gepubliceerd politiek bericht van nieuws.infofrankrijk.com hoort. Geeft JSON, nooit een doorverwijzing; de url wordt uit de vaste basis opgebouwd.
- `/?embed=1&channel=infofrankrijk` en `channel=infopoche`: embedvarianten; frame-ancestors alleen toegestane hosts.

## Betrouwbaarheid
- **Controle per fractie** (`vergelijkFracties`): zeteltabel tegen ledenlijst per fractie. Bij afwijking status `afwijking`, zichtbaar in beeld, niet bewaard.
- **Opslag**: bestanden in de repo, ververst door `.github/workflows/ververs-data.yml` (dagelijks) met `scripts/ververs-gevalideerd.mjs`. Een bestand wordt alleen overschreven na een volledig geslaagde controle. Gekozen boven Vercel Blob omdat het geen extra dienst of sleutel vraagt en versiebeheer meebrengt. Beperking: de verversing gebeurt per dag en elke verversing is een commit en dus een deploy. GitHub zet geplande workflows uit na 60 dagen zonder activiteit in de repo; de bot-commits tellen als activiteit.
- **Legislatuur**: `bepaalLegislatuur` probeert de volgende nummers van de open-datamap van de Assemblée nationale en kiest het hoogste bestaande. De nieuwe lijst wordt pas getoond en bewaard als totaal en fracties kloppen met de zeteltabel. Een wissel staat in `legislatuur.wissel` van de gezondheidsroute.
- **Europees Parlement**: alleen de Open Data API (`meps/show-current`), geen HTML.
- **Externe bron**: Swipe Your President draagt overal het label "Externe bron, niet door de overheid gecontroleerd", met bronversie, controledatum en de licentie die de bronmetadata zelf opgeeft.

## Grenzen
- De zeteltabel en de ledenlijst kunnen kort uit de pas lopen. Bij de eerste meting op 3 december 2026 telde de zeteltabel Rassemblement National 120 en Non inscrit 12, de ledenlijst 121 en 11. De app meldt dat en bewaart die lijst niet.
- De zeteltabel en de EP-lijst vermelden zelf geen geldigheidsdatum; de gezondheidsroute geeft dan de controledatum met `geldigheidBasis: "controledatum"`.
- Partijen en fracties zijn nog niet volledig gescheiden in een datamodel; geen automatische allianties. Geen garantie op volledige politieke nieuwsdekking.
- Testcommando: `npm test`. Build: `npm run build`.
