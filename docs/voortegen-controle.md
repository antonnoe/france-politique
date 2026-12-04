# Controle "Voor en tegen" (regelversie 6)

Gemaakt op 4 december 2026 (besluiten van 22:42 en 22:58), uit de opgeslagen dossiers (`data/gevalideerd`), herbouwd uit de echte verslagen van de Assemblée nationale (open data, syseron.xml.zip). De tabel toont per fractie alleen de letterlijke en volledige stemaankondiging (bij een verdeelde stem twee), met de Nederlandse vertaling. De regel is woordelijk dezelfde als in de code (`lib/dossiers/verklaringen.mjs`, `REGEL_TEKST`), op het scherm (`app/components/VoorTegen.js`) en in `docs/implementation.md`.

## De regel

- Per fractie staat alleen de stemaankondiging van de spreker, woordelijk en volledig uit het verslag, met de naam van de spreker, een link naar de alinea in het verslag en een Nederlandse vertaling. De Franse tekst staat achter een klik.
- Een stemaankondiging is een zin waarin de spreker zegt hoe de eigen fractie stemt: voor of tegen stemmen, zich onthouden, de tekst steunen, goedkeuren, verwerpen of zich ertegen verzetten, of kort en klaar "voor ons is het ja of nee". Alleen zinnen over het eigen stemgedrag tellen. Een zin over de uitkomst of een oordeel over de tekst ("deze begroting wordt niet aangenomen", "ze verdient het om te worden verworpen", "niemand zal ervoor stemmen"), een zin over een andere tekst of een ander moment, een voorwaardelijke of algemene zin, en een vraag, telt niet.
- Staan er in het betoog meerdere zinnen die aankondigen hoe de fractie stemt, dan telt de eerste. Is de stem van de fractie verdeeld en zegt de spreker dat in twee zinnen (bijvoorbeeld een deel voor en de rest onthouding), dan staan beide zinnen er, in de volgorde van het verslag.
- Een aankondiging wordt nooit ingekort: de zin staat er volledig, in de eigen woorden van de fractie, ook als er een verwijt aan anderen in staat. Het teken […] markeert alleen nog een weggelaten tussenroep van een ander in het betoog van de spreker, nooit iets uit de zin zelf.
- Er staat geen kernzin, geen zin over het onderwerp en geen samenvatting: France Politique kiest geen argumenten en weegt niet.
- Sprak een fractie wel maar kondigde zij niet in een zin aan hoe ze stemt, dan staan de spreker en een link naar het verslag er, met de melding "Geen letterlijke stemaankondiging gevonden; lees het betoog in het verslag."
- Een fractie die niet sprak in de stemverklaringen, staat vermeld met "Sprak niet in de stemverklaringen."
- Er wordt niets herschreven; alleen regie-aanwijzingen zoals (Applaudissements) zijn weggelaten. Het Nederlands is een vertaling door Claude (AI); de Franse tekst is leidend.

## Wat regelversie 6 veranderde

- Nooit inkorten: de zin staat er volledig. Het teken […] markeert alleen nog een weggelaten tussenroep van een ander binnen het betoog (bijvoorbeeld GDR Mayotte, alinea 3623946 en 3623949).
- Alleen zinnen over het eigen stemgedrag tellen. Uitkomst- of normatieve zinnen ("Ce budget ne sera pas voté", "il mérite d’être rejeté", "personne ne le votera") tellen niet; ook "het stemmoment" ("le texte sur lequel nous votons") en een stem over een amendement tellen niet.
- Bij meerdere geldige zinnen telt de eerste in het betoog. Uitzondering: bij een verdeelde stem (een tweede zin met een andere richting, waarbij een van de twee zinnen de verdeling zelf noemt, zoals "le reste de notre groupe", "certains", "d’autres") staan beide zinnen er, in verslagvolgorde.
- Gewijzigde alinea’s ten opzichte van regelversie 5: begroting 2026 RN (nu geen aankondiging, anker 3938156), EPR 3938192, LFI-NFP (nu geen aankondiging, anker 3938199), ECOS 3938262; pensioenen SOC 3547058, ECOS 3547094 en HOR 3548160 (nu volledige zin); Mayotte DEM 3623901; woningbouw SOC 4237894 en 4237961 (twee aankondigingen); begroting 2027 EPR 4222510, SOC 4222124, DEM 4222430, HOR 4222525.

