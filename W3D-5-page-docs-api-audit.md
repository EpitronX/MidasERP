# W3D-5 — Audit RSI `src/lib/page-docs-api.ts`

**Mission** : B4-RSI-W3D-5 (COORD-B4 → sous-agent)  
**Périmètre audité (unique)** : `src/lib/page-docs-api.ts`  
**Fichiers interdits respectés** : aucun autre `src/lib/*` lu/édité ; aucun `drizzle/**`, `next.config.ts`, `package*.json`, fichier bus, CRAFT-07 touché.  
**Date** : 2027-01-01

---

## 1) Résumé exécutif

| Critère | Statut | Détail |
|---|---|---|
| Conventions FR, mapping Drizzle | ✅ Conforme | Nommage FR (`echapperAttribut`, `pageDocumentationApi`), commentaires FR, aucun accès DB/Drizzle (mapping non applicable). |
| OpenAPI 3.1 généré depuis Zod v4 (`z.toJSONSchema`) | ✅ Conforme (au niveau système) / ⚠️ critère mal ciblé pour ce fichier | `GET /api/public/docs` (`src/app/api/public/docs/route.ts`) génère bien un document OpenAPI 3.1 via `z.toJSONSchema` (Zod v4) sur 5 schémas (`evenementSchema`, `lieuSchema`, `billetSchema`, `contactSchema`, `demandeAmeliorationSchema`). `page-docs-api.ts` ne génère pas l'OpenAPI : il génère la page HTML Scalar qui pointe vers `/api/public/docs`. Responsabilité correcte. |
| TypeScript strict + ESLint = 0 | ✅ Conforme (fichier cible) | `npx.cmd eslint src/lib/page-docs-api.ts` : 0 erreur. `npx.cmd tsc --noEmit` : erreurs préexistantes hors périmètre dans `src/lib/monthly-wrapup.ts` / `src/lib/monthly-wrapup.test.ts` (0 erreur liée à `page-docs-api.ts`). |
| Tests unitaires cible | ✅ PASS | `npx.cmd vitest run src/lib/page-docs-api.test.ts` : 1 fichier, 2 tests PASS. |

---

## 2) Audit détaillé

### 2.1 Rôle du fichier (vérifié)
- `page-docs-api.ts` expose `pageDocumentationApi(urlOpenApi: string): string` qui retourne une page HTML complète (`<!doctype html>`, `lang="fr"`, `meta robots noindex`) embarquant Scalar (`@scalar/api-reference` via CDN jsDelivr) et lui passant l'URL OpenAPI via `data-url`.
- Consommateur : `src/app/api/docs/route.ts` → `GET /api/docs` sert ce HTML avec `content-type: text/html; charset=utf-8`, `x-frame-options: DENY`, `x-content-type-options: nosniff` (route hors périmètre, lecture de contexte uniquement).
- Source OpenAPI : `src/app/api/public/docs/route.ts` → `GET /api/public/docs` retourne un document `openapi: "3.1.0"` généré par `z.toJSONSchema(...)` (Zod v4 natif, dépendance déjà présente). Rate-limité (`public:docs:lecture`, 360/min). Vérifié en lecture.

### 2.2 Conventions / typage
- TypeScript strict : signature typée explicitement (`string -> string`), pas de `any`, pas d'assertion.
- Conventions FR respectées (noms, commentaires, JSDoc implicite par commentaire).
- Fonction pure, sans effet de bord, testable unitairement (pattern attendu AGENTS.md).
- Pas de logique métier/Drizzle : aucun mapping à vérifier.

### 2.3 Sécurité (XSS / injection HTML)
- **Point positif** : l'URL est échappée avant interpolation dans l'attribut HTML (`data-url="${url}"`) via `echapperAttribut`. Échappe `&`, `"`, `<`, `>`.
- **Correctif auto appliqué** : ajout de l'échappement de l'apostrophe (`'` → `&#39;`) pour défense en profondeur (attribut actuellement en guillemets doubles, donc sans impact fonctionnel ; durcit le helper contre une réutilisation future en attribut simple-quote).

