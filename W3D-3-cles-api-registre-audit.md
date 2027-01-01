# W3D-3 — Audit RSI `src/lib/cles-api-registre.ts`

**Ordre** : B4-RSI-W3D-3  
**Périmètre** : `src/lib/cles-api-registre.ts` (seul fichier modifié)  
**Date** : 2026-12-31 (session)

## Résumé

Audit réalisé sur le proxy client vers le registre central pour les clés API (`/api/cles-api`, `/api/cles-api/jeton`). Le module respecte le principe D13 (non bloquant, fail-open). Correctifs mineurs appliqués, aucun point d'architecture bloquant.

## Critères évalués

| Critère | Statut | Détail |
|---|---|---|
| 1. Conventions FR, mapping Drizzle | OK | Noms/types/fonctions en français (`CleApi`, `listerMesClesApi`, `creerMaCleApi`, `revoquerMaCleApi`). Aucun accès Drizzle direct (proxy HTTP registre) — mapping Drizzle non applicable. |
| 2. Proxy registre `/api/cles-api` et `/api/cles-api/jeton` | Corrigé | `/api/cles-api` (GET/POST/PATCH par id) déjà couvert. Manquait le proxy `/api/cles-api/jeton` (POST) : ajouté `emettreJetonCleApi()` + type `JetonCleApi`. |
| 2b. Fail-open D13 (jamais d'exception propagée) | OK | `configuration()` retourne `undefined` si env absente. `appelRegistre()` capture toute erreur (réseau/timeout/JSON) et retourne `undefined`. `revoquerMaCleApi()` capture et retourne `false`. Timeout 5s (`AbortSignal.timeout(5000)`). |
| 3. TypeScript strict + ESLint = 0 | OK | `npx.cmd eslint src/lib/cles-api-registre.ts --max-warnings=0` → exit 0. `npx.cmd tsc --noEmit` : aucune erreur sur `src/lib/cles-api-registre.ts` (erreurs préexistantes hors périmètre dans `src/lib/monthly-wrapup.ts` / `monthly-wrapup.test.ts`). |

## Correctifs appliqués (auto)

1. **Encodage du paramètre de chemin `id`** dans `revoquerMaCleApi` : `id` interpolé directement dans l'URL → `encodeURIComponent(id)` (cohérent avec l'encodage de `clientId` côté liste).
2. **Ajout du proxy jeton** `/api/cles-api/jeton` : nouveau type exporté `JetonCleApi` (`jeton`, `expiresAt`, `scopes`) et fonction `emettreJetonCleApi(secret)` — fail-open (`undefined` si config absente ou erreur registre), POST JSON `{ clientId, secret }`.
3. **Aucune signature existante modifiée** : `listerMesClesApi`, `creerMaCleApi`, `revoquerMaCleApi` conservent leurs contrats (usages existants dans `src/app/parametres-api/page.tsx`, `src/app/api/parametres-api/cles/route.ts`, `src/app/api/parametres-api/cles/[id]/route.ts`).

## Points constatés (sans correctif / hors périmètre)

- **Double lecture de `configuration()`** dans `listerMesClesApi`/`creerMaCleApi`/`revoquerMaCleApi` (la fonction l'appelle puis `appelRegistre` la relit). Redondant mais inoffensif et nécessaire pour accéder à `clientId` avant construction du chemin/body ; pas de changement pour éviter une refactorisation plus large.
- **Pas de validation runtime du payload registre** (cast `as T` après `response.json()`). Cohérent avec le pattern proxy fail-open existant ; une validation zod côté client serait un durcissement défensif mais impliquerait un choix de schéma partagé (à arbitrer).
- **`creerMaCleApi` retourne un type inline** (pas de type nommé exporté). Lisible en l'état ; nommage possible si réutilisé.
- **Route registre `/api/cles-api/jeton`** contient des commentaires mojibake (constaté en lecture de contexte) — hors périmètre (fichier interdit).

## Architecture pending (human-in-the-loop)

- Aucun. Les changements sont locaux, additifs et rétrocompatibles.

## Validation

- ESLint (fichier ciblé) : **PASS** (0 warning/erreur).
- TypeScript : **PASS pour ce fichier** (aucune erreur `tsc --noEmit` ne référence `cles-api-registre.ts`) ; échecs globaux préexistants hors périmètre : `src/lib/monthly-wrapup.ts` / `src/lib/monthly-wrapup.test.ts`.

## Fichiers touchés

- `src/lib/cles-api-registre.ts` (modifié)
- `W3D-3-cles-api-registre-audit.md` (rapport créé)
