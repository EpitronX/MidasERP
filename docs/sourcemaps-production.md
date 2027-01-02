# Sourcemaps navigateur en production

## État actuel (vérifié 2027-01-01)

- `next.config.ts` ne définit **pas** `productionBrowserSourceMaps` (valeur par défaut Next.js : `false`).
- Aucune variable d'environnement ne pilote cette option (`.env.example` et le code ne contiennent aucune référence à `sourcemap` / `productionBrowserSourceMaps`).
- **`next.config.ts` est classé B1 (interdit de modification par agent)** : ce fichier ne doit pas être modifié sans décision opérateur/coordination.

**Conclusion :** la génération de sourcemaps navigateur en production n'est **pas configurable via env** aujourd'hui. Elle nécessite une modification explicite de `next.config.ts` (gelée B1).

## Procédure opérateur (quand nécessaire)

### Option A — Activation ponctuelle (debug production)

1. Sur une branche/commit de travail **explicitement autorisé** (décision COORD1/opérateur), éditer `next.config.ts` et ajouter :
   ```ts
   const nextConfig: NextConfig = {
     output: "standalone",
     productionBrowserSourceMaps: true, // temporaire — debug uniquement
     // ...reste de la config
   };
   ```
2. Rebuilder l'image (`npm run build` / image Docker) puis déployer.
3. Reproduire le bug, collecter les stack traces lisibles côté navigateur.
4. **Revert immédiat** de la modification (ne pas laisser `true` en production par défaut).

### Option B — Rendre configurable via env (changement code, hors B1)

Si l'opérateur décide de lever le gel B1 sur `next.config.ts`, le branchement recommandé est :
```ts
productionBrowserSourceMaps: process.env.NEXT_PRODUCTION_BROWSER_SOURCE_MAPS === "true",
```
Puis déclarer dans `.env.example` :
```env
# Sourcemaps navigateur en prod (debug ponctuel uniquement). Défaut: false.
NEXT_PRODUCTION_BROWSER_SOURCE_MAPS=false
```
Et documenter dans le runbook d'exploitation. **Ce changement n'a pas été appliqué** (B1, interdit).

## Risques / précautions

- `true` expose le code source client dans le navigateur (lisibilité du bundle). À réserver à un diagnostic ponctuel ou un environnement non sensible.
- Coût : augmentation du temps de build et de la taille des artefacts `.map`.
- Ne jamais activer par défaut en production publique sans arbitrage sécurité explicite.

## Références

- Next.js — `productionBrowserSourceMaps` : https://nextjs.org/docs/app/api-reference/config/next-config-js/productionBrowserSourceMaps
- Fichier concerné (B1, lecture seule pour cet audit) : `next.config.ts`
- Checklist opérateur : `docs/livraison-checklist-operateur.md` (section 5, item sourcemaps)
