# Handoff coordinateurs (Phase 1) — 2026-12-29 (protocole anti-incident propagé ; règle communication COORD1-enfants ajoutée ; interdiction question utilisateur renforcée)

> Vague 1 close en partie (T-022..T-027, T-029..T-034 : FAIT ou EN_COURS avec locks actifs). Vague 2 = STABILISATION COORDINATION (COORD1) : ACK COORD1 émis dans coord-log.md, coord-registry.md fusionné depuis phase1-coord-registry.md, coord-tasks.md resynchronisé, locks orphelins T-025/026/027 en réaffectation.

> **Vague 2 close, QA verte 446 tests, 4 commits, file ouverte T-045→T-048 (toutes A_FAIRE, locks à prendre), ACK COORD1 posés pour 9 coords dans coord-log.md.** (renumérotation : IDs demandés T-035→T-038 déjà pris → T-045, T-046a/b, T-047, T-048a.. ; push non effectué)

## Objectif

- Auditer en lecture seule les routes API restantes (RBAC/validation/idempotence/exposition), consolider en docs `constats-securite-routes-XX-2026-12-28.md`, commits atomiques + push sur `audit/phase1-2026-12-28`.
- Aucun changement code métier sans GO explicite. Aucun push sur `main`.

## État rapide

- Branche: `audit/phase1-2026-12-28` (poussée sur origin).
- QA/checks déjà verts (lint/tests/typecheck/build, check:env/migrations/api).
- Bruit local à ne pas commiter: `FIX_REPORT.md`, `next-env.d.ts`, `null`, `stderr.txt`, `stdout.txt`, `tsconfig.tsbuildinfo`, `scripts/*.diff`.

## État rapide — Vague 1 close, Vague 2 GO (2026-12-30T21:20:00Z)

- **Vague 1 CLOSE** : 7 audits livrés (6 P1 confirmés + 5 réserves), 1 bloqué (r3x9 T-046b). RSI post-vague 1 déposé par COORD2-RSI (`coord-20261230-205000-rsi1`). ACK COORD1 émis.
- **Arbitrages COORD1 publiés** dans `master-directives.md` (section ARBITRAGES POST VAGUE 1) : 7 points (r3x9 T-046b, e9ad T-048d, T-030 commit+tests, brevo central-only, POST v1 étendre, m3d7 relancer, BREVO_QUOTA_CLE_INTERNE central-only).
- **Daemons coordination ACTIFS** : `coord-polling-daemon` (1 min) + `coord-automation-daemon` (5 min) créés dans TUI (shell, approval "Allow once").
- **GO VAGUE 2 AUTORISÉ** : slots_cible=10 (RAM 8,33 Go). Tâches prêtes : T-041, T-045, T-046a, T-047, T-048a, T-048b (audit), T-048c, T-048e, T-048f, T-048g, T-048h.
- **Prérequis Vague 2** : T-030 committé + tests `8fa390f`, T-041 QA verte.
- **Prochaine action COORD1** : surveiller T-030 commit, lancer Vague 2.

## Répartition (éviter collisions)

- **COORD1 (actif)**: consolide/commit les docs lots et poursuit audits routes non lockées; a produit lots jusqu'à 35 (voir git log / docs).
- **COORD2 (à lancer/reprendre)**: doit lancer des vagues de **10 agents** sur routes non lockées uniquement, 1 fichier/agent, puis consolider+commit+push.
- Règle: ne jamais travailler sur le même fichier en même temps. Git: un seul commit/push à la fois (séquentiel).

## Locks actifs (ne pas toucher) — inventaire réel du disque (scan `2026-12-30T18:19:32+01:00`, rafraîchi par arbitrage COORD1)

Les 4 locks de lot précédemment listés (`lock-lot22-communaute-auth-contributions`, `lock-lot23-configuration-initiale-connecteurs`, `lock-lot25-finance-budget-cotisations-echeances-financements-paiements`, `lock-lot30-prospection-support-webhooks-vitrine-recherche`) **n'existent plus sur le disque** : `glob docs/lock-*.md` ne renvoie **aucun fichier `lock-lot*.md`** (locks fantômes, références retirées). L'inventaire ci-dessous est celui des `docs/lock-*.md` réellement en statut `locké` au scan (**10 fichiers examinés, 7 verrouillés**, 3 en `libéré`) :

