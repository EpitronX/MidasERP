# Lock — T-048e API publique rate-limit

- id: coord-20261230-144137-efje
- tache: T-048e (P1) — rate-limit + 429 sur /api/public/*, bornage jetons Ed25519, scopes/plafonds (limiteur-api-publique.ts dedie)
- fichiers cibles: src/lib/limiteur-api-publique.ts (nouveau), 11 routes src/app/api/public/*
- exclusion formelle: src/lib/limiteur.ts (lock T-024) — AUCUNE modification
- horodatage: 2026-12-30T15:50:00Z
- statut: libéré (tâche FAIT — preuve commit 5ba1d86 ; clôture COORD1 à 2026-12-30T20:52:53+01:00)
- libéré par: COORD1 — contrôle file vs locks (RSI fin vague 3)
- Historique: libéré puis recréé (doublon) — statut final = libéré.
- origine: tache A_FAIRE injectee par COORD1 (coord-tasks.md, Vague 3) ; ACK COORD1 formel toujours absent (Q1/Q7 consignees dans le rapport efje)
- arbitrage: arbitrage COORD1 2026-12-30 : doublon avec `lock-t048e-limiteur-api-publique.md` (session sous-agent COORD1 T-048e, légitime) ; ACK efje absent
- provenance: fichier retrouvé absent du disque (suppression concurrente ~18:52) au moment de l'arbitrage ; recréé à l'identique depuis la lecture efje — aucun lock actif rétabli
