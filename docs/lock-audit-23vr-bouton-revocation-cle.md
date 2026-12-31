# Lock audit — src/app/parametres-api/bouton-revocation-cle.tsx

- id : coord-20261230-161304-23VR
- tâche/slug : audit P1 lecture seule (repli, tâches code requièrent GO COORD1)
- fichier cible : src/app/parametres-api/bouton-revocation-cle.tsx
- horodatage : 2026-12-30T17:54:00Z
- statut : libéré (audit P1 livré — 0 P1 / 3 P2 / 3 P3 / 9 Info, aucun code modifié)
- libéré : 2026-12-30T17:58:00Z

## Mode

AUDIT P1 LECTURE SEULE — 0 modification de code, 0 commande npm, 0 commit hors `docs/`.

## Exclusions (zones interdites)

- contacts, documents, prospection, support, webhooks, vitrine, lot25 finance
- `src/lib/auth.ts`, `src/app/api/store/panier/`

## Contrôle d'anti-conflit (avant création, 2026-12-30T17:54:00Z)

- Mémoire : `wmic OS get FreePhysicalMemory` = 8706756 kB (> 2 500 000 kB exigés).
- Locks ACTIFS (`statut : locké` / `locke`) au re-scan `docs/lock-*.md` + grep `statut` :
  `lock-t025-migration-doublon-0022` (drizzle/0022), `lock-t054-clean-locks-exemption-efje`
  (`scripts/clean-locks.ts`), `lock-t055-erreurs-route` (`src/app/api/erreurs/route.ts`),
  `lock-t056` (`src/lib/erreurs.ts`), `lock-audit-4b17-page-echanges-liste`,
  `lock-t024-limiteur-multi-instance` (`src/lib/limiteur.ts`) — **aucun ne cite la cible**.
- Greps : `docs/lock-*.md` sur `revocation|parametres-api` → seul le lock frère
  `lock-audit-23vr-parametres-api-nouvelle-cle.md` (cible différente, **libéré**).
- Jamais audité en cible : les 5 occurrences de `bouton-revocation-cle` dans `docs/` sont du
  contexte uniquement (`coord-audit-parametres-api-20261230.md:22` = consommateur UI de la route
  audité, `coord-coord-20261229-235032-RIAT-report.md:88`, `coord-coord-20261230-000813-m7q9-report.md:96`,
  `coord-coord-20261230-161304-23VR-report.md:685` = « jamais cible ») ; aucun `## Audit P1 —`
  ni section `AUDIT` dédiée ; le balayage 111 pages (`coord-audit-c411-pages-gardes`) ne couvre que
  des `page.tsx` (111 = nombre exact de `page.tsx`), pas ce composant.
- Éligibilité : fichier sous `src/`, non-test, arbre propre (`git status --short` vide sur le chemin),
  hors zones interdites.
- précision COORD1 2026-12-30T23:19:39Z : statut actif = `libéré` (libéré 2026-12-30T17:58:00Z, âge candidat ~321 min non pertinent) → condition cumulée de révocation « toujours locké » non satisfaite → annotation seule, aucune révocation, aucune réécriture d'heure.
