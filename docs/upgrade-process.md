# Processus de mise à jour (Phase 7)

> Comment on fait évoluer MidasERP en production sans casser les clients :
> versioning, migrations Drizzle additives uniquement, déploiement
> blue/green ou glissant (Traefik), validation automatique (CI/CD) et plan
> de rollback. Public : DevOps, Tech Lead, COORD1.
> Complète `docs/runbook-deploiement-prod.md` (premier déploiement),
> `docs/runbooks/rollback.md` (retour arrière) et `docs/on-call.md`
> (fenêtres de garde).

## 1. Versioning — Semantic Versioning

Le dépôt est `private` mais le taggit : **chaque mise en production porte un
tag** `vMAJEUR.MINEUR.PATCH` (ex. `v1.4.2`). C'est ce tag qui sert de cible
de rollback (image Docker taguée).

| Bump | Quand | Exemples | Impact attendu |
|---|---|---|---|
| **PATCH** `v1.4.2` | correctif sans changement visible, hotfix, correctif de sécurité | fix de bug, réglage d'alerte, typo, dépendance patchée | risque minimal, fenêtre courte |
| **MINOR** `v1.5.0` | nouvelle fonctionnalité **rétrocompatible** | nouveau module, nouvelle route API, colonne ajoutée, feature flag | normal, smoke tests complets |
| **MAJEUR** `v2.0.0` | rupture : migration destructive refusée, changement d'API publique, changement de comportement par défaut, suppression de colonne | refonte d'un schéma, retrait d'un endpoint `/api/public/*` | **revue COORD1 obligatoire**, communication client, double fenêtre (migration + code) |

Règles :

- **La version de l'application et celle des migrations sont liées** : un
  tag contient toujours les migrations qui vont avec (jamais une migration
  « en attente » sur un tag publié).
- Chaque release est documentée dans le CHANGELOG / notes de version :
  *Ajouté / Corrigé / Changé / Sécurité*, en français.
- L'API publique suit sa propre discipline (`docs/api-publique.md`) : tout
  retrait ou changement de sens d'un champ est **MAJEUR** + préavis client.
- Les variables d'env nouvelles vont dans `.env.example` (et
  `docker-compose.prod.yml` + `scripts/provisionner-client.sh` si le
  conteneur client en a besoin) **dans le même commit** que le code qui les
  lit.

## 2. Migrations — additives uniquement (Drizzle)

Principe intangible : **une migration appliquée ne se modifie jamais**, et
aucune écriture destructive (AGENTS.md).

1. Modifier `src/db/schema.ts` / `src/db/schema-metier.ts`.
2. `npm run db:generate` → vérifier le SQL généré à la main (c'est le
   review point) ; `npm run db:generate` ne doit jamais proposer de DROP.
3. Journal : `npm run check:migrations` (cohérence `drizzle/` ↔
   `drizzle/meta/`).
4. **Additif seulement** : `ALTER TABLE ... ADD COLUMN`, `CREATE INDEX`,
   contraintes `NOT NULL` avec défaut non nul, colonnes peuplées par le code
   ancien **et** nouveau (double écriture possible).
5. Interdits : `DROP`, `TRUNCATE`, `DELETE`, renommage de colonne, changement
   de type non réversible → dans ce cas, deux versions (nouvelle colonne +
   backfill + bascule de lecture + suppression au MAJEUR suivant).
6. **Compatibilité N-1** : pendant la fenêtre bleu/vert, l'ancienne version
   tourne encore avec la nouvelle base. La migration doit donc être lisible
   par l'ancien code (colonnes supplémentaires ignorées).
7. Le service `migrate` s'exécute **avant** le démarrage de la nouvelle
   version (`condition: service_healthy` / `service_completed_successfully`).
   En cas d'échec : l'ancienne version reste en place (blue/green) → aucun
   redémarrage en erreur.

## 3. Déploiement

### 3.1 Prérequis (toujours)

