## Description

<!-- Que fait cette PR et pourquoi ? (1-3 phrases) -->

## Checklist

### Qualité (ordre CI)

- [ ] `npm run lint` passe
- [ ] Typecheck OK (`npm run build`, sinon `npx tsc --noEmit`)
- [ ] `npm test` passe (tests unitaires colocalisés `src/**/*.test.ts`)
- [ ] `npm run build` passe

### Base de données

- [ ] Sans objet — aucune modification du schéma
- [ ] Schéma modifié : `npm run db:generate` effectué et SQL généré relu
- [ ] Migration **additive uniquement** (aucune suppression de données, migration déjà appliquée non modifiée)

### Sécurité

- [ ] Nouvelles routes API : `verifierDroit(request, "<table>", "<droit>")` en tête, table présente dans la `MATRICE` (`src/lib/autorisation.ts`)
- [ ] Corps de requête validé par un schéma zod (`src/lib/validation.ts`, `validerCorps`)
- [ ] Pas de secret en dur ni de secret optionnel requis ; nouvelles variables documentées dans `.env.example` (et `docker-compose.prod.yml` / `scripts/provisionner-client.sh` si utiles au conteneur client)
- [ ] En-têtes de sécurité (`next.config.ts`) inchangés, ou ajustement justifié dans la description
