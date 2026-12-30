# Phase 4 — T-016 : plan des tests d'intégration bout-en-bout

## Objectif

Valider les flux bout-en-bout du registre central (store de modules, commandes,
paiement, administration) et l'intégrité des données après migration, de
manière reproductible en CI et rejouable avant chaque go-live.

Trois niveaux de vérification, du plus rapide au plus réaliste :

1. **Tests unitaires Vitest** (`src/**/*.test.ts`, 26 fichiers, ~154 tests) :
   logique pure par fonction (validation zod, autorisation RBAC, quotas…).
   Déjà en place — ils ne sont pas réécrits, ils sont maintenus (non-régression).
2. **Simulation des flux au niveau données** (`scripts/test-integration.ts`,
   livré par cette tâche) : chaque scénario S-001…S-005 rejoue, sur une base de
   test dédiée, les mêmes transitions d'état que les routes API effectuent
   (insertions, mises à jour conditionnelles, contraintes, audit immuable), et
   vérifie l'intégrité du schéma et des données après migration.
3. **Tests E2E HTTP réels** (Playwright, `npm run test:e2e`, dossier `e2e/`) :
   parcours complets sur l'application buildée (session, cookies, RBAC,
   rendu UI). Réservé aux parcours critiques déjà couverts (connexion,
   événements, billets) et à étendre aux parcours store si nécessaire.

## Scénarios identifiés

| ID | Scénario | Niveau | Outils |
|---|---|---|---|
| S-001 | Création commande → paiement → remboursement | Données + E2E | `scripts/test-integration.ts` + Playwright |
| S-002 | Activation module gratuit → exécution | Données + E2E | `scripts/test-integration.ts` + Playwright |
| S-003 | Soumission module → revue → approbation | Données + E2E | `scripts/test-integration.ts` + Playwright |
| S-004 | Signalement → traitement → résolution | Données + E2E | `scripts/test-integration.ts` + Playwright |
| S-005 | Migration données → vérification intégrité | Schéma + données | `scripts/test-integration.ts` + `scripts/test-migration.ts` |

### S-001 — Création commande → paiement → remboursement

Flux store payant (D5 : abonnement Stripe récurrent, ici la machine à états
`commandes_modules` est validée sans Stripe).

| Étape | Route | Effet attendu |
|---|---|---|
| 1. Création | `POST /api/store/commandes` | Commande `en_attente`, montant total = somme des lignes, entrée `audit_log` (action `creation`) dans la même transaction (`creerAvecAudit`). |
| 2. Paiement | `POST /api/store/commandes/[id]/paiement` | `en_attente` → `payee`, `payee_le` horodaté. |
| 3. Remboursement | `POST /api/store/commandes/[id]/rembourser` | `payee` → `remboursee`. |

Garde-fous vérifiés : 401 non authentifié, 403 commande d'un autre compte,
409 déjà payée / pas payée (remboursement impossible sur `en_attente`),
404 sous-domaine ou module inconnu, 400 panier vide.

### S-002 — Activation module gratuit → exécution

Flux d'activation sans paiement (les modules payants passent par le panier,
S-001) puis d'exécution côté conteneur client (D13).

| Étape | Route | Effet attendu |
|---|---|---|
| 1. Activation | `POST /api/store/modules/[slug]/activer` | Abonnement `prix_mensuel_centimes = 0`, `actif = true` ; upsert idempotent sur `(client_id, module_id)` (201 création, 200 réactivation). |
| 2. Exécution | `POST /api/store/modules/[slug]/executer` | Porte d'exécution : module `approuve` + abonnement actif + version approuvée avec binaire WASM (`wasm_chemin`) ; exécution dans la sandbox (`src/lib/modules-sandbox.ts`). |

Garde-fous vérifiés : 401 `x-registre-secret` absent/invalide, 503
`REGISTRE_SECRET` non configuré, 403 client sans abonnement, 404 module payant
(« passer par le panier »), 409 aucun binaire approuvé, 422 échec sandbox.
L'exécution WASM effective est couverte par les tests unitaires de
`src/lib/modules-sandbox` et par les E2E Playwright ; la simulation ici valide
la porte d'exécution au niveau données.

### S-003 — Soumission module → revue → approbation

Flux communautaire (blog.midaserp → store).

| Étape | Route | Effet attendu |
|---|---|---|
| 1. Soumission | `POST /api/store/modules` | Auteur créé (ou réutilisé), module `soumis`, version `en_revue`. Jamais publié directement. |
| 2. Revue | `PATCH /api/store/modules/[slug]/revue` | Module `approuve` (ou `rejete`) ; capacités approuvées = sous-ensemble des capacités demandées (liste fermée D3, `src/lib/modules-capacites.ts`). |
| 3. Catalogue | `GET /api/store/modules` | Seul le module `approuve` apparaît dans le catalogue public. |

