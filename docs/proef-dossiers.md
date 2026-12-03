# Proef wetgevingsdossiers: haalbaarheid uit officiële open data

Doel: meten of dossiers, lezingen, amendementen, stemmingen per fractie, fractielidmaatschap op de stemdatum en promulgatie VOLLEDIG AUTOMATISCH uit open data van de Assemblée nationale (AN) en het Sénat te halen zijn. Geen schermen, geen aanvullingen: wat niet in de bron staat, staat hier als "niet in de bron".

Alle cijfers komen uit één run van `scripts/proef-dossiers/index.mjs` (tijdstip en bron per meting staan in `scripts/proef-dossiers/resultaat.json`, veld `metingen[]`; de meting-id's in dit document, zoals `DLR5L17N52428.c.amendementenAN`, zijn de `id`'s daarin). Snapshot: alle bronbestanden hadden Last-Modified op 3 december 2026; de uitgever ververst ze regelmatig, dus latere runs geven iets andere aantallen.

Draaien: `node scripts/proef-dossiers/index.mjs` (eerste keer circa 700 MB download, daarna enkele minuten rekenen). Optioneel `PROEF_CACHE=<map>` voor de downloads en `PROEF_HERBRUIK=1` om bestaande downloads te hergebruiken. Het script start zichzelf met `NODE_USE_ENV_PROXY=1` als er een proxy is ingesteld. Geen nieuwe dependencies (alleen `node:fs`, `node:zlib`, `fetch`, `papaparse`, `cheerio`).

## 1. Bronnen (exacte url's)

De link naar elk bestand is door het script van de open-datapagina zelf gehaald (meting `bron.*`).

| Code | Dataset | Download-url | Gevonden op pagina | Grootte |
|---|---|---|---|---|
| B1 | AN Dossiers_Legislatifs (JSON) | https://data.assemblee-nationale.fr/static/openData/repository/17/loi/dossiers_legislatifs/Dossiers_Legislatifs.json.zip | https://data.assemblee-nationale.fr/travaux-parlementaires/dossiers-legislatifs | 11,5 MB |
| B2 | AN Scrutins (JSON) | https://data.assemblee-nationale.fr/static/openData/repository/17/loi/scrutins/Scrutins.json.zip | https://data.assemblee-nationale.fr/travaux-parlementaires/votes | 31,7 MB |
| B3 | AN Amendements (JSON) | https://data.assemblee-nationale.fr/static/openData/repository/17/loi/amendements_div_legis/Amendements.json.zip | https://data.assemblee-nationale.fr/travaux-parlementaires/amendements/tous-les-amendements | 378 MB |
| B4 | AN acteurs, mandaten, organen (AMO30, historiek) | https://data.assemblee-nationale.fr/static/openData/repository/17/amo/tous_acteurs_mandats_organes_xi_legislature/AMO30_tous_acteurs_tous_mandats_tous_organes_historique.json.zip | https://data.assemblee-nationale.fr/acteurs/historique-des-deputes | 13,8 MB |
| B5 | Sénat dosleg (SQL-dump: dossiers, lezingen, teksten, scrutins, stemmen) | https://data.senat.fr/data/dosleg/dosleg.zip | https://data.senat.fr/dosleg/ | 16,4 MB |
| B6 | Sénat Ameli (SQL-dump amendementen) | https://data.senat.fr/data/ameli/ameli.zip | https://data.senat.fr/ameli/ | 267 MB |
| B7 | Sénat senatoren, groepslidmaatschap met data | https://data.senat.fr/data/senateurs/ODSEN_HISTOGROUPES.csv | https://data.senat.fr/les-senateurs/ | 0,6 MB |

Extra gecontroleerde pagina's (geen open-datadataset): Sénat-scrutinpagina's, bijvoorbeeld https://www.senat.fr/scrutin-public/2025/scr2025-81.html (HTML met fractietotalen, gebruikt als kruiscontrole, zie 4.2). Alleen bestaan getest: https://www.senat.fr/scrutin-public/2025/scr2025-1.json (200, lijst `votes[]` met matricule en vote, zonder groep). De dossierpagina's die in de data genoemd worden (`senatChemin`, `url_an`) geven HTTP 200 (meting `*.h.paginas`); hun inhoud is niet geparsed.

Coderingen (meting `bron.codering`): dosleg.sql is UTF-8, ameli.sql is Windows-1252, ODSEN_HISTOGROUPES.csv is Windows-1252 met commentaarregels die met `%` beginnen. Een verkeerde aanname geeft stille tekenfouten; het script leest ze goed.

