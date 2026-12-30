# Phase 4 — T-015 : plan de migration des données

## Objectif

Migrer les données existantes vers le nouveau schéma (évolutions Phases 2–3 :
store de modules, webhooks sortants, journal d'audit, prospection multicanal,
chatter, GED, onboarding/devises/i18n…) **sans perte de données, sans
incompatibilité côté application et avec un temps d'arrêt maîtrisé**.

Deux déploiements sont concernés, chacun avec sa propre base (cf.
`docs/architecture-registre-client.md`) :

- le **registre central** (tables `src/db/schema.ts`, `schema-webhooks.ts`,
  `schema-audit.ts`) ;
- chaque **conteneur client** (tables métier `src/db/schema-metier.ts`).

La procédure de migration est identique pour les deux : ce sont les mêmes
fichiers `drizzle/NNNN_*.sql` appliqués par `drizzle-kit migrate`
(scripts `db:migrate`), le service `migrate` de `docker-compose.yml`
l'appliquant automatiquement avant que `app` ne démarre.

## Stratégie

1. **Migrations additives uniquement** — `CREATE TABLE`, `ADD COLUMN`,
   `ADD CONSTRAINT`, `CREATE TYPE`, `ALTER TYPE … ADD VALUE`, seeds
   idempotents (`ON CONFLICT DO NOTHING`). Jamais de `DROP`, `TRUNCATE`,
   `DELETE FROM`, ni d'`ALTER COLUMN … TYPE / DROP NOT NULL / DROP DEFAULT`
   sur une table peuplée. C'est la règle déjà en vigueur (32 migrations
   `0000`→`0031`, toutes additives — vérifiées par
   `scripts/test-migration.ts`).
2. **Une migration appliquée ne se modifie jamais.** Toute évolution passe
   par une nouvelle migration additive.
3. **Compatibilité dans les deux sens** — colonnes nouvelles nullable ou avec
   défaut, tables nouvelles vides : l'ancien code tourne sur la nouvelle base
   et le nouveau code tolère l'ancienne base pendant la fenêtre de déploiement.
4. **Réversibilité par sauvegarde** — Drizzle n'a pas de « down migration »
   native ; le rollback passe par la sauvegarde d'avant migration (voir la
   section Rollback).

## État des lieux (audit — étape 1)

- 4 fichiers de schéma : `src/db/schema.ts` (registre),
  `src/db/schema-metier.ts` (métier client), `src/db/schema-webhooks.ts`,
  `src/db/schema-audit.ts` — tous listés dans `drizzle.config.ts`.
- 32 entrées de journal (`drizzle/meta/_journal.json`, `idx` 0→31), 76
  tables, 75 FK, 30 types enum, 3 index non uniques : **aucun écart structurel**
  entre les schémas TS et le SQL cumulé (`docs/audit-schema-migrations-2026-12-28.md`).
- Outils existants : `npm run check:migrations` (journal ↔ fichiers SQL),
  `node scripts/check-schema-migrations.mjs` (présence schémas + journal),
  `docs/migrations-journal.md` (constats).

### Constats à traiter avant go-live

1. **Désynchronisation journal (bloquante)** :
   `drizzle/0022_ajoute_previsionnel_billetterie_anti_surreservation.sql`
   n'a **pas d'entrée dans `_journal.json`** (`npm run check:migrations` est
   actuellement rouge sur cette branche). `drizzle-kit migrate` n'applique que
   les entrées du journal : une base neuve serait provisionnée **sans**
   `parametres_financiers`, sans les types `profil_organisation` /
   `statut_billet`, sans `billets.statut` / `billets.rang_liste_attente`, etc.
   Correction avant go-live : ajouter l'entrée de journal manquante (ou
   supprimer le fichier après confirmation qu'il est remplacé — une migration
   déjà appliquée en production ne se supprime jamais, seulement les fichiers
   jamais appliqués nulle part).
2. **Horodatages `when` non monotones** dans `_journal.json` (cf.
   `docs/migrations-journal.md`) : sans impact, `drizzle-kit` applique par
   `idx`/ordre de liste ; ne jamais trier par `when`.
