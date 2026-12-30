# Handoff coordinateurs (Phase 1) — 2026-12-29 (protocole anti-incident propagé ; règle communication COORD1-enfants ajoutée ; interdiction question utilisateur renforcée)

> **Vague 1 en cours — 10 agents architect mimo-v2.6-flash** (GO COORD1 émis 2026-12-30T15:30:00Z) : tâches T-022→T-025 + T-029→T-034, QA `lint + test + tsc + build` par agent avant commit, 1 fichier/agent.

## Objectif
- Auditer en lecture seule les routes API restantes (RBAC/validation/idempotence/exposition), consolider en docs `constats-securite-routes-XX-2026-12-28.md`, commits atomiques + push sur `audit/phase1-2026-12-28`.
- Aucun changement code métier sans GO explicite. Aucun push sur `main`.

## État rapide
- Branche: `audit/phase1-2026-12-28` (poussée sur origin).
- QA/checks déjà verts (lint/tests/typecheck/build, check:env/migrations/api).
- Bruit local à ne pas commiter: `FIX_REPORT.md`, `next-env.d.ts`, `null`, `stderr.txt`, `stdout.txt`, `tsconfig.tsbuildinfo`, `scripts/*.diff`.

## Répartition (éviter collisions)
- **COORD1 (actif)**: consolide/commit les docs lots et poursuit audits routes non lockées; a produit lots jusqu'à 35 (voir git log / docs).
- **COORD2 (à lancer/reprendre)**: doit lancer des vagues de **10 agents** sur routes non lockées uniquement, 1 fichier/agent, puis consolider+commit+push.
- Règle: ne jamais travailler sur le même fichier en même temps. Git: un seul commit/push à la fois (séquentiel).

## Locks actifs (ne pas toucher)
- `docs/lock-lot22-communaute-auth-contributions.md`
- `docs/lock-lot23-configuration-initiale-connecteurs.md`
- `docs/lock-lot25-finance-budget-cotisations-echeances-financements-paiements.md`
- `docs/lock-lot30-prospection-support-webhooks-vitrine-recherche.md`

## Protocole obligatoire
1. Avant action: `git fetch origin && git status --short && git log --oneline -5`.
2. Lire les locks + cet handoff + `docs/etat-courant.md`.
3. MODÈLE SOUS-AGENTS OBLIGATOIRE : tous les sous-agents lancés (architect, db-api, ui-next, biz-logic, devops-sec, qa-tests, explore, general) DOIVENT utiliser **opencode-go/mimo-v2.6-flash**. Ollama local = fallback uniquement.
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
- **Échec outil / timeout / mauvais format local `qwen2.5-coder`** : bascule immédiate `@architect` (`opencode/iceman-free`) avec contexte factuel.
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