## 2. Gekozen dossiers

Keuze is vastgelegd in `DOSSIERS` in het script. De thema-indeling is een keuze op titel, niet op inhoud: de inhoud van de wetteksten is niet getoetst.

| Thema | Officieel AN-id | Titel (uit B1) | Reden |
|---|---|---|---|
| Begroting | DLR5L17N52428 | Projet de loi de finances pour 2026 | Volledige levenscyclus tot en met promulgatie |
| Pensioenen | DLR5L17N50453 | Restaurer un système de retraite plus juste en annulant les dernières réformes portant sur l'âge de départ et le nombre d'annuités (PPL) | In AN-eerste lezing verworpen, met aangenomen amendementen |
| Kernenergie | DLR5L17N55122 | Projet de loi portant diverses dispositions relatives au secteur nucléaire | Enige L17-regeringsontwerp met "nucléaire" in de titel; nog in eerste lezing in het Sénat |
| Kernenergie, referentie met stemmingen | DLR5L16N49849 | Programmation nationale et simplification normative dans le secteur économique de l'énergie (PPL) | De titel noemt geen kernenergie; alleen opgenomen omdat DLR5L17N55122 nog geen stemmingen heeft |
| Immigratie (nationaliteit) | DLR5L17N51039 | Renforcer les conditions d'accès à la nationalité française à Mayotte (PPL) | Gepromulgeerd, met stemmingen in beide kamers. In de L17-data is geen dossier met "immigration" in de titel van een wetsvoorstel of ontwerp gevonden dat de stemming haalde (titelzoekopdracht in het script van de proef, niet in de definitieve run herhaald) |
| Woningbouw | DLR5L17N54608 | La relance et la décentralisation du logement (projet de loi) | Lopend: AN-lezing gestemd, CMP-verslag gedeponeerd |

Opmerking: het Sénat-dossier bij DLR5L17N54608 heeft in de data geen `senatChemin`; de koppeling loopt via `loi.url_an` in dosleg (zie 3.6).

## 3. Meting per dossier

Leeswijzer: "Auto" = Volledig automatisch te halen (ja, nee, gedeeltelijk). Bron: B1 tot B7 uit sectie 1; een pad achter de code is het bestand in de zip of de tabel in de SQL-dump. Letters (a) tot (g) volgen de opdracht.

### 3.1 Begroting, DLR5L17N52428 (meting-id's `DLR5L17N52428.*`)

