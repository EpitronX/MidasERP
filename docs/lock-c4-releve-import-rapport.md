# Lock — GO COORD1 : rapport de rejets dans la réponse de l'import de relevé (C4)

- id : coord1-vague5-c4-releve-import-rapport
- tache/slug : c4-releve-import-rapport
- statut : `libéré` — 2026-12-31 : GO COORD1 exécuté (commit de ce GO `3566ab3`, hash non figé ici pour éviter la boucle d'amend), QA complète verte (lint 0, 703/703 tests dont 6 nouveaux `route.test.ts`, tsc 0, build 0)
- owner : `COORD1-vague5`
- horodatage : 2026-12-31T00:00:00+01:00 (heure locale, GO COORD1 vague 5)
- fichier cible UNIQUE : `src/app/api/releves-bancaires/import/route.ts`
  - extension conditionnelle autorisée par le GO : `src/app/releves-bancaires/import-form.tsx` (appelant unique de la route, fichier unique, non locké) + `src/app/api/releves-bancaires/import/route.test.ts` (nouveau, pattern `route.test.ts` voisins)
- contexte lecture seule (aucune écriture) : `src/lib/releve-bancaire-import.ts` (livré `e078a1d`), `src/lib/validation.ts` (lock `lock-t063-lirecorps-id`), `src/db/schema-metier.ts`, migrations, toute autre route API
- GO : adopter `parserReleveAvecRapport` → exposer `nombreRejets` + `rejets` (au plus 20 premiers) dans la réponse 201, sans casser `import`/`lignes` consommés par l'UI ; envelopper `db.transaction` dans un `try` (E4 2ᵉ volet) → 500 JSON propre ; **aucun seuil `.max` zod ajouté** (un seul seuil = 50 000 lignes au parseur)
- anti-conflit (étape 0) : glob `docs/lock-*.md` grep `releve|import-form` → `lock-audit-hdz4-releves-bancaires` = **libéré**, `lock-e3-releve-csv` = **libéré** (cible `src/lib/releve-bancaire-import.ts`), `lock-audit-hdz4-dons` = **libéré** ; `git status --porcelain -- src/app/api/releves-bancaires/` et `-- src/app/releves-bancaires/` = **vide** ; mtime route `2026-12-27T23:42:12`, mtime `import-form.tsx` `2026-12-27T23:42:12` (pas de WIP chaud)
- interdits rappelés : `src/lib/releve-bancaire-import.ts`, `src/lib/validation.ts`, `src/db/schema-metier.ts`, migrations, autres routes API, `git add -A`, seuil `.max` zod
