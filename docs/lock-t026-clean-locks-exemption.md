# Lock T-026 — clean-locks, exemption tâches EN_COURS/BLOQUE

- statut : libéré (tâche FAIT prouvée — clôture COORD1 à 2026-12-30T19:19:20.8543768+01:00)
- Libéré par : COORD1 — vague 3 (contrôle file vs locks)
- owner : COORD1-vague3
- horodatage : 2026-12-30T19:05:00Z
- dérogation validée COORD1 2026-12-30T17:55Z — lock maintenu à la validation ; verrou ultérieurement libéré (clôture COORD1 2026-12-30T19:19:20+01:00) pendant l'exécution bus-locks → horodatage futur `19:05:00Z` laissé inchangé (aucune réécriture d'historique sur lock libéré)
- fichier : scripts/clean-locks.ts
- sujet : correctif P1 — ne jamais purger/archiver le lock d'une tâche `EN_COURS` ou `BLOQUE` (croisement obligatoire avec `docs/coord-tasks.md`), mode sûr si illisible.
- note : COORD1 voie B 2026-12-30 : propriétaire tiers en cours sur `scripts/clean-locks.ts` (version HEAD dry-run, purgeur unlinkSync retiré du worktree) ; diagnostic d'exemption transmis pour reprise au RSI ; bug connu `T-T049` (regex `/^lock-t(\d+[a-z]?)(?:-|\.)/i`) documenté ci-dessous.
- diagnostic : `docs/rsi-coord1-20261230-1826.md` → section « DIAGNOSTIC EXEMPTION CLEAN-LOCKS — voie B » (règle P1 manquante, bug T-T049, risque nul, incident 19:07:59, proposition lock-par-fichier).
