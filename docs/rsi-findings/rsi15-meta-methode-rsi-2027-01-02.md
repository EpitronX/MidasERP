# RSI-15 — Méta-audit de la méthode RSI (OBSERVE → ANALYZE → FIX → VERIFY)

**Date** : 2027-01-02  
**Auteur** : agent `opencode/iceman-free` (sous-agent, mission RSI-15)  
**Base vérifiée** : `origin/main@6a579a00` (`git log --oneline -5`), worktree local sale (nombreux fichiers modifiés/supprimés non liés à cette mission — constaté, non touché).  
**Périmètre d'écriture (respecté)** : `docs/rsi-findings/rsi15-meta-methode-rsi-2027-01-02.md`, `docs/rsi-rubrique-qualite-2027-01-02.md`, `docs/rsi-recherches/34-rsi15-meta-methode.md` uniquement. **Aucune écriture** sur `docs/rsi-rules.md` (verrouillé par un agent RSI-PERF parallèle) ni sur `docs/rsi-history.md` (append réservé ; lecture des 5 dernières lignes JSONL effectuée).
**Demande opérateur** : « rsi ta méthode rsi alors stp, ça n'a pas l'air au point ni assez qualitatif » — appliquer la RSI à la méthode RSI elle-même.

---

## 1. OBSERVE (faits de la méthode vécue, vérifiés par lecture)

### 1.1 Artefacts consultés (preuve de lecture)
- Findings : `docs/rsi-findings/rsi10-revalidation-demo-2027-01-02.md`, `rsi12-model-timeout-2027-01-02.md`, `rsi12a-accessibilite-2027-01-02.md`, `rsi12b-navigation-menus-2027-01-02.md`, `rsi12c-couverture-modules-2027-01-02.md`, `rsi12d-onboarding-activation-2027-01-02.md`, `rsi13-revalidation-qualite-2027-01-02.md`, `rsi14f1-code-fichier-fichier-2027-01-02.md`, `rsi14f2-ui-page-par-page-2027-01-02.md`, `rsi14f3-process-infra-rgpd-2027-01-02.md`, `gap2-qualite-v12-2027-01-02.md`, `pg1-point-graphique-2027-01-02.md`, `ma1-audit-maquette-2027-01-02.md`, `don1-tracking-rgpd-2027-01-02.md`, `rsi2/rsi3a/rsi4/rsi5/rsi6a-c/rsi7a-b/rsi8/rsi9/rsi11` (inventaire).
- Méthode/outils : `scripts/rsi-loop.ts` (lu, 1313+ lignes ; phases OBSERVE/ANALYZE/FIX/VERIFY, JSONL, `--deep` inventaires tests/fail-open/TODO/docs/migrations/couverture, dédup règles/pending, scores heuristiques), `docs/rsi-rules.md` (état minimal : 1 règle script, 2027-01-02T05:09:20Z), `docs/rsi-history.md` (5 dernières lignes lues — entrées 2027-01-02 dont `RSI-presse-*`, VERIFY standard 71/100 « base insuffisante (pas --deep) », `programme-stop`).
- Gouvernance : `docs/coord-protocol.md` §9.8 R20 (RSI en couches), §9.9 R19 (recherche en ligne), §9.10 R18 (validation 100%), §11.14 (ETA/E7), §11.15 (RSI-TO timeouts modèles), `docs/master-directives.md` (R19/R20/R18/RSI-TO cités), `docs/eta-matrice-calibration.md` (matrice 10 types, E7, N=11 mesurées).
- Programme : `docs/rapport-final-programme-2027-01-02.md` (synthèse 5 releases, scores consolidés).

### 1.2 Faits observés (constats)