## Tabel

### Begrotingswet (projet de loi de finances) voor 2026 (2025-11-21, VTANR5L17V4241)

| Fractie | Spreker | Alinea | Aankondiging (Frans, letterlijk) | Nederlandse vertaling |
|---|---|---|---|---|
| RN (tegen) | M. Jean-Philippe Tanguy | 3938156 | geen letterlijke stemaankondiging gevonden | - |
| EPR (onthouding) | M. Paul Midy | 3938192 | À ce stade, nous ne pouvons pas voter pour ce budget. | Op dit moment kunnen wij niet voor deze begroting stemmen. |
| LFI-NFP (tegen) | Mme Mathilde Feld | 3938199 | geen letterlijke stemaankondiging gevonden | - |
| SOC (tegen) | M. Boris Vallaud | 3938239 | Mercredi, à l’issue de son examen en commission, cette seconde partie n’a pas recueilli une seule voix en sa faveur ; et puisqu’il n’est pas une voix, dans le camp du gouvernement, en faveur de la première partie du texte, les socialistes voteront contre. | Woensdag, na afloop van de behandeling in de commissie, heeft dit tweede deel niet één stem vóór gekregen; en aangezien er in het kamp van de regering geen enkele stem is voor het eerste deel van de tekst, zullen de socialisten tegen stemmen. |
| DR (tegen) | M. Nicolas Ray | 3938260 | Pour toutes ces raisons, le groupe Droite républicaine votera contre la première partie de ce PLF ; pour autant, nous resterons, lors de la deuxième lecture et de la commission mixte paritaire, au rendez-vous de la responsabilité en vue de donner, d’ici à la fin de l’année, un budget juste et sérieux à la France et aux Français. | Om al deze redenen zal de fractie Droite républicaine tegen het eerste deel van dit PLF stemmen; toch zullen wij bij de tweede lezing en in de paritaire commissie onze verantwoordelijkheid blijven nemen, om Frankrijk en de Fransen uiterlijk aan het einde van het jaar een rechtvaardige en serieuze begroting te geven. |
| ECOS (tegen) | M. Tristan Lahais | 3938262 | Sans suspense, le groupe Écologiste et social s’opposera à la première partie du projet de loi de finances, […] ayant dorénavant la certitude d’un rejet large, quasi unanime, qui constitue lui-même l’expression d’un échec aux causes diverses. | Zonder spanning zal de fractie Écologiste et social zich verzetten tegen het eerste deel van het wetsontwerp op de begroting, […] met voortaan de zekerheid van een brede, bijna unanieme verwerping, die zelf de uitdrukking is van een mislukking met uiteenlopende oorzaken. |
| DEM (onthouding) | M. Marc Fesneau | 3937852 | Aussi, parce que nous avons de la considération pour le travail parlementaire – celui de tous – et que nous ne pensons pas qu’il s’agisse d’un jeu de postures ni d’un jeu tout court, par cohérence et par responsabilité, nous nous abstiendrons. | Daarom, omdat wij respect hebben voor het parlementaire werk, dat van iedereen, en omdat wij niet denken dat het gaat om een spel van poses of überhaupt een spel, zullen wij ons, om consequent te zijn en uit verantwoordelijkheid, onthouden. |
| HOR (tegen) | Mme Félicie Gérard | 3937869 | Pour toutes ces raisons, le groupe Horizons & indépendants votera contre la première partie du projet de loi de finances pour 2026 telle que notre assemblée l’a modifiée. | Om al deze redenen zal de fractie Horizons & indépendants tegen het eerste deel van het wetsontwerp op de begroting voor 2026 stemmen, zoals onze Nationale Assemblee het heeft gewijzigd. |
| LIOT (tegen) | M. Jean-Pierre Bataille | 3937875 | Face à ce constat, le groupe LIOT votera très majoritairement contre la première partie du projet de loi de finances pour 2026. | Gezien deze vaststelling zal de fractie LIOT in overgrote meerderheid tegen het eerste deel van het wetsontwerp op de begroting voor 2026 stemmen. |
| GDR (tegen) | M. Emmanuel Maurel | 3938122 | geen letterlijke stemaankondiging gevonden | - |
| UDR (tegen) | M. Gérault Verny | 3938139 | geen letterlijke stemaankondiging gevonden | - |

