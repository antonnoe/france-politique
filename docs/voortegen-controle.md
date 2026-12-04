# Controle "Voor en tegen" (regelversie 4)

Gemaakt op 4 december 2026 (herstelronde 1 van ronde 2), uit de opgeslagen dossiers (`data/gevalideerd`), met de echte verslagen van de Assemblée nationale. De tabel is gelezen als neutrale lezer: staat er bij een fractie een verwijt of scheldzin waar een andere fractie een argument krijgt? De regel is daarop aangepast (niet per geval met de hand); de regel staat hieronder en is woordelijk dezelfde als in de code (`lib/dossiers/verklaringen.mjs`, `REGEL_TEKST`), op het scherm (`app/components/VoorTegen.js`) en in `docs/implementation.md`.

## De regel

- Per fractie staat de stemaankondiging van de spreker, woordelijk uit het verslag (in het Frans, met een link naar de alinea).
- Een stemaankondiging is een zin waarin de spreker zegt hoe de eigen fractie stemt: voor of tegen stemmen, zich onthouden, de tekst steunen, goedkeuren, verwerpen of zich ertegen verzetten. Een zin over een andere tekst, over een ander moment, of een voorwaardelijke of algemene zin, telt niet.
- Bij de aankondiging staat één zin uit hetzelfde betoog, binnen twee zinnen ervoor of erna. Die zin gaat over het onderwerp van de stemming (woorden uit de titel van de stemming en van het dossier) en heeft bij voorkeur een redengevend woord (parce que, car, c'est pourquoi, en effet, donc, puisque). Bij gelijke score gaat de zin die het dichtst bij de aankondiging staat voor, en bij gelijke afstand de zin ervoor.
- Niet gekozen worden zinnen die vooral een persoon of fractie aanspreken of beschuldigen (vous, votre, vos, aanspreekvormen, persoonsnamen, scheldwoorden), zinnen van minder dan 8 woorden, aankondigingen zelf, overgangszinnen als "je vais vous expliquer pourquoi", fragmenten en zinnen die met een voornaamwoord zonder antecedent beginnen.
- Blijft er geen zin over, dan staat er alleen de aankondiging, met de melding dat er geen argument in één zin te citeren is.
- Heeft de fractie niets aangekondigd, dan staat de zin uit het betoog die het meest over het onderwerp gaat, met dezelfde uitsluitingen; dat staat erbij.
- Er wordt niets samengevat of herschreven; alleen regie-aanwijzingen zoals (Applaudissements) zijn weggelaten. Het Nederlands is een vertaling door Claude (AI); de Franse tekst is leidend.

## Hoe de regel is bijgesteld na het lezen van de tabel

- Eerste versie (alleen venster en uitsluiting op vous/votre/vos): sommige fracties kregen nog een zin met een verwijt aan een kamp of persoon zonder "vous" ("l'extrême droite ... manipule l'opinion", "cette oligarchie épouvantable ... a piqué dans la caisse des Français", "un ministre du logement qui préfère se rendre sur le plateau de CNews", een spottende zin met ironische aanhalingstekens). Toegevoegd als uitsluiting voor alle fracties gelijk: namen van politieke kampen en fracties, ministers, ironische aanhalingstekens, een voornaamwoord zonder antecedent aan het begin ("elles asphyxient ...") en scheldwoorden (menteurs, hypocrites, ...).
- Sommige aankondigingen zijn zelf een lange zin met een verwijt erachter (ECOS pensioenen: "... comme vous mentez sur l'ensemble de votre œuvre"; SOC; HOR). Die worden ingekort tot het begin van de zin dat de aankondiging bevat, met "[…]" voor het weggelaten deel (alleen weglaten, nooit toevoegen).
- Een kandidaat moet minstens één onderwerpwoord bevatten (anders kreeg een fractie een willekeurige zin als "Nous avons donc assisté à ces feux d'artifice ... avec Thomas Ménagé en artificier d'un jour"). Een redengevend woord alleen is dus niet genoeg; het telt wel mee in de voorkeur.
- "Il" aan het begin van een zin gold ten onrechte als voornaamwoord zonder antecedent; "Il existe", "Il faut", "Il convient" zijn onpersoonlijk en toegestaan.
- Regie-aanwijzingen als "(Mme Caroline Parmentier applaudit.)" worden uit de tekst gehaald.
- Gevolg: bij 24 van de 44 fracties met een aankondiging is er geen zin die aan de regel voldoet; dan staat er alleen de aankondiging en de melding "Geen argument in één zin te citeren". Dat is een gevolg van de regel, geen keuze per fractie. RN (pensioenen) heeft geen aankondiging en geen zin die voldoet: alleen spreker en verslaglink.

## Tabel

### Begrotingswet (projet de loi de finances) voor 2026 (2025-11-21, VTANR5L17V4241)

| Fractie | Aankondiging (letterlijk) | Kernzin (letterlijk, positie) |
|---|---|---|
| RN (tegen) | Ce budget ne sera pas voté. | geen argument in één zin te citeren |
| EPR (onthouding) | Pour toutes ces raisons, nous nous abstiendrons. | geen argument in één zin te citeren |
| LFI-NFP (tegen) | Ce budget est dangereux ; il mérite d’être rejeté. | geen argument in één zin te citeren |
| SOC (tegen) | Mercredi, à l’issue de son examen en commission, cette seconde partie n’a pas recueilli une seule voix en sa faveur ; et puisqu’il n’est pas une voix, dans le camp du gouvernement, en faveur de la première partie du texte, les soc… | geen argument in één zin te citeren |
| DR (tegen) | Pour toutes ces raisons, le groupe Droite républicaine votera contre la première partie de ce PLF ; pour autant, nous resterons, lors de la deuxième lecture et de la commission mixte paritaire, au rendez-vous de la responsabilité … | Enfin, ce budget est dangereux, car ces nouvelles taxes vont pénaliser nos entreprises, asphyxier notre économie. (voor) |
| ECOS (tegen) | Conscients de la responsabilité qui est la nôtre, nous voterons contre ce texte, tout en appelant le gouvernement et ceux qui le soutiennent à prendre également conscience de la gravité de la situation – à se ressaisir. | Nous n’avons en effet pas les moyens d’accompagner la croissance naturelle de la dépense publique, croissance qui, sans modification du périmètre de la protection sociale ou des services publics, représente à elle seule 35 milliar… (voor) |
| DEM (onthouding) | Aussi, parce que nous avons de la considération pour le travail parlementaire – celui de tous – et que nous ne pensons pas qu’il s’agisse d’un jeu de postures ni d’un jeu tout court, par cohérence et par responsabilité, nous nous … | geen argument in één zin te citeren |
| HOR (tegen) | Pour toutes ces raisons, le groupe Horizons & indépendants votera contre la première partie du projet de loi de finances pour 2026 telle que notre assemblée l’a modifiée. | Un budget doit dire où va la France ; celui-ci ne dit rien. (voor) |
| LIOT (tegen) | Face à ce constat, le groupe LIOT votera très majoritairement contre la première partie du projet de loi de finances pour 2026. | En rejetant la première partie, nous ne pourrons examiner la partie consacrée aux dépenses, alors qu’elle devait être l’occasion d’un débat au moins aussi important que celui sur les recettes. (voor) |
| GDR (tegen) | geen aankondiging gevonden | terugval, zin over het onderwerp: D’abord, nous nous sommes efforcés de remettre un peu de justice fiscale après sept ans d’une politique telle que ceux qui ont peu ont payé beaucoup et ceux qui ont beaucoup ont peu payé. |
| UDR (tegen) | geen aankondiging gevonden | terugval, zin over het onderwerp: Or la première partie du projet de loi de finances verrouille ce modèle et consolide un niveau de prélèvements qui est déjà le plus élevé du monde développé. |

### Wetsvoorstel over de pensioenleeftijd en het aantal bijdragejaren (annulering van de laatste hervormingen) (2024-10-31, VTANR5L17V217)

| Fractie | Aankondiging (letterlijk) | Kernzin (letterlijk, positie) |
|---|---|---|
| RN (voor) | geen aankondiging gevonden | geen zin die voldoet: alleen spreker en verslaglink |
| EPR (tegen) | Le groupe Ensemble pour la République présidé par Gabriel Attal votera contre le texte. | geen argument in één zin te citeren |
| LFI-NFP (geen stem) | geen aankondiging gevonden | terugval, zin over het onderwerp: Heureusement, le bout du tunnel se rapproche : le 28 novembre, cette assemblée se prononcera sur le rétablissement d’un départ à 62 ans et l’abrogation de cette réforme illégitime, refusée par les Français. |
| SOC (tegen) | Les socialistes voteront donc contre cette réforme […] | geen argument in één zin te citeren |
| DR (tegen) | C’est pourquoi le groupe Droite républicaine s’opposera à la présente proposition de loi, qui menacerait le pouvoir d’achat des retraités, comme des actifs. | geen argument in één zin te citeren |
| ECOS (tegen) | Nous ne voterons donc pas ce non-texte […] | geen argument in één zin te citeren |
| DEM (tegen) | Le groupe Les Démocrates ne votera pas votre réforme et je vais vous expliquer pourquoi. | Son adoption fragiliserait le pacte républicain de 1945, auquel tout le monde se réfère encore et qui veut que les retraites soient financées par les actifs. (na) |
| HOR (tegen) | Comme de nombreux autres groupes, nous voterons contre ce texte […] | geen argument in één zin te citeren |
| LIOT (tegen) | geen aankondiging gevonden | terugval, zin over het onderwerp: Au cours des cinq heures de discussion – cinq heures pour cela –, il a été très peu question du système de retraite et absolument pas des retraités, de leur situation, de leur vie, de leurs droits et de ce que nous pouvions constr… |

### Wetsvoorstel over de toegang tot de Franse nationaliteit op Mayotte (2025-02-06, VTANR5L17V738)

| Fractie | Aankondiging (letterlijk) | Kernzin (letterlijk, positie) |
|---|---|---|
| RN (voor) | Notre groupe votera sans hésiter pour ce texte. | geen argument in één zin te citeren |
| EPR (voor) | Nous voterons pour cette proposition, puisque le ministre s’est engagé à faire en sorte que le texte retourne pour une deuxième lecture à l’Assemblée. | Nous partageons tous le constat d’une situation hors-norme à Mayotte, en termes migratoires et d’évolution démographique. (voor) |
| LFI-NFP (tegen) | geen aankondiging gevonden | terugval, zin over het onderwerp: D’une part, il y a ceux pour qui le fait que Mayotte […] présente déjà des exceptions dans de nombreux domaines, justifierait d’y inclure le droit du sol. |
| SOC (tegen) | Notre groupe votera contre ce texte et le combattra jusqu’au bout de la procédure législative, soyez-en assurés. | geen argument in één zin te citeren |
| DR (voor) | geen aankondiging gevonden | terugval, zin over het onderwerp: Notre groupe a tenu à inscrire ce texte à l’ordre du jour dans l’intérêt des Mahorais et des Français. |
| ECOS (tegen) | geen aankondiging gevonden | terugval, zin over het onderwerp: Pendant ces périodes de fermeture, de nombreux usagers n’ont pas pu déposer leur demande de renouvellement de titre de séjour, ce qui fait mécaniquement baisser le nombre de titres délivrés. |
| DEM (voor) | En cela la proposition de loi va dans le bon sens et c’est pourquoi nous la voterons, en attendant la seconde lecture à l’occasion de laquelle, j’y insiste, nous serons très vigilants. | geen argument in één zin te citeren |
| HOR (voor) | Le groupe Horizons & indépendants votera le texte. | Et ce que nous voyons concernant Mayotte, c’est un territoire qui suffoque, qui subit une pression migratoire terrible. (na) |
| LIOT (voor) | Le groupe LIOT votera pour la limitation du droit du sol à Mayotte. | geen argument in één zin te citeren |
| GDR (tegen) | Nous voterons bien évidemment contre cette proposition de loi mais sachez que nous ne le faisons pas pour des raisons purement idéologiques, […] mais parce que nous sommes convaincus, au plus profond de nous-mêmes, chiffres à l’ap… | geen argument in één zin te citeren |
| UDR (voor) | Nous voterons cette proposition de loi, malgré son manque d’ambition. | Ce n’est pas l’objet de notre débat, mais le droit du sol devra être rapidement remis en cause dans l’Hexagone, […] faute de quoi, nous subirons le même chaos que nos compatriotes mahorais. (voor) |

### Wetsontwerp over de relance en decentralisatie van het wonen (2026-11-24, VTANR5L17V10102)

| Fractie | Aankondiging (letterlijk) | Kernzin (letterlijk, positie) |
|---|---|---|
| RN (voor) | En l’état, sans nouvelle délibération, le groupe Rassemblement national votera pour ce texte, mais nous mettons en garde les groupes qui seraient tentés de réintroduire les contraintes du DPE en commission mixte paritaire. | La France a besoin d’un choc d’offre à tous les niveaux, aussi bien sur le marché locatif que pour la construction. (voor) |
| EPR (voor) | C’est dans cet esprit et avec la volonté de poursuivre ce travail, pour répondre durablement à la crise du logement, que le groupe Ensemble pour la République votera en faveur de ce texte. | Notre objectif reste clair : construire davantage, faciliter l’accès au logement pour tous les Français et leur permettre de devenir propriétaires s’ils le souhaitent. (voor) |
| LFI-NFP (tegen) | Nous voterons bien évidemment contre votre texte. | Parce que le logement est la première des sécurités, nous en ferons la première des priorités. (voor) |
| SOC (onthouding) | Le reste de notre groupe laissera sa chance à la commission mixte paritaire (CMP) pour améliorer le texte et supprimer ses dispositions les plus problématiques, et s’abstiendra donc à ce stade. | En tout état de cause, nous continuerons de lutter pour une politique du logement digne, durable et accessible. (na) |
| DR (voor) | Monsieur le ministre, vous aurez compris que le groupe de la Droite républicaine votera pour votre projet de loi. | D’autre part, les interdictions de louer sur le fondement de la classe énergétique sont les premières responsables de la rareté locative. (voor) |
| ECOS (tegen) | Ce texte ne résoudra rien et nous voterons contre. | geen argument in één zin te citeren |
| DEM (voor) | Nous voterons ce texte, parce qu’il relance la construction, fait confiance aux élus locaux et libère des projets bloqués depuis trop longtemps. | geen argument in één zin te citeren |
| HOR (voor) | Vous l’aurez compris : le groupe Horizons & indépendants votera pour ce projet de loi. | Si la loi de finances devait être adoptée grâce à un 49.3, il faudrait que les dispositions concernant le logement que nous avons discutées soient reprises dans le texte du gouvernement. (voor) |
| LIOT (voor) | Notre groupe votera majoritairement pour ; certains s’abstiendront. | geen argument in één zin te citeren |
| GDR (tegen) | Pour toutes ces raisons, notre groupe votera contre ce projet de loi. | geen argument in één zin te citeren |
| UDR (voor) | Parce que l’Assemblée a fait progresser le texte et non parce que ses insuffisances auraient disparu, le groupe UDR votera en sa faveur. | geen argument in één zin te citeren |

### Begrotingswet (projet de loi de finances) voor 2027 (2026-11-04, VTANR5L17V9759)

| Fractie | Aankondiging (letterlijk) | Kernzin (letterlijk, positie) |
|---|---|---|
| RN (tegen) | geen aankondiging gevonden | terugval, zin over het onderwerp: Nous ne tenons pas la plume, c’est le gouvernement qui tient la plume de ce budget. |
| EPR (tegen) | Nous rejetons donc le texte dans sa rédaction actuelle mais nous appelons à poursuivre le processus budgétaire. | Il convient de doter le plus rapidement possible notre pays d’un budget, de manière à donner de la visibilité aux Françaises et aux Français et à arrêter de stresser les entrepreneurs. (voor) |
| LFI-NFP (tegen) | Nous voterons donc contre la première partie du projet de loi de finances. | geen argument in één zin te citeren |
| SOC (tegen) | C’est pourquoi notre groupe votera contre la première partie de ce projet de loi de finances, non par posture, mais par fidélité à nos valeurs, par fidélité à celles et ceux qui travaillent, qui cotisent, qui paient et qu’on oubli… | geen argument in één zin te citeren |
| DR (tegen) | Au terme de l’examen du texte en première lecture et compte tenu de l’adoption de nombreuses augmentations de taxes, notre groupe votera contre la copie issue des travaux de l’Assemblée nationale. | Heureusement, le débat budgétaire ne s’arrête pas ce soir. (na) |
| ECOS (tegen) | Le groupe Écologiste et social votera donc résolument contre la première partie du projet de loi de finances pour 2027. | Ne nous y trompons pas : cela ne suffit pas à rééquilibrer ce budget. (voor) |
| DEM (tegen) | Le groupe Les Démocrates votera contre la première partie du projet de loi de finances. | Ce n’est pas un budget de redressement, c’est la somme de nos renoncements. (voor) |
| HOR (tegen) | Le groupe Horizons & indépendants votera donc contre la première partie du projet de loi. | Ce vote ne signifie pas que nous renonçons à donner un budget au pays – les collectivités, les entreprises et tous les Français ont besoin d’un budget cohérent et voté dans les temps – mais le texte issu de nos débats est inaccept… (na) |
| LIOT (tegen) | Par voie de conséquence, nous voterons contre la première partie du projet de loi de finances. | geen argument in één zin te citeren |
| UDR (tegen) | Le groupe UDR votera contre ce mauvais budget, insincère dans ses chiffres, inacceptable pour nos entreprises, honteux pour les Français, en attendant enfin la renaissance, cette nouvelle aurore, pour que revive la France. | geen argument in één zin te citeren |
| GDR (tegen) | Aujourd’hui, votre budget sera largement rejeté, et notre groupe participera à ce rejet. | Il existe pourtant une alternative aux politiques d’austérité : sortir la dette des griffes des marchés financiers par la création d’un circuit du Trésor européen, par le fléchage de l’épargne privée, qui atteint 6 600 milliards d… (voor) |

