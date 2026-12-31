# Lock — T-033 (Erreurs — masquage error.stack en production)

- id=coord-t033-agent4
- owner=coord-t033-agent4
- tâche=T-033
- Périmètre: `src/lib/erreurs.ts` uniquement (+ `src/lib/erreurs.test.ts` pour les tests)
- Horodatage: 2026-12-30T15:47:12+01:00
- Statut: libéré (nettoyé automatiquement, lock orphelin — owner coord-t033-agent4 sans heartbeat actif < 15 min — 2026-12-30T15:06:42.390Z)
- Action: Masquer error.stack (et tout détail interne sensible) si NODE_ENV=production
- Branche: phase-2-conception-design (aucun push, aucun commit — commit séquentiel COORD1)
- Statut: libéré (clôturé par COORD1 — 2026-12-30T16:17:36+01:00)
