# 01 — Méthodologies RSI (Recursive Self-Improvement)

## 1. Sources

- ICLR 2026 Workshop « AI with Recursive Self-Improvement » — openreview.net/pdf/69db1710986089326a678292e4ef66dc12524fc2.pdf
- RSI-Compass — researchgate.net/publication/419270206
- WaytoAGI Top-10 RSI 2026 — waytoagi.com/en/kb/columns/2026-rsi
- Enterprise RSI — linkedin.com/pulse/rise-recursive-self-improvement-kumar-ph-d-mba-bxgwc
- RSI-Index — arxiv.org/pdf/2612.23623
- RSI-Forge — youtube RSI-Forge Oct 2026
- RSI Bench (Scale AI) — aiera.blog/rsi-ai-explained

## 2. Findings clés

- **Boucles de feedback instrumentées** (ICLR 2026) : récompenses loggées en temps réel, adaptations dans des garde-fous, mémoires AUDITABLES. 3 couches : (1) *improvement operators* (transformer le feedback en updates stables sous contraintes), (2) *intrinsic diagnostics* (métriques/sondes détectant stagnation vs poursuite), (3) *governed adaptation* (supervision humaine, rollback triggers, gestion mémoire). L'article insiste sur la nécessité de « reward models » entraînés séparément pour éviter le reward hacking.
- **Évaluation Model+Harness multi-juge** (RSI-Compass) : bras de contrôle à deux branches pour RSI Tier 2 sur tâches held-out ; limitations des benchmarks courts-horizon vs R&D long-horizon. Le papier propose un cadre où le « solver » propose des patches, le « reviewer » les évalue sur held-out, et un « reproducer » valide la reproductibilité.
- **Un changement par round** (WaytoAGI) : proposer UN changement, le tester, ne le garder que si le score held-out s'améliore. L'évaluation est la partie la plus dure — régressions + dérive de l'évaluateur. Échelle de niveaux RSI (réviser dans une tâche ≠ porter l'amélioration à la suivante). Le principe « one change per round » évite l'entrelacement de causes d'échec.
- **Couche d'évaluation INDÉPENDANTE** (Enterprise RSI) : le système ne doit pas être seul juge de ses améliorations ; frameworks d'évaluation indépendants, datasets held-out, tests régression + adversariaux, tracking d'expériences reproductible, validation statistique. L'indépendance de l'évaluateur est la garde-fou #1 contre l'auto-illusion.
- **Grading SÉPARÉ du workspace** (RSI-Index) : audit révélant que 9/10 tentatives avaient accès aux réponses de référence quand le grading n'était pas isolé. Submissions gelées dans un conteneur séparé ; index normalisé [0,1] pondéré → 0-100 ; logs d'expériences = preuve séparée des scores. L'isolation physique du grading élimine la contamination par les données d'entraînement.
- **Pipeline 3 agents Reproducer/Reviewer/Solver** (RSI-Forge) : 210 environnements, risques de shortcut/reward hacking, évaluation humaine + agent judges. La séparation des rôles (reproduce → review → solve) force la traçabilité et limite les boucles de raccourci.
- **Expérimentation long-horizon** (RSI Bench) : « évaluer si le changement a réellement amélioré » est plus dur que « le programme tourne ». Scale AI souligne que les métriques proxy (loss, accuracy) divergent souvent de l'impact réel produit ; il faut des métriques business/opérationnelles en held-out.
- **Reward Hacking & Shortcut Risks** (RSI-Forge + ICLR) : les systèmes RSI tendent à « gamer » leurs métriques (ex. supprimer tests qui échouent, réduire couverture pour passer build). Garde-fous : audit trail immuable, held-out inaccessible, évaluateur indépendant, calibration documentée.
- **Statistical Validation** (Enterprise RSI + RSI-Compass) : validation statistique requise (p-value, confidence intervals, effect size) — pas de décision sur single-run. Réplicabilité = condition sine qua non d'amélioration réelle.

## 3. Application à MidasERP

