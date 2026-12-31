# Lock champVersion — echeance-form

- **Statut** : libéré
- **Owner** : COORD1-vague4
- **Fichier** : `src/app/echeances/echeance-form.tsx`
- **Date** : 2026-12-30 23:25
- **Objet** : balayage transverse `champVersion` — envoi de `version` au PATCH
- **Résolution** : commit `cb3c040` — spread conditionnel `...(echeance ? { version: echeance.version } : {})`
  ajouté au corps PATCH (le POST inchangé). QA lint + 667 tests + tsc + build OK.
- statut: libéré
- format non parsable (gras - **Statut** :), ajout de la forme standard - statut: libéré — COORD1 2026-12-31T02:49:54Z
