# Phase 1 QA Checklist

## Commandes d'entrée (npm scripts)

| Étape | Commande | Note |
|-------|----------|------|
| **Lint** | `npm run lint` | Exécute `eslint .` via flat config (`eslint.config.mjs`). Ignore `.next`, `node_modules`, `drizzle`, `public/sw.js`. |
| **Typecheck** | `npm run build` | `next build` effectue le typecheck via `tsc --noEmit`. Pas de script `typecheck` séparé. |
| **Test** | `npm test` | Exécute `vitest run` dans l'environnement `node` (pas de jsdom, pas de tests React). Fichiers colocalisés `src/**/*.test.ts`. |
| **Build** | `npm run build` | Construction Next.js en mode `output: "standalone"` (React 19, TypeScript strict, Drizzle ORM). |

## Commandes de fallback (node_modules/.bin)

Si les scripts npm ne sont pas disponibles, utiliser les binaires directement :

| Outil | Chemin fallback |
|-------|-----------------|
| eslint | `node_modules/.bin/eslint` |
| tsc | `node_modules/.bin/tsc --noEmit` |
| vitest | `node_modules/.bin/vitest run` |
| next | `node_modules/.bin/next` |
| drizzle-kit | `node_modules/.bin/drizzle-kit` |
| knip | `node_modules/.bin/knip` |
| biome | `node_modules/.bin/biome` |
| tsx | `node_modules/.bin/tsx` |
| drizzle-studio | `node_modules/.bin/drizzle-kit studio` |

## Ordre d'exécution (CI)

1. `npm run lint` — vérification de la qualité du code
2. `npm run build` — typecheck + build Next.js (englobe le typecheck)
3. `npm test` — suite unitaire Vitest

## Points de vigilance

- **Lint** : respecter le style français (tables/colonnes SQL en snake_case, champs TS en camelCase avec mapping Drizzle). Vérifier les ignore patterns dans `eslint.config.mjs`.
- **Typecheck** : `npm run build` typecheck le projet ; en fallback, `npx tsc --noEmit` fonctionne mais n'applique pas les règles Next.js spécifiques.
- **Test** : seuls les tests unitaires colocalisés sont attendus (26 fichiers, ~154 tests). Aucune base Postgres ni tests HTTP réels dans l'environnement Vitest `node`.
- **Build** : la CI exécute aussi `npm audit --audit-level=high` avant lint. Le build doit réussir sans erreur pour valider la phase 1.