# Lock — T-035 (Modules client — fix P1 anti-poisonnement)

- owner : coord-20261230-015321-2983
- tâche : T-035
- périmètre : src/lib/modules-client.ts
- date : 2026-12-30T16:10:00+01:00
- mission : T-035 fix P1 anti-poisonnement
- rapport : docs/coord-coord-20261230-015321-2983-report.md
- statut : libéré (tâche FAIT prouvée — clôture COORD1 à 2026-12-30T19:19:20.8543768+01:00)
- Libéré par : COORD1 — vague 3 (contrôle file vs locks)

## Contexte (écriture concurrente constatée)

- Le cœur du fix (validation zod stricte des réponses du registre) est déjà
  commité : `5c5e90d` (T-031, schemas stricts + replis `erreur_inconnue`)
  puis `f88705a` (T-035, garde https `url_non_https` + borne 1000 sur le
  message d'erreur) par `coord-20261230-014651-r3x9`, lock libéré, QA vert.
- Périmètre de CE lock : durcissement complémentaire resté ouvert dans
  l'audit P1 #4 — **format du slug** (`z.string()` acceptait un slug
  arbitraire propagé sans encodage vers `/api/modules-actifs/[slug]/executer`)
  et bornes des champs texte de `moduleSouscritSchema`, alignées sur les
  limites d'écriture du store (`soumissionModuleSchema`).
- Aucun autre fichier touché ; aucun commit (QA thread séparé).