| # | Fait | Preuve (réf.) | Sévérité méthode |
|---|---|---|---|
| F-M1 | **Axe performance absent des RSI historiques** (6/10/12/13/14-triple) ; détecté tardivement (F3) puis repoussé en backlog au lieu d'être imposé comme gate. Corrigé le 2027-01-02 (PERF-1 + règle RSI-PERF, gravure en parallèle par un confrère). | Demande opérateur + absence de section perf/Lighthouse/k6/CWV dans rsi10/rsi12a-d/rsi13/rsi14f1-f3 ; `rsi14f3` mentionne monitoring/alertes mais pas budget perf applicatif. | P0 méthode |
| F-M2 | **Scores sans barème** : 87/100 (F1), 56/100 (F2), 90/100 (RSI13), 93/100 (RSI10), 82/100 (F3), 52/100 (PG-01), 62/100 (DON1), 61/58/58/47/100 (RSI12a-d) — aucune définition des bandes ; sous-scores inventés par audit (F1: 19/20,24/25,16/20… ; RSI13: 23/25,22/25,17/20,15/15,13/15) non rattachés à une grille commune → comparaisons inter-RSI impossibles. | En-têtes/sections « Score » des findings cités ; `rsi-rules.md` ne contient aucun barème (1 ligne de règle). | P0 méthode |
| F-M3 | **Qualitatif faible / non orienté usage** : constats fichier:ligne présents (bon) mais **pas de scénarios d'usage utilisateur** (« quand X fait Y, il se passe Z »), **pas de rendu runtime** (aucun stack monté → zéro capture, zéro Lighthouse, zéro test utilisateur), verdicts souvent binaires sans narration d'impact. | rsi10/rsi12a/rsi13/rsi14f1-f2 : aucun bloc « scénario d'usage » ; F2 note « statique » ; RSI13 « 0 régression P0 confirmée » sur base statique ; limites runtime non systématiquement bloquantes. | P1 méthode |
| F-M4 | **Faux positifs encodage/outillage ×5+** : mojibake console cp1252 (RSI6c D1, FIX-UI, RSI10, RSI12a P0-04, PG-01, F1) + BOM Set-Content (V-MAQ-4) + UTF-16 PowerShell. La méthode n'avait PAS de règle « byte-check obligatoire avant verdict encodage » au moment des premiers incidents (règle gravée après 5 incidents). | Historique incidents rappelé par opérateur ; rsi10 §2.a montre byte-check (preuve tardive mais bonne) ; rsi14f1 §1 fait le byte-check ; PG-01 relève mojibake `scripts/generate-poster-pesto3.mjs`. | P1 méthode |
| F-M5 | **Re-vérification non systématique** : RSI10/RSI13 ont re-vérifié (bien) ; mais pas de règle générale « tout FIX re-vérifié par audit indépendant avant clôture ». Des vagues correctives RSI12 ont été validées par CI + rapports agents, pas par re-audit ciblé indépendant. | RSI13 = revalidation (bonne pratique) ; absence de règle dans `rsi-rules.md`/`coord-protocol.md` ; rapport final cite « rapports agents » comme preuve. | P1 méthode |
| F-M6 | **Résilience modèle non définie avant incident** : hang silencieux ~900s (iceman), tempête 429 nvidia, annulations externes openrouter — aucune règle de détection/rotation/escalade avant RSI-TO (2027-01-02, après incident). | `docs/rsi-findings/rsi12-model-timeout-2027-01-02.md` ; `coord-protocol.md` §11.15 TO-01..TO-07 ; `master-directives.md` n°11/11-bis. | P0 méthode (traité) |
| F-M7 | **ETA/E7 : base réelle mais N petit** : ~30 missions mesurées (11 de base RSI9 + suivantes), patterns identifiés (docs/micro-tâches -20 à -65 %, ops git +20 à +75 %) ; types N=0/1 provisoires. | `docs/eta-matrice-calibration.md` (Tableaux 1-3, U3 médiane glissante N=5), `rapport-final-programme-2027-01-02.md` §4, `rsi11-eta-operationnelle`. | P2 méthode (en bonne voie) |
| F-M8 | **Gates qui ont marché (à capitaliser)** : GV-01 CI autorité, GV-02 blobs origin, R23 vérif API indépendante, STOP push-rejeté, `--only` pathspec, chaîne linéaire 4 agents. | `docs/rsi-rules.md` (historique règles, voir aussi coord-protocol §11.7/11.10) ; rapport final §1/§2. | Positif |
| F-M9 | **R19 recherche présente mais faible** : 1-4 sources/passe, parfois tardive (axes découverts sans recherche préalable) ; pas de veille continue. | Findings RSI contiennent des sections « Sources R19 » de taille variable (ex. rsi12-model-timeout §5 riche ; d'autres plus légères). `coord-protocol.md` §9.9 pose le principe mais pas de minimum opérationnel. | P2 méthode |
| F-M10 | **Moteur `rsi-loop.ts` : utile mais aveugle sur le qualitatif**. Il mesure git/locks/fail-open/TODO/docs-fraîcheur/migrations/tests (surtout `--deep`) et calcule des scores heuristiques (0-100) par « technique/coordination/livrabilité/fonctionnalitéCode » sans barème de sens, sans dimension impact utilisateur, sans scénario, sans runtime. En mode standard il renvoie 70-75 « base insuffisante ». | `scripts/rsi-loop.ts` (fonctions `computeScores`, `collectTestInventory`, `scanFailOpen`, `scanTodoFixme`, `checkDocsFreshness`, `checkMigrationChain`) ; `rsi-history.md` dernière entrée VERIFY : « base insuffisante (pas --deep) ». | P1 méthode |
| F-M11 | **Non-exécution du stack / zéro preuve runtime** : aucune RSI n'a monté le stack pour valider un rendu/flux réel ; la contrainte est connue (pas d'env), mais la méthode ne l'imposait pas comme « limitation bloquante + plan runtime ». | Constat transversal rsi10/12/13/14/PG-01 ; aucun Lighthouse/k6/capture référencé. | P1 méthode |

