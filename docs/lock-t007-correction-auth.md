# Lock T-007 — correction code `src/lib/auth.ts`

- id : COORD1-vague3
- tâche : T-007 (P1) — GO correction code « révocation session + validation payload » (GO déclaré dans `docs/coord-tasks.md`, Notes COORD1 l.59)
- périmètre fichiers : `src/lib/auth.ts` (+ `src/lib/auth.test.ts` pour les tests dédiés)
- audit de référence : `docs/coord-coord-20261230-130003-4035-report.md` — 0 P1 / 3 P2 / 3 P3 / 3 INFO
- pris : 2026-12-30T18:58:00Z (recréé après purge TTL du cron `clean-locks` : le lock initial du 17:50:28Z a été supprimé faute de heartbeat owner)
- statut : locké

Personne d'autre ne doit éditer `src/lib/auth.ts` tant que ce lock est `locké`.
