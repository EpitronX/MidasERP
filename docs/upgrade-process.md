# Processus de mise à jour (upgrade)

> **Phase 7** — Comment sortir une version sans réveiller l'astreinte.
> Public : DevOps, Tech Lead, développeurs. Complète
> `docs/runbook-deploiement-prod.md` (fenêtre Go/No-Go),
> `docs/runbooks/rollback.md` (retour arrière) et
> `docs/alerting-runbook.md` (surveillance post-déploiement).

## 1. Versioning — Semantic Versioning

`MAJOR.MINOR.PATCH` (ex. `1.4.2`), appliqué à la fois au tag Git et à
l'image Docker (`midaserp:1.4.2` + `latest`).

| Bump | Quand | Exemples |
|---|---|---|
| **PATCH** `1.4.2 → 1.4.3` | correctif, aucun changement visible ni de schéma | bug UI, correctif de sécurité, réglage d'alerte |
| **MINOR** `1.4.3 → 1.5.0` | fonctionnalité, **migration additive** possible | nouveau module, nouvelle route API, colonne ajoutée |
| **MAJOR** `1.5.0 → 2.0.0` | rupture : migration non additive, changement d'API public, suppression d'un comportement | renommage de colonne, changement de scope API publique, changement de format d'export |

Règles :
- **Tout changement de schéma `src/db/schema*.ts` sort en MINOR minimum**,
  même additif : il impose une fenêtre et un ordre de migration.
- Un `BREAKING` sur l'API publique (`/api/public/*`, scopes
  `src/lib/api-publique-scopes.ts`) = **MAJOR** + migration des clés
  clients documentée dans les notes de version.
- Le tag est **signé et poussé avant** le déploiement : l'image
  déployée doit toujours être retrouvable (`git tag -l`, `docker images`).

## 2. Migrations Drizzle — additives uniquement

- Une migration appliquée **ne se modifie jamais** ; on n'ajoute que des
  fichiers `drizzle/NNNN_*.sql` (`npm run db:generate` après changement de
  schéma, SQL généré relu).
- **Additif autorisé** : `CREATE TABLE`, `ALTER TABLE ... ADD COLUMN`
  (avec défaut), `CREATE INDEX`, `INSERT` de référence.
- **Interdit en production** : `DROP`, `DELETE`, renommage, changement de
  type, contrainte non nullable sur une colonne existante peuplée.
  Ces opérations = version MAJOR + procédure de rollback validée
  (`docs/runbooks/rollback.md` §5) + double signature COORD1 + DBA.
- **Compatibilité N/N-1** : la version déployée doit pouvoir tourner avec
  le schéma de la veille. D'où l'ordre imposé :
  1. migration **avant** le code qui l'utilise (colonne d'abord, lecture
     ensuite) ;
  2. code qui écrit dans une colonne **après** son existence vérifiée ;
  3. suppression d'une ancienne colonne = **deux versions plus tard**.
  C'est ce qui rend le blue/green et le rollback DB sûrs.
- Le conteneur `migrate` s'exécute **avant** `app` (`docker compose up`
  attend sa réussite) : un échec de migration = déploiement stoppé, jamais
  une app lancée sur un schéma incohérent.

## 3. Déploiement — blue/green ou rolling

### 3.1 Registre central (blue/green par poids Traefik)

```bash
# a) Nouvelle version : tag + image
git tag -a v1.5.0 -m "v1.5.0" && git push origin v1.5.0
# build image v1.5.0 (CI), puis :
# b) Démarrer le "vert" à côté du "bleu" avec un poids Traefik de 0 :
#    labels traefik.http.services.app.weight=0 sur le nouveau conteneur
# c) Monter progressivement (dégradé contrôlé) :
#    weight 10 → 50 → 100, 5 min d'observation à chaque palier
# d) Arrêter l'ancien conteneur une fois weight=100 vert sur 15 min
```

Paliers : `10 %` (vérif erreurs immédiates) → `50 %` (vérif latence) →
`100 %`. **Un seul palier qui dérape = retour à 0 %** (rollback < 5 min,
`docs/runbooks/rollback.md` §2), sans diagnostic long.

### 3.2 Conteneur client (rolling par projet)

