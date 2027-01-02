# RSI6b — Recherche R19 (Config/Env + Seed + Migrations, déploiement démo)

**Date :** 2027-01-02  
**Périmètre :** audit extra-deep « zéro erreur au déploiement de la démo » (config/env, seed, migrations).  
**Méthode :** 3 recherches web ciblées (axes ci-dessous) + synthèse opérationnelle appliquée au constat MidasERP.

---

## Axe 1 — Twelve-factor / parité env & audit de config (dev/prod/demo)

**Question :** Comment éviter les erreurs de déploiement dues aux écarts de variables d'environnement et garantir la parité config entre environnements ?

**Sources (5) :**
1. Twelve-Factor App — Factor III Config (env vars, pas de config dans le repo) : https://12factor.net/config
2. Twelve-Factor App — Factor X Dev/prod parity (mêmes backing services/outils, écarts minimisés) : https://12factor.net/dev-prod-parity
3. Red Hat, « An illustrated guide to 12 Factor Apps » (config injectée via env/fichier indépendant, backing services attachés) : https://www.redhat.com/en/blog/12-factor-app
4. DevExamples, « Configuration Management Across Environments » (schéma + validation au démarrage, `.env.example` comme contrat, fail-fast en CI/déploiement) : https://devexamples.com/articles/configuration-management-across-environments
5. DevOps Training Institute, « Environment Parity: How It Makes Deployments Consistent » (checklist release : même artefact, mêmes versions, config diffère par valeurs/secrets uniquement ; drift détecté) : https://www.devopstraininginstitute.com/blog/how-does-environment-parity-improve-deployment-consistency

**Synthèse :**
- La config qui varie par déploiement doit venir de l'environnement ; le code reste identique. Un `.env.example` versionné est le **contrat** (toute clé ajoutée au même commit) et la CI doit échouer si une variable requise manque (DevExamples). 
- La parité dev/prod (et par extension demo) exige les mêmes mécanismes de déploiement et la même forme de config ; seules les **valeurs** (endpoints, secrets, feature flags, tailles) diffèrent. Une différence qui change le comportement (pas seulement la capacité) doit être justifiée (DevOps Training Institute).
- Validation **au démarrage** (schéma, typage, fail-fast) : une variable mal formée doit casser le boot plutôt que produire une erreur distante au runtime. Les secrets/placeholders ne doivent jamais être confondus avec des valeurs valides.
- Application MidasERP : maintenir un audit automatisé **bidirectionnel** (code ↔ `.env.example` ↔ compose base/prod/demo ↔ script de provisionnement) ; le contrôle actuel ne couvre pas la démo ni le sens inverse ni le code. Les placeholders de démo doivent passer la validation de boot (ou la démo doit utiliser un mode explicitement non-prod).

## Axe 2 — Seed idempotent & données de démo reproductibles

**Question :** Comment rendre les seeds/migrations de données sûrs à rejouer (déploiement démo, réinitialisation) ?

**Sources (5) :**
1. Encore, « How to Seed a Database for Local Development (2026 Guide) » (clé naturelle fixe + `ON CONFLICT DO NOTHING` / upsert → rejouable sans doublon) : https://encore.dev/articles/seed-database-local-development
2. Foundry24, « Idempotent Database Migrations Guide » (DDL `IF NOT EXISTS`/blocs conditionnels ; DML upsert ; UPDATE borné par `WHERE ... IS NULL` ; exécutable N fois) : https://foundry24.io/blog/idempotent-migrations
3. Neon, « How To Maintain Seed Files » (versionner les seeds avec le schéma, revue de PR, automatiser, incrémental, idempotent) : https://neon.com/blog/how-to-maintain-seed-data
4. Prisma docs/tutorial (idempotence via `upsert` sur clé unique, `update:{}` vs forcer les valeurs) : https://tutorialscenter.com/prisma/seeding-and-data-migrations
5. Big Iron, « Seed data and fixtures: the reproducible database state pattern » (CI seed from zero ; dev seed idempotent/re-runnable `INSERT ... ON CONFLICT DO NOTHING`) : http://www.bigiron.cc/guides/seed-data-and-fixtures-the-reproducible-database-state-pattern

