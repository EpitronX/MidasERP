# Processus de mise à jour (versions & déploiements)

> **Phase 7** — Processus de release mineure/majeure. Complète
> `docs/runbook-deploiement-prod.md` (exécution) et
> `docs/runbooks/rollback.md` (repli). Code, commentaires et UI en
> français (cf. `AGENTS.md`).

## 1. Versionnement — Semver

Le numéro de version est `MAJEURE.MINEURE.PATCH` (tag git `vX.Y.Z`).

| Bump | Déclencheur | Exemples MidasERP |
|---|---|---|
| **PATCH** `0.1.x → 0.1.x+1` | Correctif sans changement de schéma ni d'API : bugfix, sécurité, traduction, perf | fix filtre RBAC, correctif export FEC, correctif quota store |
| **MINOR** `0.1.x → 0.2.0` | Fonctionnalité **additive** : nouvelle table/colonne nullable avec défaut, nouvelle route, nouveau module, nouveau flag Unleash | table `x` + colonne `y` avec default, route `/api/nouvelle` |
| **MAJEURE** `0.x → 1.0.0` | **Break** : colonne/table retirée ou renommée, route/API publique incompatibles, variable d'env obligatoire nouvelle, changement de comportement par défaut | réécriture scope API publique, suppression d'un endpoint |

Règles :
- **Les migrations appliquées ne se modifient jamais** (fichiers
  `drizzle/NNNN_*.sql` versionnés, cf. `AGENTS.md`) : toute évolution est
  **additive**. Une migration destructive = bump MAJEURE + plan de
  réplication de données séparé, avec fenêtre et rollback.
- Le tag de release est **gelé à J-1** (`v<X.Y.Z>-release`), l'image
  précédente conservée en `v<...>-rollback`.
- Chaque bump s'accompagne d'une ligne dans le CHANGELOG / notes de
  version : breaking changes **en premier**, migration requise, variables
  d'env nouvelles.

## 2. Migrations Drizzle (additives only)

1. Modifier `src/db/schema.ts` / `schema-metier.ts` (additif :
   `CREATE TABLE`, `ALTER TABLE ADD COLUMN` avec défaut, index).
2. `npm run db:generate` → vérifier le SQL généré (pas de `DROP`,
   pas de `DELETE`, pas de renommage destructif).
3. Vérifier le journal : `npm run check:migrations`
   (`scripts/check-migrations-journal.mjs`).
4. La migration part **avec** l'application : service `migrate` qui
   s'exécute **avant** le redémarrage de `app` (`docker compose up`
   respecte l'ordre + `depends_on: condition: service_completed_successfully`).
5. Colonnes retirées : d'abord **dépréciées** (code qui n'écrit plus
   jamais), release suivante seulement : arrêt d'écriture observé, puis
   migration de suppression au bump MAJEURE.
6. Rollback si la migration échoue (R-4) : cf.
   `docs/runbooks/rollback.md` §3 ; un rollback applicatif seul est
   possible si le schéma additif reste compatible avec l'ancienne version
   (**toujours le cas** si la règle « additive only » est tenue).

## 3. Stratégie de déploiement

### 3.1 Registre central (VPS unique)

**Blue/green par conteneur, validé par Traefik** :

```bash
cd /opt/midaserp
git checkout v<X.Y.Z>-release

# 1) Nouvelle instance verte (labels Traefik → service « verte » à 0 %)
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml up -d --build

# 2) Bascule progressive des poids Traefik (service weights)
#    10 % → 50 % → 100 % sur 10 min, en surveillant dashboards + logs
#    (ou bascule DNS si pas de double instance)

# 3) Arrêt de l'ancienne instance une fois la verte stable
```

Si le blue/green n'est pas en place : **rolling update** simple —
`up -d --build` recrée le conteneur (interruption de ~10–30 s), à placer
dans la fenêtre **02:00–04:00 UTC**.

### 3.2 Conteneurs clients (un par client)

```bash
# Fenêtre 02:00–04:00 UTC, un client à la fois, jamais tous d'un coup
docker compose -p client-<sub> -f docker-compose.yml -f docker-compose.prod.yml up -d --build
# migration auto (migrate) puis app ; validation §4 sur ce client avant le suivant
```

Déploiement **progressif par client** possible via Unleash : activer la
nouvelle UI d'abord sur 10 % des clients, monter à 50 % puis 100 %.

### 3.3 Prérequis communs

- [ ] `npm run lint`, `npm test`, `npx tsc --noEmit`, `npm run build`
      verts sur la branche de release (CI).
- [ ] `npm run check:migrations` + `check:env` + `check:api` verts.
- [ ] Image précédente taggée `v<...>-rollback`.
- [ ] Snapshot `pg_dump` pris au début de fenêtre
      (`docs/runbooks/backup-restore.md`).
- [ ] Changelog + note de migration diffusés (Slack `#go-live`).

## 4. Validation smoke tests (automatique)

Après chaque déploiement, **obligatoire** avant de passer au client suivant :

```bash
./scripts/smoke-tests.sh https://registre.<racine> --registre
./scripts/smoke-tests.sh https://<racine> --client <sub>
# sortie attendue : exit 0, "Tous les tests passent"
```

- En CI/CD : ces deux appels sont l'**étape de gate** du pipeline de
  déploiement ; exit ≠ 0 ⇒ **rollback automatique** (§5).
- Contrôles couverts : santé, auth (401), RBAC, API publique, store,
  webhook Stripe, clé VAPID.
- En complément manuel : 1 création + 1 lecture dans l'UI du client
  pilote (couvre ce que les smoke tests ne voient pas : Server
  Components, session cookie).

## 5. Plan de rollback

| Cas | Action | Budget |
|---|---|---|
| Échec CI (lint/tests/build) | pas de déploiement (gate) | 0 |
| Smoke tests en échec **sans** migration | rollback applicatif image précédente | **< 5 min** |
| Smoke tests en échec **avec** migration non destructive | rollback applicatif seul (schéma additif = rétrocompatible) | < 5 min |
| Migration échouée / donnée corrompue (R-4, R-6) | rollback DB sur snapshot — **COORD1 + DBA** | **< 20 min** |
| Sécurité (R-7) | rollback + révocation secrets (`secret-rotation.md`) | < 5 min + rotation |

Détail exécution : `docs/runbooks/rollback.md`. Décision : COORD1 + Tech
Lead en < 5 min. Post-mortem < 48 h.

## 6. Cadence & revue

| Rythme | Contenu |
|---|---|
| Continu | patches correctifs (PATCH) après CI verte + smoke tests |
| **Bi-mensuel** | fenêtre mineure (MINOR) : migrations additives, rollouts Unleash progressifs |
| **Trimestriel** | bump MAJEURE : rétro-compatibilité, dépréciations, migration destructive éventuelle |
| Hebdo (lundi) | bilan `#ops` : versions déployées, alertes, actions post-mortem ouvertes |
| Mensuel | test de restauration (`backup-restore.md` §4) + rotation de secrets due (`secret-rotation.md` §8) |

## 7. Références

- `docs/runbook-deploiement-prod.md` — exécution go-live détaillée.
- `docs/runbooks/rollback.md` — repli < 5 min / < 20 min.
- `docs/runbooks/secret-rotation.md` — variables d'env nouvelles/fuitées.
- `docs/on-call.md`, `docs/alerting-runbook.md` — surveillance pendant la
  fenêtre (0 erreur 5xx, P95 < 200 ms).
- `AGENTS.md` — migrations Drizzle, vérifications CI dans l'ordre.