Chaque client étant isolé (conteneur + Postgres dédiés), on déroule
**client par client**, jamais tous en même temps :

```bash
docker compose -p client-<sub> -f docker-compose.yml -f docker-compose.prod.yml \
  up -d --no-deps app        # db/migrate d'abord si migration
scripts/smoke-tests.sh https://<sub>.<racine> --client <sub>   # 0 échec
# → suivant. Ordre : client pilote (interne) → petits clients → grands clients.
```

Ordre recommandé : **1 client pilote pendant 24 h** avant la vague
générale. Un client qui dérape est indépendant des autres : on le remet
sur l'image précédente et on continue la vague.

### 3.3 Déroulé type (fenêtre)

| H- | Action |
|---|---|
| J-1 | Vérifier CI verte (`lint` → `test` → `tsc --noEmit` → `build`), taguer, builder l'image |
| J-1 | **Snapshot obligatoire** (`docs/runbooks/rollback.md` §3.1) |
| H-00 | Annonce dans `#ops`, ouverture de la fenêtre, primary en surveillance |
| H-00 | Migration : `docker compose up -d migrate` → zéro erreur attendue |
| H-05 | Déploiement palier 10 % (registre) / client pilote (clients) |
| H-10 | Smoke tests + vérif métriques (5xx, P95, `/api/health`) |
| H-15 | Palier 50 % → mêmes vérifications |
| H-30 | Palier 100 %, puis 15 min d'observation |
| H+45 | Clôture : statut `resolved` si rien, sinon rollback |

## 4. Validation — smoke tests automatisés

Exécutés **à chaque palier** et en CI après déploiement :

```bash
# Registre central
scripts/smoke-tests.sh https://<racine> --registre
# Conteneur client (à répéter par client)
scripts/smoke-tests.sh https://<sub>.<racine> --client <sub>
# Version : --junit rapport.xml pour la traçabilité CI
```

- **0 échec exigé** pour passer au palier suivant ; sinon rollback.
- Le script teste : health, auth, RBAC, API publique (401 sans jeton),
  store, webhook Stripe, push VAPID — 10 s/req, 3 tentatives.
- En CI : `npm run lint` → `npm test` → `npx tsc --noEmit` →
  `npm run build` (ordre de la CI, `AGENTS.md`), puis smoke tests sur
  l'environnement de recette avant production.
- Post-déploiement : surveillance `monitoring/alerting-rules.yml` —
  aucun `severity: page` pendant 15 min = déploiement tenu.

## 5. Rollback planifié (avant, pendant, après)

| Situation | Action | Budget |
|---|---|---|
| Palier qui dégrade (5xx > 1 % ou P95 > 200 ms) | poids Traefik → 0 %, ou `up -d` sur l'image précédente | **< 5 min** |
| Migration en erreur | conteneur `migrate` s'arrête tout seul : corriger par une **nouvelle** migration additive ou restaurer | < 20 min |
| Migration appliquée + code fautif | arrêt app + `pg_restore` du snapshot J-1 (**COORD1 + DBA**, perte depuis le snapshot) | **< 20 min** |
| Après la fenêtre | même procédure, sans le bénéfice de la fenêtre → exige le snapshot à jour | < 20 min |

Le rollback **n'est jamais une surprise** : il est préparé à H-00
(image précédente connue, snapshot daté, commandes du runbook sous la
main). Voir `docs/runbooks/rollback.md`.

## 6. Notes de version & traçabilité

- Chaque version : tag Git + entrée dans le changelog (ce qui change,
  migrations à appliquer, variables d'env nouvelles, impact client).
- `SENTRY_RELEASE` = hash/tag déployé : relier une erreur post-déploiement
  à la version exacte.
- Journaliser dans `#ops` : version, heure, paliers, résultats des smoke
  tests, opérateur.

## 7. Références

- `docs/runbook-deploiement-prod.md` — fenêtre initiale Go/No-Go
- `docs/runbooks/rollback.md` — retour arrière détaillé
- `docs/runbooks/scaling.md` §4 — rolling update par projet client
- `docs/alerting-runbook.md` — surveillance pendant et après la fenêtre
- `AGENTS.md` — commande de vérification complète (CI)
