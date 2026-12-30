# Phase 4 — T-017 : plan des tests de performance

## Objectif

Valider les performances sous charge du registre central et des conteneurs
clients (latence, débit, stabilité) de manière reproductible, avant chaque
go-live et après toute évolution touchant les routes critiques (store,
commandes, licence).

## Métriques cibles

| Métrique | Cible | Portée |
|---|---|---|
| Latence P95 | < 200 ms | Routes critiques : store (catalogue modules, activation) et commandes |
| Débit | 100 req/s soutenu sans dégradation | Charge nominale (scénario P-001) |
| Stabilité | 0 erreur sur 10 000 requêtes | Test de stabilité (scénario P-003) |

Une « erreur » au sens de ce plan = réponse HTTP 5xx, timeout réseau ou
déconnexion pendant la requête. Les 4xx (refus RBAC, 404 volontaires) ne
comptent pas comme erreurs de stabilité mais sont rapportées séparément.

## Scénarios identifiés

| ID | Scénario | Paramètres | Critère |
|---|---|---|---|
| P-001 | Charge soutenance | 100 req/s pendant 5 min | P95 < 200 ms, débit soutenu, pas de dégradation progressive |
| P-002 | Pic de charge | 500 req/s pendant 30 s | P95 < 200 ms, récupération immédiate après le pic |
| P-003 | Test de stabilité | 10 000 requêtes séquentielles | 0 erreur (5xx/timeout) |
| P-004 | Test de migration sous charge | Migration appliquée pendant une activité nominale | Aucune erreur 5xx due à la migration, migrations appliquées intégralement |

### P-001 — Charge soutenance

Charge nominale : 100 req/s maintenues pendant 5 minutes sur les routes
critiques (défaut : `GET /api/store/modules`, configurables via
`TEST_PERF_ROUTES`). Vérifie que le système tient la cadence sans dégradation
progressive des latences (P95 mesurée sur l'ensemble **et** sur la dernière
minute).

### P-002 — Pic de charge

500 req/s pendant 30 s (×5 la charge nominale) pour vérifier le
comportement en rafale : file d'attente bornée, pas d'effondrement, retour à
la normale dès la fin du pic. Un seul scénario de pic par exécution.

### P-003 — Test de stabilité

10 000 requêtes séquentielles (concurrence 1) pour détecter les fuites, la
dérive mémoire et les erreurs intermittentes invisibles sous charge. Aucune
erreur 5xx/timeout tolérée.

### P-004 — Test de migration sous charge

Applique les migrations Drizzle sur une base de test dédiée **pendant** qu'une
charge nominale courte (10 s à 50 req/s) tourne contre l'application.
Critères : migrations appliquées intégralement (compteur `__drizzle_migrations`
= journal) et aucune erreur 5xx imputable à la migration pendant la fenêtre.

## Environnement de test

- **Application cible** : instance buildée (`npm run build` + `next start`) ou
  conteneur Docker de test, **jamais la production**. URL fournie via
  `URL_CIBLE` ; le script refuse toute URL dont l'hôte contient « prod » et
  exige une confirmation explicite (`TEST_PERF_CONFIRMATION=oui`).
- **Base de test dédiée** via `DATABASE_URL_TEST` (mêmes garde-fous que
  `scripts/test-integration.ts` : refus si identique à `DATABASE_URL`, nom de
  base devant contenir « test »). Requise uniquement pour P-004.
- **Données de test réalistes** : volumes proches de la production — au moins
  50 modules approuvés au catalogue, 20 clients avec déploiements et
  abonnements, pour que les requêtes lisent un jeu de données non trivial
  (index, pagination).
- Variables optionnelles de raccourcissement (exécutions rapides) :
  `TEST_PERF_DUREE_P001_S`, `TEST_PERF_RATE_P001`, `TEST_PERF_DUREE_P002_S`,
  `TEST_PERF_RATE_P002`, `TEST_PERF_REQUETES_P003`, `TEST_PERF_ROUTES`.

## Outils

- **scripts/test-performance.ts** (cette tâche) : générateur de charge
  intégré (mesure P50/P95/P99, débit req/s, rapport), scénarios P-001…P-004,
  garde-fous anti-production. Aucune dépendance externe.
- **autocannon** (option) : charge HTTP brute plus fine pour les campagnes
  approfondies (`npx autocannon -c 50 -d 300 <url>`).
- **k6** (option) : scénarios complexes (paliers, pics programmés, seuils
  déclaratifs) si les campagnes dépassent ce que le script couvre.
- Le script reste la référence pour la CI et les cycles go-live ; autocannon
  et k6 sont des compléments ponctuels.

## Critères d'acceptation

1. Toutes les métriques cibles sont atteintes sur les scénarios exécutés :
   P95 < 200 ms (P-001, P-002), 100 req/s soutenus sans dégradation (P-001),
   0 erreur sur 10 000 requêtes (P-003), migration propre sous charge (P-004).
2. Pas de régression : `npm run lint` → `npm test` → `npx tsc --noEmit` →
   `npm run build` tous verts (ordre de la CI).
3. Aucune donnée de production lue ni écrite ; aucune charge envoyée à un
   environnement de production (refus automatique par le script).
4. Les résultats (rapport console + valeurs P50/P95/P99 et débit) sont
   archivés dans la preuve de revue de chaque cycle go-live.

## Exécution

```sh
# Audit statique seul (CI, sans application ni base) :
npx tsx scripts/test-performance.ts

# Scénarios P-001…P-003 contre une instance de test :
URL_CIBLE="http://localhost:3000" TEST_PERF_CONFIRMATION=oui npx tsx scripts/test-performance.ts

# Exécution rapide (raccourcie) :
URL_CIBLE="http://localhost:3000" TEST_PERF_CONFIRMATION=oui \
  TEST_PERF_DUREE_P001_S=30 TEST_PERF_DUREE_P002_S=5 TEST_PERF_REQUETES_P003=500 \
  npx tsx scripts/test-performance.ts

# P-004 en plus (base de test dédiée) :
URL_CIBLE="http://localhost:3000" TEST_PERF_CONFIRMATION=oui \
  DATABASE_URL_TEST="postgres://user:pass@hote:5432/midaserp_test" \
  npx tsx scripts/test-performance.ts
```

## Références

- `docs/phase-4-plan.md` — périmètre Phase 4 (T-017).
- `docs/phase-4-tests-integration-plan.md` — scénarios S-001…S-005 (prérequis).
- `docs/phase-4-migration-tests.md` — garde-fous go-live (3 cycles à blanc).
- `scripts/test-performance.ts` — script de tests de performance (T-017).
- `scripts/test-integration.ts` — garde-fous base de test réutilisés.
