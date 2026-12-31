# Lock — T-024 (Limiteur multi-instance)

- Owner: k3m9
- Statut: locké
- Horodatage: 2026-12-31T03:30:17Z (ISO UTC — renouvellement COORD1 ; valeur antérieure `2026-12-30T20:38:35Z` conservée ci-dessous et en historique)
- Renouvellement: renouvelé par COORD1 2026-12-31T03:30:17Z — tâche EN_COURS, TTL dépassé, jamais révoqué (valeur antérieure, conservée : `2026-12-30T20:38:35Z`)
- Renouvellement: renouvelé par COORD1 2026-12-30T20:38:35Z — tâche EN_COURS, TTL dépassé, jamais révoqué
- Renouvellement: renouvelé par COORD1 2026-12-30T20:18:09Z — tâche EN_COURS, TTL dépassé, jamais révoqué (valeur antérieure, conservée)
- Périmètre: `src/lib/limiteur.ts` (fichier cible unique) — table `rate_limit_counters` + `src/db/schema-audit.ts` associés uniquement sous GO COORD1 explicite
- Action: Remplacer la Map mémoire du limiteur par une table Postgres `rate_limit_counters` (upsert atomique, TTL + purge, repli D13) — audit P1 livré (5 P1 / 3 P2 / 3 P3 / 7 INFO) ; implémentation en attente de GO COORD1
- Séquencement: T-022 (audit du même fichier) doit être implémenté APRÈS T-024 — jamais deux agents sur `src/lib/limiteur.ts`
- Note: lock recréé sur demande COORD1 (fix P1 « lock orphelin ») ; l'ancien `docs/lock-t024-limiteur-multi-instance.md` avait été supprimé lors du nettoyage concurrent du working tree. Exempté de `scripts/clean-locks.ts` tant que T-024 est `EN_COURS`.

## Historique des états précédents

- 2026-12-31T03:30:17Z — Horodatage de début précédent (`2026-12-30T20:38:35Z`), remplacé par renouvellement COORD1 2026-12-31T03:30:17Z (T-024 `EN_COURS` vérifié dans `docs/coord-tasks.md`, âge ~393 min, jamais révoqué).
- 2026-12-30T20:38:35Z — Horodatage de début précédent (`2026-12-30T20:18:09Z`, recréation après lock orphelin), remplacé par renouvellement COORD1 2026-12-30T20:38:35Z.
- 2026-12-30T18:09:47Z — Horodatage de début précédent (`2026-12-30T19:09:47+01:00`), remplacé par renouvellement COORD1 2026-12-30T20:18:09Z.
- 2026-12-30T15:09:50Z — Owner: coord-20261230-125747-k3m9, Statut: locké (reprise après libération automatique 16:06:42).
- 2026-12-30T14:35:00Z — Owner: coord-20261230-125747-k3m9, Statut: locké (pris).