Sprak niet in de stemverklaringen: NI.

### Wetsvoorstel over de pensioenleeftijd en het aantal bijdragejaren (annulering van de laatste hervormingen) (2024-10-31, VTANR5L17V217)

| Fractie | Spreker | Alinea | Aankondiging (Frans, letterlijk) | Nederlandse vertaling |
|---|---|---|---|---|
| RN (voor) | M. Gaëtan Dussausaye | 3546944 | geen letterlijke stemaankondiging gevonden | - |
| EPR (tegen) | M. Charles Sitzenstuhl | 3548166 | Le groupe Ensemble pour la République présidé par Gabriel Attal votera contre le texte. | De fractie Ensemble pour la République, voorgezeten door Gabriel Attal, zal tegen de tekst stemmen. |
| LFI-NFP (geen stem) | M. Hadrien Clouet | 3546961 | geen letterlijke stemaankondiging gevonden | - |
| SOC (tegen) | M. Boris Vallaud | 3547058 | Les socialistes voteront donc contre cette réforme – et vous pouvez ajouter mon nom et le nom de beaucoup d’autres ici sur la longue liste des ennemis de l’extrême droite, ceux qui ne céderont jamais rien et qui ne mentiront jamais au peuple. | De socialisten zullen dus tegen deze hervorming stemmen, en u mag mijn naam en de naam van velen anderen hier toevoegen aan de lange lijst van de vijanden van extreemrechts, degenen die nooit iets zullen toegeven en die het volk nooit zullen voorliegen. |
| DR (tegen) | M. Thibault Bazin | 3547076 | C’est pourquoi le groupe Droite républicaine s’opposera à la présente proposition de loi, qui menacerait le pouvoir d’achat des retraités, comme des actifs. | Daarom zal de fractie Droite républicaine zich verzetten tegen dit wetsvoorstel, dat de koopkracht van gepensioneerden zou bedreigen, evenals die van werkenden. |
| ECOS (tegen) | M. Benjamin Lucas-Lundy | 3547094 | Nous ne voterons donc pas ce non-texte, parce qu’il ment aux Français sur ses intentions, […] comme vous mentez sur l’ensemble de votre œuvre. | Wij zullen dus niet voor deze niet-tekst stemmen, omdat die de Fransen voorliegt over zijn bedoelingen, […] zoals u liegt over uw hele werk. |
| DEM (tegen) | M. Philippe Vigier | 3547112 | Le groupe Les Démocrates ne votera pas votre réforme et je vais vous expliquer pourquoi. | De fractie Les Démocrates zal niet voor uw hervorming stemmen en ik ga u uitleggen waarom. |
| HOR (tegen) | M. François Gernigon | 3548160 | Comme de nombreux autres groupes, nous voterons contre ce texte, pour des raisons de fond et par responsabilité, contrairement aux collègues du NFP qui voteront contre pour des raisons politiques – afin de se réserver la primeur d’une abrogation irresponsable et délétère. | Net als veel andere fracties zullen wij tegen deze tekst stemmen, om inhoudelijke redenen en uit verantwoordelijkheid, in tegenstelling tot de collega’s van het NFP die tegen zullen stemmen om politieke redenen, om zich de primeur voor te behouden van een onverantwoordelijke en schadelijke afschaffing. |
| LIOT (tegen) | M. Stéphane Viry | 3548162 | Aujourd’hui, pour nous, c’est non ! | Vandaag is het voor ons nee! |

Sprak niet in de stemverklaringen: GDR, UDR, NI.

### Wetsvoorstel over de toegang tot de Franse nationaliteit op Mayotte (2025-02-06, VTANR5L17V738)