### 2.4 Critère « génération doc depuis schémas Zod v4 »
- Le libellé du critère cite `page-docs-api.ts` comme générateur « depuis schémas Zod v4 », ce qui ne correspond pas à la responsabilité réelle du fichier (wrapper HTML Scalar). La génération Zod v4 → OpenAPI 3.1 est bien implémentée, mais dans `src/app/api/public/docs/route.ts` (vérifié : `z.toJSONSchema` sur les 5 schémas de `@/lib/validation`).
- **Aucun correctif de code pertinent dans `page-docs-api.ts`** : déplacer la génération OpenAPI dans ce fichier serait un refactor d'architecture (et toucherait la route interdite). À traiter comme décision d'architecture si souhaité.

---

## 3) Correctifs auto appliqués

| Fichier | Ligne(s) | Correctif | Justification | Risque |
|---|---:|---|---|---|
| `src/lib/page-docs-api.ts` | 5-12 | Ajout `.replace(/'/g, "&#39;")` dans `echapperAttribut` | Défense en profondeur contre injection d'attribut (quote simple) ; aucun changement de sortie pour les entrées actuelles/testées. | Nul (tests PASS). |

Diff conceptuel (1 remplacement) :
```ts
// avant
.replace(/"/g, "&quot;")
.replace(/</g, "&lt;")
// après
.replace(/"/g, "&quot;")
.replace(/'/g, "&#39;")
.replace(/</g, "&lt;")
```

---

## 4) Architecture / points en attente (non auto-corrigés)

1. **Dépendance CDN non épinglée / sans SRI** (sévérité : moyenne, supply-chain).
   - `https://cdn.jsdelivr.net/npm/@scalar/api-reference` sans version figée ni attribut `integrity`/`crossorigin`.
   - **Non corrigé** : le test `src/lib/page-docs-api.test.ts` (hors périmètre, interdit) asserte l'URL exacte ; épingler la version ou ajouter SRI casserait le test. Action recommandée : épingler une version approuvée (`@scalar/api-reference@<version>`) + SRI + mettre à jour le test en une vague coordonnée.
2. **CSP / politique script CDN** (sévérité : info).
   - La route `/api/docs` pose `X-Frame-Options` et `X-Content-Type-Options` mais pas de `Content-Security-Policy`. L'ajout d'une CSP stricte devrait autoriser `cdn.jsdelivr.net` (script) ; décision d'architecture hors périmètre fichier.
3. **Critère mission ambigu** (« génération doc depuis schémas Zod v4 » attribuée à `page-docs-api.ts`).
   - Constat : génération Zod v4 effectivement en place dans `/api/public/docs/route.ts` (conforme). Aucune action code sur `page-docs-api.ts` ; à clarifier côté spec si l'intention était d'auditer la route.

---

## 5) Vérifications exécutées (preuves)

- `read src/lib/page-docs-api.ts` : 29 lignes, fonction pure.
- `grep page-docs-api|z.toJSONSchema` (src) : usages confirmés (`api/docs/route.ts`, `api/public/docs/route.ts`, test).
- `npx.cmd eslint src/lib/page-docs-api.ts` : **exit 0, sortie vide**.
- `npx.cmd vitest run src/lib/page-docs-api.test.ts` : **1 passed (1) / 2 passed (2)**.
- `npx.cmd tsc --noEmit` filtré `page-docs-api` : **aucune correspondance** (les erreurs TS globales restantes sont dans `monthly-wrapup.ts`/`.test.ts`, hors périmètre).

---

## 6) Verdict

**PASS (périmètre `page-docs-api.ts`)** — fichier conforme FR/TS strict/ESLint, rôle clair (HTML Scalar), échappement HTML renforcé (correctif auto mineur). La conformité OpenAPI 3.1 + Zod v4 `z.toJSONSchema` est vérifiée sur la route `/api/public/docs` qui alimente cette page. Deux points d'architecture restent en attente (CDN non épinglé/SRI, CSP) et nécessitent une décision coordonnée (test hors périmètre).
