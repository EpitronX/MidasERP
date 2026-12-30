# Lock — Audit billetterie (lib)

- **Id coordonnateur** : coord-20261229-233403-do0t
- **Slug** : audit-billetterie-lib
- **Cible verrouillée** : `src/lib/billetterie-anti-surreservation.ts`
- **Horodatage (date-heure locale)** : 2026-12-30 01:40
- **Statut** : **libéré** — libéré le 2026-12-30 02:11 — audit P1 livré

## Périmètre

Audit P1 du cœur de la billetterie (lib) en lecture seule :

- `determinerStatutReservation` (logique de jauge)
- gestion de capacité / `SEUIL_ALERTE_REMPLISSAGE`
- promotion de la liste d'attente (rang, tri, unicité)
- transactions / verrous (`FOR UPDATE`)
- erreurs 500, cohérence des statuts, cas limites (0 capacité, annulation multiple, file vide)

## Constats P1 déjà consignés ailleurs (hors périmètre de ce lock)

1. `annulerBilletEtPromouvoir` lit le billet **avant** le verrou `FOR UPDATE` → double promotion possible.
2. `reserverBilletAvecGestionCapacite` n'a **aucun appelant de production** → la jauge n'est jamais appliquée.
