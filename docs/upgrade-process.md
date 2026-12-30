# Processus de mise à jour (upgrade) — MidasERP

> **Phase 7** — Comment sortir une version, du tag à la production, avec
> migrations additives uniquement, déploiement progressif et plan de
> retour arrière. Public : Tech Lead, DevOps, COORD1. S'appuie sur
> `docs/runbook-deploiement-prod.md` (fenêtrage, Go/No-Go),
> `docs/runbooks/rollback.md` (retour arrière) et `AGENTS.md`
> (migrations Drizzle, CI).

## 1. Versioning — SemVer

Le tag est source de vérité : `v<version>-release` (image Docker taguée,
branche gelée J-1).

| Composant | Quand | Exemple | Fenêtre |
|---|---|---|---|
| **Patch** `v1.4.2 → v1.4.3` | Correctifs, hotfix de sécurité, correctif de migration déjà additive | `0.1.12` | N'importe quand, y compris en astreinte |
| **Minor** `v1.4 → v1.5` | Nouvelles fonctionnalités rétrocompatibles, migrations **additives** | `0.2.0` | Fenêtre standard 02:00–04:00 UTC, annonce J-7 |
| **Major** `v1.x → v2.0` | Ruptures (API publique, schéma, variables d'env, comportements) | `1.0.0` | Fenêtre dédiée + plan de migration client, UAT obligatoire |

Règles :

- **Une seule chose à la fois** : jamais un bump majeur et un changement
  d'infrastructure dans la même fenêtre.
- Chaque version publie : tag git, image `v<version>-release`, notes de
  version (migrations, variables d'env nouvelles, actions client), et
  `CHANGELOG` mis à jour.
- Les **variables d'env nouvelles** vont dans `.env.example` **et**, si
  le conteneur client en a besoin, dans `docker-compose.prod.yml` +
  `scripts/provisionner-client.sh` (sinon : dégradation silencieuse, pas
  d'erreur — sauf si la variable est requise, auquel cas le
  `:?` de compose l'explique à l'amorce).

## 2. Migrations — additives only

> Principe **immuable** : une migration appliquée ne se modifie jamais.
> Seules des évolutions **additives** sont autorisées.

Autorisé :

- `CREATE TABLE`, `ALTER TABLE … ADD COLUMN` (avec valeur par défaut
  sûre), `CREATE INDEX`, `CREATE TYPE`, colonnes/tables neuves.
- Remplir une colonne neuve par une migration `UPDATE` **si** l'ancienne
  version ignore la colonne (compatible dans les deux sens).

Interdit sans décision COORD1 + DBA :

- `DROP`, `RENAME`, `ALTER COLUMN … TYPE` avec perte, réécriture d'une
  migration existante, `DELETE` de données.

Procédure :

```bash
# 1) Modifier src/db/schema.ts (ou schema-metier.ts)
# 2) Générer et vérifier le SQL
npm run db:generate
# 3) Vérifier le journal (CI : scripts/check-migrations-journal.mjs)
npm run check:migrations
# 4) 3 cycles à blanc sur clone staging (preuve G-2)
npx tsx scripts/test-migration.ts
# 5) Jamais d'application manuelle hors drizzle-kit migrate
```

**Compatibilité N/N-1** : pendant toute la durée du déploiement
progressif, l'ancienne et la nouvelle version tournent en parallèle sur
la **même base** → toute migration doit être lisible par les deux
versions (colonnes neuves ignorées par l'ancienne).

## 3. Déploiement — blue/green ou rolling

### 3.1 Registre central (blue/green par poids Traefik)

```bash
# Prérequis : snapshot pré-déploiement (rollback.md §3.1)
COMPOSE="docker compose --env-file infra/.env.registre \
  -f infra/docker-compose.yml -f infra/docker-compose.registre.yml"

# 1) Monter la nouvelle version à poids 0 puis progressivement
#    (labels Traefik : weight sur le routeur, cf. infra/)
$COMPOSE up -d --no-build app          # nouvelle image taguée v<X>-release

# 2) Vérifier l'instance verte avant bascule
curl -fsS https://registre.<racine>/api/health
./scripts/smoke-tests.sh https://registre.<racine> --registre

# 3) Bascule progressive des poids (5 % → 25 % → 50 % → 100 %),
#    5 min d'observation à chaque jalon sur Grafana
#    (monitoring/grafana-dashboards.json : 5xx et P95)

# 4) Arrêt du bleu une fois 100 % stable 15 min
$COMPOSE stop app-blu                 # ou down du projet bleu
```

### 3.2 Conteneurs clients (rolling, projet par projet)

```bash
# Toujours : registre d'abord, puis clients par vagues de 3 à 5
docker compose -p client-<sub> -f docker-compose.yml -f docker-compose.prod.yml \
  up -d --no-deps app

curl -fsS https://<sub>.<racine>/api/health
./scripts/smoke-tests.sh https://<racine> --client <sub>
# 0 échec → vague suivante ; ≥ 1 échec → stop et rollback du lot (rollback.md §2)
```

Ordre conseillé : clients de pré-production → clients petits → grands →
dernier le client de référence (le plus critique).

### 3.3 Fenêtre et monitoring

- Fenêtre standard 02:00–04:00 UTC (2 h max, au-delà → rollback).
- Monitoring intensif 30 min après la bascule complète
  (`docs/runbook-deploiement-prod.md` §4.2).
- Seuils d'arrêt immédiat : 5xx > 1 %, P95 > 200 ms soutenus 5 min,
  health check dégradé 2 min → critères R-1/R-2/R-3.

## 4. Validation automatique (CI/CD)

La CI exécute, dans l'ordre, sur **chaque** proposition de merge :

| Étape | Commande | Bloquant |
|---|---|---|
| 1. Audit dépendances | `npm audit --audit-level=high` | Oui |
| 2. Lint | `npm run lint` | Oui |
| 3. Tests unitaires | `npm test` | Oui |
| 4. Typecheck | `npx tsc --noEmit` | Oui |
| 5. Build | `npm run build` | Oui |
| 6. Migrations/journal | `npm run check:migrations` | Oui |
| 7. Alignement env | `npm run check:env` | Oui |
| 8. Protection des routes | `npm run check:api` | Oui |

Après merge (promotion vers la release) :

1. Build de l'image `runner` + scan de sécurité (< 500 Mo, preuve G-6).
2. Tag `v<version>-release`, push du tag git.
3. **Smoke tests automatisés** sur l'environnement de staging
   (`scripts/smoke-tests.sh --registre` puis `--client`) : 0 échec
   obligatoire avant toute mise en production.
4. Rapports JUnit conservés comme preuve (G-3).

> Sans pipeline exécutable sur le VPS, ces étapes sont rejouées à la
> main dans la fenêtre et **signées** dans la checklist
> `docs/phase-5-deployment-checklist.md` (100 % avant Go).

## 5. Plan de retour arrière (rollback plan)

À rédiger **avant** chaque fenêtre, dans le canal `#deploiements` :

```markdown
## Rollback plan — v<X.Y.Z>
- Snapshot : /var/backups/midaserp/pre-go-live-<ts>.dump (pris à HH:MM)
- Image précédente : midaserp-registre:v<X.Y.Z-1>-release (taguée J-1)
- Décideurs : COORD1 + Tech Lead (+ DBA si migration)
- Cible : < 5 min (infra) / < 20 min (avec DB)
- Commandes : docs/runbooks/rollback.md §2 et §3
- Critères de déclenchement : 5xx > 1 %, P95 > 200 ms, health KO 2 min,
  migration incomplète, perte de données, faille sécurité
- Communication : statuspage + #deploiements < 15 min
```

Cas particuliers :

| Situation | Retour arrière |
|---|---|
| Aucune migration appliquée | Rollback infra < 5 min (image précédente) |
| Migration additive, non lue par l'ancienne version | Rollback infra suffit (colonnes ignorées) |
| Migration avec perte / incompatibilité | Restauration DB < 20 min — **COORD1 + DBA**, perte depuis le snapshot assumée |
| Mauvais feature flag | Désactivation du flag en Unleash (< 1 min, sans redéploiement) |
| Mauvaise variable d'env | Remise de l'ancienne valeur + `up -d` du service |

## 6. Séquence complète (checklist)

**Avant (J-7 → J-1)**

- [ ] Notes de version rédigées (migrations, env, actions clients)
- [ ] Migrations additives validées : `db:generate`, `check:migrations`,
      3 cycles à blanc (`scripts/test-migration.ts`)
- [ ] CI verte sur la release (lint, tests, typecheck, build, checks)
- [ ] Image `v<X>-release` buildée, scannée, taguée ; image J-1 conservée
- [ ] Snapshot J-1 + snapshot pré-fenêtre (rollback.md §3.1)
- [ ] Rollback plan écrit dans `#deploiements`
- [ ] Smoke tests de staging verts ; on-call briefé (docs/on-call.md)
- [ ] Communication J-7 puis J-1 aux clients

**Pendant (fenêtre)**

- [ ] Validation compose (`config -q`), puis déploiement §3
- [ ] Smoke tests à chaque jalon : 0 échec
- [ ] Monitoring 5xx / P95 / health à chaque jalon
- [ ] Migrations vérifiées (`__drizzle_migrations` = journal drizzle)

**Après (J+0 → J+3)**

- [ ] Monitoring intensif 30 min, puis hypercare 24 h
- [ ] Statuspage *resolved*, bilan post-fenêtre envoyé
- [ ] Incident → post-mortem < 48 h (`docs/postmortem-template.md`)
- [ ] Revue J+3 (Rex) : actions, métriques, décisions pour la version suivante
- [ ] Snapshot frais sur l'état stable

## 7. Références

- `docs/runbook-deploiement-prod.md` — fenêtrage, Go/No-Go, annexe A–E
- `docs/runbooks/rollback.md` — exécution du retour arrière
- `docs/runbooks/scaling.md` §4 — rolling update / blue-green côté clients
- `docs/phase-5-deployment-checklist.md` — checklist signée 100 %
- `AGENTS.md` — commandes, CI, migrations Drizzle immuables
