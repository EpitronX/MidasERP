# Lock — C1 garde de rôle page /modules (COORD1 vague 5)

- tache/slug : C1 correction GO COORD1 — garde de rôle `src/app/modules/page.tsx`
- fichier cible : `src/app/modules/page.tsx` (shell 14 lignes rendant `<ModerationModules/>`)
- owner : `COORD1-vague5`
- statut : `libéré`
- acquis le : 2026-12-31 (heure locale session)
- libéré : 2026-12-31 — livré par le commit `a86a678` (QA lint/test/tsc/build 4/4 vert)
- périmètre : fichier seul — `moderation-modules.tsx`, `modules-actifs/**`, routes API, `barre-navigation.tsx`, `src/lib/validation.ts` INTERDITS

## Anti-collision (avant acquisition)

- glob `docs/lock-*.md` grep `modules/page|app/modules` → **0 occurrence**.
- Locks `statut: locké` au re-scan (`lock-t025`, `lock-t048f`, `lock-t055-erreurs-route`, `lock-t056`, `lock-drizzle`, `lock-champversion-*`, `lock-p1-support-pages-garde`, `lock-p1-finance-pages-garde`, `lock-audit-4b17-page-store-proposer`, `lock-coord-git`…) : **aucun ne cite `src/app/modules/page.tsx`**.
- `git status --porcelain -- src/app/modules/page.tsx` → vide (working tree propre).
- mtime `src/app/modules/page.tsx` → 2026-12-27 21:50:58 (froid, pas de travail en cours).

## Patron repris

`src/app/erreurs/page.tsx:14-22` — `await cookies()` + `verifierJetonSession` (`src/lib/auth.ts:164`) + `redirect("/")`, avec `session.role !== "administrateur"` (MATRICE `src/lib/autorisation.ts:182-184` : table `modules` = admin seul).