- QA complet vert **avant** tout push de release :
  `npm run lint` → `npm test` → `npx tsc --noEmit` → `npm run build`
  (la CI fait exactement cet ordre, `.github/workflows/ci.yml`).
- Snapshot de la base obligatoire **à l'ouverture de la fenêtre**
  (`docs/runbook-deploiement-prod.md` §2.1 / §7.3).
- Image de la version courante taguée et disponible :
  `docker tag midaserp/app:v1.4.1 ...` → cible de rollback.
- Fenêtre choisie hors heures ouvrées, hors campagne de billetterie,
  **jamais** pendant une garde en cours de P1 (`docs/upgrade-process.md` §6).

### 3.2 Registre central — blue/green via Traefik

Le registre est unique et partagé : on ne l'arrête jamais dans le vide.

> **Note** : les services `app-green` / `app-blue` et les labels de poids
> doivent être déclarés dans `infra/docker-compose.registre.yml` avant de
> pouvoir utiliser cette voie (aucun n'existe aujourd'hui). Sans eux, utiliser
> la variante à froid ci-dessous, qui est la pratique courante du dépôt.

1. **Green** : `docker compose ... up -d --build app-green` (nouvelle
   image, service Traefik différent, **poids 0**).
2. Vérifier green en direct sur son port (bypass Traefik) :
   `curl -fsS http://localhost:3001/api/health` + smoke tests sur l'URL
   verte.