| Punt | Resultaat | Auto | Bron en bewijs |
|---|---|---|---|
| (a) id's | AN-dossier DLR5L17N52428 (`titreChemin` PLF_2026). 36 tekst-id's, o.a. PRJLANR5L17B1906 (depot), RAPPANR5L17B1996, PRJLSNR5S479B0138, PRJLANR5L17BTA0227 (afgekondigde tekst). Sénat: `loi.loicod` 77719, `signet` pjlf2026 (via `senatChemin`), 11 tekstregels in `texte`. AN-scrutins: 7 via `voteRefs` (o.a. VTANR5L17V4241), 955 via `seanceRef`, 0 via `objet.dossierLegislatif`. Sénat-scrutins: 62 (sleutel `sesann-scrnum`, o.a. 2025-81). Sénat heeft geen officiële scrutin-uid, wel het paar sessiejaar en nummer | gedeeltelijk | B1 `json/dossierParlementaire/DLR5L17N52428.json`, B2, B5 `loi`, `texte`, `scr`. Scrutinkoppeling in AN is niet voor elk scrutin ingevuld (zie 5) |
| (b) lezingen | AN1 (2025-11-21, "rejeté", stemming over de eerste partie), SN1 (2025-12-15, "modifié"), CMP (2026-01-02, "Désaccord"), ANNLEC (2026-01-27, 49.3 "considéré comme adopté"), SNNLEC (2026-01-29, "rejeté"), ANLDEF (2026-02-02, 49.3). Dosleg bevestigt: eerste lezing Sénat 2025-11-27 tot 2025-12-15 (17 zittingsdagen), nouvelle lecture Sénat 2026-01-29, CMP, lecture définitive. AN-zittingsdagen staan niet in dosleg | ja | B1 `acteLegislatif[]` (codeActe, `-DEC`, `statutConclusion.libelle`, `dateActe`); B5 `lecture`, `lecass`, `date_seance` |
| (c) amendementen | AN: 19.510 (aangenomen 2.232, verworpen 4.665, vervallen 1.473, ingetrokken 1.388, niet verdedigd 1.676, onontvankelijk 1.179 plus 1.563 art. 40, "En traitement" 4.982, "A discuter" 350, gewist 2). Per lezing: AN1 13.676, ANNLEC 5.834. Voorbeeld-id's: AMANR5L17PO59048B2247P0D1N002196 (aangenomen). Sénat: 10.736 (Adopté 1.075, Rejeté 2.219, Tombé 410, Retiré 410, Non soutenu 310, zonder sort 6.312), amd-id's o.a. 1310278 | ja | B3 `json/DLR5L17N52428/<tekst>/AMANR....json`, veld `cycleDeVie.sort` en `cycleDeVie.etatDesTraitements.etat.libelle`; B6 `amd.sorid`, `txt_ameli.doslegsignet` = pjlf2026 |
| (d) stemtotalen per fractie | AN: VTANR5L17V4241 (2025-11-21, "la première partie du projet de loi de finances pour 2026", verworpen, pour/contre/abstention 1/404/84): RN 0/117/0, EPR 0/7/66, LFI-NFP 0/71/0, SOC 0/57/0, DR 0/33/0, ECOS 0/37/0, DEM 0/0/15, HOR 0/34/0, LIOT 1/14/2, GDR 0/16/0, UDR 0/13/0, NI 0/5/1. Som van de fracties gelijk aan het totaal. Sénat: één scrutin met "sur l'ensemble" onder de gekoppelde scrutins, 2025-81 (eerste partie, 2025-12-04, pour 198, contre 105). Geen scrutin over de volledige tekst op 2025-12-15 gevonden onder de 62 gekoppelde scrutins: niet in de bron | AN ja, Sénat gedeeltelijk | B2 `ventilationVotes.organe.groupes.groupe[].vote.decompteVoix`. Sénat publiceert in de open data geen fractietotalen; ze zijn berekend uit B5 `votsen` en B7 (zie 4.2) |
| (e) fractie op stemdatum | AN: voor VTANR5L17V4241 klopt de indeling via AMO30 voor alle 12 fracties met de gepubliceerde totalen. Van de 955 aan het dossier gekoppelde scrutins klopt het bij 908 voor alle fracties; 47 wijken af (oorzaken: zie 5). Sénat: berekende fractietotalen van 2025-81 gelijk aan de HTML-pagina (9 groepen, `gelijkAlsMultiset` true) | AN gedeeltelijk, Sénat ja | B4 `acteur.mandats.mandat[typeOrgane=GP]` met `dateDebut`, `dateFin`; B7 begin/einde. Meting `.e.fractieOpDatum`, `.e.alleGekoppeldeScrutins`, `.d.senaatHtmlKruiscontrole` |
| (f) status | AN: geen statusveld; af te leiden uit acts, laatste besluit ANLDEF 2026-02-02. Sénat: `loi.etaloicod` 04 "promulgué ou adopté (ppr)", `deccoccod` 02 "partiellement conforme" | AN nee, Sénat ja | B1 acts; B5 `loi.etaloicod` met `etaloi`, `deccoc` |
| (g) promulgatie en inwerkingtreding | Promulgatie 2026-02-19, wet 2026-103, JO 2026-02-20 nr. 43, NOR CPPX2524517L, CC-beslissing 2026-901 DC "Partiellement conforme" (2026-02-19). Dosleg: `loi.numero` 2026-103, `loidatjo` 2026-02-20. Inwerkingtreding: niet in de bron | promulgatie ja, inwerkingtreding nee | B1 `PROM-PUB` (`infoJO`, `codeLoi`) en `CC-CONCLUSION`; B5 `loi` |

### 3.2 Pensioenen, DLR5L17N50453 (`DLR5L17N50453.*`)

