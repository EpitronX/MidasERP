# Lock — T-084V1 bouton suppression conditionné au droit mouvements

- **id** : lock-t084v1-mouvements
- **tâche** : T-084V1 (GO COORD1, vague7)
- **statut** : `libéré` — `libéré` le 2026-12-31T03:35:00+01:00 — livré `2eb2b29` (`fix(ui): T-084V1 bouton suppression conditionne au droit mouvements (GO COORD1)`) — QA lint 0 / tests 86 fichiers 736/736 / tsc 0 / build 0 verts
- **cibles (écriture, 2 fichiers)** :
  - `src/app/mouvements/[id]/page.tsx`
  - `src/app/mouvements/mouvement-form.tsx`
- **lecture associée** : `src/components/bouton-suppression.tsx` (préréquis V0 `eca8d67`, jamais modifié), `src/lib/autorisation.ts`
- **correctif** :
  1. page `[id]` : `const peutSupprimer = estAutorise(session.role as Role, "mouvements", "suppression")` (MATRICE admin seul) → prop `peutSupprimer={peutSupprimer}` au formulaire ;
  2. formulaire : prop optionnelle `peutSupprimer?: boolean = true` → forward `afficher={peutSupprimer}` au `<BoutonSuppression>` (~l.130).
     `mouvements/nouveau` inchangé (défaut `true`).
- **anti-conflit (étape 0)** : grep `mouvement` dans `docs/lock-*.md` → locks citant les cibles tous `libéré` (`lock-t083d-finance2-garde`, `lock-champversion-mouvement-form`, `lock-p3-gardes-defense`, `lock-t084v0-bouton-suppression`) ; aucun lock `locké` actif sur les 2 fichiers (lock `lock-t084v1-contacts` = périmètre contacts distinct). `git status --porcelain -- src/app/mouvements/` → vide (0 ligne, pas de WIP chaud) ; mtimes `[id]/page.tsx` 2026-12-31T01:54, `mouvement-form.tsx` 2026-12-30T23:30 (pas chauds).
- statut: libéré
- format non parsable (gras - **statut** :), ajout de la forme standard - statut: libéré — COORD1 2026-12-31T02:51:15Z
