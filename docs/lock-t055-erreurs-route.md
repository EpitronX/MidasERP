# Lock — T-055 (route erreurs : try-catch/lireCorpsJson + limiteur POST)

- id : coord-20261230-160431-c411
- owner : coord-20261230-160431-c411
- tâche : T-055 (P2)
- fichier cible : `src/app/api/erreurs/route.ts`
- périmètre : ① try-catch/`lireCorpsJson` → 400 ② limiteur `limiteur.ts` (modèle session) sur `POST` — source `docs/coord-audit-erreurs-route.md`
- horodatage : 2026-12-30T21:40:06Z
- renouvellement : renouvelé par COORD1 2026-12-30T21:40:06Z — tâche EN_COURS, horodatage futur corrigé (2026-12-31T00:05:00+01:00 → 2026-12-30T21:40:06Z) ; mtime de création 21:25:16Z (cause racine : heure locale suffixée Z)
- statut : libéré — libéré le 2026-12-31T07:30:00+01:00 — T-055 FAIT (partie ① en défaut sûr, commit eba8822) ; partie ② limiteur reportée (A2) — voir rapport c411 section VAGUE 17 ; debloque T-061
- branche : phase-2-conception-design
- mode : audit lecture seule d'abord
- QA : lint+test+tsc+build avant commit
- contrôle préalable (2026-12-31T00:05:00+01:00) : owner `libre` ; aucun `docs/lock-*` ne mentionne `src/app/api/erreurs/route.ts` (locks « erreurs » existants tous libérés : `lock-t033-erreurs`, `lock-t037-erreurs`, `lock-audit-c411-suivi-erreurs-client`) ; locks encore `locké` au re-scan : `lock-t024-limiteur-multi-instance` (`src/lib/limiteur.ts` — hors fichier cible : dépendance d'action, NE PAS éditer `limiteur.ts` sans coordination k3m9/GO), `lock-t025-migration-doublon-0022`, `lock-t054-clean-locks-exemption-efje` (`scripts/clean-locks.ts`), `lock-coord-git`, `lock-audit-4b17-page-evenements-id`
- note : tâche de la section « Vague B — correctifs sous GO (EN ATTENTE parent) » — prise pour audit lecture seule uniquement, aucun code sans GO
- audit lecture seule : livré le 2026-12-31T00:35:00+01:00 (patch A prêt, 1 fichier + test) — en attente GO COORD1 (Q84/Q85)