| Punt | Resultaat | Auto | Bron en bewijs |
|---|---|---|---|
| (a) id's | AN-dossier DLR5L17N50453; teksten PIONANR5L17B0284 (depot), RAPPANR5L17B0475, PIONANR5L17BTC0475 (tekst commissie), PIONANR5L17BTA0005. Hoofdscrutin VTANR5L17V217; 7 scrutins via `seanceRef`, 0 via `objet.dossierLegislatif`. Sénat: niet in de bron (`senatChemin` is null, geen `loi` met dit AN-dossier) | AN ja, Sénat nee | B1, B2, B5 |
| (b) lezingen | Alleen AN1: depot 2024-09-18, besluit 2024-10-31 "rejetée" | ja | B1 |
| (c) amendementen | AN: 72 (aangenomen 15, verworpen 14, vervallen 6, ingetrokken 11, niet verdedigd 1, onontvankelijk 17 plus 8 art. 40). Sénat: niet van toepassing | AN ja | B3 `json/DLR5L17N50453/` |
| (d) stemtotalen per fractie | VTANR5L17V217 (2024-10-31, "l'ensemble de la proposition de loi", verworpen, 119/197/18): RN 118/0/3, EPR 0/58/0, LFI-NFP 0/0/0, SOC 1/51/0, DR 0/13/0, ECOS 0/26/0, DEM 0/17/0, HOR 0/19/0, LIOT 0/2/1, GDR 0/9/0, UDR 0/0/12, NI 0/2/2 | ja | B2 |
| (e) fractie op stemdatum | Alle 7 gekoppelde scrutins: totalen via AMO30 gelijk aan gepubliceerd | ja | B4, B2 |
| (f) status | AN: laatste besluit AN1 "rejetée"; geen statusveld. Sénat: niet in de bron | gedeeltelijk | B1 |
| (g) promulgatie | Niet gepromulgeerd; geen `PROM-PUB`. Inwerkingtreding: niet in de bron | nee (niet van toepassing) | B1 |

### 3.3 Kernenergie, DLR5L17N55122 (`DLR5L17N55122.*`) en referentie DLR5L16N49849

| Punt | DLR5L17N55122 (secteur nucléaire) | DLR5L16N49849 (energieprogrammering, referentie) | Auto | Bron en bewijs |
|---|---|---|---|---|
| (a) id's | AN-dossier; teksten PRJLSNR5S499B0072 (depot 2026-10-14), RAPPSNR5S499B0223, PRJLSNR5S499BTC0224. Sénat: `loicod` 86761, signet pjl26-072. Scrutins: geen | AN-dossier (dossier uit de 16e zittingsperiode, aanwezig in B1); 13 tekst-id's, o.a. PIONSNR5S419B0555, PIONANR5L17B0463. Sénat: `loicod` 74288, signet ppl23-555. AN-scrutin VTANR5L17V2653, Sénat-scrutins 2024-10 en 2024-347 | ja | B1, B5 |
| (b) lezingen | Alleen SN1 (depot 2026-10-14, rapport commissie 2026-12-02). Dosleg heeft een zittingsdag 2026-12-14 (na de peildatum van de data, dus gepland) | SN1 (besluit 2024-10-16 "adoptée"), AN1 (2025-06-24 "rejetée"), SN2 (2025-07-08 "adoptée avec modifications"), AN2 (depot 2025-07-09, geen besluit) | ja | B1, B5 |
| (c) amendementen | AN: 0 (map ontbreekt in B3: niet in de bron). Sénat: 6 (Adopté 5, zonder sort 1; nummers COM-3 tot COM-5) | AN: 1.567 (aangenomen 212, verworpen 383, vervallen 452, ingetrokken 179, niet verdedigd 109, onontvankelijk 173 plus 59). Sénat: 901 (Adopté 124, Rejeté 220, Tombé 4, Retiré 36, Non soutenu 18, Satisfait ou sans objet 30, zonder sort 469) | ja | B3, B6 |
| (d) stemtotalen per fractie | Geen stemming: niet in de bron | AN VTANR5L17V2653 (2025-06-24, 142/377/47, verworpen): RN 122/0/0, EPR 0/90/1, LFI-NFP 0/71/0, SOC 0/66/0, DR 2/0/46, ECOS 0/37/0, DEM 0/36/0, HOR 0/34/0, UDR 16/0/0, NI 2/7/0 (LIOT en GDR in `resultaat.json`). Let op: de scrutintitel noemt de tekst "programmation nationale pour l'énergie et le climat", anders dan de dossiertitel. Sénat 2024-10 (220/103) en 2024-347 (221/24), berekende fractietotalen gelijk aan de HTML-pagina van 2024-10 | gedeeltelijk | B2, B5 `votsen`, B7 |
| (e) fractie op stemdatum | n.v.t. | 223 gekoppelde AN-scrutins, alle fractietotalen via AMO30 kloppen | ja | B4 |
| (f) status | Sénat `etaloicod` 01 "en cours de discussion". AN: geen statusveld | Sénat `etaloicod` 01 "en cours de discussion"; AN: laatste besluit SN2 | gedeeltelijk | B5 `loi` |
| (g) promulgatie | Niet gepromulgeerd, geen `PROM-PUB`. Inwerkingtreding: niet in de bron | Idem | nee | B1, B5 |

### 3.4 Immigratie (nationaliteit Mayotte), DLR5L17N51039

