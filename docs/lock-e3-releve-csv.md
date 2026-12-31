# Lock — durcissement parseur relevé bancaire (E3/E4/E5 + C3/C4/C5)

- id : coord1-vague5-e3-releve-csv
- tache/slug : e3-releve-csv
- fichier cible : `src/lib/releve-bancaire-import.ts` + `src/lib/releve-bancaire-import.test.ts`
- owner : COORD1-vague5
- horodatage : 2026-12-31T00:45:30+01:00 (heure locale)
- statut : libéré
- libéré : 2026-12-31T00:51:00+01:00 — GO COORD1 exécuté (commit de ce GO, hash non figé ici pour éviter la boucle d'amend), QA lint/test(697)/tsc/build verts
- origine GO : audits `docs/coord-audit-push-health-20261230.md` E3/E4/E5 + audit 2026-12-31 C3/C4/C5
- anti-conflit (étape 0) : scan `docs/lock-*.md` (grep `releve|csv`) → `lock-audit-lib-csv` = **libéré** (cible `src/lib/csv.ts`, non modifiée ici), `lock-audit-hdz4-releves-bancaires` = **libéré** (cible routes `releves-bancaires/**`, non modifiées ici ; ce fichier en contexte lecture seule) ; `git status --porcelain` sur les 2 fichiers cibles = **vide** ; mtimes 2026-12-27T23:42:12 (pas de WIP chaud)
- interdits rappelés : routes `releves-bancaires/**`, `src/lib/csv.ts`, `validation.ts`, `schema-metier.ts`, migrations
