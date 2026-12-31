# Lock T-084V2 — bouton suppression conditionné au droit artistes

- slug: lock-t084v2-artistes
- statut: libéré
- libéré: 2026-12-31T03:37:00+01:00 (QA vert : lint → test 86 fichiers → typecheck → build)
- agent: subagent T-084V2 (miho)
- fichiers:
  - `src/app/artistes/[id]/page.tsx`
  - `src/app/artistes/[id]/artiste-form.tsx`
- hors périmètre (WIP d'autrui, ne jamais toucher): `src/app/artistes/nouveau/*`
- motif: calqué sur `mouvements` (commit `2eb2b29`) — prop `peutSupprimer` calculée via
  `estAutorise(session.role, "artistes", "suppression")` sur la page `[id]`, forwardée en
  `afficher={peutSupprimer}` par le formulaire (préréquis V0 `eca8d67` : `bouton-suppression.tsx`
  accepte `afficher?: boolean = true`).
- étape 0: locks glob `docs/lock-*.md` grep `artiste` → locks sur cibles `lock-audit-23vr-artiste-form`
  et `lock-t083h-artistes-echanges-garde` = `libéré` ; `git status --porcelain --` les 2 cibles = vide.
- libéré: (à compléter à la fin de la tâche)
