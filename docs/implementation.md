# Eerste implementatie — 3 december 2026

Zelfstandige Next.js App Router-app. Geen andere repositories gewijzigd.
- /api/v1/assembly: controleert officiële HTML-zeteltabel, totalen en unieke rijen; bij afwijking gedateerde snapshot (3 december 2026).
- /api/v1/news: server-side publieke nieuws-API, schema en kanaalcontrole, geen opslag of stale fallback.
- /api/v1/candidates, /programmes, /measures: vaste data.gouv.fr resources; metadata, CSV-structuur en datering gecontroleerd; externe brongegevens in originele Franse taal, nog geen individuele verificatie of vertaling.
- /api/v1/knowledge: versieerbare kennisgegevens. SavoirFrance-adapter niet actief.
- /?embed=1&channel=infofrankrijk en /?embed=1&channel=infopoche: embedvarianten; frame-ancestors alleen toegestane hosts.
- Geen AI-aanroepen, accounts, schrijf-API of gedeelde database.

## Grenzen van deze eerste versie
Live HTTP-respons van nieuws en data.gouv API was niet bereikbaar vanuit de onderzoeksomgeving; adapters zijn defensief gebouwd, geen bewijs van succesvolle live integratie. Zetelbron inhoudelijk geraadpleegd. EU-register geblokkeerd door botbescherming; EU-module bevat officiële links, geen verzonnen profiel. Partijen/fracties nog niet volledig gescheiden in een datamodel, geen automatische allianties. Geen garantie op volledige politieke nieuwsdekking. Verkiezingsbron is extern, geen officiële kandidatenlijst. De bronversiedatum is niet gelijk aan datum individuele beweringen. Geen onbevestigde gegevens als officiële feiten presenteren.
Testcommando: npm test. Build: npm run build. Vercel moet afzonderlijk worden gekoppeld. Publicatie pas na succesvolle build, live broncontracttest, beveiligingscontrole, UX- en toegankelijkheidstest.

## Live integratietest (3 december 2026)
GitHub Actions heeft de eerste productiebuild en vijf basistests met succes uitgevoerd. Live ophalen bevestigd: 10 politieke nieuwsberichten voor Infofrankrijk, 34 kandidatenrecords, 27 programmaregistraties en 1.331 maatregelen. Eerste live zetelvalidatie faalde omdat het officiële HTML-schema een lege icoonkolom en lege voetregelcellen bevat; parser aangepast met controle op alle totalen. Officiële CSV van afgevaardigden leverde 574 records en het schema is vastgesteld. De nieuwe afgevaardigdenmodule controleert het aantal tegen de live zeteltabel. Nieuwe build en broncontracttests blijven vereist. Europees Parlement HTML: HTTP 403 vanuit CI; niet omzeild.