**Synthèse :**
- Un seed doit être **idempotent** : 10 exécutions = même état final. Techniques : clé naturelle stable (email/slug), `ON CONFLICT DO NOTHING` ou `UPSERT`, garde `WHERE NOT EXISTS`, ne jamais multiplier des lignes à effet cumulatif.
- Séparer « données de référence/minimales obligatoires » (migration/seed de base) des « données de démo/échantillon » (seed dédié). Les seeds de démo ne doivent jamais se lancer en production sans garde explicite.
- Le seed doit être rejouable après échec partiel : préférer des opérations atomiques par entité et des upserts ; signaler clairement les identifiants générés (mot de passe) et leur caractère non récupérable.
- Application MidasERP : `db:seed` (paliers + compte Brevo) est idempotent (vérifie l'existant). `db:seed-demo` est globalement idempotent (upsert comptes, existence par clé naturelle) mais **régénère le mot de passe** à chaque exécution sans `DEMO_MOT_DE_PASSE` (rotation implicite) — à documenter ; la garde prod (`DEMO_AUTORISER_PRODUCTION`) est correcte. Point bloquant réel : l'image Docker utilisée en démo ne contient pas le code source → seed in-exécutable.

## Axe 3 — Runner de migrations & déploiement base fraîche « zéro erreur »

**Question :** Comment lancer les migrations de façon sûre sur une base fraîche (conteneurisé), sans échec silencieux ni double exécution ?

**Sources (5) :**
1. Kanon, « Run database migrations in Docker in production, safely » (un step avant le démarrage, même image/autre commande ; si au démarrage conteneur → verrou advisory Postgres ; ne jamais migrer au build) : https://kanon.systems/guides/run-database-migrations-in-docker
2. Mustlist (Rida Magrawal), « Node.js Postgres migrations without downtime » (fichiers versionnés, pre-deploy step, advisory lock, transaction + `lock_timeout`, rôle dédié, connexion directe non poolée) : https://ridamagrawal.com/library/db-migrations/node-postgres
3. KickJS, « Migrations in CI and Deployment » (CI prouve la migration ; déploiement applique une fois comme step propre avant le nouveau code ; l'app ne fait que vérifier) : https://forinda.github.io/kick-js/guide/database/ci-deploy.html
4. HostingX / Atlas, « Database Schema Migrations in CI/CD Without Downtime » (lint en PR, migration une fois step dédié avant rollout, pas au startup de l'app ; job idempotent) : https://hostingx.solutions/articles/database-migrations-ci-cd
5. OpenSoftware, « Zero-Downtime Database Migration CI/CD Runbook » (expand/contract, expand avant code dépendant, backfill batché, checks post-migration, rollback plan) : https://opensoftware.cloud/zero-downtime-database-migrations-ci-cd-expand-contract-runbook

**Synthèse :**
- Pattern recommandé : **migrations = step one-shot** avant le démarrage de l'app, même artefact, échec = déploiement stoppé (l'ancien continue). Jamais au build ; éviter au startup multi-réplicas sans verrou advisory.
- Idempotence/traçabilité : journal de migrations (hash + horodatage), skip des déjà appliquées, checksum d'intégrité ; verrou (advisory lock) pour empêcher la double application concurrente. Connexion directe (pas de pooler transactionnel) pour DDL.
- « Zéro erreur sur base fraîche » : la chaîne doit s'appliquer en ordre depuis zéro, avec journal cohérent (chaque entrée ↔ fichier SQL, pas d'orphelin), fichiers SQL propres (pas de BOM/encodage cassé), et la commande de lancement réellement résolue dans l'image.
- Application MidasERP : le runner `appliquer-migrations-autocommit.ts` est idempotent (hash SHA-256 + `created_at`), bookkeep dans `drizzle.__drizzle_migrations`, autocommit (compatible `ADD VALUE`), un statement par chunk — bon. Mais **pas de verrou advisory** (risque de double exécution si deux migrators lancés), et le Dockerfile migrator lance `tsx` (binaire non garanti sur PATH) alors que le cron utilise `npx tsx` ; le compose démo/app dépend bien de `migrate` (one-shot) — schéma correct, exécution fragile.

## Conclusion opérationnelle (transverse)

Les trois axes convergent : **contrat de config explicite + validation au boot + step de migration one-shot idempotent + seed idempotent**. Pour une démo « zéro erreur », le chemin critique est : (1) l'image migrator/seed doit réellement contenir et savoir exécuter ses commandes, (2) les variables requises doivent passer la validation runtime, (3) les placeholders demo ne doivent pas déclencher le fail-fast prod, (4) la séquence migrate → seed → (optionnel admin) est ordonnée et rejouable. C'est précisément là que se situent les bloqueurs identifiés dans l'audit.