| Punt | Resultaat | Auto | Bron en bewijs |
|---|---|---|---|
| (a) id's | AN-dossier DLR5L17N51039; 17 tekst-id's (o.a. PIONANR5L17B0693, PIONSNR5S459B0315, PIONANR5L17BTA0096 als `texteLoiRef`). Sénat: `loicod` 75587, signet ppl24-315. AN-scrutins: 2 via `voteRefs` (VTANR5L17V738, VTANR5L17V1308), 47 via `seanceRef`, 0 via `objet.dossierLegislatif`. Sénat: scrutin 2024-248 | ja | B1, B2, B5 |
| (b) lezingen | AN1 (besluit 2025-02-06 "adoptée"), SN1 (2025-03-25 "modifiée"), CMP (Accord 2025-04-01; CMP-tekst Sénat 2025-04-03, AN 2025-04-08, beide "adoptée") | ja | B1 |
| (c) amendementen | AN: 470 (aangenomen 3, verworpen 82, vervallen 47, ingetrokken 7, niet verdedigd 5, onontvankelijk 326). Sénat: 25 (Adopté 3, Rejeté 12, Retiré 3, zonder sort 7) | ja | B3, B6 |
| (d) stemtotalen per fractie | VTANR5L17V738 (2025-02-06, 162/93/3, adopté): RN 88/0/0, EPR 18/2/0, LFI-NFP 0/32/0, SOC 0/38/0, DR 28/0/0, ECOS 0/12/0, DEM 8/2/3, HOR 12/0/0, LIOT 2/0/0, GDR 0/4/0, UDR 6/0/0, NI 0/3/0. VTANR5L17V1308 (2025-04-08, CMP-tekst, 339/174/11, adopté). Sénat 2024-248 (CMP-tekst, 204/121); berekende fractietotalen gelijk aan de HTML-pagina | AN ja, Sénat gedeeltelijk | B2, B5, B7 |
| (e) fractie op stemdatum | Alle 47 gekoppelde scrutins kloppen met AMO30 | ja | B4 |
| (f) status | Sénat `etaloicod` 04 "promulgué ou adopté (ppr)", `deccoccod` 01 "conforme". AN: CC-conclusie "Conforme avec réserve" (label in AN is fijner dan in Sénat) | gedeeltelijk | B1, B5 |
| (g) promulgatie | Promulgatie 2025-05-12, wet 2025-412, JO 2025-05-13 nr. 111, NOR MOMX2503465L; CC 2025-881 DC (2025-05-07). Inwerkingtreding: niet in de bron | promulgatie ja, inwerkingtreding nee | B1 `PROM-PUB`, `CC-CONCLUSION`; B5 |

### 3.5 Woningbouw, DLR5L17N54608

| Punt | Resultaat | Auto | Bron en bewijs |
|---|---|---|---|
| (a) id's | AN-dossier DLR5L17N54608 (`titreChemin` PJL_relance_decentralisation_logement_2, `senatChemin` null); 13 tekst-id's (o.a. PRJLSNR5S479B0801, PRJLANR5L17B3058). Sénat: `loicod` 84160, signet pjl25-801, gevonden via `loi.url_an`. AN-scrutins: 137 via `objet.dossierLegislatif`, 1 via `voteRefs` (VTANR5L17V10102), 152 via `seanceRef`. Sénat: 5 gekoppelde scrutins | ja | B1, B2, B5 |
| (b) lezingen | SN1 (besluit 2026-07-08 "adopté"), AN1 (2026-11-24 "modifié"), CMP (depot 2026-11-26, verslag 2026-12-03, nog geen besluit) | ja | B1 |
| (c) amendementen | AN: 1.914 (aangenomen 179, verworpen 460, vervallen 369, ingetrokken 116, niet verdedigd 84, onontvankelijk 509 plus 195, gewist 2). Sénat: 1.016 over 2 teksten (Adopté 63, Rejeté 138, Tombé 34, Retiré 38, Non soutenu 34, Satisfait ou sans objet 10, zonder sort 699) | ja | B3, B6 |
| (d) stemtotalen per fractie | VTANR5L17V10102 (2026-11-24, "l'ensemble du projet de loi", adopté, 362/118/50): RN 116/0/0, EPR 84/0/1, LFI-NFP 0/65/0, SOC 11/1/42, DR 45/0/0, ECOS 0/37/0, DEM 35/0/0, HOR 31/0/2, LIOT 18/0/4, GDR 0/15/0, UDR 15/0/0, NI 7/0/1. Sénat: onder de 5 gekoppelde scrutins is er geen "sur l'ensemble" (de SN1-stemming van 2026-07-08 heeft hier geen scrutin): niet in de bron | AN ja, Sénat nee | B2, B5 |
| (e) fractie op stemdatum | Alle 152 gekoppelde scrutins kloppen met AMO30 | ja | B4 |
| (f) status | Sénat `etaloicod` 01 "en cours de discussion"; AN: laatste besluit AN1 2026-11-24, CMP lopend | gedeeltelijk | B1, B5 |
| (g) promulgatie | Niet gepromulgeerd. Inwerkingtreding: niet in de bron | nee | B1 |

