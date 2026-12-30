# Processus de mise à jour (veille & mises à jour)

> **Phase 7** — Toute mise en production suit ce processus, sans exception.
> Garde-fous phase 7 : **pas de migration destructive**, **QA avant mise en
> production** (`lint → test → tsc → build`), **dégradation silencieuse** des
> intégrations optionnelles. Code et commentaires en français (`AGENTS.md`).

## 1. Versionnement (SemVer)

`MAJEUR.MINEUR.PATCH` (`v2.4.1`), taguée en git et en image Docker
(`v2.4.1-release`).

| Niveau | Déclencheurs | Exemples |
|---|---|---|
| **PATCH** `1.0.1` | correctif sans impact API ni schéma | bugfix UI, correctif de sécurité applicative, ajustement de seuil |
| **MINOR** `1.1.0` | fonctionnalité **additive** : nouvelle route, nouveau champ nullable, nouveau scope API publique, flag Unleash | module nouveau, endpoint supplémentaire |
| **MAJEUR** `2.0.0` | rupture : champ supprimé/renommé, comportement d'API changé, **migration non additive**, changement d'auth | refonte RBAC, nouveau format de jeton |

- Chaque release : tag git + entrée dans le journal des migrations
  (`docs/migrations-journal.md`) + note de version courte.
- **Le registre central et les conteneurs clients partagent la même branche
  mais pas le même rythme** : les clients montent en PATCH/MINOR librement ;
  un MAJEUR client nécessite une fenêtre dédiée (cf. §6).

## 2. Migrations : additives uniquement

Règle absolue (phase 7 garde-fous) : **jamais de migration destructive**.

✅ Autorisé (additif) :

```sql
ALTER TABLE evenements ADD COLUMN note TEXT;          -- colonne nullable
CREATE INDEX idx_billets_event ON billets(event_id);  -- index
ALTER TABLE clients ADD CONSTRAINT ... ;              -- contrainte non bloquante
```

❌ Interdit sans décision COORD1 + DBA et une version MAJEURE :

```sql
ALTER TABLE evenements DROP COLUMN note;              -- suppression
ALTER TABLE evenements RENAME COLUMN x TO y;          -- renommage destructif
UPDATE evenements SET ...;                            -- réécriture de masse
```

