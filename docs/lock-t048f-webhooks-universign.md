# Lock — T-048f (rate-limit + JWKS timeout, route webhooks/universign)

- id / owner : COORD1-vague3 (session GO T-048f)
- tâche : T-048f (P1-C13 — `docs/coord-tasks.md:130`)
- fichier cible principal : `src/app/api/webhooks/universign/route.ts`
- fichiers associés (même tâche T-048f, locks préexistants) : `src/lib/universign-webhook.ts` + tests colocalisés (`src/lib/universign-webhook.test.ts`, `src/app/api/webhooks/universign/route.test.ts`)
- exclus formels : `src/lib/universign.ts` (lock T-043 hdz4), `src/lib/limiteur.ts` (lock T-024 — import lecture seule `estLimite`/`enregistrerEchec` uniquement, aucune modification), tout autre fichier couvert par un `docs/lock-*.md` actif
- horodatage : 2026-12-30T19:04:30+01:00
- statut : libéré
- note : T-048f livré, contenu dans c822cc5, QA lint/tsc/build 0 + 32/32 tests verts, clôturé COORD1
- note collision (à trancher par COORD1) : deux locks T-048f préexistants sur le même périmètre —
  - `docs/lock-t048f-webhooks-universign-route.md` (owner `coord-20261230-014927-l79q`, 18:37, statut locké) ;
  - `docs/lock-t048f-universign-webhook.md` (owner « subagent COORD1 T-048f », 18:37, mis à jour 18:47, mission « QA ciblée, aucun commit, aucun push ») — session en écriture active sur les fichiers T-048f entre 18:39 et 18:53.
- note purge : la première création de ce lock (18:47, horodatage sans secondes) a été purgée par `scripts/clean-locks.ts` (regex `THH:MM:SS`) — recréé ici avec horodatage complet.
- mission de cette session : vérification/complétion rate-limit 429 + JWKS timeout + cache, QA complet (lint → test → tsc → build), UN commit atomique.