| Fichier lock                               | Owner / id                                                  | Périmètre                                                                                                                                                                                |
| ------------------------------------------ | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/lock-t025-migration-doublon-0022.md` | `COORD1-vague2` (arbitré ; ex `coord-20261230-160427-ff3b`) | T-025 — `drizzle/0022_*.sql` + `drizzle/meta/_journal.json` (doublon migration 0022→0033 ; en attente GO COORD1)                                                                         |
| `docs/lock-audit-c411-pages-gardes.md`     | `coord-20261230-160431-c411`                                | audit lecture seule des gardes d'authentification — `src/app/**/page.tsx` (excl. contacts, documents, prospection, support, webhooks, vitrine, finance/lot25, `src/lib/auth.ts`, panier) |
| `docs/lock-t038.md`                        | `coord-20261230-153132-hdz4`                                | T-038 — `src/app/api/store/panier/commander/route.ts` (audit P1 lecture seule)                                                                                                           |
| `docs/lock-t039.md`                        | `coord-20261230-153132-hdz4`                                | T-039 — `src/app/api/questionnaires/[id]/questions/[qid]/route.ts` (audit P1 lecture seule)                                                                                              |
| `docs/lock-t040.md`                        | `coord-20261230-153132-hdz4`                                | T-040 — `src/app/api/modules/[id]/executer/route.ts` (audit P1 lecture seule)                                                                                                            |
| `docs/lock-t043.md`                        | `coord-20261230-153132-hdz4`                                | T-043 — `src/lib/universign.ts` (audit P1 lecture seule)                                                                                                                                 |
| `docs/lock-t044.md`                        | `coord-20261230-153132-hdz4`                                | T-044 — `src/lib/translations.ts` (audit P1 lecture seule)                                                                                                                               |

- **Autres `docs/lock-*.md` présents au scan 2026-12-30T18:19:32+01:00, statut `libéré`** : `lock-audit-23vr-promouvoir-moderateur.md`, `lock-audit-3ouu-billets-route.md`, `lock-audit-3ouu-lieux-route.md` (les anciens `lock-t010`…`lock-t037`, `lock-t024`, `lock-t035`, `lock-audit-4b17-*`, `lock-audit-efje-*`, `lock-audit-v0hf-*` ont été retirés du disque par le nettoyage de 18:14-18:18 ; historique conservé dans les rapports `docs/coord*-report.md`).

- **Zones lot couvertes malgré l'absence de fichier lock** : les périmètres **lot22** (communauté/auth/contributions), **lot23** (configuration initiale / connecteurs), **lot25** (finance : budget, cotisations, échéances, financements, paiements) et **lot30** (prospection, support, webhooks, vitrine, recherche) **restent interdits** et couverts par les règles de périmètre (exclusions listées dans les locks et dans `docs/conflits.md`) : aucun agent n'y touche, lock présent ou non.
- **Attention, disque en mouvement** : plusieurs locks ont changé de statut pendant la stabilisation (ex. `lock-t025-migration-doublon-0022` libéré par COORD1 à 18:09:30, `lock-audit-3ouu-billets-route` libéré à 18:10) et de nouveaux fichiers `docs/lock-t0xx.md` en `statut=disponible` (t035→t044) sont apparus. **Re-scanner `docs/lock-*.md` (statut ≠ libéré) avant chaque action**, ne jamais se fier à cette table seule.

## GO vague 2 — rappel (arbitrage COORD1, 2026-12-30)

- **6 tâches GO (arbitrage réaliste, aucun `FAIT` rétrogradé)** : **T-025** → `EN_COURS`, owner `COORD1-vague2` (blocage GO migration 0033 conservé, lock `lock-t025-migration-doublon-0022.md` réattribué) ; **T-026** `FAIT` (`5c5e90d`) ; **T-027** `FAIT` (`533e473`) ; **T-031** `FAIT` (`5c5e90d`) ; **T-032** `FAIT` (`5c5e90d`) ; **T-033** `FAIT` (`5c5e90d`).
- **Dérivées confirmées** : T-035 (ex-`T-031-bis`) `FAIT` (`9758b89`) ; T-036 `FAIT` (`1b70898`) ; T-037 `FAIT` (`ded276e`) ; T-029 `FAIT` (`6cba7bb`, lock libéré).
- **3 tâches à ne pas toucher (hors arbitrage)** : **T-023**, **T-024**, **T-030**.
- **Ordre recommandé** : T-025 (dès GO COORD1) → fixes P1 T-041/T-042 → audits P1 T-038/T-039/T-040/T-043/T-044 → RSI + contrôle des verrous orphelins.
- Détail : `docs/coord-tasks.md` (section « Arbitrage COORD1 — vague 2 (2026-12-30) ») et `docs/master-directives.md` (section « GO vague 2 — 2026-12-30 »).

## Protocole obligatoire

1. Avant action: `git fetch origin && git status --short && git log --oneline -5`.
2. Lire les locks + cet handoff + `docs/etat-courant.md`.
3. MODÈLE SOUS-AGENTS OBLIGATOIRE : tous les sous-agents lancés (architect, db-api, ui-next, biz-logic, devops-sec, qa-tests, explore, general) DOIVENT utiliser **nvidia/nvidia/nemotron-3-ultra-550b-a55b**. Ollama local = fallback uniquement.
4. Réserver son périmètre en créant `docs/lock-coord2-<famille>.md` (nom, timestamp, fichiers cibles exacts). Supprimer le lock après commit.
5. Lancer vague de 10 sous-agents max en parallèle si RAM > 2 500 000 KB; 6 si 1.3-2.5M; 1 si <1.3M (+ `ollama stop qwen2.5-coder:14b-instruct-q3_K_M`).
6. Consolider résultats en doc lot, commit atomique, push, mettre à jour `docs/etat-courant.md`.
7. En cas de conflit: ne pas forcer; consigner dans `docs/conflits.md` et passer à un autre lot.

## Scheduler 10 slots (obligatoire)

- `slots_cible=10` si RAM > 2_500_000 KB, `6` si 1_300_000-2_500_000, `1` si < 1_300_000 (+ `ollama stop qwen2.5-coder:14b-instruct-q3_K_M`).
- Maintenir `slots_cible` agents actifs en continu; à chaque background-result, relancer immédiatement pour combler.
- Priorité slots: (1) correctifs P1 GO (fichiers distincts) (2) QA si code modifié (3) audits routes non lockées (4) audits P1 ciblés (5) docs/état/synthèse/rapports.
- Git séquentiel ne bloque pas les slots. Aucun tour sans >=1 agent actif.
- COORD1 vérifie rapports coord2..N; si un coord inactif >15 min sans lock actif, réassigner son périmètre.

## Protocole anti-incident (obligatoire)

- **Windows/PowerShell** : utiliser `npm.cmd`/`npx.cmd` (jamais `npm.ps1`/`npx.ps1`), avec PATH Node/Git préfixé ; pas de retry en boucle d'une commande cassée.
- **À chaque retour thread / avant vague** : vérifier timeouts/429/échec outil/sortie invalide/commande bloquée/lock stale/absence de progression/conflit fichier ; classer l'incident (`transitoire`, `environnement`, `format/protocole`, `métier/code`, `coordination`).
- **Si correctif possible** : diagnostiquer -> concevoir correctif minimal sûr -> formuler précisément -> appliquer strictement (1 agent = 1 fichier/module) -> valider (QA complète avant commit code) -> consigner.
- **Échec outil / timeout / mauvais format local `qwen2.5-coder`** : bascule immédiate `@architect` (`nvidia/nvidia/nemotron-3-ultra-550b-a55b`) avec contexte factuel.
- **Remontée parent/enfants** : le coord détecteur met à jour son rapport et remonte à COORD1 ; COORD1 consolide `master-directives` (source de vérité) + handoff/état ; les enfants relisent les directives avant nouvelle vague ; pas de relance avec l'ancienne procédure.

## Communication (strict)

- **INTERDICTION ABSOLUE** : COORD2..N ne posent JAMAIS de question à l'utilisateur. Ils ne savent pas que l'utilisateur existe, n'ont aucun canal vers l'utilisateur, et n'utilisent JAMAIS l'outil `question` (ni tout autre moyen de solliciter l'utilisateur).
- **Interlocuteur unique** : COORD1 est le seul point de contact des coord enfants (COORD2..N).
- **Questions/blocages** : tout besoin d'arbitrage, ambiguïté ou validation est consigné dans `docs/coordN-report.md`, section **"Questions pour COORD1"** (contexte factuel + options + recommandation + impact). Après consignation, le coord enfant continue les tâches sûres/non bloquées sans attendre.
- **Relais COORD1** : COORD1 est le seul à dialoguer avec l'utilisateur (QCM, 1 question à la fois si besoin), tranche, puis relaie une consigne explicite aux enfants.
- **Prompt de lancement obligatoire** : tout prompt de lancement d'un coord enfant doit inclure cette interdiction en tête, de façon explicite et non ambiguë.
- **Défaut sûr** : sans réponse de COORD1, appliquer le défaut sûr documenté et continuer.

## Réassignations COORD1 — 2026-12-30T14:00:00Z

- **T-028→T-034** (7 P1 urgents) injectés dans `coord-tasks.md` : A_FAIRE, owner=libre, locks créés. À prendre par prochains coordinateurs (10 slots max/vague).
- **7 coordinateurs existants** : ACK COORD1 émis, missions validées, statuts → `actif` dans registry.
- **Blocages à résoudre** : T-004 (lock coord3 → libérer), T-005 (lock lot30 → décider), T-007 (GO auth.ts), T-010 (libérer owner orphelin).
- **Prochaines vagues** : 10 agents parallèles sur T-028→T-034 + T-022→T-025 (vague 1), puis chantiers atomiques.
- **Infra coordination** : registry → JSON UTF-8, log rotation, heartbeat cleanup à implémenter (T-026, T-027).

## Règles clés

- Pas de questions bloquantes pendant absence utilisateur.
- Pas d’arrêt sauf demande explicite STOP.
- Aucun code métier sans GO explicite.
- Pas de push sur main. Pas de force push.

## Propositions COORD2 — RSI vague 1 (2026-12-30T16:05:00Z)

1. Doublon de vague : la consigne « 10 agents T-022..T-025 + T-029..T-034 » recouvrait la vague 1 lancée 15:30 (7/10 tâches déjà lockées). Avant toute nouvelle vague, COORD1 doit diffuser l'instantané des locks actifs dans la consigne de lancement (sinon double travail).
2. Synchroniser `docs/coord-tasks.md` avec les locks : T-023 (owner table r9en vs lock coord-t023-agent5) et T-025 (table A_FAIRE/COORD1 vs lock coord-t025-agent7) divergent — la source unique doit refléter l'état réel des locks.
3. Horodatages futurs à corriger (lock-t033 : 15:47:12 écrit à 15:39) : préférer l'heure machine réelle dans tous les fichiers bus.
4. Écritures concurrentes sur `phase1-coord-log.md` (lignes insérées entre deux append) : activer T-026 (nettoyage/rotation) le plus tôt possible.
5. Clarifier `slots_cible=5` (master-directives) vs R3=10 (consigne coordinateur enfant) — une seule valeur faisant foi.
6. Interdire aux agents de working-tree de committer les fichiers docs d'autres coordinateurs (absorption de diffs dans `5c5e90d`/`a437a1e`) : un commit ne doit contenir que le périmètre de son propre agent.

## Propositions COORD2 — RSI systématique (2026-12-30T17:30:00Z)

1. URGENT : 4 locks LOCKÉ orphelins bloquent silencieusement des périmètres — `lock-t024-limiteur-multi-instance` (52 min), `lock-t025-migration-doublon-0022` (35 min), `lock-audit-3ouu-…-taux-tva-id` (68 min), `lock-audit-e9ad-anonymisation-contact` (74 min) : les révoquer via scripts/clean-locks.ts après vérification des heartbeats owners.
2. 43/46 CONNECT sans ACK COORD1 (93 %) : valider par lot ou révoquer, sinon le statut « mission validée » du registry n'a aucun sens.
3. 13 agents vivants > cap 10 : appliquer min(slots RAM, tâches A_FAIRE libres) au lancement des vagues (aujourd'hui 5 A_FAIRE pour 13 agents → replis audit concurrents).
4. Corriger scripts/coord-status.ts : tous les compteurs affichés sont faux (slots 49 vs 13 réels, locks orphelins 44 vs 4, ACK manquants 6 vs 43, QA codé en dur).
5. Source de vérité unique : une seule famille de heartbeats et de log/registry ; linter de bus en CI (pipe, colonnes, fuseau Z, ID, upsert registry) ; versionner les 6 scripts coord-*.ts untracked.
6. Append-only réellement garanti (troncatures déjà documentées) via scripts/coord-io.ts withLock ; entrée obligatoire conflits.md pour chaque COLLISION/CONFLIT/BLOQUE + colonnes Statut/Résolu.

## RSI k3m9 — 2026-12-30T17:19:31Z (nouveaux, hors propositions COORD2 16:05/17:30)

1. **ACK triplement incohérent (NOUVEAU)** : coord-status dit 6 manquants, le log prouve 43/46, le registry déclare « ACK émis » sans ligne ACK (l.8,11,24,25,27,29,36,40,43), 4 ACK vers IDs sans CONNECT (Wdr6, m3r9, l79q, y9ra), 67 lignes EN_ATTENTE_ACK post-ACK (log l.226,235,249,260). Action : ACK par lot (7 émis + relance/révocation des ~42 autres) en une passe log+registry+status.
2. **clean-locks libère des locks vivants (NOUVEAU)** : lock-t024 (k3m9, tâche EN_COURS) libéré 16:06:42 puis repris ; lock-t023 libéré pendant revendication. NE PAS exécuter la révocation « t024/t025 orphelins » (log l.259) sans croisement coord-tasks — appliquer la règle 5 de la section « Règles bus RSI » de master-directives.
3. **T-023 en 3 états contradictoires** : coord-tasks l.37 EN_COURS+lock libéré, l.89 FAIT, lock 2 lignes Statut (l.4 vs l.11) → correction C1 soumise à COORD1.
4. **Registry à normaliser** : doublons m3d7 ×4, g2xx ×2, l79q ×2, lignes `-`, colonnes inversées l.51, fuseaux naïfs → linter « ID unique + 7 colonnes + UTC » avant vague 2.
5. **Saturation vivier auto-invalidée** : « 224/224 » (log l.265) contredit par 60/111 Server Components sans contrôle de rôle dont 30 P1 (log l.271) et 5 audits livrés après saturation. Requalifier le périmètre avant « vague 2 » ; T-035..037 déjà FAIT, T-038+ inexistants (master-directives §ordre de mission point 3 à corriger).

## État RSI vague 2 — 2026-12-30T19:26:38Z

1. **Relais obligatoire** : la section « Règles système — RSI vague 2 » de `docs/master-directives.md` (8 règles : pathspec, champ `horodatage:`, sérialisation `coord-git`/`withLock`, GO conditionnel, verrous/lock le plus ancien, gré E06, T-025 suspendue, vagues A/B) **est applicable dès réception — ACK exigé de tout COORD2..N avant toute vague suivante**.
2. **État QA (preuve)** : baseline du **2026-12-30T19:17–19:19Z** → `lint` 0 · `tsc --noEmit` 0 · `build` 0 (115/115 pages, 2 warnings préexistants) · tests **558/582** (24 échecs = 3 fichiers **untracked** : `brevo/reserver-envoi`, `commandes/[id]/paiement`, `commandes/[id]/rembourser` → **exclus de tout commit**) · `check:env` 0 avec **30 avertissements**. Ratification `409cf62` + `2c2993a` = **CONFIRMÉE**.
3. **Incidents environnement** : `registre-cache.ts` 100 % NUL (restauré 20:16), index git `bad signature`, builds concurrents, fichier parasite `0` (suppression en cours, GO COORD1), `scripts/run-qa.mjs` cassé (typecheck = 2ᵉ build, `spawn('npm')` Windows, `check:env` absent) → **correction en cours sous GO**.
4. **Anomalies bus** : session COORD1 concurrente (clôtures massives ~18:19:20Z), 109 locks (19 actifs), cause racine horodatages = **heure locale suffixée `Z`** (branche `T00:00:00.000Z` infirmée), 114 commits locaux **non poussés**.
5. **File d'attente** : vague A = 8 audits lecture seule **GO accordé** (dont `erreurs/route.ts` livré : **0 P1, 2 P2**) · **vague B = 9 paliers de corrections, EN ATTENTE du GO parent** · audits restants `T-048f` (2 P1 universign) et `T-047` (périmètre verrouillé) en attente d'arbitrage de locks.
6. **Prochaine action COORD1** : consommer D05 (`drizzle/0033`) + E06 (gré pages) + purge locks → commit atomique docs avec pathspec explicite et verrou `coord-git`.

## Questions COORD1 → parent (en attente, 2026-12-30)

- Q-PARENT-01 en attente (migrations T-015/T-025) — défaut sûr : aucune exécution.
- Q-PARENT-02 en attente (périmètre gel A5) — défaut : escalades gelées, hors-escalade autorisé COORD1.

## RSI COORD2 vague 1 — 2026-12-30T20:32:35Z

- ID `coord-20261230-193444-10bb` — ACK COORD1 encore absent.
- 13 sous-agents lancés (cap 10 simultanés respecté) ; 8 audits P1 livrés ; T-046b QA lint+tsc verte, non commité (GO attendu) ; T-048d interrompu sans écriture (lock e9ad) ; T-048h non lancée (lock COORD1-vague3) ; audit `licence/verifier` stoppé (lock T-048a k3m9).
- Nouveaux P1 : `cles-api` ×3, `registre-cache` ×2, Brevo quota ×3, 2 P1 connus `mes-abonnements`/`sav/quota`.
- Irritants : doublon locks T-048e, statut T-048h contradictoire, métriques `coord-status.ts` fausses, horodatages non UTC, ID registry hors regex, format bootstrap 6 vs 7 colonnes.
- 5 questions COORD1 ouvertes (rapport §6). Aucun lock créé, aucun commit.

---

## Handoff COORD2-RSI Vague 1 (2026-12-30T20:35:00Z) — session `coord-20261230-194902-a7f3`

> **APPEND UNIQUEMENT** (fin de fichier, aucune ligne existante modifiée). **Aucun commit** (ACK/GO absent). QA globale 6/6 verte : lint 0 erreur · test 596/596 (77 fichiers) · tsc 0 erreur · build 115/115 pages.

### État par tâche (10 slots exécutés, 0 échec outil, 0 question utilisateur)

| Slot | Agent   | Tâche                          | État                                                                                                                                                         | Suite                                  |
| ---- | ------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| 1    | ui-next | T-046b bannière consentement   | **PRÊT À COMMIT** (WIP conservé, `layout.tsx` +5 lignes, lint/tsc OK, `openreplay.test` 12/12)                                                               | GO commit + arbitrage lock r3x9 / m3d7 |
| 2    | db-api  | T-048d audit (lock e9ad actif) | **AUDIT FAIT — NON CONFORME**, P1-C01 confirmé (4 P1/8 P2/4 P3/4 INFO)                                                                                       | Fix sous GO + libération lock e9ad     |
| 3    | db-api  | T-048h scope + plafond         | **LIVRÉ** (zéro édition, diff WIP couvre P1-C16, tests 8/8)                                                                                                  | GO commit groupé                       |
| 4    | explore | audit routes `/api/public/*`   | **AUDIT FAIT** — 11/11 fichiers couverts (T-048e), 0 P1 périmètre, 1 P1 candidate, 4 P2                                                                      | Voir Q10                               |
| 5    | explore | audit webhooks / abonnements   | **AUDIT FAIT** — prémisse fausse (CRUD sortant), route Stripe contrôlée (secret fail-closed OK, signature OK), mais `invoice.paid` sans dédup = P1 financier | Voir Q10                               |
| 6    | explore | audit `registre-cache`         | **AUDIT FAIT** — 18/18, 3 P2 (5xx coupe la licence, pas de backoff, WIP sans test)                                                                           | Vague 2                                |
| 7    | explore | audit `brevo-quota`            | **AUDIT FAIT** — 15/15, atomicité saine (`FOR UPDATE`), 0 P1 nouveau, 2 P2                                                                                   | Vague 2                                |
| 8    | explore | audit `universign`             | **AUDIT FAIT** — 11/11, **2 P1** (aucun timeout 300 s undici ; réponses non bornées en taille)                                                               | Vague 2                                |
| 9    | explore | audit T-041                    | **AUDIT INCOMPLET** — Bug A livré (`2c2993a`, 11/11) ; Bug B P1 = `echeanceSchema` strip `sens/recurrence/actif`                                             | Ouvrir T-041b (Q5)                     |
| 10   | general | cohérence bus                  | **AUDIT FAIT** — 9 anomalies confirmées, 2 signalements infirmés                                                                                             | Voir Q3/Q9                             |

### Ce qui est LIBRE (sans lock) et prêt à prendre en Vague 2

- Fix **P1-C01** (`paiement` / `payee` sans preuve Stripe) — sous GO uniquement.
- **T-041b** (`validation.ts` + 2 routes `/api/echeances`) — à ouvrir.
- Corrections P1 **universign** (timeout + borne de taille de réponse).
- Corrections P2 `registre-cache` (5xx → licence, backoff) et `brevo-quota` (typeStructure, restitution quota).
- P1 candidates hors périmètre : `questionnaires/[id]/reponses` anonyme sans limiteur ; `invoice.paid` sans dédup.

### Ce qui est LOCKÉ (ne pas toucher sans arbitrage)

- `lock-t046b-banniere-r3x9.md` (T-046b, concurrence avec le WIP de cette session) + `lock-t048g-openreplay.md` (m3d7, accroche non faite).
- Lock **e9ad** sur T-048d — révocation = accord écrit COORD1.
- Locks orphelins/contradictoires : `lock-t048e-p21` (tâche FAIT), `lock-t049` / `lock-t050` (sans ligne de tâche), 3 orphelins ; doublons de tâches **T-048d** (A_FAIRE vs BLOQUE) et **T-048f** (FAIT vs EN_COURS).
- WIP non committés d'autrui sur `demandes-amelioration` et routes publiques (`billets` / `evenements` / `contacts`) — **non écrasés, à ne pas écraser**.

### À prendre en Vague 2 (recommandation)

1. **Commit groupé** : T-048h + WIP `demandes-amelioration` + WIP routes publiques (sous GO, après QA verte).
2. **Bascule T-046b** en FAIT après GO + arbitrage r3x9/m3d7.
3. **T-041b** à ouvrir (P1 `echeanceSchema`).
4. **Fix P1-C01** après libération du lock e9ad.
5. **Purge du bus** : doublons registry (27/52), locks orphelins (6+), marqueurs `<<<<<<<`, dérive d'horodatage — voir Q3/Q9/Q12.

**Contrôle de périmètre** : aucun fichier `src/**`, `drizzle/**`, `scripts/**` modifié ; aucun commit ; aucune branche changée ; aucun verrou créé ni supprimé.
RSI|COORD1|2026-12-31T06:58:12Z|AUTOMATION_DAEMON_FIX_REQUIRED
Problème identifié : automation daemon passif (logs seulement).
Action : Corriger `scripts/coord-automation.ts` pour appeler vrais scripts (clean-locks.ts, coord-health.ts --purge).
Priorité : P0 — sinon prochaine purge manuelle requise.
Responsable : COORD1 (via sous-agent devops-sec ou direct).

GO|COORD1→COORD-A4|2026-12-31T07:35:00Z|EXECUTER_OPTION_B_ESCALADE
ÉTAPES:

1. Modifier src/db/schema.ts : commenter/retirer relation apiKeys.brevoQuotaId (FK)
2. npm.cmd run db:generate
3. npm.cmd run db:migrate
4. Créer drizzle/0034_add_fk_api_keys_brevo_quota.sql manuel
5. npm.cmd run db:migrate
6. Remettre FK dans schema.ts
7. npm.cmd run db:generate (vérif)
8. QA 4/4 : npm.cmd run lint && npm.cmd test && npx.cmd tsc --noEmit && npm.cmd run build
   RAPPORT|COORD-A4→COORD1|TERMINE_ESCALADE
   LOCK: LOCK-schema-registre conservé