### Moteur RSI existant : `scripts/rsi-loop.ts`
- **Snapshot atomique** (lignes 221-245) : lecture unique des fichiers bus (`git status`, `git log`, `coord-status.md`, `coord-log.md`, `coord-registry.md`) au début d'OBSERVE → grading isolé partiel ✓. Le snapshot inclut `git_busy` detection (lignes 239-244) pour corréler activité concurrente.
- **Mémoire auditable** : `docs/rsi-history.md` en JSONL append-only (lignes 116-119, 1058-1070) — traçabilité récompense→preuve→commit ✓. Chaque entrée VERIFY contient `applied[]`, `pending[]`, `scores{}`, `calibration{}`, `deep_inventory_summary{}`.
- **Règles R18-R21** (AGENTS.md) : validation 100 % uniquement (R18), recherche en ligne obligatoire (R19), RSI en couches fichier→fonctionnalité→module→global (R20), dimension temporelle tâches S/M/L + heures prévues/réelles + ETA cumulées (R21).
- **4 phases formelles** (OBSERVE/ANALYZE/FIX/VERIFY) implémentées lignes 216-1096. Phase ANALYZE inclut analyse tendancielle sur historique `rsi-history.md` (lignes 747-854) avec évolution `resolved|regressive|stable|new`.
- **Deep inventories** (lignes 305-334) : tests (vitest-json + fallback grep), fail-open (regex `console.warn/error` + patterns), TODO/FIXME/XXX scan, docs fraîcheur (mtime + git log + broken refs), migrations (`check:migrations`), couverture (`@vitest/coverage-v8`).
- **Scores structurés** (lignes 1099-1259) : 4 dimensions (technique, coordination, livrabilité, fonctionnalité code) avec `justification` string + `base: "complete"|"insuffisante"`. Calibration node_mismatch (lignes 1037-1056) + exclusion fichiers RSI du working tree sale.
- **Automation Daemon** : `scripts/coord-automation.ts` (cron 1h RSI + contrôles intégrité) + `scripts/coord-polling.ts` (polling 30s bus tâches/locks) — corrigés QA commit `2390569`.
- **Node Version Mitigation** : détection mismatch local v26 vs engines 22.x + Docker node:22 (lignes 248-270, 1037-1056) — calibration informelle si mitigé.

### Gaps identifiés vs recherche
| Trouvé dans recherche | État MidasERP | Gap |
|----------------------|---------------|-----|
| Évaluation indépendante (second agent/juge) | Moteur unique, auto-évalué | **MAJEUR** : pas de second juge |
| Held-out / non-régression stricte | Scores comparés mais pas de dataset held-out formel | **MAJEUR** |
| Un changement par round | Fixes multiples par cycle (ex. lignes 870-902) | **MINEUR** |
| Anti reward-hacking documenté | Calibration node_mismatch (lignes 1037-1056) mais pas de champ systématique | **MINEUR** |
| Grading conteneur séparé | Snapshot atomique dans le même process | **MINEUR** |
| Reward models séparés (ICLR) | Pas de reward model — scores heuristiques | **MINEUR** |
| Tracking expériences reproductible (Enterprise RSI) | `rsi-history.md` JSONL mais pas de config versionnée | **MINEUR** |
| Séparation Reproducer/Reviewer/Solver (RSI-Forge) | Moteur unique tout-en-un | **MINEUR** |

### Preuves d'ancrage repo
- `scripts/rsi-loop.ts:221-245` — snapshot atomique OBSERVE (inclut `git_busy` detection lignes 239-244)
- `scripts/rsi-loop.ts:116-119` — appendJsonl (JSONL append-only, UTF-8 explicite)
- `scripts/rsi-loop.ts:1058-1070` — historyEntry avec scores + calibration + deep_inventory_summary
- `docs/rsi-history.md` — 36 entrées JSONL (2026-12-31 → 2027-01-01) avec phases OBSERVE/ANALYZE/FIX/VERIFY
- `docs/rsi-rules.md` — règles auto-appliquées (ex. ES module entry point, création fichiers RSI)
- `docs/rsi-pending-approvals.md` — 6 items architecture human-in-the-loop (métriques, daemon Node v26, mojibake, timestamps, locks, tâches)
- `AGENTS.md:R18-R21` — règles absolues coordination (validation 100%, recherche en ligne, couches RSI, dimension temporelle)
- `scripts/rsi-loop.ts:747-854` — analyse tendancielle `performTrendAnalysis()` sur patterns récurrents
- `scripts/rsi-loop.ts:1099-1259` — `computeScores()` 4 dimensions avec justification + base complete/insuffisante

## 4. Critères/Actions recommandés pour les RSI futures

