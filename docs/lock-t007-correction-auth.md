# Lock T-007 — correction code `src/lib/auth.ts`

- id: COORD1-vague3
- tache: T-007 (P1) — GO correction code « révocation session + validation payload » (GO déclaré dans `docs/coord-tasks.md`, Notes COORD1 l.59)
- fichiers cibles: src/lib/auth.ts (+ src/lib/auth.test.ts pour les tests dédiés)
- audit de référence: docs/coord-coord-20261230-130003-4035-report.md — 0 P1 / 3 P2 / 3 P3 / 3 INFO
- horodatage: 2026-12-30T19:05:00Z
- statut: libéré (tâche FAIT prouvée — clôture COORD1 à 2026-12-30T19:19:20.8543768+01:00)
- Libéré par: COORD1 — vague 3 (contrôle file vs locks)
- provenance: créé 2026-12-30T17:50:28Z avant édition ; purgé 2× par le cron `clean-locks` (1re purge = TTL 30 min car `- pris :` non reconnu par `lireDateDuChamp`, 2e = même motif) puis recréé ici au champ `horodatage` reconnu
- etat: correction livrée (commit `3314ef0`, QA lint/test/tsc/build verte) — lock maintenu `locké` en attente de clôture COORD1
- statut: libéré
- clôture COORD1 2026-12-31T03:30:00Z — commit `3314ef0` confirmé (fix(auth): T-007 révocation session + validation payload (GO COORD1), EpitronX, 2026-12-30T19:00:04+01:00 ; touche `src/lib/auth.ts` + `src/lib/auth.test.ts`), lock levé (demande « en attente de clôture COORD1 » satisfaite)

Personne d'autre ne doit éditer `src/lib/auth.ts` tant que ce lock est `locké`.