### 3.6 Koppeling AN-dossier en Sénat-dossier

Twee routes, beide automatisch: (1) `titreDossier.senatChemin` in B1 verwijst naar `https://www.senat.fr/dossier-legislatif/<signet>.html`, en `<signet>` is `loi.signet` in B5; (2) `loi.url_an` in B5 eindigt op `/17/dossiers/<titreChemin>.asp`. Van de zes dossiers werkt route 1 voor vijf; DLR5L17N54608 alleen via route 2; DLR5L17N50453 heeft geen Sénat-tegenhanger (er is ook geen Sénat-lezing in de AN-acts).

## 4. Fractielidmaatschap op de stemdatum

### 4.1 AN

- Methode: per nominatieve stem (`decompteNominatif.*.votant[].acteurRef`) de GP-mandaten (typeOrgane GP, `dateDebut`, `dateFin`) uit AMO30 bekijken op `dateScrutin`; vergelijken met de groep waaronder het scrutin de stem zelf indeelt (`groupe.organeRef`).
- Alle 10.287 scrutins van B2 zijn gemeten (meting `algemeen.fractieOpDatum`): 1.513.454 nominatieve stemmen, bij alle 10.287 de publicatiewijze "DecompteNominatif". Per stem is altijd precies één fractie op de datum gevonden (0 keer geen fractie, 0 keer meerdere fracties, 0 acteurs ontbreken in AMO30).
- 1.511.167 stemmen (99,85 procent) vallen in dezelfde fractie als de ventilatie van het scrutin; 2.287 wijken af. Oorzaken, gemeten: 1.916 stemmen in 14 scrutins waar de ventilatie de groep-id PO0 gebruikt, die in AMO30 niet als organe bestaat (bronfout in B2, o.a. VTANR5L17V501, 2024-12-02); 332 waar het mandaat van de ventilatiegroep binnen 2 dagen van de scrutindatum begint of eindigt (AMO30 heeft dan eendaagse "Député non-inscrit"-mandaten, bijvoorbeeld op 2025-11-13); 39 overig (acteur PA720066, scrutins van 2026-01-29).
- Fractietotalen per groep uit AMO30 kloppen met de gepubliceerde totalen in 10.189 van 10.287 scrutins; 98 wijken af, grotendeels door de oorzaken hierboven. In alle 10.287 scrutins is de som van de groepen gelijk aan de totaaltelling en de som van de nominatieve lijst gelijk aan het groepsdecompte (bron-interne consistentie).
- Conclusie: koppeling lid naar fractie op datum kan automatisch, met uitzonderingen op overgangsdagen en bij foutieve groep-id's. Gedeeltelijk automatisch tot die gevallen apart worden afgehandeld; het script corrigeert ze niet.

### 4.2 Sénat

- Sénat-stemmen: B5 `votsen` (matricule `senmat`, `posvotcod` 1 pour, 2 contre, 3 abstention, 4 non-votant), scrutin via `scr` (sessiejaar, nummer, datum, totaal), koppeling aan het dossier via `scr.code` = `date_seance.code`, `date_seance.lecidt` = `lecass.lecassidt`, `lecass.lecidt` = `lecture.lecidt`, `lecture.loicod` = `loi.loicod`.
- Fractie op datum: B7 (`Matricule`, `Code du groupe politique`, begin en einde). Het Sénat publiceert in de open data geen fractietotalen per scrutin; ze zijn berekend.
- Kruiscontrole tegen de HTML-pagina van het Sénat voor drie scrutins (2025-81, 2024-10, 2024-248): de berekende pour/contre/abstention per groep zijn gelijk aan de HTML in alle drie, alle 9 groepen (metingen `*.d.senaatHtmlKruiscontrole`). Berekende pour en contre sommen gelijk aan `scr.scrpou`/`scr.scrcon` in alle gemeten scrutins.
- Opmerking: de Sénat-titeltekst in `scr.scrint` laat soms het apostrofteken weg ("sur lensemble"); het script matcht daarop.

## 5. Algemene bevindingen

