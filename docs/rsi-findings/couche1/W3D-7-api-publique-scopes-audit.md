# W3D-7 — Audit RSI : `api-publique-scopes`

**Ordre** : B4-RSI-W3D-7 (COORD-B4 → sous-agent)  
**Périmètre autorisé** : `src/lib/api-publique-scopes.ts`, `src/lib/api-publique-scopes.test.ts`  
**Périmètre interdit (non touché)** : tout autre `src/lib/*`, `drizzle/**`, `next.config.ts`, `package*.json`, fichiers bus, CRAFT-07.

## Fichiers audités

- `src/lib/api-publique-scopes.ts` (20 lignes) — liste fermée des scopes API publique + garde de type.
- `src/lib/api-publique-scopes.test.ts` — tests unitaires (vitest).

## Critères

| # | Critère | Statut | Preuve / note |
|---|---|---|---|
| 1 | Conventions FR, mapping Drizzle | ✅ OK | Noms FR (`scopeValide`, `SCOPES_API_PUBLIQUE_DISPONIBLES`, `ScopeApiPublique`). Commentaires FR, référence D2/D3. Aucun accès DB/Drizzle dans ce module (mapping N/A). |
| 2 | Scopes API publique fermés : `scopeValide` (liste fermée `table:droit`), `estAutoriseParScope` (scopes `table:droit`) | ✅ OK | `SCOPES_API_PUBLIQUE_DISPONIBLES` est un tuple `as const` (liste fermée) au format `table:droit` (6 scopes v1 : evenements/lieux/billets/contacts, lecture/écriture limitées). `scopeValide` est un type guard (`valeur is ScopeApiPublique`) basé sur l'appartenance à cette liste — refuse tout scope hors liste. `estAutoriseParScope` est implémenté dans `src/lib/autorisation.ts` (hors périmètre, non modifié) et utilisé par les routes `/api/public/*` et `/api/public/v1/*` pour contrôler `table:droit` (confirmé par grep) ; cohérent avec la liste fermée. |
| 3 | Tests existants : 3 tests (scope valide/inconnu/arbitraire) | ✅ OK (renforcé) | Les 3 tests d'origine passent. Ajout de 3 tests auto-correctifs (même fichier autorisé) : rejet table valide/droit non exposé (`contacts:ecriture`, `lieux:ecriture`, `evenements:suppression`), rejet formats malformés/vides/casse, assertion du périmètre v1 exact (garde contre ajout/retrait accidentel). Total : 6 tests. |
| 4 | TypeScript strict + ESLint = 0 | ✅ OK (cible) | ESLint ciblé sur les 2 fichiers : 0 erreur (`npx.cmd eslint src/lib/api-publique-scopes.ts src/lib/api-publique-scopes.test.ts`, exit 0). `npx.cmd tsc --noEmit` : exit 1 mais **aucune erreur sur les 2 fichiers audités** ; erreurs préexistantes hors périmètre dans `src/lib/monthly-wrapup.ts` et `src/lib/monthly-wrapup.test.ts` (type `never` sur union de cartes). |

## Exécutions (preuves)

- `npx.cmd vitest run src/lib/api-publique-scopes.test.ts` → **1 fichier, 6/6 tests PASS** (après ajout). Exécution initiale avant correctif : 3/3 PASS.
- `npx.cmd eslint src/lib/api-publique-scopes.ts src/lib/api-publique-scopes.test.ts` → **exit 0, 0 problème**.
- `npx.cmd tsc --noEmit` → erreurs préexistantes uniquement dans `src/lib/monthly-wrapup.ts(248)` et `src/lib/monthly-wrapup.test.ts(151-154)` ; **0 erreur** sur `api-publique-scopes.ts` / `.test.ts`.

## Correctifs auto appliqués

- `src/lib/api-publique-scopes.test.ts` : ajout de 3 tests renforçant la garantie de liste fermée (droit non exposé, formats malformés/casse, périmètre exact v1). Pas de changement de comportement runtime ; aucun correctif nécessaire dans `src/lib/api-publique-scopes.ts` (code minimal, correct, typé strict).

## Anomalies / risques

- **Aucune anomalie bloquante** dans le périmètre audité.
- Note (info, non bloquant) : `scopeValide` accepte `string` (pas `unknown`). Acceptable car les appelants valident/typeront en amont ; un élargissement à `unknown` serait un durcissement défensif mineur mais non requis (et hors besoin constaté).
- Note (hors périmètre, constat) : `estAutoriseParScope` vit dans `src/lib/autorisation.ts` (interdit) — non audité ici, seulement confirmé présent/utilisé. Couvert par audit W2-lib-core-auth.

## Architecture pending (human-in-the-loop)

- **Aucune**.

## Verdict

**PASS** — module conforme (liste fermée `table:droit`, type guard strict, conventions FR, 0 lint, 0 tsc sur cible, 6/6 tests).
