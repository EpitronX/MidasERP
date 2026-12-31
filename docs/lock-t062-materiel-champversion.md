# Verrou T-062 — PATCH /api/materiel/[id] (verrouillage optimiste champVersion)

- id : lock-t062-materiel-champversion
- owner : coord-20261230-160431-c411
- tâche : T-062 (P3)
- fichier cible : `src/app/api/materiel/[id]/route.ts`
- fichier cible associé (test de contrat) : `src/app/api/materiel/[id]/route.test.ts`
- horodatage : 2026-12-31T03:20:00+01:00
- note COORD1: horodatage heure locale signalé (2026-12-31T03:20:00+01:00), valeur réelle inconnue, lock clos — historique intouchable, COORD1 2026-12-30T23:11:48Z
- statut : libéré — libéré le 2026-12-31T03:45:00+01:00 — T-062 FAIT (commit d2b6661) — voir docs/coord-20261230-160431-c411-report.md, section VAGUE 14
- branche : phase-2-conception-design
- QA avant commit : lint + test + tsc + build (`npm run lint` → `npm test` → `npm run build`)
- mode : implémentation directe (tâche P3 sans GO conditionnel)
- périmètre : les 2 fichiers ci-dessus uniquement ; lecture seule du reste du dépôt (aucune modification de `src/lib/validation.ts` sauf rapport « VALIDATION_REQUIS »)