| Fractie | Spreker | Alinea | Aankondiging (Frans, letterlijk) | Nederlandse vertaling |
|---|---|---|---|---|
| RN (voor) | Mme Anchya Bamana | 3623978 | Notre groupe votera sans hésiter pour ce texte. | Onze fractie zal zonder aarzelen voor deze tekst stemmen. |
| EPR (voor) | M. Vincent Caure | 3623989 | Nous voterons pour cette proposition, puisque le ministre s’est engagé à faire en sorte que le texte retourne pour une deuxième lecture à l’Assemblée. | Wij zullen voor dit voorstel stemmen, omdat de minister zich ertoe heeft verbonden ervoor te zorgen dat de tekst voor een tweede lezing naar de Nationale Assemblee terugkeert. |
| LFI-NFP (tegen) | M. Ugo Bernalicis | 3623994 | geen letterlijke stemaankondiging gevonden | - |
| SOC (tegen) | Mme Colette Capdevielle | 3624021 | Notre groupe votera contre ce texte et le combattra jusqu’au bout de la procédure législative, soyez-en assurés. | Onze fractie zal tegen deze tekst stemmen en zal die tot het einde van de wetgevingsprocedure bestrijden, wees daar zeker van. |
| DR (voor) | M. Ian Boucard | 3623869 | geen letterlijke stemaankondiging gevonden | - |
| ECOS (tegen) | Mme Dominique Voynet | 3623873 | geen letterlijke stemaankondiging gevonden | - |
| DEM (voor) | Mme Marina Ferrari | 3623901 | Parce que le ministre a pris l’engagement de rectifier cette erreur au cours de la navette parlementaire, nous voterons le texte. | Omdat de minister zich ertoe heeft verbonden deze fout recht te zetten tijdens de navette parlementaire, zullen wij voor de tekst stemmen. |
| HOR (voor) | Mme Naïma Moutchou | 3623909 | Le groupe Horizons & indépendants votera le texte. | De fractie Horizons & indépendants zal voor de tekst stemmen. |
| LIOT (voor) | Mme Estelle Youssouffa | 3623923 | Le groupe LIOT votera pour la limitation du droit du sol à Mayotte. | De fractie LIOT zal voor de beperking van het droit du sol op Mayotte stemmen. |
| GDR (tegen) | Mme Émeline K/Bidi | 3623946 | Nous voterons bien évidemment contre cette proposition de loi mais sachez que nous ne le faisons pas pour des raisons purement idéologiques, […] mais parce que nous sommes convaincus, au plus profond de nous-mêmes, chiffres à l’appui, que ce texte est inutile et qu’il ne résoudra, je le répète, aucun problème à Mayotte. | Wij zullen uiteraard tegen dit wetsvoorstel stemmen, maar weet dat wij dat niet doen om louter ideologische redenen, […] maar omdat wij diep van binnen overtuigd zijn, cijfers in de hand, dat deze tekst nutteloos is en, ik herhaal het, geen enkel probleem op Mayotte zal oplossen. |
| UDR (voor) | M. Éric Michoux | 3623961 | Nous voterons cette proposition de loi, malgré son manque d’ambition. | Wij zullen voor dit wetsvoorstel stemmen, ondanks zijn gebrek aan ambitie. |

Sprak niet in de stemverklaringen: NI.

### Wetsontwerp over de relance en decentralisatie van het wonen (2026-11-24, VTANR5L17V10102)

