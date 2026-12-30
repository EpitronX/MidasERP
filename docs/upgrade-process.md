# Processus de mise à jour (releases)

> **Phase 7** — Versions Semver, migrations additives uniquement, déploiement
> blue/green ou rolling via les poids Traefik, smoke tests automatiques en
> CI/CD et plan de rollback par release. Références : `AGENTS.md`
> (vérification complète lint → test → build), `docs/runbook-deploiement-prod.md`,
> `docs/phase-7-hypercare-veille-mise-a-jour.md`.

## 1. Versioning — Semver

Format `vMAJEURE.MINEURE.PATCH` (tag Git `v1.4.2`), une seule ligne
principale (`main`), les tags sont **immuables** (jamais déplacés).

| Composant | Bump quand… | Exemples |
|-----------|-------------|----------|
| **PATCH** `v1.4.2` | correctif sans changement de schéma ni de contrat : bugfix, sécurité, correction UI | fix validation formulaire, CVE dépendance |
| **MINOR** `v1.5.0` | fonctionnalité **additive** : nouvelle route, nouvelle colonne/table, nouveau scope API, nouveau module | module adhésions, colonne `x` ajoutée |
| **MAJEUR** `v2.0.0` | rupture : migration non additive, changement de contrat API publique incompatible, suppression de route/champ, changement de comportement par défaut | renommage de colonne, scope API retiré |

- Le **registre central** et les **conteneurs clients** partagent le même
  numbering ; une release majeure impose une coordination client par client.
- Chaque release produit : tag Git + notes (`CHANGELOG` ou release GitHub) +
  image Docker taguée `vX.Y.Z` **et** `vX.Y.Z-rollback` de la précédente
  (prérequis de `docs/runbooks/rollback.md` §1.2).

## 2. Migrations — additives only

Règle non négociable (cf. `AGENTS.md`, `docs/phase-7-hypercare-veille-mise-a-jour.md`) :

- **Jamais** de migration destructive : pas de `DROP COLUMN`, `DROP TABLE`,
  `DELETE` massif, `NOT NULL` rétroactif sans valeur par défaut.
- Tout est **additif** : `CREATE TABLE`, `ADD COLUMN` nullable ou avec
  défaut, `CREATE INDEX`, `ALTER TYPE` élargissant.
- Une migration **appliquée ne se modifie jamais** : on corrige par une
  **nouvelle** migration `drizzle/NNNN_*.sql` (numéro suivant).
- Workflow :
  1. Modifier `src/db/schema.ts` / `schema-metier.ts` ;
  2. `npm run db:generate` → vérifier le SQL généré à la main ;
  3. `npm run db:migrate` en local + tests ;
  4. Journal : `docs/migrations-journal.md`.
- Rollback de migration : en pratique **pas de down SQL** — on avance en
  correctif additif, ou on restaure le snapshot
  (`docs/runbooks/backup-restore.md` §5, décision COORD1 + DBA).

## 3. Déploiement — blue/green ou rolling (poids Traefik)

Le registre central (Traefik dans `infra/`) et chaque conteneur client
utilisent le même mécanisme : **deux slots** (`app-green`, `app-blue`) sur le
réseau Traefik, routage par poids.

### 3.1 Séquence

1. **Pré-checks** (CI, §4) verts sur le tag à déployer.
2. **Snapshot DB** pré-déploiement :
   `pg_dump --format=custom --file=/backups/pre-<version>-<timestamp>.dump`.
3. **Démarrer le nouveau slot** (`app-<couleur-nouvelle>`) à côté de l'ancien ;
   attendre `healthy` + `curl -f .../api/health` → 200.
4. **Migrations** : job `migrate` exécuté **une fois**, avant tout trafic
   (migrations additives = compatibles avec l'ancienne version encore
   servie — c'est tout l'intérêt des §2).
5. **Basculer les poids Traefik progressivement** :
   - 10 % → surveiller 5 min (taux 5xx, P95) ;
   - 50 % → surveiller 5 min ;
   - 100 % → l'ancien slot reste démarré mais à 0 %.
6. **Observation 30 min** (alertes `monitoring/alerting-rules.yml`).
7. **Nettoyage** : arrêter l'ancien slot après 24 h (fenêtre de rollback
   rapide conservée), conserver son image taguée `v<version>-rollback`.

### 3.2 Variantes

