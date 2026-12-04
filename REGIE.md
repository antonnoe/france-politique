# REGIE: France Politique versie 1

Gestart 04-12-2026. Regisseur: Claude (claude.ai-sessie). Leidend document: docs/ambitie.md (ambitie van de opdrachtgever, letterlijk).

## Doel
Versie 1 is af als punt 15 van docs/ambitie.md werkt voor de vijf testonderwerpen uit punt 11 (begroting, pensioenen, kernenergie, immigratie, wonen): een lezer gaat vanuit een politiek nieuwsbericht op nieuws.infofrankrijk.com met één tik naar de politieke achtergrond (dossier met procedure en stemmingen per fractie, instituties, begrippen) en komt terug bij precies dat bericht. Daarna live en indexeerbaar.

## Besluiten opdrachtgever (letterlijk of zo dicht mogelijk bij zijn woorden)
1. "we gaan starten met A": versie 1 zoals in het doel hierboven; hemicycle, tijdlijnen, relatiekaarten, geschiedenis, Raad van de EU en het volledige datamodel zijn latere uitbreidingen.
2. Kader voor de link "uitleg" bij politieke nieuwsberichten: "een staatsrechtelijke duiding, nooit een politieke mening". En: "de tool wordt juist interessant als we voor en tegen-argumenten op een neutrale manier kunnen weergeven."
3. "Audits door Claude." (Vervangt voor deze ronde de rol van ChatGPT als auditor uit punt 14 van docs/ambitie.md.)
4. "Volledig zelfstandige uitvoering."
5. Adres: "nieuws.infofrankrijk.com/politiek" (04-12-2026). France Politique blijft een eigen app en deploy, de nieuwssite toont hem onder /politiek (multi-zones/rewrite).
6. Mock-up (/home/claude/mockup-france-politique-v1.html, kopie in docs/mockup-v1.html) goedgekeurd 04-12-2026: "wow als het een restaurant was 5 Michelin stars". De drie ontwerpkeuzes zijn uitgevoerd zoals in de mock-up (Poppins en Mulish met netwerkbalk en witte kop; per fractie stemaankondiging plus kernzin letterlijk met Franse tekst en verslaglink; link uitleg alleen onder de tekst en op laptop in de zijkolom). Aanname regisseur: akkoord op de mock-up geldt ook voor deze drie keuzes.

## Taken
| # | Taak | Hangt af van | Status |
|---|---|---|---|
| T1 | Dossiergegevens: automatisch, gevalideerd, dagelijks ververst, API /api/v1/dossiers en /api/v1/dossiers/[id] voor de vijf dossiers uit docs/proef-dossiers.md | - | klaar 04-12-2026 (zie docs/implementation.md, Dossiers); live te controleren op /api/v1/dossiers |
| T2 | Gebruiksontwerp en mock-up: link "uitleg" in een nieuwsbericht, dossierscherm, terugweg (390 px en laptop) | - | klaar, goedgekeurd |
| T3 | Dossierscherm bouwen volgens goedgekeurde mock-up | T1, T2 + akkoord | gebouwd 04-12-2026 (basePath /politiek, dossierscherm, terugweg, huisstijl, register actief); voor en tegen (stemverklaringen) gebouwd in T3b, zie docs/implementation.md; live keuring volgt in T5 |
| T4 | Link "uitleg" in Nieuwsvoorziening (register importeren, alleen bij geldige bestemming, nieuws blijft werken als France Politique uitvalt) | T2 + akkoord | wacht |
| T5 | Eisenkeuring en reiskeuring live | T3, T4 | wacht |
| T6 | Live: adres, noindex eraf, sitemap, abonneepagina-verwijzing controleren | T5 + adreskeuze | wacht |

## Stand 04-12-2026, einde regie-sessie
- Eindkeuring (eisen en reis) niet geslaagd na twee herstelrondes. noindex blijft aan.
- Blok "Voor en tegen" uitgezet (VOOR_TEGEN_AAN in app/components/VoorTegen.js): bevindingen Z1 (begroting DEM: aankondiging "nous nous abstiendrons" gemist), Z2 (pensioenen RN: citaat gaat over een andere tekst), M1 (terugvalregel levert polemische zinnen in plaats van argumenten), M2 (kernzinregel niet consequent), M3 (4 van 21 getoetste vertalingen fout of ingekleurd).
- Open voor een volgende ronde: Z3 woningbouw CMP-datum (bron: 3 december, tool: 4 december), M4 Mayotte CMP-akkoord niet zichtbaar, verslaglinks zonder paragraafanker, intro "vlak voor de eindstemming" bij begroting, startpagina "Vijf wetten".
- Reiskeuring: begroting toont de verworpen deelstemming als hoofduitslag boven de 49.3-uitleg; fractieafkortingen zonder omschrijving; pensioendossier (2024) leest als actuele pensioenkwestie.

