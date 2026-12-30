# Lock — Audit OpenAPI `/api/public/docs` (`src/app/api/public/docs/route.ts`)

- **Identifiant de coordination** : `coord-20261229-233403-do0t`
- **Slug** : `audit-public-docs`
- **Cible audité** : `src/app/api/public/docs/route.ts`
- **Horodatage (date-heure locale)** : 2026-12-30 13:57:52
- **Statut** : 🔓 **libéré — libéré le 14:22 — audit P1 livré**
- **Périmètre contextuel** : `src/lib/validation.ts` (schémas zod exportés vers le document), `src/lib/api-publique-scopes.ts` (scopes listés dans la description), `src/lib/jeton-api-publique.ts` (schéma de jeton décrit dans `securitySchemes`), consommateurs `src/lib/page-docs-api.ts` + `src/app/api/docs/route.ts`
- **Focus** : génération OpenAPI via `z.toJSONSchema` (zod v4) — fuite de schémas internes sensibles (secrets, colonnes internes, chemins non publics), injection, DoS (réponse volumineuse / régénération coûteuse), authentification (public par design ?), en-têtes de cache

> Ce verrou garantit qu'un seul sous-agent travaille sur ce fichier. Toute autre session doit lire ce document avant d'intervenir sur la cible.
