# Lock T-042 — src/lib/diffusion.ts

- id : coord-20261230-014917-e9ad (reprise GO vague 2)
- id initial : coord-20261230-130003-4035 (audit P1 lecture seule, 2026-12-30T17:30:00Z)
- tâche/slug : T-042 (docs/coord-tasks.md, vague 2)
- fichier cible : src/lib/diffusion.ts
- périmètre : correctif code GO vague 2 (log L273, tâches T-035→T-044 ; arbitrage L147) ; route appelante `src/app/api/diffusion/[id]/route.ts` hors périmètre ; test neuf `src/lib/diffusion.test.ts` autorisé
- horodatage : 2026-12-30T18:00:54Z
- statut : libéré (tâche FAIT prouvée — clôture COORD1 à 2026-12-30T19:19:20.8543768+01:00)
- Libéré par : COORD1 — vague 3 (contrôle file vs locks)
- owner : coord-20261230-014917-e9ad
- fin : 2026-12-30T19:10:58+01:00
- note : correctif T-042 livré (RLS écriture + fail-open + idempotence insert + transaction), QA 4/4 verte (lint / test 565 / tsc / build), commit 409cf62 sur phase-2-conception-design (2 fichiers visés ; 4 fichiers tiers emportés par lint-staged, cf. rapport Q10/anomalie)
- exclus : zones interdites contacts/documents/[id]/prospection/support/vitrine-informations/webhooks/abonnements/webhooks/universign
- statut FAIT à confirmer (aucun GO COORD1) — lock conservé jusqu'à preuve QA+commit
- note bus-locks : verrou clôturé par COORD1 pendant l'exécution (2026-12-30T19:19:20+01:00) — ligne ci-dessus conservée pour traçabilité ; contradiction à trancher : `coord-tasks.md` dit « aucun commit », la note ci-dessus cite `409cf62`
