# Lock — T-036 (fix P1 clientId UUID — brevo-quota.ts)

- owner: coord-20261230-015321-2983
- tâche: T-036
- fichier cible: `src/lib/brevo-quota.ts` (+ `src/lib/brevo-quota.test.ts`)
- horodatage: 2026-12-30T16:30:00+01:00
- statut: libéré (tâche FAIT prouvée — clôture COORD1 à 2026-12-30T19:19:20.8543768+01:00)
- Libéré par: COORD1 — vague 3 (contrôle file vs locks)
- mission: T-036 fix P1 clientId UUID — validation stricte UUID v4 à chaque point d'entrée, échec propre fail-closed (jamais de throw, repli D13), aucun changement de comportement sur entrée valide
- rapport: `docs/coord-coord-20261230-015321-2983-report.md`
- note: lock antérieur `coord-20261230-160429-4b17` sur ce même fichier déjà libéré (2026-12-30 16:35, aucune écriture code) — reprise propre, aucun conflit d'écriture.
