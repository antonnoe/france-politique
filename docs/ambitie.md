# FRANCE POLITIQUE
## Product Vision, System Architecture & Functional Mandate

### 1. PRIMARY OBJECTIVE

Develop France Politique (FP) as a permanent, autonomous, Dutch-language political knowledge and contextualisation platform within the Communities Abroad ecosystem.

The primary objective is not to display political data, but to transform political information into understandable political knowledge.

The system must enable Dutch-speaking residents of France to understand:

- What is happening in French politics.
- Why a political event is relevant within its institutional and historical context.
- Who the relevant political actors are.
- How political parties, parliamentary groups and institutions relate to each other.
- What political actors propose, declare and actually vote for.
- How political intentions progress through parliamentary and legislative processes.
- How French politics relates to European politics.

France Politique is neither a news platform, a voting advice application, a political chatbot nor a raw-data dashboard.

It is an interactive political knowledge explorer.

### 2. NON-NEGOTIABLE PRODUCT REQUIREMENTS

**R01 — User simplicity**

The user interface must be intuitive, visually attractive, accessible and understandable without prior knowledge of French politics.

Complexity belongs in the backend, not in the user journey.

**R02 — Information integrity**

All factual information must be traceable to its original source. Accuracy, temporal validity, completeness within the declared scope and source provenance must be verifiable.

Unknown information must remain unknown.

**R03 — Zero recurring owner workload**

The product owner must not be required to manually maintain political dossiers, political relationships, translations, datasets or contextual links.

Normal operation must be autonomous.

**R04 — Political neutrality**

Distinguish between documented facts, political declarations, proposed measures, voting behaviour, enacted legislation and attributed interpretations.

Do not generate political recommendations, speculative alliances, unsupported classifications or electoral predictions.

Neutrality does not prohibit explaining documented political relationships.

**R05 — Long-term viability**

The 2027 presidential elections constitute a temporary thematic module, not the reason for the continued existence of France Politique.

The architecture must support future elections, legislative periods and institutional changes.

### 3. ECOSYSTEM RESPONSIBILITIES

Maintain explicit bounded contexts.

#### A. Nieuwsvoorziening — Event & Intelligence Layer

Responsibilities:

- Continuous monitoring of French and European information sources.
- Detection of relevant developments.
- Verification, synthesis and publication of news.
- Detection of developments potentially affecting PEIL parameters.
- Identification of relevant political knowledge contexts.

Nieuwsvoorziening remains the owner of news articles, editorial decisions and publication workflows.

#### B. France Politique — Political Knowledge & Context Layer

Responsibilities:

- Political entities and their documented relationships.
- Institutional knowledge.
- Historical context.
- Parliamentary composition.
- Legislative dossiers.
- Recorded voting behaviour.
- Election programmes and documented political positions.
- European political context.
- Contextual navigation between news and knowledge.

France Politique remains the owner of political knowledge objects and their permanent destination URLs.

#### C. PEIL — Verified Parameter Layer

Responsibilities:

- Controlled factual and regulatory parameters.
- Parameter provenance.
- Temporal validity.
- Detection and verification of parameter changes.
- Distribution of verified parameters to dependent applications.

PEIL remains the authoritative source of validated parameters.

A political announcement, parliamentary debate or proposed legislative measure must never automatically modify a PEIL parameter.

#### D. SavoirFrance — Future Knowledge Distribution Layer

Prepare interoperable identifiers, versioned data contracts and optional adapters.

Do not introduce a mandatory dependency on SavoirFrance at this stage.

### 4. CORE USER JOURNEY

The primary entry point is an existing news article.

Example: Nieuwsvoorziening publishes an article concerning a proposed reform of the French pension system.

The user journey must be:

NEWS PREVIEW
→ Read more, with political background from France Politique

FULL NEWS ARTICLE
→ Relevant contextual entry points

FRANCE POLITIQUE
→ Relevant political dossier
→ Institutional context
→ Documented positions of political actors
→ Parliamentary voting behaviour
→ Historical context
→ Related political entities

RETURN TO NEWS
→ Exact original news article

The user must be able to explore further without losing the original context.

This is bidirectional contextual navigation, not merely cross-linking between websites.

Only display a contextual link when a valid and substantively relevant destination exists.

### 5. FUNCTIONAL DOMAIN MODEL

Implement a structured political knowledge graph using stable identifiers and typed, source-backed relationships.

Core entities:

