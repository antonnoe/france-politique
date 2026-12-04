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

## Dossierscherm en adres (T3, 4 december 2026)
- **Adres**: `basePath: "/politiek"` (`lib/pad.mjs`, `BASIS`). Live: https://nieuws.infofrankrijk.com/politiek via een rewrite van de nieuwssite naar https://france-politique.vercel.app/politiek. Alle interne links, assets en fetches gaan via `metBasis()`. De root `/` stuurt (307) door naar `/politiek`.
- **API zonder basePath**: Next staat een rewrite met `basePath: false` alleen naar een externe bestemming toe; daarom staat in `vercel.json` de rewrite `/api/v1/:path*` naar `/politiek/api/v1/:path*`. Zo blijven https://france-politique.vercel.app/api/v1/context en `/api/v1/gezondheid` (Nieuwsvoorziening, Cockpit) werken, naast `/politiek/api/v1/...`. Lokaal (`next start`) geldt alleen het adres met `/politiek`; vercel.json werkt alleen op Vercel.
- **Dossierscherm**: `/dossier/<id>` (live `/politiek/dossier/<id>`), server-component in `app/dossier/[id]/page.js`, leest direct uit `data/gevalideerd` (geen fetch). Weergavelogica in `lib/dossiers/weergave.mjs` (getest): drie regels, stappenlijn met grijze vervolgstappen (art. 45 Grondwet), hoofdstemming(en) (rol `besluit`, geen motie; nieuwste open, overige ingeklapt), fracties op grootte gesorteerd met balk, getallen en tabelweergave, "Wat we (nog) niet weten" uit de onbekend-markeringen en `procedureStand.mogelijkVerouderd`, bronnen. Alle stemmingen (bijv. 142 bij woningbouw) staan ingeklapt en doorzoekbaar in `app/components/StemmingenLijst.js` (25 per keer). Het korte "Wat" per dossier staat in `lib/dossiers/catalogus.mjs` (`wat`, eenmalig geschreven, ontleend aan de officiële titel).
- **Terugweg**: `?bericht=<id>` (oud: `?terug=<id>`) op `/dossier/<id>` en op de bestaande schermen (`/politiek?bericht=<id>#instituties/...`). Het id wordt server-side bevestigd (`valideerTerugknop`, `/api/v1/terugknop?id=` of `?bericht=`); de url is altijd `https://nieuws.infofrankrijk.com/bericht/<id>#uitleg`, hetzelfde tabblad. Vaste balk bovenaan en grote knop onderaan; zonder bevestigd id niets.
- **Geen dossier**: `app/dossier/[id]/not-found.js` (404 met uitleg); een dossier wordt nooit verzonnen of vermoed.
- **Huisstijl**: Poppins en Mulish, accent #800000, gedeelde netwerkbalk (`canet.js` via `app/components/Netwerkbalk.js`), witte kop (hero niet meer rood). `app/dossier.css`.
- **Register 1.3.0**: `DOSSIERS_ACTIEF = true`, nieuw veld `basis: "/politiek"` (bestemmingen blijven relatief; live adres = nieuwssite + basis + bestemming). noindex blijft staan.
- **Voor en tegen (T3b)**: `lib/dossiers/verklaringen.mjs` (regel bovenin het bestand, `REGEL_VERSIE`) haalt per eindstemming van de Assemblée nationale uit de comptes rendus (open data, Syceron XML `syseron.xml.zip`, gekoppeld via de `seanceRef` van het scrutin) per fractie de stemaankondiging en de kernzin, letterlijk, met spreker, verslag-id en paragraaf-id. Opgeslagen als `stemverklaringen[stemmingId]` in het dossierbestand; de dagelijkse workflow ververst ze mee; de verslagenbron is optioneel (uitval of mislukte controle behoudt de vorige goede versie, `behouden: true`). Geen vertaling zonder AI-dienst of sleutel: de Franse tekst staat er met "Nederlandse vertaling volgt" (`vertalingNl: null`). Fracties zonder gevonden verklaring: "geen stemverklaring gevonden in het verslag". Het Sénat heeft geen vergelijkbare bron per fractie; daar geen blok. Scherm: `app/components/VoorTegen.js`.

## Herstelronde 1, deel schermen (04-12-2026)
- Dossier: laptopindeling met zijkolom ("Wie beslist?" en "Wat we (nog) niet weten") vanaf 1000 px, op telefoon dezelfde volgorde als de mock-up (CSS `order`). Het bericht-id gaat mee in alle interne links (dossierpagina, instellingen, startpagina).
- Opschrift van de stemming (`stemOpschrift`, veld `opschriftNl` gaat voor), `ledenWoord` (veld `ledenNl` gaat voor), Nederlandse kamernamen (`kamerNl`: Nationale Assemblee, Senaat, Grondwettelijke raad), noot "En de Senaat?" (`senaatNoot`) en dezelfde regel bij "Wat we (nog) niet weten".
- Bij `procedureStand.mogelijkVerouderd` krijgt de laatste stap soort `onzeker` (nooit "Loopt").
- "Wat" wordt vervangen door een korte regel als het veld wat de titel herhaalt (`watZonderHerhaling`).
- Scherm "Achtergrond bij het nieuws" (app/components/Achtergrond.js): verschijnt op /politiek?bericht=...#instituties/<id> of #abc/<id>. Statische uitleg "Zo komt een Franse wet tot stand" in lib/kennis/wettotstandkoming.mjs en als ABC-item "Hoe een wet tot stand komt" (#abc/wet-totstandkoming; nog niet in het register).
- Startpagina: ingang "Wetsdossiers" boven de tabs; label "Nieuws" in plaats van "Persbericht"; gegevens ophalen heeft een tijdslimiet van 15 s met nette melding en knop om opnieuw te proberen.
- Voor en tegen: ingeklapt per fractie; Franse tekst met "Nederlandse vertaling volgt".
