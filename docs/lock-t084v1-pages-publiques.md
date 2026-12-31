# Lock — T-084V1 bouton suppression conditionne au droit pages-publiques (GO COORD1)

- id/owner : `COORD1-vague7`
- tâche/slug : T-084V1 — conditionner le bouton suppression au droit `pagesPubliques:suppression` (MATRICE admin seul)
- horodatage : 2026-12-31T09:00:00+01:00 (UTC+1)
- statut : libéré
- horodatage de libération : 2026-12-31T03:35:00+01:00 (UTC+1)
- note de libération : correctif livré commit `c21623b` (2 fichiers, +17/−2) — QA : lint ciblé 2/2 OK (échec lint global = WIP hors périmètre `consentements`/`cotisations` prouvé `git show HEAD:<f>`), test 86 fichiers / 736 tests OK, tsc OK, build OK (attente builds concurrents)
- GO : COORD1 T-084V1

## Périmètre (exact — ÉCRITURE)

- `src/app/pages-publiques/[id]/page.tsx`
- `src/app/pages-publiques/[id]/page-publique-form.tsx`
- Lock transitoire docs : ce fichier (création + libération en fin de tâche)

## Exclusions (zones interdites, NON ouvertes par ce lock)

- `src/app/pages-publiques/page.tsx`, `src/app/pages-publiques/nouveau/page.tsx` — inchangés
- `src/components/bouton-suppression.tsx` — livré en V0 (commit `eca8d67`), non modifié
- `src/lib/autorisation.ts` (MATRICE), `src/lib/auth.ts` — lecture seule
- Zones interdites classiques : contacts, documents, prospection, support, webhooks, vitrine, finance, store, `src/app/api/**`
- Aucun commit hors des fichiers listés + ce lock

## Prérequis V0 vérifié

- `src/components/bouton-suppression.tsx` accepte `afficher?: boolean = true` (commit `eca8d67`)

## Contrôle anti-conflit (avant création, 2026-12-31T09:00:00+01:00)

- Mémoire : `wmic OS get FreePhysicalMemory` = 8261912 KB (> 2 500 000 KB exigés).
- `git status --porcelain` sur les 2 cibles : **propre** (aucune entrée).
- Locks `statut: locké` au re-scan `docs/lock-*.md` (grep `statut\s*:\s*lock`) : `lock-t025-migration-doublon-0022`, `lock-fix-webhooks-abonnements-id`, `lock-champversion-*` (paiement/financement/échange), `lock-p1b-materiel-form-version`, `lock-t056`, `lock-drizzle` — **aucun ne cite `src/app/pages-publiques/[id]/**`**.
- Greps `docs/lock-*.md` sur `pages-publiques` : `lock-audit-ff3b-pages-publiques` (**libéré**), `lock-t083j-metier2-garde` (**libéré**), `lock-t089-gardes-nouveau` (**annulé**, cible `nouveau/` hors périmètre), `lock-audit-hdz4-communaute` (hors périmètre) — aucun actif sur les 2 cibles.