- PoliticalParty
- ParliamentaryGroup
- PoliticalActor
- PoliticalOffice
- Mandate
- Institution
- PoliticalAlliance
- Election
- Candidacy
- ElectionProgramme
- PolicyPosition
- LegislativeDossier
- LegislativeProposal
- Amendment
- ParliamentaryVote
- ParliamentaryVoteByGroup
- LegalAct
- PoliticalConcept
- HistoricalEvent
- EuropeanPoliticalGroup
- SourceRecord

Core relationships include:

- MEMBER_OF
- REPRESENTS
- HOLDS_OFFICE
- BELONGS_TO_GROUP
- AFFILIATED_WITH
- SUBMITTED_PROPOSAL
- SUBMITTED_AMENDMENT
- VOTED_FOR
- VOTED_AGAINST
- ABSTAINED
- DECLARED_POSITION
- PART_OF_DOSSIER
- RESULTED_IN_LEGAL_ACT
- RELATED_TO_CONCEPT

Every factual relationship must include provenance and temporal validity where applicable.

Do not infer political alliances merely from common voting behaviour.

A knowledge graph is a logical data model. It does not imply a requirement for a dedicated graph database.

### 6. FUNCTIONAL MODULES

#### 6.1 Political Landscape

Provide an interactive overview of French political parties, parliamentary groups and their documented relationships.

Include:

- Interactive parliamentary hemicycle.
- Current and historical seat distributions.
- Political party profiles.
- Parliamentary group profiles.
- Political actors and mandates.
- Documented changes over time.
- Historical election results.
- Officially documented opinion polls.

Keep parliamentary composition, election results and polling measurements conceptually separate.

#### 6.2 Political Dossiers — Priority Feature

This is the principal differentiating capability of France Politique.

For a concrete political or legislative subject, automatically reconstruct its documented parliamentary context.

Display, where supported by source data:

- The proposal and its origin.
- Submitting political actors.
- Current procedural status.
- Relevant institutions.
- Documented political positions.
- Amendments and parliamentary proceedings.
- Recorded votes by parliamentary group.
- Individual voting behaviour where available.
- Changes between readings.
- Final parliamentary outcome.
- Legal publication and entry into force, where applicable.

Use visual representations to make political differences understandable.

Before a vote, display only documented positions and procedural facts. After a vote, display actual recorded voting behaviour.

The absence of a vote or documented position must be clearly communicated.

The system must be capable of explaining the political background of a news event even when no corresponding legislative dossier exists yet.

In that situation, provide relevant institutional or political context without inventing a legislative dossier.

#### 6.3 Presidential Elections

Create reusable election modules, starting with Présidentielle 2027.

Include candidates, candidacy status, published programmes, documented policy positions, electoral procedures, results and historical archives.

Swipe Your President may be evaluated as an external supplementary dataset, subject to licence verification, provenance controls, coverage assessment and the applicable source policy.

Publication on data.gouv.fr must not be interpreted as governmental validation.

#### 6.4 Political Institutions & Political ABC

Provide clear Dutch-language explanations of the French political system, including the presidency, government, parliament, constitutional mechanisms and terminology.

Static knowledge may be written and reviewed once, with automated monitoring for relevant changes in its authoritative sources.

#### 6.5 France, Belgium and the Netherlands within the EU

Provide a comparative view of documented European political activities.

Distinguish between:

- National governments voting in the Council of the EU.
- Individual elected representatives voting in the European Parliament.
- National political parties.
- European parliamentary groups.

Visualise recorded similarities and differences by policy domain and time period.

Do not equate voting similarity with proven political cooperation.

#### 6.6 Political History

Provide historical timelines covering presidents, mandates, political changes, elections and institutional developments.

Use verifiable historical data.

Sensitive biographical and judicial information must only be included when reliable sources, legal safeguards and autonomous maintenance requirements can be satisfied.

### 7. CONTEXT INTEGRATION CONTRACT

France Politique exposes a versioned, machine-readable context registry.

Proposed endpoint:

`GET /api/v1/context`

Each context item contains at least:

- Stable context identifier.
- Entity or context type.
- Dutch display title.
- French original title, where applicable.
- Dutch and French recognition terms.
- Permanent destination URL.
- Source references.
- Last verification date.
- Schema version.
- Active/inactive status.

Nieuwsvoorziening periodically imports and validates this registry.

Context matching must favour precision over recall.

Use validated entity identifiers, exact references and controlled recognition terms. AI-assisted matching may propose candidates, but may not invent destinations or establish unsupported factual relationships.

No valid match means no contextual link.

No additional AI processing is required during normal page rendering.

