# Lock — T-024 (Limiteur multi-instance)

- Owner: k3m9
- Statut: locké
- Horodatage: 2026-12-30T19:09:47+01:00 (ISO, recréation après lock orphelin purgé du working tree)
- Périmètre: `src/lib/limiteur.ts` (fichier cible unique) — table `rate_limit_counters` + `src/db/schema-audit.ts` associés uniquement sous GO COORD1 explicite
- Action: Remplacer la Map mémoire du limiteur par une table Postgres `rate_limit_counters` (upsert atomique, TTL + purge, repli D13) — audit P1 livré (5 P1 / 3 P2 / 3 P3 / 7 INFO) ; implémentation en attente de GO COORD1
- Séquencement: T-022 (audit du même fichier) doit être implémenté APRÈS T-024 — jamais deux agents sur `src/lib/limiteur.ts`
- Note: lock recréé sur demande COORD1 (fix P1 « lock orphelin ») ; l'ancien `docs/lock-t024-limiteur-multi-instance.md` avait été supprimé lors du nettoyage concurrent du working tree. Exempté de `scripts/clean-locks.ts` tant que T-024 est `EN_COURS`.

## Historique des états précédents

- 2026-12-30T15:09:50Z — Owner: coord-20261230-125747-k3m9, Statut: locké (reprise après libération automatique 16:06:42).
- 2026-12-30T14:35:00Z — Owner: coord-20261230-125747-k3m9, Statut: locké (pris).