3. **Bascule progressive** (Traefik pèse les serveurs d'un même service) :
   ```yaml
   # poids bleu/vert sur le service partagé — ex. 20 % → 100 %
   traefik.http.services.registre.loadbalancer.server.port=3000   # green
   traefik.http.services.registre-blue.loadbalancer.weight=80     # bleu
   ```
   Monter par paliers **10 % → 50 % → 100 %**, 5 min d'observation à chaque
   palier (taux 5xx, P95, health).
4. À 100 % vert : `docker compose ... stop app-blue`, garder l'image bleue
   taguée 48 h.
5. Reverser en cas de symptôme sur un palier → retour au poids précédent
   (< 1 min, **c'est le rollback infra**, `docs/runbooks/rollback.md` §2).

> Variante simple (déploiement à froid, acceptable hors heures ouvrées) :
> `up -d --no-deps app` (coupure de ~30 s). La bleu/vert est exigée si le
> registre porte des appels clients en continu.

### 3.3 Conteneurs clients — déploiement glissant (rolling)

Un conteneur + une base par client (`AGENTS.md`) : le rolling se fait **client
par client**, jamais tous en même temps.

```sh
# Vague 1 : 1 client pilote (le moins critique ou le plus surveillé)
scripts/smoke-tests.sh https://pilot.<racine> --client pilot   # avant
docker compose -p client-pilot up -d --no-deps app             # image nouvelle
scripts/smoke-tests.sh https://pilot.<racine> --client pilot   # après → 0 échec
# Observer 15 min (dashboards Grafana « App ») puis vagues de 5 clients max
```

- **Migrations** : appliquées par `migrate` à chaque projet client avant
  `app` (additives → l'ancien code continue de tourner si une autre vague
  n'est pas à jour).
- Ordre : **registre d'abord** (les clients dépendent de lui, D13 gère
  l'indisponibility mais inutile de cumuler), puis clients.
- Stopper la vague à la moindre alerte P1/P2 ; reprendre après analyse.
- Un client en fenêtre de forte affluence (billetterie en cours) est reporté
  à la vague suivante.

### 3.4 Validation automatique (CI/CD)

| Étape | Où | Blocante ? |
|---|---|---|
| `npm audit --audit-level=high` | CI (avant lint) | ✅ |
| `npm run lint` | CI | ✅ |
| `npm test` (Vitest, ~154 tests unitaires) | CI | ✅ |
| `npm run build` (typecheck TS strict inclus) | CI | ✅ |
| `npx playwright test` (e2e, parcours connexion/vente billet) | CI job `e2e` | ✅ |
| Build image Docker (`docker/build-push-action`) | CI job `docker` | ✅ |
| `scripts/smoke-tests.sh` (registre + client pilote) | post-déploiement | ✅ avant vague suivante |
| Monitoring 15 min (5xx, P95, health, erreurs) | Grafana / alertes | ✅ avant vague suivante |

Une étape rouge = **stop**, on ne déploie pas « en espérant ».

## 4. Validation post-déploiement (check-list)

- [ ] `/api/health` `ok` (registre + client pilote)
- [ ] `scripts/smoke-tests.sh --registre` puis `--client <pilote>` : 0 échec
- [ ] Migrations : `__drizzle_migrations` aligné sur `drizzle/meta/`
      (`npm run check:migrations` côté dev, comptage côté prod)
- [ ] 5 min d'observation : 5xx < 1 %, P95 < 200 ms, aucune alerte P1/P2
- [ ] Parcours métier manuel sur le pilote : connexion, création, export
- [ ] Webhooks/push/Brevo : aucun pic d'erreur (replis silencieux OK)
- [ ] Tag `vX.Y.Z` poussé + notes de version écrites
- [ ] Snapshot **post-déploiement** pris une fois stable
- [ ] Communication : `#go-live` (déploiement terminé), clients si impact

## 5. Plan de rollback

Déclenchement et exécution : `docs/runbooks/rollback.md` (infra < 5 min,
avec DB < 20 min, décision COORD1 + DBA). Résumé intégral au déploiement :

1. **Sans migration appliquée** → revenir à l'image précédente taguée
   (blue/green : repasser le poids à 100 % bleu, < 1 min).
2. **Avec migration additive** → rollback du code suffit (la colonne
   supplémentaire est ignorée par l'ancienne version). **Ne jamais** écrire
   une migration de « retour » sauf colonne neuve jamais peuplée (validation
   DBA).
3. **Avec migration destructive / perte de données** → restauration du
   snapshot pré-fenêtre, perte de tout écrit depuis le snapshot,
   **COORD1 + DBA**.
4. Après rollback : smoke tests, snapshot frais, incident ouvert
   (P1/P2 → post-mortem < 48 h), et **la version fautive reste taguée mais
   n'est pas repoussée sans analyse**.

## 6. Fenêtres & interdictions

- Fenêtre type : nuit, `02:00 → 05:00` locale, annoncée J-3.
- **Interdit** : déploiement pendant un incident P1 ouvert ; pendant une
  campagne de billetterie en cours (client notifié) ; sans snapshot ; sans
  QA vert ; par plus de 2 opérateurs sur le même projet ; sans primary de
  garde joignable (`docs/on-call.md`).
- Déploiement d'urgence (CVE) : QA raccourci mais **jamais sauté**
  (lint → test → build reste minimal), snapshot obligatoire, notification
  COORD1 a posteriori si hors fenêtre.

## 7. Veille & mises à jour régulières (Phase 7)

| Fréquence | Action | Référence |
|---|---|---|
| Quotidien | alertes + sauvegarde réussies, journal ops | `docs/alerting-runbook.md` |
| Hebdomadaire | `npm audit --audit-level=high`, mise à jour des dépendances patch, revue des actions de post-mortems | CI + `docs/on-call.md` §1 |
| Mensuel | **test de restauration** de sauvegarde, revue des seuils d'alerte, rotation si échéance | `docs/runbooks/backup-restore.md` §5 |
| Trimestriel | rotation des secrets partagés | `docs/runbooks/secret-rotation.md` §8 |
| À chaque release | tag, notes de version, snapshot post-déploiement | ce document §1 |

## 8. Références

- `docs/runbook-deploiement-prod.md` — premier déploiement, critères Go/No-Go
- `docs/runbooks/rollback.md` — retour arrière détaillé
- `docs/runbooks/scaling.md` — capacité avant d'ajouter des clients
- `docs/on-call.md`, `docs/alerting-runbook.md` — garde et incidents
- `AGENTS.md` — QA complet, migrations additives, conventions