| Type | Usage | Méthode |
|------|-------|---------|
| **Blue/green complet** | registre central, release à risque | deux conteneurs, bascule de poids (§3.1) |
| **Rolling par client** | conteneurs clients (isolation : un client à la fois) | un client en test → suivants par vagues, `up -d --no-deps app` |
| **Arrêt complet** | maintenance mineure < 10 min | statuspage + `down`/`up` (critère : santé à la remontée) |

## 4. Validation — smoke tests auto (CI/CD)

Chaque release passe les 4 étapes, dans l'ordre (identique à la CI) :

```bash
npm run lint          # ESLint flat
npm test              # Vitest, ~154 tests unitaires
npx tsc --noEmit      # typecheck strict (ou npm run build qui le fait)
npm run build         # build Next.js standalone + typecheck
```

Puis, **avant** d'exposer le nouveau slot à du trafic réel :

```bash
scripts/smoke-tests.sh https://<racine> --registre      # registre central
scripts/smoke-tests.sh https://<sous-domaine>.<racine> --client <sub>
```

- **Gates de déploiement** : les 4 étapes CI + smoke tests doivent être
  verts ; toute étape rouge = pas de bascule de poids.
- `npm audit --audit-level=high` exécuté en CI avant lint (cf. CI).
- Fenêtre recommandée : semaine, 09:00–17:00 (astreinte présente), jamais
  vendredi soir ni pendant une hypermaintention.
- Dégradation silencieuse : vérifier que les intégrations optionnelles
  absentes (Stripe, DeepL, Brevo, VAPID, WhatsApp, WASM, registre) ne lèvent
  toujours pas d'erreur — les smoke tests couvrent les chemins critiques.

## 5. Rollback plan (par release)

Décision **< 5 min** (critères R-1 → R-7, `docs/runbooks/rollback.md` §1.1).

| Cas | Action | Cible |
|-----|--------|-------|
| Sans changement de base | remettre le poids Traefik sur l'ancien slot (image `v<version>-rollback`) | **< 5 min** |
| Avec migration (additive) | l'ancien slot tourne toujours avec l'ancien code : rollback = poids uniquement, laissage de la colonne/table en place (additif = inoffensif) | **< 5 min** |
| Avec donnée corrompue / migration fautif | rollback infra **+** restauration snapshot `pg_restore` — **COORD1 + DBA** obligatoires, perte depuis le snapshot | **< 20 min** |

Après rollback : incident déclaré, post-mortem < 48 h
(`docs/postmortem-template.md`), reprogrammation au **J+2 minimum** après
correction validée.

## 6. Déploiement d'une release — checklist

- [ ] Tag `vX.Y.Z` poussé, notes de version rédigées, image buildée.
- [ ] CI verte sur le tag (lint, tests, typecheck, build, audit).
- [ ] Migrations additives générées et vériées à la main (`npm run db:generate`).
- [ ] Snapshot DB pré-déploiement effectué.
- [ ] Fenêtre annoncée (statuspage si impact possible).
- [ ] Ancien slot tagué `v<X.Y.Z-1>-rollback` et démarré.
- [ ] Migrations exécutées (une fois, avant trafic).
- [ ] Bascule de poids 10 → 50 → 100 % avec surveillance entre chaque palier.
- [ ] Smoke tests registre + clients : exit 0.
- [ ] Observation 30 min, alertes silencieuses résolues.
- [ ] Ancien slot conservé 24 h puis arrêté ; runbooks mis à jour si écart.

## 7. Après chaque release

- [ ] Notes de version communiquées (clients si visible, in-app sinon).
- [ ] `docs/phase-7-hypercare-veille-mise-a-jour.md` : revue des KPI de
      stabilité (commandes, factures, stocks, envois emails).
- [ ] Veille sécurité : `npm audit --audit-level=high` + CVE dépendances.
- [ ] Documentation utilisateur / technique mise à jour si comportement changé.
- [ ] Déchets : anciennes images purgées > 5 versions, sauf `-rollback`.

## 8. Références

- `AGENTS.md` — chaîne de vérification CI (lint → test → build)
- `docs/runbook-deploiement-prod.md` — déploiement production, critères R-1 → R-7
- `docs/runbooks/rollback.md` — rollback < 5 min / < 20 min
- `docs/runbooks/backup-restore.md` — snapshots et restauration
- `docs/migrations-journal.md` — journal des migrations Drizzle
- `docs/phase-7-hypercare-veille-mise-a-jour.md` — garde-fous de phase
