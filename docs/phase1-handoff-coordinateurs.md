# Handoff coordinateurs (Phase 1) — 2026-12-28

## Objectif
- Auditer en lecture seule les routes API restantes (RBAC/validation/idempotence/exposition), consolider en docs `phase1-constats-securite-routes-XX-2026-12-28.md`, commits atomiques + push sur `audit/phase1-2026-12-28`.
- Aucun changement code métier sans GO explicite. Aucun push sur `main`.

## État rapide
- Branche: `audit/phase1-2026-12-28` (poussée sur origin).
- QA/checks déjà verts (lint/tests/typecheck/build, check:env/migrations/api).
- Bruit local à ne pas commiter: `FIX_REPORT.md`, `next-env.d.ts`, `null`, `stderr.txt`, `stdout.txt`, `tsconfig.tsbuildinfo`, `scripts/*.diff`.

## Répartition (éviter collisions)
- **COORD1 (actif)**: consolide/commit les docs lots et poursuit audits routes non lockées; a produit lots jusqu'à 35 (voir git log / docs).
- **COORD2 (à lancer/reprendre)**: doit lancer des vagues de **15 agents** sur routes non lockées uniquement, 1 fichier/agent, puis consolider+commit+push.
- Règle: ne jamais travailler sur le même fichier en même temps. Git: un seul commit/push à la fois (séquentiel).

## Locks actifs (ne pas toucher)
- `docs/phase1-lock-lot22-communaute-auth-contributions.md`
- `docs/phase1-lock-lot23-configuration-initiale-connecteurs.md`
- `docs/phase1-lock-lot25-finance-budget-cotisations-echeances-financements-paiements.md`
- `docs/phase1-lock-lot30-prospection-support-webhooks-vitrine-recherche.md`

## Protocole obligatoire
1. Avant action: `git fetch origin && git status --short && git log --oneline -5`.
2. Lire les locks + cet handoff + `docs/phase1-etat-courant.md`.
3. Réserver son périmètre en créant `docs/phase1-lock-coord2-<famille>.md` (nom, timestamp, fichiers cibles exacts). Supprimer le lock après commit.
4. Lancer vague de 15 sous-agents max en parallèle si RAM > 2 500 000 KB; 8 si 1.3-2.5M; 1 si <1.3M (+ `ollama stop qwen2.5-coder:14b-instruct-q3_K_M`).
5. Consolider résultats en doc lot, commit atomique, push, mettre à jour `docs/phase1-etat-courant.md`.
6. En cas de conflit: ne pas forcer; consigner dans `docs/phase1-conflits.md` et passer à un autre lot.

## Scheduler 15 slots (obligatoire)
- `slots_cible=15` si RAM > 2_500_000 KB, `8` si 1_300_000-2_500_000, `1` si < 1_300_000 (+ `ollama stop qwen2.5-coder:14b-instruct-q3_K_M`).
- Maintenir `slots_cible` agents actifs en continu; à chaque background-result, relancer immédiatement pour combler.
- Priorité slots: (1) correctifs P1 GO (fichiers distincts) (2) QA si code modifié (3) audits routes non lockées (4) audits P1 ciblés (5) docs/état/synthèse/rapports.
- Git séquentiel ne bloque pas les slots. Aucun tour sans >=1 agent actif.
- COORD1 vérifie rapports coord2..N; si un coord inactif >15 min sans lock actif, réassigner son périmètre.

## Règles clés
- Pas de questions bloquantes pendant absence utilisateur.
- Pas d’arrêt sauf demande explicite STOP.
- Aucun code métier sans GO explicite.
- Pas de push sur main. Pas de force push.