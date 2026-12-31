# Lock T-084V1 — bouton suppression conditionné au droit `echanges`

- slug: lock-t084v1-echanges
- owner: COORD1-vague7
- statut: `locké`
- ouvert le: 2026-12-31T03:23:00+01:00
- GO: COORD1 (T-084V1)
- motif: conditionner l'affichage du `<BoutonSuppression>` de l'édition `echanges` au droit réel `suppression` (MATRICE admin seul) via une prop `peutSupprimer` propagée depuis la page `[id]`.
- cible (écriture): `src/app/echanges/[id]/page.tsx`, `src/app/echanges/echange-form.tsx`
- périmètre: ces 2 fichiers uniquement ; `echanges/nouveau` inchangé (défaut `true`), `bouton-suppression.tsx` inchangé (prérequis V0 `eca8d67`).
- contrôle préalable (étape 0): grep `docs/lock-*.md` → locks citant `echange` tous `libéré` (`lock-champversion-echange-form` livré `aed3292`, `lock-audit-4b17-page-echanges-*`, `lock-t083h`, `lock-audit-e9ad-echanges-id-route`, `lock-t084v0-bouton-suppression` livré `eca8d67`) ; `git status --porcelain --` les 2 cibles → vide (pas de WIP chaud) ; branche `phase-2-conception-design`.
- interdits: toucher à `bouton-suppression.tsx`, aux routes API `echanges`, à `echanges/nouveau`, ou à tout autre fichier.
- statut: `libéré` - `libéré` le 2026-12-31T03:31:00+01:00 - livré `af9d9c6` (page `[id]` calcule `peutSupprimer = estAutorise(session.role, "echanges", "suppression")` → prop ; formulaire `peutSupprimer?: boolean = true` → `afficher={peutSupprimer}` ; `nouveau` inchangé défaut `true`) - QA lint 0 / test 86 fichiers 736/736 / tsc 0 / build 0 verts - rapport final COORD1-vague7.
