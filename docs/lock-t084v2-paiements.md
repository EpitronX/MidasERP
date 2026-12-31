# Lock — T-084V2 bouton suppression conditionné au droit paiements (GO COORD1)

- statut : `locké` — 2026-12-31 : GO COORD1 T-084V2 (vague 7, famille paiements).
- owner : `COORD1-vague7`
- slug : `t084v2-paiements`
- tâche : T-084V2 (vague 7, famille paiements)
- branche : `phase-2-conception-design`
- horodatage : 2026-12-31
- périmètre (2 fichiers UNIQUEMENT) :
  - `src/app/paiements/[id]/page.tsx` (RSC : `peutSupprimer = estAutorise(session.role as Role, "paiements", "suppression")` après la garde, avant requête → prop au formulaire)
  - `src/app/paiements/paiement-form.tsx` (prop optionnelle `peutSupprimer?: boolean = true` → `afficher={peutSupprimer}` au `<BoutonSuppression>`)
- correctifs : alignement sur les modules V1 déjà livrés (réf. commit `2eb2b29` module `mouvements`) ; MATRICE `src/lib/autorisation.ts` = référence, aucun rôle ad hoc ; `paiements/nouveau` inchangé.
- interdits : routes API, `src/lib/validation.ts`, `src/lib/autorisation.ts`, `bouton-suppression.tsx` (préréquis V0 `eca8d67` déjà posé), `limiteur.ts`, `erreurs.ts`, `drizzle/`.
- contrôle prébalable (étape 0) : grep `paiement` dans `docs/lock-*.md` → locks citant les cibles = `lock-t083b-paiements-garde` (`statut: libéré`) et `lock-champversion-paiement-form` (livraison `ee84538`, `libéré`) ; aucun lock `locké` ne couvre les 2 cibles ; `git status --porcelain` sur les 2 cibles → vide ; mtimes `page.tsx` 2026-12-31 01:54 / `paiement-form.tsx` 2026-12-30 23:25 (pas chauds).