| Fractie | Spreker | Alinea | Aankondiging (Frans, letterlijk) | Nederlandse vertaling |
|---|---|---|---|---|
| RN (voor) | M. Frédéric Falcon | 4238373 | En l’état, sans nouvelle délibération, le groupe Rassemblement national votera pour ce texte, mais nous mettons en garde les groupes qui seraient tentés de réintroduire les contraintes du DPE en commission mixte paritaire. | In de huidige stand, zonder nieuwe beraadslaging, zal de fractie Rassemblement national voor deze tekst stemmen, maar wij waarschuwen de fracties die in de verleiding zouden komen de beperkingen rond het DPE opnieuw in te voeren in de paritaire commissie. |
| EPR (voor) | Mme Marie Lebec | 4238388 | C’est dans cet esprit et avec la volonté de poursuivre ce travail, pour répondre durablement à la crise du logement, que le groupe Ensemble pour la République votera en faveur de ce texte. | In die geest en met de wil om dit werk voort te zetten, om duurzaam een antwoord te geven op de woningcrisis, zal de fractie Ensemble pour la République vóór deze tekst stemmen. |
| LFI-NFP (tegen) | Mme Sandrine Nosbé | 4238567 | Nous voterons bien évidemment contre votre texte. | Wij zullen uiteraard tegen uw tekst stemmen. |
| SOC (onthouding) | M. Iñaki Echaniz | 4237894 en 4237961 | Pour répondre aux attentes des habitants des communes concernées par les incendies, mes collègues girondins, mobilisés à leurs côtés depuis des semaines, voteront en faveur du projet de loi. **en daarna:** Le reste de notre groupe laissera sa chance à la commission mixte paritaire (CMP) pour améliorer le texte et supprimer ses dispositions les plus problématiques, et s’abstiendra donc à ce stade. | Om tegemoet te komen aan de verwachtingen van de inwoners van de gemeenten die door de branden zijn getroffen, zullen mijn collega’s uit de Gironde, die zich al weken aan hun zijde inzetten, voor het wetsontwerp stemmen. **en daarna:** De rest van onze fractie zal de paritaire commissie de kans geven om de tekst te verbeteren en de meest problematische bepalingen te schrappen, en zal zich dus in dit stadium onthouden. |
| DR (voor) | Mme Emeline Rey-Rinchet | 4237972 | Monsieur le ministre, vous aurez compris que le groupe de la Droite républicaine votera pour votre projet de loi. | Mijnheer de minister, u hebt het begrepen: de fractie Droite républicaine zal voor uw wetsontwerp stemmen. |
| ECOS (tegen) | M. Boris Tavernier | 4237975 | Ce texte ne résoudra rien et nous voterons contre. | Deze tekst zal niets oplossen en wij zullen tegen stemmen. |
| DEM (voor) | M. Romain Daubié | 4237992 | Nous voterons ce texte, parce qu’il relance la construction, fait confiance aux élus locaux et libère des projets bloqués depuis trop longtemps. | Wij zullen voor deze tekst stemmen, omdat die de bouw weer op gang brengt, de lokale bestuurders vertrouwen schenkt en projecten bevrijdt die al veel te lang geblokkeerd zijn. |
| HOR (voor) | M. François Jolivet | 4238211 | Vous l’aurez compris : le groupe Horizons & indépendants votera pour ce projet de loi. | U hebt het begrepen: de fractie Horizons & indépendants zal voor dit wetsontwerp stemmen. |
| LIOT (voor) | Mme Valérie Létard | 4238223 | Notre groupe votera majoritairement pour ; certains s’abstiendront. | Onze fractie zal in meerderheid voor stemmen; sommigen zullen zich onthouden. |
| GDR (tegen) | M. Stéphane Peu | 4238236 | Pour toutes ces raisons, notre groupe votera contre ce projet de loi. | Om al deze redenen zal onze fractie tegen dit wetsontwerp stemmen. |
| UDR (voor) | M. Olivier Fayssat | 4238365 | Parce que l’Assemblée a fait progresser le texte et non parce que ses insuffisances auraient disparu, le groupe UDR votera en sa faveur. | Omdat de Nationale Assemblee de tekst heeft laten vorderen, en niet omdat de tekortkomingen ervan zouden zijn verdwenen, zal de fractie UDR ervoor stemmen. |

Sprak niet in de stemverklaringen: NI.

### Begrotingswet (projet de loi de finances) voor 2027 (2026-11-04, VTANR5L17V9759)