- Développer la transition : d'abord la **colonne ancienne + nouvelle**
  coexistent (double écriture le temps d'une version), puis retrait en
  version MAJEURE suivante (« expand & contract »).
- Générer avec `npm run db:generate` **après** modification de
  `src/db/schema*.ts`, vérifier le SQL produit, versionner `drizzle/NNNN_*.sql`
  + `drizzle/meta/` (jamais modifier une migration appliquée).
- Le service `migrate` applique les migrations au démarrage (`app` attend sa
  réussite) : en cas d'échec, cf. critère **R-4** → `docs/runbooks/rollback.md`.
- Contrôle : `npm run check:migrations` (journal ↔ `__drizzle_migrations`).

## 3. QA avant mise en production (obligatoire)

Ordre identique à la CI (`.github/workflows/ci.yml`) — exécutable localement
via `node scripts/run-qa.mjs` :

```bash
npm run lint        # ESLint flat
npm test            # Vitest (unitaires)
npx tsc --noEmit    # typecheck strict
npm run build       # typecheck + build Next standalone
# puis e2e si impact UI :
npx playwright test
```

- Aucune de ces étapes n'a besoin de base ni de `.env` : un échec est donc
  toujours bloquant, jamais « à cause de l'environnement ».
- CI : `npm audit --audit-level=high` avant lint (veille sécurité phase 7).
- **Exit code non 0 = pas de mise en production**, quel que soit le délai.

## 4. Déploiement : blue/green (registre) et rolling (clients)

### 4.1 Registre central — blue/green

1. **Snapshot** obligatoire en début de fenêtre
   (`docs/runbooks/backup-restore.md` §2, `pg_dump` pré-déploiement).
2. Construire l'image de la nouvelle version : `v<X.Y.Z>-release`.
3. Démarrer la **nouvelle instance** (verte) à côté de l'ancienne (bleue) :
   même réseau Traefik `midaserp_web`, labels distincts
   (`infra/docker-compose.yml` / `docker-compose.registre.yml`).
4. Bascule progressive par **poids Traefik** (weighted round-robin) :
   `traefik.http.services.<nom>.loadbalancer.weight` passer 0 → 10 → 50 →
   100 % (mécanisme de poids défini côté file provider / labels du service ;
   ne jamais modifier le service bleu en état sain).
5. Après 100 % et 15 min de surveillance : arrêter l'instance bleue
   (**ne jamais `docker compose down` l'instance saine**).

### 4.2 Conteneurs clients — rolling, un par un

- Jamais plus d'un client en fenêtre à la fois (isolation par infrastructure,
  chaque client a son propre Postgres).
- Par client : snapshot → déployer → `migrate` → smoke tests → suivant.
- Fenêtre : 02:00–04:00 UTC, hors traduction 3 h / sauvegarde 2 h
  (`Dockerfile`, crontabs).
- Un client en échec **bloque la suite** : on ne continue pas en chaîne.

### 4.3 Feature flags (Unleash)

- Toute évolution UI visible passe par un flag : déploiement progressif
  **par pourcentage de clients** puis à 100 %, retrait du flag en PATCH
  suivant. Bascule réversible sans redéploiement (cf.
  `monitoring/grafana-dashboards.json` dashboard Unleash).

## 5. Validation automatique post-déploiement (CI/CD + smoke tests)

Chaque déploiement se termine par :

```bash
./scripts/smoke-tests.sh https://registre.<racine> --registre
./scripts/smoke-tests.sh https://<racine> --client <sous-domaine>
```

| Étape | Où | Bloquant |
|---|---|---|
| lint → test → tsc → build | CI à chaque push (`ci.yml`) | ✅ merge interdit si échec |
| e2e Playwright | job CI séparé | ✅ si impact UI |
| `npm run check:migrations` | CI + pré-déploiement | ✅ |
| smoke tests registre + client | **après** déploiement, dans la fenêtre | ✅ (sinon rollback R-1…R-3) |
| surveillance 15 min (5xx, P95, health) | Grafana `monitoring/grafana-dashboards.json` | ✅ avant fermeture de fenêtre |
| vérification backup post-release | bucket S3 (§ backup-restore) | ☐ |

Le script de smoke tests : 10 s/req, 3 tentatives backoff, exit 0 = OK,
`--junit` pour archiver le rapport.

## 6. Plan de rollback (résumé)

Détail complet : `docs/runbooks/rollback.md` (budget **< 5 min** infra,
**< 20 min** avec DB, décision **COORD1 + DBA**).

| Situation | Action |
|---|---|
| Échec QA/CI avant déploiement | rien à faire : pas de mise en production |
| Échec smoke tests, **aucune migration** | bascule Traefik vers l'instance précédente (< 5 min) |
| Migration échouée/partielle (R-4) | rollback applicatif si migration additive ; sinon restauration snapshot (COORD1 + DBA) |
| Régression métier détectée après coup | rollback applicatif seul si le schéma est en avance (additif) — sans perte |
| Dépendance tierce en panne (Stripe, Brevo…) | pas de rollback : dégradation silencieuse assumée, réessai différé |

Après rollback : RCA 24 h, post-mortem < 48 h, re-déploiement **≥ J+2**
après correction, d'abord sur staging.

## 7. Checklist de release (copier dans la PR / le ticket)

- [ ] Version SemVer choisie et justifiée (§1)
- [ ] Migrations additives uniquement, `db:generate` vérifié, journal mis à jour
- [ ] `lint` · `test` · `tsc --noEmit` · `build` verts (`run-qa.mjs`)
- [ ] `check:migrations` et `check:env` verts
- [ ] `.env.example` complété si variable nouvelle (+ `docker-compose.prod.yml`
      et `scripts/provisionner-client.sh` si le conteneur client en a besoin)
- [ ] Flags Unleash prévus pour les évolutions UI
- [ ] Snapshot `pg_dump` prévu dans la fenêtre
- [ ] Smoke tests registre + client planifiés post-déploiement
- [ ] Communication prévue (statuspage si impact visible)
- [ ] Rollback identifié : tag `v<X.Y.Z>-1-release` à portée de main

## 8. Références

- `docs/runbooks/rollback.md` — exécution du rollback.
- `docs/runbooks/backup-restore.md` — snapshots et rétention.
- `docs/runbooks/scaling.md` — ressources et ajout de clients.
- `docs/runbook-deploiement-prod.md` — déploiement initial complet (phase 5).
- `.github/workflows/ci.yml`, `scripts/run-qa.mjs` — QA automatisé.
- `docs/migrations-journal.md` — historique des migrations appliquées.