| Onderwerp | Resultaat | Auto | Bron en bewijs |
|---|---|---|---|
| Scrutin naar dossier koppelen (AN) | `objet.dossierLegislatif.dossierRef` is ingevuld in 4.461 van 10.287 scrutins (43 procent); recent vaker dan oud. De dossier-acts bevatten `voteRefs` alleen voor besluit-acts en motie-stemmingen, niet voor elk scrutin. De `seanceRef` van het scrutin gelijk aan `reunionRef` van het dossier levert een bovenverzameling (bij begroting 955 scrutins) | gedeeltelijk | B2, B1; meting `algemeen.scrutinKoppeling` |
| Amendementstatus | Aanwezig als `cycleDeVie.sort` (Adopté, Rejeté, Tombé, Retiré, Non soutenu) en `etatDesTraitements.etat` (o.a. Irrecevable, Irrecevable 40, En traitement, A discuter). Amendementen die nog niet behandeld zijn hebben geen `sort`. Vertaling in het script: Adopté aangenomen, Rejeté verworpen, Tombé vervallen | ja | B3 |
| Inwerkingtreding | Geen veld in 3.483 dossierbestanden (sleutelinventaris), geen kolom in dosleg `loi`. Wel promulgatiedatum, JO-datum, JO-nummer en NOR. Het veld `urlEcheancierLoi` (Legifrance-echéancier) is gevuld in 2 van 159 `PROM-PUB`-acts, beide uit de 15e zittingsperiode. Legifrance valt buiten de toegestane hosts: ongetest | nee | B1, B5; meting `algemeen.inwerkingtreding` |
| Hosts | Alle gebruikte hosts bereikbaar (data.assemblee-nationale.fr, data.senat.fr, www.senat.fr, www.assemblee-nationale.fr). Geen 403 van de proxy. www.data.gouv.fr, www2.assemblee-nationale.fr voor data en Legifrance: niet gebruikt | | |
| Legislatuur 16 | Het L16-dossier DLR5L16N49849 staat in het L17-bestand B1, maar L16-scrutins en -amendementen horen bij de L16-bestanden. Die zijn niet gedownload: ongetest. De AN-stemming over dit dossier staat wel in B2 (L17) | | |

## 6. De vijf gevallen