Nieuwsvoorziening must remain fully operational when France Politique is unavailable.

Return navigation must use a validated news article identifier or an allowlisted canonical URL.

### 8. DATA ACQUISITION & SOURCE HIERARCHY

Primary sources include:

- Assemblée nationale open data.
- Sénat open data.
- Légifrance.
- Conseil constitutionnel.
- Vie publique.
- Official French election results.
- Commission des sondages.
- European Parliament Open Data API.
- Council of the European Union voting records.
- Official historical archives.

Maintain a strict distinction between primary sources, external datasets, editorial publications and discovery signals.

Nieuwsvoorziening may initiate a discovery or contextualisation process, but its generated news article must not serve as independent evidence for a factual political relationship.

France Politique must never become a circular verification source for Nieuwsvoorziening or PEIL.

### 9. AUTONOMOUS PROCESSING PIPELINE

Implement the following conceptual pipeline:

SOURCE DISCOVERY
→ ACQUISITION
→ SCHEMA VALIDATION
→ NORMALISATION
→ ENTITY RESOLUTION
→ TEMPORAL VALIDATION
→ CROSS-CHECKING
→ DUTCH LOCALISATION
→ VALIDATED STORAGE
→ PUBLICATION
→ CONTEXT REGISTRY UPDATE
→ HEALTH MONITORING

Use deterministic processing wherever possible.

AI may assist with translation, entity recognition and factual contextualisation, provided that outputs remain grounded in identifiable source records and pass applicable validation gates.

Do not introduce an unbounded manual review queue.

If a record cannot be validated autonomously, exclude the unsupported information or display an explicit uncertainty state.

### 10. RELIABILITY & FAILURE HANDLING

Required controls:

- Schema validation.
- Completeness and reconciliation checks.
- Official identifier matching.
- Historical mandate validity.
- Exact reconciliation of recorded voting totals.
- Duplicate detection.
- Source freshness monitoring.
- Versioned snapshots.
- Broken-link detection.
- Graceful degradation.
- Controlled handling of legislative period changes.
- Prevention of circular verification.
- Regression and integration tests.

Source failures must not require routine intervention by the product owner.

Report operational anomalies to the existing health-monitoring architecture of Anton's Cockpit.

Do not silently present stale data as current.

### 11. FEASIBILITY GATES

Do not confuse product ambition with immediate implementation scope.

Validate the most complex capabilities through isolated technical feasibility tests before integrating them into production.

For Political Dossiers, test representative real dossiers covering:

- Budget.
- Pensions.
- Nuclear energy.
- Immigration.
- Housing.

Demonstrate reproducible acquisition, official identifier matching, procedural reconstruction, voting reconciliation, historical parliamentary group membership and autonomous updating.

If a specific capability fails its feasibility gate, restrict that capability to the validated subset.

Do not abandon the entire product ambition because an individual data source or advanced feature is not yet technically viable.

### 12. UX DESIGN PRINCIPLES

The user should discover political knowledge visually rather than navigate database structures.

Preferred interaction patterns:

- Interactive hemicycles.
- Timelines.
- Relationship maps.
- Voting distributions.
- Historical comparison charts.
- Political entity profiles.
- Contextual information cards.
- Progressive disclosure.
- Clear return navigation.

Default language: Dutch.

Original French terminology and source text remain accessible.

Typography: Poppins and Mulish.

Primary accent: #800000.

Mobile-first, accessible, low cognitive load.

### 13. DISTRIBUTION

Maintain a single independently deployable France Politique application.

Provide access through:

- Nieuwsvoorziening.
- Infofrankrijk.com.
- InfoPoche.fr.
- Nederlanders.fr.
- The daily news newsletter.
- Future SavoirFrance integration.

Avoid duplicated implementations and knowledge stores.

### 14. GOVERNANCE

Claude Code is the sole implementation owner of France Politique, Nieuwsvoorziening and PEIL.

ChatGPT acts as an independent auditor, research partner and UX advisor.

The product owner determines product ambition and strategic priorities, not routine technical implementation decisions.

Respect LIVE LOCK for existing production systems.

### 15. DEFINITION OF SUCCESS

France Politique is successful when a reader encounters a political news article, understands its background through one intuitive interaction, discovers the relevant political actors, institutions and documented parliamentary relationships, and can return seamlessly to the original article.

The user gains knowledge.

The information is traceable.

The infrastructure is autonomous.

The product owner gains no recurring maintenance burden.

**Build the knowledge experience. Do not reduce the product to the datasets that happen to be easiest to implement.**