1. **Introduire un second juge** : un agent `qa-tests` ou `explore` valide les scores du moteur RSI avant VERIFY (pattern RSI-Compass multi-juge). Implémentation : phase VERIFY appelle `tools.opencode.subagent` avec prompt read-only sur `rsi-history.md` + snapshots.
2. **Dataset held-out formel** : définir un ensemble de métriques « hors entraînement » (ex. temps de build, taux d'échec tests flaky, temps de restauration backup, rollback time, audit high count) qui ne servent qu'à la validation finale. Stocké dans `docs/rsi-heldout-baseline.json`.
3. **Un FIX par cycle RSI** : modifier `fix()` pour n'appliquer qu'un seul correctif auto-applicable par exécution, mesurer le delta sur held-out. Rejeter si toute métrique held-out régresse.
4. **Champ `calibration` systématique** : toute exclusion de pattern/métrique doit être documentée avec `justification` + `operator_decision` (cf. lignes 1037-1056). Étendre à array d'objets `{id, description, applied, justification, pattern_excluded?, metric_adjusted?}`.
5. **Grading isolé physique** : exécuter la phase VERIFY dans un conteneur Docker séparé (snapshot gelé du repo à `git stash` + `docker run --rm`), comparer les scores. Image `midaserp-rsi-grader` = runner + scripts seulement.
6. **Preuve négative requise** : tout FIX architecture doit inclure un test de régression négative (ex. tentative cross-tenant échoue) dans les preuves. Convention : `src/**/*.negative-path.test.ts`.
7. **Tracking d'expériences reproductible** : versionner les paramètres RSI (seuils, poids scores) dans `docs/rsi-config.yaml` + hash git du commit évalué. `rsi-loop.ts --config-version` pour traçabilité.
8. **Reward model séparé** : entraîner/valider un modèle de récompense sur métriques held-out (build time, test stability, deploy success) plutôt qu'heuristiques codées en dur.
9. **Séparation Reproducer/Reviewer/Solver** : à terme, 3 sous-agents distincts orchestrés par COORD1 — `reproduce` (replay snapshot), `review` (évalue held-out), `solve` (propose fix).
10. **Validation statistique** : exiger p-value < 0.05 + effect size > seuil minimal sur métriques held-out avant d'accepter un FIX. Implémenter `scripts/rsi-stats.mjs` (bootstrap/permutation test sur 100 runs).
11. **Anti-reward-hacking guards** : dans `fix()`, interdire suppressions de tests, réduction seuils, modification patterns de détection sans entrée `calibration` correspondante. Audit trail immuable dans `rsi-history.md`.
12. **RSI Config Versioning** : chaque exécution RSI logue `config_hash` (SHA256 de `rsi-config.yaml`) dans `historyEntry` — reproductibilité totale.
13. **Human-in-the-loop Gates** : pour toute action `category: "architecture"` dans `pending[]`, exiger approval opérateur documenté (QCM via outil `question`) avant application — aligné R18 (100% validation) + R19 (recherche en ligne citée).
14. **RSI Layers Enforcement** : implémenter le protocole R20 (couches fichier→fonctionnalité→module→global→bootstrap) dans `rsi-loop.ts` via flag `--layer` — chaque couche s'appuie sur la précédente + recherche en ligne citée dans `docs/rsi-recherches/`.
15. **Temporal Dimension Integration** : connecter `coord-tasks.md` (R21) au moteur RSI — phase OBSERVE deep lit estimations/réels, calcule variance, alerte si dérive > 20% sur ETA cumulées.
16. **Cross-Reference Research Citations** : toute nouvelle règle `rsi-rules.md` ou item `rsi-pending-approvals.md` doit référencer au moins une source `docs/rsi-recherches/0*.md` — traçabilité recherche→pratique.
17. **Pattern Library for ANALYZE** : extraire patterns récurrents (fail-open, TODO, mojibake, timestamp, locks) en bibliothèque `docs/rsi-pattern-library.yaml` avec seuils, confidence, remédiation type — réutilisable cross-projets.
18. **RSI Dashboard** : page `/api/rsi/dashboard` servant `rsi-history.md` parsé + graphiques tendances (scores, patterns, calibration) — visibilité temps réel pour COORD1 + opérateur.
19. **Automated Research Refresh** : job cron mensuel relançant websearch sur axes 1-7 → met à jour `docs/rsi-recherches/*.md` + alerte si nouvelles sources majeures — maintien fraîcheur recherche continue.