| Geval | Resultaat | Auto | Bron en bewijs |
|---|---|---|---|
| 1. Voorstel nog niet in stemming | Van 2.307 L17-wetsvoorstellen en -ontwerpen hebben 2.057 geen enkel besluit-act met `statutConclusion` en geen `voteRefs`. Voorbeelden: DLR5L17N55122 (regeringsontwerp, SN1, sinds 2026-10-14; Sénat `etaloicod` 01 "en cours de discussion"), DLR5L17N52956 (PPL met alleen depot en commissie-toewijzing). Er is geen veld "nog niet gestemd"; het is afgeleid uit afwezigheid | gedeeltelijk | B1, B5; meting `geval1.nogNietInStemming` |
| 2. Aangenomen amendement bij verworpen tekst | 36 L17-dossiers hebben een in de AN verworpen tekst (act `-DEC` met "rejet..."); 20 daarvan hebben minstens één aangenomen amendement. Uitgewerkt: DLR5L17N50453, tekst "rejetée" op 2024-10-31 (scrutin VTANR5L17V217, 119/197/18), met 15 aangenomen amendementen: 12 in de commissie (CION-SOC, o.a. AMANR5L17PO420120B0284P0D1N000027) en 3 in de zitting op de commissietekst PIONANR5L17BTC0475. Grootste: DLR5L17N52428 met 2.232 aangenomen, DLR5L17N54629 (PLF 2027) met 2.012, DLR5L17N50198 (PLF 2025) met 1.908. Of een tekst "uiteindelijk" verworpen is, volgt hier uit het besluit van de AN-lezing; een later lezing kan een ander besluit geven | ja | B1, B3; meting `geval2.aangenomenAmendementBijVerworpenTekst` |
| 3. Meerdere lezingen | DLR5L17N52428 heeft 6 lezingsknopen in de AN-acts (AN1, SN1, CMP, ANNLEC, SNNLEC, ANLDEF) en 6 lezing/kamer-regels in dosleg. 294 L17-dossiers hebben minstens 2 lezingsknopen, 10 minstens 4. Ook DLR5L16N49849 (SN1, AN1, SN2, AN2) | ja | B1 `acteLegislatif[]` topniveau; B5 `lecture.typleccod`; meting `geval3.meerdereLezingen` |
| 4. Fractiewissel tussen twee stemmingen | AN: 350 leden komen in de scrutins onder meer dan één fractie voor. Voorbeeld (acteur PA793624): VTANR5L17V8429 (2026-07-21) onder SOC (PO845419), VTANR5L17V8611 (2026-10-08) onder NI (PO840056); AMO30 heeft SOC van 2024-07-19 tot 2026-09-16 en NI vanaf 2026-09-17. Van de 13 leden met precies twee fracties in nette volgorde zijn er 6 met een andere afkorting (echte wissel) en 7 met dezelfde afkorting maar een nieuw organe-id (herregistratie, bijvoorbeeld UDR PO847173 naar PO872880 op 2025-09-05); die twee soorten moeten gescheiden worden. Sénat: 891 senatoren hebben meer dan één groepscode in B7. Voorbeeld (matricule 21070E): scrutin 2026-44 (2026-10-29) onder RTLI (contre), scrutin 2026-46 (2026-11-03) onder NI (pour); groepslidmaatschap RTLI tot 2026-10-31, NI vanaf 2026-11-01 | ja | B2, B4, B5 `votsen`, B7; meting `geval4.fractiewissel` |
| 5. Aanvaarding zonder (volledige) inwerkingtreding | (a) CC "Partiellement conforme" met promulgatie: 14 L17-dossiers, bijvoorbeeld DLR5L17N51429 (wet 2025-796, CC 2025-895 DC); welke artikelen niet in werking zijn, staat niet in de bron, alleen de url naar de CC-beslissing. (b) DLR5L17N53187: AN-act `CC-CONCLUSION` "Non conforme" (2026-08-14) en toch een act `PROM-PUB` (2026-08-24, wet 2026-813), terwijl dosleg `deccoccod` 02 "partiellement conforme" heeft; AN en Sénat verschillen dus in 1 van 36 vergelijkbare gevallen, de bron zegt niet welke klopt. (c) Aangenomen in beide kamers (CMP-akkoord) zonder `PROM-PUB` of `CC-CONCLUSION` in de AN-data: 3 dossiers, DLR5L17N53159 (CMP 2026-11-18), DLR5L17N53279 (CMP 2026-11-27) en DLR5L17N55223 (PLF de fin de gestion 2026, CMP 2026-11-23); het Sénat geeft bij alle drie `etaloicod` 01 "en cours de discussion". Of dit "nog niet gepromulgeerd" of "niet in de data" is, is niet te onderscheiden. Inwerkingtreding zelf: niet in de bron | gedeeltelijk | B1 `CC-CONCLUSION`, `PROM-PUB`; B5 `loi.deccoccod`, `loi.etaloicod`; meting `geval5.aanvaardingZonderInwerkingtreding` |

## 7. Blokkades en ongetest

- Geen host geweigerd (geen 403 van de agent proxy bij de gebruikte hosts).
- Ongetest: Legifrance (inwerkingtreding, échéancier), de L16-bestanden van de AN, de Sénat-scrutin-JSON buiten het bestaan van één bestand, de inhoud van dossierpagina's.
- De fractietotalen van het Sénat staan niet in een open dataset; ze zijn uit stemregels berekend en op drie scrutins tegen de HTML-pagina gecontroleerd.
- Thema-inhoud is niet getoetst; de keuze per thema berust op de dossiertitel.

## Conclusie

1. Volledig automatisch haalbaar: dossier-id's, lezingen, teksten, amendementen met status (AN en Sénat), AN-stemtotalen per fractie, promulgatiedatum, JO-referentie en CC-uitspraak, en de koppeling AN naar Sénat-dossier.
2. Gedeeltelijk: scrutin naar dossier (AN heeft de koppeling in 43 procent van de scrutins; de rest via besluit-acts of zitting), fractie op stemdatum (99,85 procent van 1,5 miljoen stemmen gelijk, afwijkingen door groep-id PO0 en eendaagse overgangsmandaten), Sénat-fractietotalen (berekend uit `votsen` en HISTOGROUPES).
3. Niet in de bron: inwerkingtreding, welke artikelen na CC-censuur niet gelden, een expliciete status "nog niet gestemd" bij de AN, Sénat-stemming over het volledige PLF 2026, en stemmingen voor dossiers die nog niet gestemd zijn.
4. Ontbrekende bron: een machineleesbare bron voor inwerkingtreding en échéancier (Legifrance, in deze proef niet bereikbaar) en fractietotalen per Sénat-scrutin.
5. Het script is herhaalbaar; bronbestanden worden door de uitgever ververst, dus cijfers verschuiven met de tijd.
