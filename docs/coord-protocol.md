# Protocole de coordination — synthèse opérationnelle

Dernière mise à jour : 2026-12-30T19:19:15+01:00 — création (COORD1, checkpoint RSI systématique).

Ce document est la **synthèse opérationnelle** du protocole de coordination (cycle de vie des tâches, verrous, writers concurrents, slots, escalade, checkpoints). Ce n'est **ni** le bootstrap **ni** un doublon : en cas de divergence, les sources de vérité ci-dessous font foi.

## 1. Sources de vérité

| Document                        | Rôle                                                  |
| ------------------------------- | ----------------------------------------------------- |
| `docs/coord-bootstrap.md`       | Bootstrap (connexion, heartbeat, registry, DHCP-like) |
| `docs/master-directives.md`     | Directives maître (garde-fous, GO, arbitrages COORD1) |
| `docs/coord-tasks.md`           | File de tâches (statuts A_FAIRE → FAIT)               |
| `docs/coord-status.md`          | État courant / checkpoint RSI                         |
| `docs/conflits.md`              | Questions, arbitrages, remontées au parent            |
| `docs/coord-log.md`             | Journal des événements (CONNECT, ACK, TASK, REPORT)   |
| `docs/coord-registry.md`        | Registre des coordinateurs                            |
| `docs/handoff-coordinateurs.md` | Passage de relais                                     |

Toute évolution de procédure se propage dans ces fichiers (bus RSI), jamais en mémoire volatile.

## 2. Cycle de vie d'une tâche

1. `A_FAIRE` — tâche disponible dans `coord-tasks.md`, non lockée.
2. **Création du lock** avant toute édition : `docs/lock-<slug>.md` contenant owner (id coord), périmètre fichiers, horodatage (`new Date().toISOString()` — UTC strict, jamais `+01:00` ni naïf), `statut=locké`.
3. `EN_COURS` — exécution.
4. **QA obligatoire avant tout commit code** : `npm.cmd lint` + `npm.cmd test` + `npx.cmd tsc --noEmit` + `npm.cmd build`. QA échoue → pas de commit, rollback du patch, documentation.
5. `FAIT` — avec preuve : hash de commit (et QA verte) consignée dans la file et/ou le rapport.
6. **Libération du lock obligatoire** (règle) : un lock encore actif sur une tâche `FAIT` constitue une **dette** — à clôturer par COORD1 (marquer `statut=libéré` ou supprimer `docs/lock-<slug>.md`).
7. Statuts alternatifs : `BLOQUE` (remonté dans le rapport — section « Questions pour COORD1 » — sans bloquer le reste de la vague) et `ANNULE` (tâche abandonnée/doublon, lock levé).

## 3. Règle des verrous

- **Le fichier lock fait foi** sur owner et statut en cas de désaccord avec `coord-tasks.md`.
- **Un seul lock par périmètre** (fichiers cibles) ; doublons constatés = arbitrage COORD1 (le plus ancien ou le GO explicite l'emporte, l'autre est levé avec note).
- **Réaccorder un lock avant toute édition** si le lock est absent ou libéré (cas T-023 : lock révoqué → réaccorder `docs/lock-t023-*.md` AVANT d'éditer `src/lib/jeton-api-publique.ts`, sinon statut révoqué).
- Re-scan `docs/lock-*.md` (statut inclus) avant chaque prise de tâche — l'inventaire évolue en continu.
- Ne jamais toucher un fichier locké par un autre (1 fichier = 1 agent, jamais 2 sur le même fichier).

## 4. Règle des writers concurrents

- **Append-only** pour `docs/coord-log.md` et `docs/conflits.md` : on ajoute des lignes, on ne réécrit ni ne tronque jamais le fichier (via `scripts/coord-io.ts` / withLock quand disponible). Une ligne perdue se ré-ajoute.
- **Incident constaté** : réécriture depuis un instantané périmé (perte de lignes concurrentes). En cas de perte avérée : **restauration depuis l'historique git** — `git log -S "<texte>"` pour retrouver le commit, puis `git show <hash>:<fichier>` pour récupérer la version complète. **Jamais de reconstruction à vide** (réécriture de mémoire à partir d'une copie partiellement lue).
- Horodatages en ISO8601 UTC strict partout (log, registry, lock, heartbeat).