3. **Trigger `audit_log_immuable`** (migration `0031`, fonction
   `interdire_modification_audit_log()`) : objets SQL non modélisables dans
   Drizzle. **Ne jamais utiliser `drizzle-kit push`** (il recréerait/perdrait
   le trigger) ; uniquement `drizzle-kit generate` + `migrate`.
4. **Seed dans une migration** (`0029`, 4 devises) : idempotent
   (`ON CONFLICT DO NOTHING`), à conserver tel quel pour les environnements neufs.

## Étapes

### 1. Auditer les tables existantes (schéma actuel)

Lecture seule. Comparer les 4 schémas TS au SQL cumulé `0000`→`0031`
(méthode et résultat : `docs/audit-schema-migrations-2026-12-28.md`), puis :

```sh
npm run check:migrations
node scripts/check-schema-migrations.mjs
npx tsx scripts/test-migration.ts   # audit statique + additif-only
```

Livrable : tableau des écarts (actuellement : 0 écart structurel + le constat
journal ci-dessus).

### 2. Identifier les nouvelles tables/colonnes à ajouter (Phase 3)

Diff entre le dernier snapshot appliqué (`drizzle/meta/0031_snapshot.json`) et
l'état courant des schémas TS. Les livrables Phase 3 (store modules, webhooks,
audit, versions) sont **déjà modélisés** dans les schémas et couverts par les
migrations `0017`–`0031` ; toute évolution ultérieure du schéma TS doit
d'abord passer par cette étape d'identification.

### 3. Créer les migrations Drizzle

```sh
# après modification de src/db/schema*.ts :
npm run db:generate        # → drizzle/NNNN_*.sql + drizzle/meta/NNNN_snapshot.json + entrée journal
npm run check:migrations   # journal ↔ SQL
npx tsx scripts/test-migration.ts
```

Revue manuelle du SQL généré avant commit : uniquement des instructions
additives (le script ci-dessus échoue sinon), seeds idempotents si données de
référence, pas d'objet non modélisable (trigger/fonction) sans commentaire
explicitant qu'il devra être préservé.

### 4. Tester les migrations en environnement de test

`scripts/test-migration.ts` (créé par T-015) procède en deux phases :

- **Phase statique** (sans base de données) : cohérence
  `_journal.json` ↔ fichiers `.sql` ↔ snapshots, `idx` séquentiels, et
  vérification que chaque migration est **additive uniquement** (détection de
  `DROP` / `TRUNCATE` / `DELETE FROM` / `ALTER COLUMN` destructif).
- **Phase dynamique** (exige `DATABASE_URL_TEST`, jamais `DATABASE_URL`) :
  crée une base de test dédiée (nom devant contenir « test », refus si le nom
  ressemble à la production), y applique l'intégralité des migrations, vérifie
  le compteur `__drizzle_migrations` et la présence des tables clés, puis
  **simule un rollback** (suppression de la base de test) et réapplique tout
  depuis zéro pour prouver le déterminisme de la séquence. La base de test est
  supprimée à la fin. Aucune donnée de production n'est lue ni écrite.

```sh
npx tsx scripts/test-migration.ts                          # audit statique seul
DATABASE_URL_TEST="postgres://user:pass@hote:5432/midaserp_test" npx tsx scripts/test-migration.ts
```

Garde-fou Phase 4 (`docs/phase-4-migration-tests.md`) : **3 cycles de migration
à blanc** sur un clone de staging avant chaque go-live.

### 5. Plan de rollback (migrations réversibles)

Voir la section dédiée ci-dessous.

## Procédure d'exécution (go-live, par déploiement)

1. **Sauvegarde** : sauvegarde chiffrée du jour (`scripts/sauvegarde-chiffree.sh`,
   service `sauvegarde`) ou `pg_dump` manuel horodaté + vérification de
   restauration sur un poste isolé.
2. **Arrêt** des services qui écrivent : `app` et `cron` (registre), ou
   séquence `migrate` → `app` (conteneur client, déjà orchestree par compose).
3. **Application** : `npm run db:migrate` (ou le service `migrate` de compose).
4. **Vérification** : `SELECT count(*) FROM __drizzle_migrations;` égal au
   nombre d'entrées du journal ; nombre de tables ; tables clés présentes ;
   `npm run check:migrations` ; smoke test applicatif (connexion, listes).