Garde-fous vérifiés : 400 charte de publication non acceptée (version
courante obligatoire), 409 slug déjà utilisé (contrainte UNIQUE), 401/403 sur
la revue (RBAC `modules` en écriture).

### S-004 — Signalement → traitement → résolution

Modération publique d'un module publié.

| Étape | Route | Effet attendu |
|---|---|---|
| 1. Signalement | `POST /api/store/modules/[slug]/signalements` | Public (sans session), signalement né au statut `ouvert`. |
| 2. Traitement | `PATCH /api/store/modules/[slug]/signalements/[signalementId]` | `ouvert` → `en_cours` → `resolu` (ou `rejete`), avec `traite_par` et `traite_le`. |

Garde-fous vérifiés : 400 motif manquant, statut hors enum refusé par
PostgreSQL, 401 traitement sans session, 404 signalement introuvable.

### S-005 — Migration données → vérification intégrité

Complète `scripts/test-migration.ts` (T-015) côté contenu :

- **Schéma après migration** : compteur `__drizzle_migrations` égal au journal,
  nombre minimal de tables, présence des tables clés (registre, métier, store,
  audit, webhooks, devises).
- **Données après simulation des flux** : aucun orphelin
  (`lignes_commande_modules`, `commandes_modules`, `abonnements_modules`,
  `modules_signalements`, `modules_versions` → parents existants), cohérence
  des montants (`montant_total_centimes` = somme des lignes de chaque commande),
  `audit_log` immuable (trigger `audit_log_immuable` présent, UPDATE refusé).

## Environnement de test

- **Base de test dédiée** via `DATABASE_URL_TEST` (serveur Postgres de test ;
  la base cible `midaserp_test_integration` est créée puis détruite par le
  script). Refus explicite si `DATABASE_URL_TEST` = `DATABASE_URL` ou si le nom
  de la base ne contient pas « test » (mêmes garde-fous que
  `scripts/test-migration.ts`). **Jamais de base de production.**
- Variables optionnelles : `TEST_INTEGRATION_BASE` (nom de la base cible).
- **Fixtures** créées par le script sur la base de test : client de test +
  déploiement (sous-domaine dédié), module payant (1500 centimes) et module
  gratuit approuvés, auteur communautaire, charte de publication courante.
- **E2E Playwright** : `DATABASE_URL` pointe sur une base de test dédiée
  (jamais la production) + `SESSION_SECRET` ; `e2e/global-setup.ts` applique
  les migrations et crée le compte administrateur de test.

## Outils

- **Vitest** (`npm test`) : tests unitaires existants — non-régression ;
  l'audit statique de `scripts/test-integration.ts` (routes et schémas zod
  présents) tourne en CI sans base de données.
- **Playwright** (`npm run test:e2e`) : tests E2E HTTP réels si nécessaire
  (parcours UI critiques) ; configuration existante (`playwright.config.ts`).
- **scripts/test-integration.ts** : simulation des flux complets au niveau
  données + vérification d'intégrité post-migration (cette tâche).
- **scripts/test-migration.ts** : audit statique des migrations + cycles
  d'application/rollback (T-015, prérequis de S-005).

## Critères d'acceptation

1. Les 5 scénarios passent : audit statique vert **et** phase dynamique verte
   (`DATABASE_URL_TEST` défini).
2. Pas de régression : `npm run lint` → `npm test` → `npx tsc --noEmit` →
   `npm run build` tous verts (ordre de la CI).
3. Aucune donnée de production lue ni écrite ; la base de test est supprimée
   à la fin de chaque exécution.
4. Garde-fou go-live (cf. `docs/phase-4-migration-tests.md`) : 3 cycles de
   migration à blanc sur un clone de staging avant toute mise en production,
   la phase dynamique de ce plan rejouée à chaque cycle.

## Exécution

```sh
# Audit statique seul (CI, sans base de données) :
npx tsx scripts/test-integration.ts

# Simulation complète des flux + intégrité (base de test dédiée) :
DATABASE_URL_TEST="postgres://user:pass@hote:5432/midaserp_test" npx tsx scripts/test-integration.ts

# E2E Playwright (base de test via DATABASE_URL + SESSION_SECRET) :
DATABASE_URL="postgres://user:pass@hote:5432/midaserp_test_e2e" SESSION_SECRET="..." npm run test:e2e
```

## Références

- `docs/phase-4-plan.md` — périmètre Phase 4 (T-016).
- `docs/phase-4-migration-plan.md` — stratégie de migration (T-015).
- `docs/phase-4-migration-tests.md` — garde-fous (3 cycles à blanc, additif).
- `scripts/test-integration.ts` — script de test d'intégration (T-016).
- `scripts/test-migration.ts` — script de test de migration (T-015).
- `playwright.config.ts`, `e2e/` — configuration et tests E2E existants.
