# Lock — balayage transverse champVersion : formulaire mouvement

- **id** : lock-champversion-mouvement-form
- **statut** : libéré
- **owner** : COORD1-vague4
- **créé** : 2026-12-30T23:29:43+01:00
- **libéré** : 2026-12-30T23:32:00+01:00 — livraison : commit `2baa04c` (`fix(mouvements): champVersion envoye au PATCH`) + QA lint/test/tsc/build OK
- **cible unique** : `src/app/mouvements/mouvement-form.tsx` (écriture)
- **lecture associée** : `src/app/api/mouvements/[id]/route.ts`, `src/lib/validation.ts` (jamais modifiés)
- **branche** : `phase-2-conception-design`
- **interdits** : toucher aux routes API, à `validation.ts`, ou à tout autre formulaire `champVersion`
- **contrôle préalable (étape 1)** : grep `docs/lock-*.md` « mouvement » → aucun lock actif sur `mouvement-form.tsx` (les locks `lock-audit-3ouu-mouvements-route` et `lock-audit-c411-mouvements-route` ciblent `src/app/api/mouvements/route.ts`, fichier distinct) ; `git status --porcelain -- src/app/mouvements/mouvement-form.tsx` → vide (pas de WIP chaud).
- statut: libéré
- format non parsable (gras - **statut** :), ajout de la forme standard - statut: libéré — COORD1 2026-12-31T02:49:54Z
