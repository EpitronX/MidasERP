# Lock — T-084V1 bouton suppression conditionné cotisations + consentements (COORD1-vague7)

- statut : `locké`
- owner : `COORD1-vague7`
- tâche : T-084V1 — prop `peutSupprimer` (MATRICE admin seul) sur les pages `[id]` → forward `afficher={peutSupprimer}` au `<BoutonSuppression>` des formulaires
- fichiers cibles (4) :
  - `src/app/cotisations/[id]/page.tsx`
  - `src/app/cotisations/cotisation-form.tsx`
  - `src/app/consentements/[id]/page.tsx`
  - `src/app/consentements/consentement-form.tsx` (chemin réel vérifié par glob, pas sous `[id]/`)
- exclusions : `*/nouveau/page.tsx`, routes API, `src/lib/autorisation.ts`, `bouton-suppression.tsx`
- antécédent anti-collision : grep `cotisation|consentement` dans `docs/lock-*.md` → locks concernant les cibles tous `libéré` (t083c, t083f, p1-finance, champversion) ou `annulé` (t089) ; `git status --porcelain` sur les 4 cibles → propre ; mtimes 12/27–12/31 (pas chaud).
