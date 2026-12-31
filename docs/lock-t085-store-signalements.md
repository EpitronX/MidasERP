# Lock — T-085 (route signalements store : limiteur POST + filtre statut)

- id : coord-20261230-160431-c411
- owner : COORD1-vague7 (repris de coord-20261230-160431-c411)
- tâche : T-085 (P2, `docs/coord-tasks.md:195`)
- périmètre : `src/app/api/store/modules/[slug]/signalements/route.ts` (racine, POST de soumission publique) + son test colocalisé s'il existe (`route.test.ts` absent aujourd'hui — création autorisée dans ce périmètre). Lecture seule du reste du dépôt (voisins `signalements/[signalementId]/route.ts`, `src/lib/limiteur.ts` sous lock T-024, `src/lib/limiteur-api-publique.ts`, `src/lib/validation.ts` sous lock T-063).
- horodatage : 2026-12-31T07:45:00+01:00
- statut : libéré — libéré le 2026-12-31T09:15:00+01:00 — GO Q123 implémenté, commit `44ffad0` (rate-limit 5/15 min par IP + filtre `statut = "approuve"` anti-oracle + `route.test.ts` 7 tests), QA lint → 723 tests → tsc → build OK — historique : locké (audit c411) → libéré 07:55:30 (audit livré) → locké 09:05 (GO Q123, COORD1-vague7) → libéré 09:15 (implémentation livrée)
- branche : `phase-2-conception-design`
- mode : audit lecture seule d'abord (0 fichier code modifié, 0 commande npm pendant la phase d'audit)
- QA : `npm run lint` → `npm test` → `npx tsc --noEmit` → `npm run build` avant commit (ordre CI, AGENTS.md)

## Notes

- `src/app/api/store/modules/[id]/signalements/route.ts` **n'existe pas** : seule la variante `[slug]` existe (cible unique).
- Verrous actifs (`statut: locké`) au re-scan `docs/lock-*.md` + grep `statut` : `lock-t024-limiteur-multi-instance` (`src/lib/limiteur.ts` — **appelable mais non modifiable**), `lock-t025` (`drizzle/0022`), `lock-t056` (`src/lib/erreurs.ts`), `lock-drizzle` (`drizzle/`), `lock-champversion-*` (paiement/financement/échange), `lock-p1b-materiel-form-version` — **aucun ne cite `src/app/api/store/modules/[slug]/signalements/route.ts`** (les deux locks qui la citent en contexte, `lock-audit-hdz4-store-signalements-id` et `lock-audit-hdz4-store-revue`, sont `libéré`).
- T-085 mentionne « GO séparé requis » : ce lock ouvre l'audit lecture seule ; toute écriture de code reste subordonnée au GO COORD1.
