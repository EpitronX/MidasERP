# Lock — T-084V2 bouton suppression conditionné au droit paiements (GO COORD1)

- statut : `libéré` — 2026-12-31 : livraison commit `0ade1c5` (`fix(ui): T-084V2 bouton suppression conditionne au droit paiements (GO COORD1)`, 3 fichiers : 2 cibles + lock, ajout explicite, pathspec littéral `:(literal)` pour `[id]`, aucun `git add -A`, WIP d'autrui en staged non embarqué). QA : lint 0 ✓ ; tests 17 échecs tous dans `src/lib/universign.test.ts` + typecheck 6 erreurs + build 6 erreurs = **WIP d'autrui hors périmètre** (`src/lib/universign.ts` en ` M`, 28 lignes du bloc T-051 supprimées : `ENTETE_IDEMPOTENCE`, `LONGUEUR_MAX_CLE_WEBHOOK`, `TAILLE_MAX_MEMOIRE_WEBHOOK`, `DUREE_MEMOIRE_WEBHOOK_MS`) — preuve `git show HEAD:src/lib/universign.ts` : les 4 constantes y sont **définies** (grep OK), `git diff -- src/lib/universign.ts` = suppression des 28 lignes ; zéro erreur sur les 2 cibles (719/736 tests OK, build « Compiled successfully » avant la step typecheck). Build lancé sériellement, aucun build concurrent tué.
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