| Fractie | Spreker | Alinea | Aankondiging (Frans, letterlijk) | Nederlandse vertaling |
|---|---|---|---|---|
| RN (tegen) | M. Jean-Philippe Tanguy | 4222599 | geen letterlijke stemaankondiging gevonden | - |
| EPR (tegen) | M. Paul Midy | 4222510 | Le groupe Ensemble pour la République votera contre la première partie du projet de loi de finances. | De fractie Ensemble pour la République zal tegen het eerste deel van het wetsontwerp op de begroting stemmen. |
| LFI-NFP (tegen) | M. Carlos Martens Bilongo | 4222122 | Nous voterons donc contre la première partie du projet de loi de finances. | Wij zullen dus tegen het eerste deel van het wetsontwerp op de begroting stemmen. |
| SOC (tegen) | Mme Estelle Mercier | 4222124 | Nous ne pouvons voter un texte qui creuse davantage les niches fiscales dont bénéficient les plus aisés et qui ont largement contribué à la dégradation des finances publiques. | Wij kunnen niet voor een tekst stemmen die de belastingvoordelen waarvan de meest welgestelden profiteren nog verder vergroot en die er in grote mate toe hebben bijgedragen dat de openbare financiën zijn verslechterd. |
| DR (tegen) | M. Nicolas Ray | 4222452 | Au terme de l’examen du texte en première lecture et compte tenu de l’adoption de nombreuses augmentations de taxes, notre groupe votera contre la copie issue des travaux de l’Assemblée nationale. | Na afloop van de behandeling van de tekst in eerste lezing, en gezien de aanname van talrijke belastingverhogingen, zal onze fractie tegen de tekst stemmen zoals die uit de werkzaamheden van de Nationale Assemblee is voortgekomen. |
| ECOS (tegen) | Mme Eva Sas | 4222520 | Le groupe Écologiste et social votera donc résolument contre la première partie du projet de loi de finances pour 2027. | De fractie Écologiste et social zal dus vastberaden tegen het eerste deel van het wetsontwerp op de begroting voor 2027 stemmen. |
| DEM (tegen) | M. Jean-Paul Mattei | 4222430 | Mes chers collègues, nous aurions voté pour un budget imparfait s’il avait permis d’engager un effort crédible et partagé, mais nous ne pouvons pas voter un budget dans lequel des recettes existantes sont supprimées et des recettes inexistantes sont créées, et qui laisse la facture aux générations suivantes. | Beste collega’s, wij zouden voor een onvolmaakte begroting hebben gestemd als die had toegestaan een geloofwaardige en gedeelde inspanning te leveren, maar wij kunnen niet stemmen voor een begroting waarin bestaande ontvangsten worden geschrapt en niet-bestaande ontvangsten worden gecreëerd, en die de rekening aan de volgende generaties overlaat. |
| HOR (tegen) | Mme Félicie Gérard | 4222525 | Nous ne pouvons voter en faveur d’un texte qui augmente les impôts tout en creusant le déficit. | Wij kunnen niet voor een tekst stemmen die de belastingen verhoogt en tegelijk het tekort vergroot. |
| LIOT (tegen) | M. Charles de Courson | 4222534 | Par voie de conséquence, nous voterons contre la première partie du projet de loi de finances. | Als gevolg daarvan zullen wij tegen het eerste deel van het wetsontwerp op de begroting stemmen. |
| UDR (tegen) | M. Gérault Verny | 4222596 | Le groupe UDR votera contre ce mauvais budget, insincère dans ses chiffres, inacceptable pour nos entreprises, honteux pour les Français, en attendant enfin la renaissance, cette nouvelle aurore, pour que revive la France. | De fractie UDR zal tegen deze slechte begroting stemmen, niet waarheidsgetrouw in haar cijfers, onaanvaardbaar voor onze bedrijven, beschamend voor de Fransen, in afwachting van de wedergeboorte, eindelijk, die nieuwe dageraad, opdat Frankrijk herleeft. |
| GDR (tegen) | M. Nicolas Sansu | 4222542 | Aujourd’hui, votre budget sera largement rejeté, et notre groupe participera à ce rejet. | Vandaag zal uw begroting met ruime meerderheid worden verworpen, en onze fractie zal aan die verwerping deelnemen. |

Sprak niet in de stemverklaringen: NI.
