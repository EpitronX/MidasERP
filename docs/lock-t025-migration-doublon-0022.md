# Lock — T-025 (Migration doublon 0022)

- Owner: COORD1-vague2 (arbitrage COORD1 — 2026-12-30 ; ex-owner conservé : coord-20261230-160427-ff3b, ex-owners antérieurs : coord-20261230-135708-9swh, COORD1)
- Statut: locké
- Horodatage: 2026-12-30T18:15:51+01:00 (ISO, réattribution vague 2)
- Périmètre: `drizzle/0022_*.sql` + `drizzle/meta/_journal.json` + snapshot meta concerné (`drizzle/meta/` correspondant) — audit P1 lecture seule du doublon de numérotation ; AUCUNE modification de migration sans GO COORD1
- Action: Résoudre doublon numérotation (renommer ou fusionner) — en attente GO COORD1 (validation n°0033 + `db:generate` + artefact 0032 + colonne `evenements.capacite`) ; statut file = `EN_COURS` (arbitré, ex-`BLOQUE`)
- Note: arbitrage COORD1 2026-12-30 : lock réattribué, GO vague 2 ; fichier recréé après suppression lors du nettoyage concurrent du working tree (les verrous `docs/lock-t0*.md` ont été retirés puis recréés en continu entre 18:14 et 18:20 — **conflit à trancher avec `scripts/clean-locks.ts`** : ce lock doit être exempté du nettoyage tant que T-025 est `EN_COURS`)

## Historique des états précédents

- 2026-12-30T18:09:30+01:00 — Owner: COORD1, Statut: libéré (orphelin — owner vague 1 disparu ; réaffectation prévue vague 2/3).
- 2026-12-30T15:11:23Z (ISO réel, reclaim) — Owner: coord-20261230-135708-9swh, Statut: locké (ancien statut : libéré) — Périmètre d'origine : `drizzle/0022_*.sql` + `drizzle/meta/_journal.json` — Action : résoudre doublon numérotation (renommer ou fusionner), en attente GO COORD1, audit lecture seule en cours.
- 2026-12-30T15:06:42.387Z — Owner: coord-t025-agent7, Statut: libéré (lock orphelin, sans heartbeat actif ; ex-owner conservé ci-dessus pour traçabilité).