5. **Redémarrage** puis surveillance (`erreurs_application`, Sentry).
6. En cas de problème : voir Rollback.

## Risques

| Risque | Impact | Mitigation |
|---|---|---|
| Perte de données | Critique | Migrations additives uniquement (vérifiées par script) ; sauvegarde avant chaque exécution ; 3 cycles à blanc |
| Incompatibilité schéma/code | Élevé | Colonnes nullable/défaut, tables nouvelles vides ; déploiement app + base couplé ; ancien code toléré sur nouvelle base |
| Temps d'arrêt | Moyen | DDL uniquement, 32 migrations rapides ; fenêtre < 5 min ; services d'écriture arrêtés le temps de `migrate` |
| Désynchronisation journal (constat n°1) | Élevé | Corriger avant go-live ; `npm run check:migrations` en garde ; script de test en phase statique |
| Migration partielle en cas d'erreur | Moyen | Chaque migration est appliquée dans une transaction (le migrator Drizzle enveloppe chaque fichier) ; pas d'instruction non transactionnelle dans les 32 migrations actuelles |
| Trigger d'audit perdu | Moyen | Jamais `drizzle-kit push` ; trigger préservé par les migrations SQL brutes |
| Données de seed dupliquées | Faible | Seeds idempotents (`ON CONFLICT DO NOTHING`, cf. `0029`) |

## Rollback — plan détaillé

Drizzle Kit n'applique pas de « down migrations ». Trois cas de figure :

### Cas A — la migration échoue pendant son application

Le migrator applique chaque fichier de migration **dans une transaction**
(DDL transactionnel côté PostgreSQL) : en cas d'erreur, aucune instruction de
cette migration n'est persistée et `__drizzle_migrations` n'est pas mis à
jour. Action : corriger le SQL de la migration **tant qu'elle n'a été
appliquée nulle part** (environment de test ou base neuve), régénérer,
réappliquer. Aucune restauration n'est nécessaire.
Réserve : les instructions non transactionnelles (`CREATE DATABASE`,
`CREATE INDEX CONCURRENTLY`, `ALTER TYPE … ADD VALUE` utilisé dans la même
transaction) ne doivent pas apparaître dans une migration — aucune des 32
migrations actuelles n'en contient.

### Cas B — la migration est appliquée mais doit être annulée

Seul recours : **restauration de la sauvegarde d'avant migration**
(`pg_dump` / sauvegarde chiffrée du jour). Ne jamais écrire de `DROP` à la
main en production (règle additive) : si une colonne ajoutée pose problème,
l'isoler côté applicatif (désactiver la fonctionnalité) plutôt que supprimer
la colonne.

### Cas C — rollback du code applicatif, base conservée

Le schéma additif (colonnes nouvelles avec défaut/nullable, tables nouvelles
vides) est **compatible avec l'ancien code** : aucun rollback de base n'est
nécessaire. C'est l'objectif même de la stratégie additive — le déploiement
peut être reverted par simple rollback de l'image applicative.

### Vérification après rollback

1. `SELECT count(*) FROM __drizzle_migrations;` = nombre d'entrées du journal
   de l'état restauré.
2. Nombre de tables et tables clés (`clients`, `utilisateurs`, `audit_log`,
   `webhooks_livraisons`, `modules`, `devises`) conformes à l'état attendu.
3. Smoke test applicatif complet (connexion, écrans principaux, API).

### Test de rollback

`scripts/test-migration.ts` (phase dynamique) exécute le cycle complet
« application → suppression de la base de test → réapplication depuis zéro →
vérification » sur une base dédiée, ce qui prouve le déterminisme de la
séquence de migrations. Le rollback réel (Cas B) reste validé par la
restauration d'une sauvegarde sur un environnement isolé avant chaque go-live.

## Références

- `docs/phase-4-plan.md` — périmètre Phase 4 (T-015).
- `docs/phase-4-migration-tests.md` — garde-fous (3 cycles à blanc, additif).
- `docs/audit-schema-migrations-2026-12-28.md` — audit schéma ↔ migrations.
- `docs/migrations-journal.md` — constats journal.
- `scripts/test-migration.ts` — script de test de migration (T-015).
- `drizzle.config.ts`, `drizzle/meta/_journal.json` — configuration et journal.
