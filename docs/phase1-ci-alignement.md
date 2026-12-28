# Phase 1 – Alignement de la CI

## Contexte actuel
- La chaîne CI s’exécute dans l’ordre suivant : **lint → test → build → audit**.
- Aucun script dédié **typecheck** n’est présent (voir A5).
- L’analyse statique avec **Biome** ou **Knip** est préconisée mais reste **non bloquante** : elle peut être ajoutée sans impacter le fonctionnement actuel.

## Points à retenir
1. **Lint** : vérifie la conformité du code (ESLint/Prettier).  
2. **Test** : exécute les tests unitaires Vitest (environ 154 tests).  
3. **Build** : compile le projet Next.js 16 (App Router) en mode standalone.  
4. **Audit** : lance `npm audit --audit-level=high` pour détecter les vulnérabilités.  
5. **Manque** : script **typecheck** (ex. `npx tsc --noEmit`) – à ajouter pour garantir la compilation TypeScript sans erreur.  
6. **Proposition** : intégrer **Biome** ou **Knip** en mode non bloquant (ex. via un job supplémentaire dans la CI) afin d’enrichir la qualité du code sans ralentir le pipeline.

## Actions recommandées
- [ ] Créer le script `typecheck` dans `package.json` (`"typecheck": "tsc --noEmit"`).  
- [ ] Ajouter un job **typecheck** à la configuration CI (ex. GitHub Actions, GitLab CI) après le build.  
- [ ] Évaluer l’ajout de **Biome** ou **Knip** comme étape optionnelle (ex. `npm run biome`) et la documenter dans le README.  

*Cette note vise à aligner la documentation CI avec les exigences du projet et à préparer les évolutions futures sans casser le fonctionnement actuel.*