### 1.3 Scénarios d'usage (impact méthode → impact produit)

- **S-M1 (opérateur, arbitrage release)** : quand l'opérateur lit « RSI13 = 90/100 GO v1.0.3 conditionnel », il croit la zone qualité « quasi excellente » ; en réalité l'audit n'a ni scénarios d'usage, ni runtime, ni re-vérif indépendante des fixes — le 90 masque 3 dimensions faibles (impact utilisateur, vérifiabilité, actionnabilité). **Impact** : risque de GO sur une confiance surévaluée.
- **S-M2 (agent correctif, encodage)** : quand un agent voit des « caractères bizarres » dans la console et conclut « mojibake fichier », il peut corriger à tort un fichier sain (ou l'inverse) sans byte-check. **Impact** : churn, faux positifs ×5, temps perdu, risque de régression d'encodage réel.
- **S-M3 (utilisateur final, perf)** : quand un admin ouvre `/vitrine/admin` sur mobile/réseau moyen, la page peut charger lentement (bundle/liste non paginée) — mais aucune RSI ne l'a mesuré car l'axe perf n'existait pas. **Impact** : dégradation UX invisible aux audits, découverte tardive en démo/prod.
- **S-M4 (COORD1, clôture FIX)** : quand un agent déclare « P0 corrigé » avec CI verte, sans re-vérification indépendante du scénario, une régression fonctionnelle peut subsister (CI ne couvre pas le parcours). **Impact** : P0 « résolu » en apparence, rouvert plus tard.

---

## 2. ANALYZE (écarts méthode → pratique, causes racines)

| Écart | Manifestation | Cause racine | Risque |
|---|---|---|---|
| E1. Scores non comparables | 56→90 selon audit, mêmes chiffres sens différent | **Absence de barème/grille de référence** (pas de doc, pas de template). `rsi-loop.ts` calcule ses propres scores heuristiques, les findings en inventent d'autres. | Pilotage par chiffre illusoire ; régression qualité invisible. |
| E2. Audits descriptifs, peu qualitatifs | constats techniques sans scénario d'impact | **Pas d'exigence « scénario d'usage par P0/P1 »** ; culture « fichier:ligne = suffisant ». Pas de persona/rôle. | P0 mal priorisés ; impact réel sous-estimé. |
| E3. Aucune preuve runtime | 0 capture, 0 Lighthouse, 0 k6 | **Stack non monté + pas de règle l'exigeant** ; mode statique toléré sans contrepartie (limite/plan). | « Zéro erreur » statique ≠ zéro erreur démo. |
| E4. Faux positifs encodage récurrents | 5+ incidents mojibake/BOM | **Pas de protocole de mesure** avant verdict ; confusion rendu console cp1252 vs bytes réels ; PowerShell `Set-Content` défaut. | Corrections inutiles / régressions. |
| E5. FIX non re-vérifiés indépendamment | clôture sur rapport agent / CI | **Pas de statut de vérification ni de règle d'indépendance** ; CI confondue avec validation fonctionnelle. | Fix « déclaré » mais non prouvé. |
| E6. Performance absente | aucun axe perf jusqu'à 2027-01-02 | **Grille d'axes implicite incomplète** ; personne n'a posé « perf = gate » ; rsi-loop ne mesure pas perf. | Dégradation perf invisible. |
| E7. Résilience modèle tardive | hang/429 gérés après incident | **Hypothèse implicite « le modèle répond »** ; pas de wall-clock/SLA. Corrigé par RSI-TO (bon réflexe post-incident, mais réactif). | Perte de temps/coût quota, blocage silencieux. |
| E8. R19 faible/tardif | 1-4 sources, parfois après coup | **R19 posé comme principe (coord-protocol §9.9) sans minimum opérationnel** (nb sources, timing, domaines obligatoires). | Angles morts (perf, a11y, sécu) découverts tard. |
| E9. Moteur rsi-loop déconnecté du qualitatif | scores 70-75 « insuffisante » peu actionnables | **Script orienté signaux repo (git/locks/tests)**, pas sur qualité d'audit ; pas de contrat de sortie aligné sur la grille. | Deux systèmes de score parallèles (script vs findings). |

**Cause racine systémique** : la méthode RSI a grandi par **accumulation réactive de règles** (chaque incident → une règle) sans **spécification qualité a priori** (barème, gabarit de finding, critères de preuve). Les gates qui ont marché (GV-01/02, R23, STOP, --only) prouvent que la méthode sait produire des règles efficaces — il manque la même rigueur pour la **qualité des audits eux-mêmes**.

---

## 3. FIX (améliorations structurelles livrées)

### 3.1 Livrables produits (ce commit)

| Livrable | Contenu | Rôle |
|---|---|---|
| `docs/rsi-rubrique-qualite-2027-01-02.md` | Barème officiel 5 bandes (descripteurs observables) ; grille commune 6 dimensions (Couverture, Profondeur analytique, Preuves, Impact utilisateur, Vérifiabilité, Actionnabilité) pondérée ; éléments obligatoires par finding ; règle runtime obligatoire ; règle byte-check encodage ; règle re-vérification indépendante ; re-notation rétroactive GAP-2/F1/RSI13. | **Source de vérité qualité** (applicable immédiatement). |
| `docs/rsi-recherches/34-rsi15-meta-methode.md` | R19 : 5 sources (ISO/IEC 25010, Nielsen heuristics, DORA, Google SRE postmortem, NIST SP 800-55 + rubriques) avec URLs et synthèse actionnable. | Traçabilité recherche. |
| `docs/rsi-findings/rsi15-meta-methode-rsi-2027-01-02.md` | Ce méta-audit (OBSERVE/ANALYZE/FIX/VERIFY). | Constat + décision. |

### 3.2 Règles proposées pour fusion dans `docs/rsi-rules.md` (par COORD1 — NON appliquées ici)

> **Fusion COORD1 uniquement** (rsi-rules.md verrouillé par agent RSI-PERF parallèle). Formulation prête à copier :

- **RSI-Q1 (barème obligatoire)** : tout audit RSI publie un score calculé via la grille 6 dimensions (`docs/rsi-rubrique-qualite-2027-01-02.md` §2). Interdit de publier un score sans grille remplie ni d'inventer des sous-scores non rattachés. Bandes §1.
- **RSI-Q2 (éléments obligatoires finding)** : tout finding contient contexte, méthode+base SHA, constats avec preuve excerpt, scénario d'usage utilisateur par P0/P1, impact (chiffré si possible), limites explicites, plan de re-vérification (comment prouver le fix, qui vérifie), ETA/E7, verdict grille 6D (template §3).
- **RSI-Q3 (runtime obligatoire dès stack disponible)** : audit qualité livrable = rendu navigateur + console/réseau + Lighthouse (CWV/Perf/BP/SEO/A11y) surfaces publiques + smoke k6 p95 flux critiques. Si stack non monté : mode « statique seulement » déclaré en LIMITATION BLOQUANTE + plan runtime précis ; interdit de conclure « zéro erreur runtime » (rubrique §4).
- **RSI-Q4 (re-vérification indépendante de tout FIX)** : aucun FIX clos sans re-vérification par agent/audit indépendant du producteur. Preuve de clôture = SHA + commande + résultat. Statuts `OUVERT → CORRIGÉ (à re-vérifier) → VÉRIFIÉ (preuve)`. CI ≠ validation fonctionnelle (rubrique §6).
- **RSI-Q5 (byte-check encodage avant verdict)** : tout constat mojibake/UTF-8/BOM exige preuve byte-level (U+FFFD/hex/octets) sur la base SHA vérifiée. Interdit de conclure sur rendu console cp1252/terminal. Verdict sans byte-check = D3 invalide (rubrique §5).
- **RSI-Q6 (veille R19 continue, minimum opérationnel)** : chaque audit cite ≥3 sources R19 pertinentes (dont ≥1 canonique du domaine : perf→web.dev/MDN, sécu→OWASP/NIST, a11y→WCAG/NNg, livraison→DORA/SRE). Sources datées + URL. Aucun verdict de domaine sans ancrage. La recherche précède le verdict (pas après coup).

### 3.3 Alignement avec l'existant (non contradictoire)
- Complète R19 (recherche), R18 (100%), R23 (vérification), R20 (couches), RSI-TO (§11.15). N'introduit aucune nouvelle obligation d'écriture hors périmètre ; la fusion rsi-rules est explicitement différée à COORD1.

---

## 4. VERIFY (comment appliquer / qui vérifie)

| Règle | Application dès le prochain audit | Vérificateur | Critère de succès (binaire) |
|---|---|---|---|
| RSI-Q1 | L'auditeur remplit la grille 6D et calcule le score (formule §2). | COORD1 à la consolidation (recalcul spot-check). | Grille présente + score = somme pondérée. |
| RSI-Q2 | Le finding suit le template §3 (scénario par P0/P1, plan de re-vérif, SHA). | COORD1 / auditeur indépendant. | Sections obligatoires présentes ; chaque P0/P1 a un scénario. |
| RSI-Q3 | Déclarer « statique seulement » + plan runtime si stack absent ; sinon joindre Lighthouse/k6/captures. | Agent QA/runtime (quand stack dispo) ; COORD1 vérifie la présence de la limitation. | Limitation bloquante déclarée OU preuves runtime jointes. |
| RSI-Q4 | Tout P0 « corrigé » passe en `CORRIGÉ (à re-vérifier)` puis `VÉRIFIÉ (preuve)` par un autre agent. | Agent indépendant du fix (≠ producteur). | Entrée de preuve (SHA+commande) dans le finding de re-vérif. |
| RSI-Q5 | Avant tout verdict encodage : commande byte-check consignée. | Relecteur COORD1 (contrôle de la preuve). | Excerpt byte-check présent dans le constat. |
| RSI-Q6 | ≥3 sources R19 dont ≥1 canonique domaine, avant verdict. | COORD1 (comptage + pertinence). | Section Sources avec URLs datées. |

**Re-validation de cette méta-audit** : COORD1 relit les 3 livrables, vérifie la grille rétroactive (recalcul F1/RSI13/GAP-2), puis fusionne Q1-Q6 dans `docs/rsi-rules.md` en commit séparé (consolidation). Re-vérification indépendante = COORD1 (producteur ≠ ce rapport : auteur `iceman-free`).

**Test de non-régression méthode** : au prochain audit (ex. RSI-PERF ou suivant), contrôler la présence des 6 sections + grille + scénario P0/P1 + limitation runtime. Si absent → audit non recevable (bande CRITIQUE sur D1/D4/D5).

---

## 5. ETA / E7

- **ETA_decl = [45, 80] min** (type : audit lecture-seule large / docs gouvernance, incertitude moyenne ; base matrice `docs/eta-matrice-calibration.md` Tableaux 1-2 — audit multi-docs + rédaction 3 livrables + recherche R19). 
- **Réel** : ~55-70 min (estimation d'exécution agent ; fenêtre de session). 
- **Écart** : ~0 % à -12 % vs borne probable (dans la fourchette) — cohérent avec le pattern P-AUDIT (sous-consommation légère quand périmètre borné aux docs).

---

## 6. Limites

- **Statique seulement** : aucun stack monté, aucune exécution Lighthouse/k6, aucune capture. (Cette limite est déclarée conformément à la règle RSI-Q3 proposée.)
- **`rsi-loop.ts --once` non exécuté** : pour éviter un append concurrent sur `docs/rsi-history.md` (périmètre interdit) ; le script a été lu et son comportement analysé (il aurait aussi modifié `rsi-rules.md`/`rsi-pending-approvals.md` via dédup/append — conflit avec agent RSI-PERF). Décision : skip, documenté.
- **Re-notation rétroactive** basée sur lecture des findings, pas sur re-exécution des audits ; les scores grille sont des réévaluations de méthode, pas des re-audits du code.
- **`rsi-rules.md` non modifié** (contrainte explicite) : règles Q1-Q6 en attente de fusion COORD1.
- **Worktree sale** (nombreux fichiers M/D/?? non liés) : aucune action dessus.

## 7. Verdict (grille 6 dimensions — auto-appliquée)

| Dimension | Note | Justification |
|---|---:|---|
| D1 Couverture | 85 | 11 faits observés couvrant les 8 points demandés + moteur rsi-loop + historique ; périmètre méthode (pas code). Hors-périmètre : re-audit code/runtime. |
| D2 Profondeur analytique | 85 | Cause racine systémique identifiée (accumulation réactive sans spécification a priori) + tableau écart→cause→risque. |
| D3 Preuves | 80 | Références fichiers/docs/sections/lignes historiques ; lecture script confirmée ; pas de re-mesure chiffrée automatisée (loop non exécuté). |
| D4 Impact utilisateur | 80 | 4 scénarios d'usage méthode→produit (S-M1..S-M4) + impact sur opérateur/admin/agent. |
| D5 Vérifiabilité | 85 | Plan de re-vérif par règle (qui vérifie + critère binaire) + test de non-régression méthode. |
| D6 Actionnabilité | 90 | 2 docs structurants + 6 règles prêtes à copier + fusion COORD1 explicitement bornée. |

**Score = 0.20*85 + 0.15*85 + 0.20*80 + 0.15*80 + 0.15*85 + 0.15*90 = 17 + 12.75 + 16 + 12 + 12.75 + 13.5 = 84.0 → 84/100 (BON).**  
Bande : **BON** (décision fiable). Non EXCELLENT car : statique seulement, rsi-loop non exécuté, re-notation rétroactive sans re-exécution, fusion rsi-rules différée.