## 5. RAM gate et slots

Mesure avant chaque vague (`wmic OS get FreePhysicalMemory /Value`) :

| RAM libre                | Slots (`slots_cible`)                                        |
| ------------------------ | ------------------------------------------------------------ |
| > 2 500 000 kB           | 10                                                           |
| 1 300 000 – 2 500 000 kB | 6                                                            |
| < 1 300 000 kB           | 1 + `ollama stop qwen2.5-coder:14b-instruct-q3_K_M` + alerte |

- `agents_actifs = min(slots_RAM, tâches_A_FAIRE_libres)` — jamais de vague au-delà des A_FAIRE (sinon repli lecture seule sur périmètre non locké, sans nouvel ID CONNECT).
- **Modèle sous-agents obligatoire : `opencode-go/mimo-v2.6-flash`** ; Ollama local (`qwen2.5-coder:14b-instruct-q3_K_M`) = **fallback unique** si mimo indisponible.
- Max 10 parallèles, 1 fichier/agent, maintenir `slots_cible` actifs en continu (recompléter à chaque background-result).

## 6. Escalade

- **Enfant (COORD2..N) → COORD1** : section « Questions pour COORD1 » du rapport `docs/coordN-report.md` ou ligne dans `docs/conflits.md` (avec contexte factuel, options, recommandation, impact). Puis continuer la tâche sûre — pas de blocage global.
- **COORD1 → parent** : section « Remontée au parent » de `docs/conflits.md` (bus interne).
- **Arbitrage utilisateur = COORD1 seul**, **1 seule question QCM à la fois**. Les enfants n'ont aucun canal utilisateur et n'utilisent jamais l'outil `question`.
- **Sans réponse** : défaut sûr appliqué (lecture seule, aucun code sans GO explicite) et on **continue sans bloquer**.

## 7. Checkpoint RSI

**Après chaque vague** (RSI systématique) :

1. Analyser les résultats (QA, commits, locks, rapports, ACK).
2. Identifier les irritants (doublons, mojibakes, locks orphelins, ACK manquants, formats incohérents).
3. Proposer les corrections via le bus (`master-directives.md`, `handoff-coordinateurs.md`, `coord-tasks.md`).
4. Documenter : faits, preuves, commit, risques, prochaine action, Questions pour COORD1.
   → Consigner l'analyse dans `docs/coord-status.md` et `docs/coord-protocol.md` si la procédure change.

**Avant chaque vague** :

1. RAM gate (section 5) + choix de `slots_cible`.
2. Re-scan des locks (`docs/lock-*.md`, statut inclus).
3. `git status --short` (état réel du repo vs instantané).
4. Lecture de `coord-protocol.md` + `coord-status.md` (RSI systématique), comparaison état réel vs specs, signalement des dérives.

## 8. Incidents connus à surveiller

- **Locks purgés à tort** : `scripts/clean-locks.ts` doit **exempter** les statuts `EN_COURS` et `BLOQUE` (ne libérer un lock que si la tâche n'est PAS `EN_COURS` dans `coord-tasks.md`) — cf. incident lock-t026 / lock-t024 révoqué abusivement. Toute révocation d'un lock listé actif exige l'accord écrit de COORD1.
- **Dérive d'horloge heartbeats** : horodatages en UTC strict (`toISOString()`), `scripts/coord-status.ts` refuse les lignes non UTC ; deadlines à comparer avec `Get-Date -Format o`.
- **Double convention de noms** `coord-*` / `phase1-*` (log, registry, heartbeat) : référencer les deux alias possibles, ne pas créer de troisième convention.
- **Windows** : `npm.cmd` / `npx.cmd` uniquement (jamais `npm.ps1`/`npx.ps1` — ExecutionPolicy), PATH Node/Git préfixé ; pas de relance en boucle d'une commande cassée.
- **Git** : jamais sur `main`, **jamais de force push**, **git séquentiel** — un seul commit à la fois, séquencé par COORD1.
- Pas de code métier sans GO COORD1 (matrice `docs/business-go-matrix.md`) ; audits lecture seule toujours autorisés.
