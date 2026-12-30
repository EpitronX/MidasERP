# Processus de mise à jour (upgrade) — MidasERP

> **Phase 7** — Procédure de release mineure/majeure : versionnement, QA,
> migrations additives, déploiement blue/green ou rolling, smoke tests,
> rollback.
>
> **Public** : Tech Lead / DevOps / on-call. **Entrée obligatoire** :
> QA complet vert (`npm run lint` → `npm test` → `npx tsc --noEmit` →
> `npm run build`) + `npm audit --audit-level=high`.
> Code, commentaires et UI en français (cf. `AGENTS.md`).

## 1. Versionnement (SemVer)

Format : `v<major>.<minor>.<patch>` (+ suffixe `-rc.N` en recette,
`-release` en prod, `-rollback` pour l'image de repli, cf.
`docs/runbook-deploiement-prod.md`).

| Composant | Quand | Exemples | Cadence type |
|---|---|---|---|
| **PATCH** `v1.4.2` | Correctif sans changement de schéma ni de contrat : bugfix, correctif de sécurité, UI | correctif de calcul, CSS, message d'erreur | à la demande |
| **MINOR** `v1.5.0` | Nouvelles fonctionnalités **additives** : migration Drizzle additive, nouvelle route, nouveau champ nullable/default | module nouveau, champ supplacé | mensuelle |
| **MAJOR** `v2.0.0` | Rupture : migration potentiellement destructive, changement d'API publique incompatibles, changement d'infrastructure, changement de quota | retrait de colonne, version majeure de Next/Node | rare, planifiée |

**Règles** :
- L'API publique (`/api/public/*`) suit la SemVer **indépendamment** : un
  breaking change là-bas force un MAJOR même si le reste est mineur.
- Les quotas par palier (`README.md`) et la `MATRICE` RBAC sont des contrats :
  toute modification visible = MINOR minimum + note de release.
- **Ne jamais** réutiliser un tag existant ; un tag poussé est figé.

## 2. Prérequis de toute release

- [ ] Branche/commits verts sur CI : `npm audit --audit-level=high` → lint → test → build (ordre CI).
- [ ] QA local complet **4 étapes** :

```bash
npm run lint
npm test
npx tsc --noEmit
npm run build
```

- [ ] `npm run check:env` · `npm run check:migrations` · `npm run check:api` verts si le changement touche env/migrations/routes.
- [ ] Migrations **additives uniquement** (§3).
- [ ] `.env.example` à jour pour toute nouvelle variable (et `docker-compose.prod.yml` + `scripts/provisionner-client.sh` si le conteneur client en a besoin).
- [ ] Changelog + tag `v<X.Y.Z>-rc.N` déployé sur **staging**.
- [ ] Fenêtre planifiée, gel annoncé J-1 (`#deploiements`), image précédente taggée `v<X.Y.Z-1>-rollback`.

## 3. Migrations (Drizzle) — additives only

| Autorisé | Interdit |
|---|---|
| `CREATE TABLE`, `ADD COLUMN` (nullable ou avec défaut) | `DROP TABLE`, `DROP COLUMN` |
| `CREATE INDEX` (concurrently de préférence) | Renommage destructif |
| `ALTER … SET DEFAULT` | Contrainte cassant les lignes existantes |
| Remplissage d'une colonne existante (idempotent) | Réécriture de lignes en masse sans filet |
| Nouvelle table + backfill progressif | `UPDATE` destructif non réversible |

Procédure :
1. Modifier `src/db/schema.ts` / `schema-metier.ts`.
2. `npm run db:generate` → vérifier le SQL généré ligne à ligne.
3. **Ne jamais éditer une migration déjà appliquée** : le journal
   `__drizzle_migrations` ne correspond plus et le prochain démarrage échoue
   (→ rollback §6). Une erreur = nouvelle migration additive de correction.
4. Tester 3 cycles à blanc sur clone : `scripts/test-migration.ts`
   (critère G-2).
5. La migration part **avec** l'application dans la même image/le même
   run : le service `migrate` s'exécute avant `migrate → app`
   (dépendances `service_healthy` / `service_completed_successfully`).

## 4. Déploiement

### 4.1 Option A — Blue/green (recommandé pour le registre)

```bash
# 1) Monter la nouvelle instance verte (même réseau midaserp_web, labels
#    Traefik distincts : poids 0)
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml up -d --build
# 2) Smoke tests sur l'instance verte (via son host/port interne)
./scripts/smoke-tests.sh https://<vert> --registre
# 3) Bascule : augmenter le poids Traefik de 0 → 100 (service.weight)
#    puis 100 → 0 sur l'ancienne (bleue) — trafic basculé sans coupure
# 4) Surveillance 30 min (docs/runbook-deploiement-prod.md §5)
# 5) Conserver la bleue 24 h avant destruction
```

