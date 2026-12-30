# Lock — T-025 (Migration doublon 0022)

- Owner: coord-20261230-160427-ff3b
- Statut: locké
- Début: 2026-12-30 16:14 (local, horodatage de lock)
- Périmètre: `drizzle/0022_*.sql` + `drizzle/meta/_journal.json` + snapshot meta concerné (`drizzle/meta/` correspondant) — audit P1 lecture seule du doublon de numérotation ; AUCUNE modification de migration sans GO COORD1
- Action: Résoudre doublon numérotation (renommer ou fusionner) — en attente GO COORD1 ; audit / investigation en cours
- Note: reprise après nettoyage orphelin T-026

## Historique des états précédents

- 2026-12-30T15:11:23Z (ISO réel, reclaim) — Owner: coord-20261230-135708-9swh, Statut: locké (ancien statut : libéré) — Périmètre d'origine : `drizzle/0022_*.sql` + `drizzle/meta/_journal.json` — Action : résoudre doublon numérotation (renommer ou fusionner), en attente GO COORD1, audit lecture seule en cours.
- 2026-12-30T15:06:42.387Z — Owner: coord-t025-agent7, Statut: libéré (lock orphelin, sans heartbeat actif ; ex-owner conservé ci-dessus pour traçabilité).
