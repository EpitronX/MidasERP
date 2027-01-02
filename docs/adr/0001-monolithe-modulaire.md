# ADR 0001 - Monolithe modulaire et couches par domaine

- **Date** : 2026-12-27
- **Statut** : accepte

## Contexte

MIDAS ERP couvre plusieurs profils (auto-entrepreneur, association, PME,
tiers-lieu) dans une seule application Next.js 16 déjà riche : 412 fichiers
TypeScript, 30 migrations, un registre central et des conteneurs clients. Le
code historique concentre parfois plusieurs responsabilités dans les mêmes
fichiers (par exemple `src/db/schema-metier.ts` ou `src/lib/validation.ts`).
Le document maître demande une architecture modulaire, testable et sans dette
incontrôlée.

## Décision

- Rester sur un **monolithe modulaire** déployé en une seule application Next.js
  (`output: "standalone"`), sans extraction de microservices.
- Organiser chaque domaine métier en quatre couches :
  1. `schema` : contrat de données Zod, source unique du type TypeScript et de
     l'OpenAPI.
  2. `repository` : accès SQL Drizzle isolé, aucun SQL ailleurs.
  3. `service` : logique métier pure, sans I/O, testable en Vitest.
  4. `ui` : composants d'affichage, Server Components par défaut.
- Plafond de 200 lignes par fichier et complexité cyclomatique inférieure à 10
  par fonction pour tout fichier nouveau. Les 12 fichiers existants au-dessus
  du plafond sont gelés : ils ne grossissent plus, un module est extrait à
  chaque modification substantielle.
- Les routes API restent des adaptateurs minces : `verifierDroit`,
  `validerCorps`, appel d'un service ou d'un repository, réponse normalisée.

## Conséquences

- Un seul déploiement et un seul pipeline de tests, complexité opérationnelle
  faible.
- Les évolutions se font par extraction progressive, sans big-bang.
- La règle des 200 lignes demande de la discipline sur les gros modules
  historiques ; elle est vérifiée en revue, puis par Knip et Biome.

## Alternatives

- Microservices par domaine : écarté, coût d'exploitation et de transaction
  disproportionné pour une équipe petite et un déploiement par client.
- Couches globales `repositories/`, `services/`, `components/` sans découpage
  par domaine : écarté, moins lisible et favorise les dépendances croisées.