### 4.2 Option B — Rolling (conteneurs clients)

```bash
# Un client à la fois, jamais tous en même temps
docker compose -p client-<sub> -f docker-compose.yml -f docker-compose.prod.yml up -d --build
./scripts/smoke-tests.sh https://<racine> --client <sub>
# → client suivant, avec un palier de 10 min entre deux
```

- **Jamais deux builds simultanés** sur le VPS (CPU saturé, cf.
  `docs/runbooks/scaling.md` §2.2).
- Ordre : **d'abord le registre central** (les clients en dépendent de façon
  non bloquante D13, mais les licences/flags viennent de lui), puis les
  clients un par un.

### 4.3 Fenêtre

- Créneaux : 02:00–04:00 UTC (standard) ; hypercare : toute fenêtre avec
  on-call renforcé.
- Rollback déclenchable à tout moment sous **20 min** (§6).

## 5. Validation post-déploiement (automatique, bloquante)

```bash
# 1) Registre
./scripts/smoke-tests.sh https://registre.<racine> --registre --junit smoke-registre.xml
# 2) Chaque client déployé
./scripts/smoke-tests.sh https://<racine> --client <sub> --junit smoke-<sub>.xml
# 3) Santé + migrations
curl -fsS https://registre.<racine>/api/health
docker compose … ps      # migrate exit 0, app/db/redis healthy, 0 restart
```

| Critère | Attendu | Sinon |
|---|---|---|
| Smoke tests registre | **exit 0** | rollback §6 |
| Smoke tests clients | **exit 0** chacun | rollback du client concerné |
| `__drizzle_migrations` | = journal de la version | rollback §6 (DB) |
| 5xx / 5 min | 0 (alerte > 1 %) | rollback §6 |
| P95 / 5 min | < 200 ms | diagnostiquer (alerte > 500 ms) |
| Logs | 0 stacktrace, 0 `ECONNREFUSED` | corriger ou rollback |
| Alertes Grafana | silencieuses 15 min | `docs/alerting-runbook.md` |

En CI/CD : enchaîner automatiquement les 4 étapes QA **puis** smoke tests
sur l'environnement de recette ; en prod, les smoke tests sont **bloquants**
avant l'ouverture du trafic (critère hors critères du go-live, cf.
`runbook-deploiement-prod.md` §6).

## 6. Rollback de release

1. Critères R-1…R-7 → `docs/runbooks/rollback.md` §1 (décision < 5 min).
2. Exécution : **< 5 min** sans migration appliquée, **< 20 min** avec DB
   (restauration = décision **COORD1 + DBA**).
3. Ne jamais éditer une migration appliquée pour « corriger » : nouvelle
   migration additive sur la version suivante.
4. Après rollback : QA complet de la version corrigée avant re-tentative
   (min. **J+2**, cf. `rollback.md` §6).

## 7. Checklist de sortie de release

- [ ] Tag `v<X.Y.Z>-release` poussé, image buildée et scannée.
- [ ] QA 4 étapes verts sur CI et en local.
- [ ] Migrations additives vérifiées + 3 cycles à blanc OK.
- [ ] `.env.example` / compose / provision à jour.
- [ ] Déploiement registre puis clients (ordre respecté, paliers 10 min).
- [ ] Smoke tests exit 0 sur les deux cibles.
- [ ] 30 min de surveillance sans alerte.
- [ ] Notes de version publiées (internes + clients si impact visible).
- [ ] Ancienne image conservée `v<X.Y.Z-1>-rollback` ≥ 7 jours.
- [ ] Incident notable → `docs/postmortem-template.md`.

## 8. Cadence de veille (Phase 7)

| Fréquence | Action |
|---|---|
| Quotidienne | sauvegardes valides (26 h), alertes silencieuses (`docs/runbooks/backup-restore.md` §2) |
| Hebdomadaire | `npm audit --audit-level=high`, dépendances (Dependabot/Renovate), point relève on-call |
| Mensuelle | test de restauration, post-mortems ouverts, `npm outdated`, mise à jour mineure planifiée |
| Trimestrielle | rotation des secrets (`docs/runbooks/secret-rotation.md` §7), mise à jour majeure (Node/Docker/Traefik) sur staging d'abord |
| À chaque CVE critique | évaluation < 24 h, patch PATCH dans la fenêtre suivante |

## 9. Références

- `AGENTS.md` — QA ordre CI, migrations additives, dégradation silencieuse
- `docs/runbooks/rollback.md` — exécution du rollback
- `docs/runbook-deploiement-prod.md` — fenêtre, Go/No-Go, monitoring 30 min
- `docs/runbooks/scaling.md` — capacité avant un déploiement chargeant
- `scripts/smoke-tests.sh`, `scripts/test-migration.ts` — validation
- `docs/alerting-runbook.md` · `docs/on-call.md` — astreinte pendant release