## Ronde 2 (04-12-2026, avond)
Besluiten opdrachtgever (letterlijk):
- "als 'De open data van de Assemblée lopen soms uren achter op de website' dan eerdere achtergronden melden en aangeven dat een actuele rapportage zal worden gegeven als de Assemblée haar website heeft bijgewerkt."
- "NL vertaling is wel belangrijk"
- Nieuwe ronde: "ja, en als het mogelijk is verbreden en verdiepen"
Aanname regisseur (gemeld): verbreden = lopende dossiers erbij (begroting 2027, sociale zekerheid 2027); verdiepen = per stemverklaring waar het over ging, fractie met volledige naam en officiële status. Geen nieuw ontwerp, bestaande schermen uitbreiden.

## Herstelronde 1 van ronde 2 (04-12-2026)
Z1 (aankondigingen verbreed, Sansu en Feld), M1 (regelversie 4: kernzin uit een venster, verwijten uitgesloten, `geenArgument`), controletabel in docs/voortegen-controle.md, alle 52 vertalingen opnieuw (tweede lezing tegen het Frans), alle stemgroepen open, K1-K3, standMelding "website", terugbalk 49.3 met dossier, register 1.5.0 met `laatsteStapDatum`. `VOOR_TEGEN_AAN` blijft `false` tot de volgende keuring. noindex blijft aan.

## Besluit 04-12-2026, 22:42 (letterlijk)
"we gaan voor B, anders is er toch altijd een risico dat onze onafhankelijke neutraliteit wordt betwijfeld. De noindex mag er dan ook meteen af."
B = per fractie alleen de letterlijke stemaankondiging (met spreker, verslaglink en vertaling), geen kernzin.

## Uitvoering besluit B (04-12-2026, avond)
Regelversie 5: per fractie alleen de letterlijke stemaankondiging (spreker, verslaglink met anker, vertaling); geen kernzin, onderwerpzin of terugvalzin. "pour nous, c'est non/oui" telt, een vraag niet. Alle 45 aankondigingen vertaald. noindex eraf (alleen /api houdt noindex), canonical per pagina naar nieuws.infofrankrijk.com/politiek, sitemap op /politiek/sitemap.xml. `VOOR_TEGEN_AAN` blijft `false` tot de keuring door de regisseur.

## Besluit 04-12-2026, 22:58 (letterlijk: "ja, beide A zijn ok")
1. Inkorten: A = nooit inkorten; elke aankondiging als volledige zin in de eigen woorden van de fractie.
2. Wat telt: A = alleen zinnen over het eigen stemgedrag; bij meerdere telt de eerste.

## Uitvoering besluiten 22:58 (04-12-2026, avond)
Regelversie 6: nooit inkorten (volledige zin in de eigen woorden van de fractie; […] alleen voor een weggelaten tussenroep van een ander), alleen zinnen over het eigen stemgedrag, bij meerdere geldige zinnen de EERSTE, bij een verdeelde stem twee (wonen SOC). Stemverklaringen herbouwd, vertalingen herzien (44), weergave aangepast (legendavakje, knoptekst, dubbele stemmingsregel). `VOOR_TEGEN_AAN` blijft `false`. Controletabel: docs/voortegen-controle.md.

## Herstel regelversie 6 (04-12-2026, keuring HOR)
Ontkenning (ne pouvons (pas), ne ... pas/plus) en "un/une texte" werken nu bij approuver, soutenir, rejeter en s'opposer zoals bij voter. Stemverklaringen herbouwd: alleen HOR (begroting 2026) wijzigde. Vier vertalingen herzien. Label "Verdeelde stem" bij twee aankondigingen. VOOR_TEGEN_AAN blijft false.

## 04-12-2026: Voor en tegen aan
Na de gerichte herkeuring (één punt: HOR begroting 2026, alinea 3937869) en herstel in 62f68f7 is het blok aangezet (VOOR_TEGEN_AAN true). Regelversie 6: alleen de eerste letterlijke zin over het eigen stemgedrag, nooit ingekort, met vertaling door Claude.
