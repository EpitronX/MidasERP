# T-025 — Audit / investigation du « doublon de numérotation 0022 » (lecture seule)

- **Mission** : T-025 (P1) — comprendre exactement le problème du doublon 0022 et proposer une correction sûre, **sans l'appliquer**.
- **Mode** : AUDIT / INVESTIGATION LECTURE SEULE. **Aucun fichier modifié** (hors le présent rapport), **aucune commande `npm` / `drizzle-kit` exécutée**, aucun commit. Commandes utilisées : lecture, glob, grep, et `git` en lecture seule (`status`, `log`, `show`, `ls-files`, `check-ignore`).
- **Périmètre respecté** : `drizzle/*.sql`, `drizzle/meta/_journal.json`, `drizzle/meta/*.json`, `drizzle.config.ts`, `package.json` (scripts), indices dans `docs/` et `scripts/`. Zones interdites non touchées.
- **Date de l'état relevé** : 2026-12-30 (working tree `drizzle/` propre, HEAD = `a5f751e`).

---

## 1. Résumé exécutif

Le « doublon 0022 » **n'existe plus en tant que tel** : le second fichier `0022_ajoute_previsionnel_billetterie_anti_surreservation.sql` a été **renommé `0033_…`** par le commit `a5f751e` (2026-12-30 16:14:06 +0100, rename seul, 1 fichier). Le dossier ne contient donc plus **aucun doublon de numéro**.

Mais le correctif est **incomplet** : il ne restait/focalisait que sur le numéro, pas sur la **désynchronisation journal ⇄ fichiers**. L'état actuel est :

1. **P1** — `drizzle/0033_ajoute_previsionnel_billetterie_anti_surreservation.sql` reste une **migration orpheline** : ni entrée dans `_journal.json` (qui s'arrête à `idx 31`), ni `drizzle/meta/0033_snapshot.json`. `npm run check:migrations` reste **rouge** ; `drizzle-kit migrate` ne l'appliquera **jamais** ; les bases neuves restent sans ses objets alors que le schéma TS les déclare.
2. **P1** — Deux arbitrages de contenu sont à trancher **avant** toute journalisation : `billets.statut` est un **enum** en SQL mais `text` côté TS, et `evenements.capacite` existe dans le SQL mais pas dans le schéma Drizzle.
3. **P2** — Artefact fantôme `drizzle/meta/0032_ajoute_projets_gestion.json` (untracked/ignoré) référant un `0032` SQL **inexistent** → « collision numéro 0032 » avant le prochain `db:generate`.
4. **P2** — Trou de numérotation **0032** (séquence 0031 → 0033) et risque de **recréer le même doublon de préfixe** (0033) au prochain `db:generate` si l'on journalise tel quel.

Le doublon historique est documenté dans `docs/coord-coord-20261230-014315-Wdr6-report.md:122-138` et ses causes (merges parallèles de branches) sont reconstituées ci-dessous.

---

## 2. Inventaire exact (étape 1)

### 2.1 Fichiers SQL (`drizzle/*.sql`, 33 fichiers)

Séquence complète et **sans doublon** : `0000` → `0031` (32 fichiers, complets) + `0033` (orphelin) :

- `0000_neat_darkstar.sql` … `0031_ajoute_audit_log_et_versions.sql` (32 fichiers, numéros contigus 0000–0031)
- `0033_ajoute_previsionnel_billetterie_anti_surreservation.sql` (1081 octets, mtime 29/12 19:29:33)
- **Trou : `0032` n'existe pas** (aucun `0032_*.sql`, aucun rollback dans `drizzle/` — `Get-ChildItem drizzle -File` : 33 entrées, aucune nommée 0032)
- **Doublon de numéro : aucun** (vérifié par glob `drizzle/**/*0022*` → 1 seul résultat : `0022_ajoute_page_demandes_amelioration.sql`)

### 2.2 Journal `drizzle/meta/_journal.json`

- 32 entrées, `idx` 0→31, tous `version: "7"`, `breakpoints: true`.
- Tags : `0000`→`0031`, **tous uniques, séquentiels, sans doublon, sans trou**, un tag par fichier SQL `0000`–`0031` (et inversement).
- **Aucun idx dupliqué, aucun tag en doublon.**
- **1 fichier sans tag** : `0033_ajoute_previsionnel_billetterie_anti_surreservation` (→ `check-migrations-journal.mjs:26,36-41` sort exit 1).
- **0 tag sans fichier.**

### 2.3 Snapshots `drizzle/meta/`

- 32 snapshots canoniques `0000_snapshot.json` → `0031_snapshot.json` (33 fichiers trackés avec `_journal.json` — `git ls-files -- drizzle/meta/`).
- **+ 1 artefact non canonique** : `drizzle/meta/0032_ajoute_projets_gestion.json` (nom de tag, pas de nom de snapshot ; cf. P2-1).
- **Absence de `0033_snapshot.json`.**
- Chaîne `id`/`prevId` vérifiée autour du 0022 :
  - `0021_snapshot.json:2-3` → `id: 0aa3406e-3693-4338-82c4-b6fbb2dce77c`
  - `0022_snapshot.json:2-3` → `id: 482406ba-7354-4347-9ca1-c8134c36d377`, `prevId: 0aa3406e-…` ✅ (= id de 0021)
  - `0023_snapshot.json:2-3` → `prevId: 482406ba-…` ✅ (= id de 0022)
  - → chaîne **intacte**, aucun maillon désynchronisé.

---

## 3. Chronologie reconstituée (étape 3, preuves git)

| Quand | Événement | Preuve |
|---|---|---|
| 27/12 16:28:43 +0000 | Création du **premier 0022** : `0022_ajoute_page_demandes_amelioration` (bouton de feedback → colonne `demandes_amelioration.page`), journalisé `idx 22`, snapshot `0022` | `git log -- drizzle/meta/0022_snapshot.json` → `d3aef8c` ; journal `when: 1798388867299` = 27/12 17:27:47 +0100 |
| 27/12 13:57:00 +0100 | Génération **parallèle** de `0023_ajoute_diffusion` sur une branche dont le journal s'arrêtait à 0021/0022 différent → `when` idx23 **<** `when` idx22 | `_journal.json:166-171` (`when: 1798376220438`) |
| 27/12 23:41–23:47 | Série de **merges de branches claude** (`66ff834`, `0f88d84`, `538a73d`, `dce07ce`, `beefc19`, `d8a1baa`) — origine du conflit : deux branches avaient chacune généré un `0022_*` | `git log --oneline -- drizzle/meta/_journal.json` |
| 27/12 23:50:00 +0100 | PR **#38** « Prévisionnel de trésorerie, liste d'attente billetterie et anti-surréservation » **ajoute le second `0022_*`** (jamais journalisé) | `git log --diff-filter=A -- drizzle/0022_ajoute_previsionnel…` → `694b881` |
| 27/12 → 30/12 | **Doublon actif** : deux fichiers `0022_*` coexistent ; `check:migrations` rouge | `docs/coord-coord-20261230-014315-Wdr6-report.md:129` (exit 1 réel) |
| 28/12 00:25:16 | Dernier changement de contenu du journal (idx31) | `git log -- drizzle/meta/_journal.json` → `3623579` |
| 29/12 19:31:55 +0100 | Merge « versions main gardées pour les conflits (src/, **drizzle/meta/**, .env.example) » → mtimes de `_journal.json` et `0022_snapshot.json` = 29/12 19:30:30 **sans changement de contenu** | commit `2ddb2b1` |
| 30/12 16:14:06 +0100 | **Renommage** `0022_…anti_surreservation` → `0033_…` (rename seul, 0 insert/0 delete) — **sans entrée journal ni snapshot ajoutés** | commit `a5f751e` (`git show --stat`) |
| 30/12 (audit) | Working tree propre : `git status --porcelain -- drizzle/` → **vide** | constat direct |

**Contenu du fichier orphelin (identique byte-à-byte à son introduction `694b881`, jamais modifié depuis)** — `drizzle/0033_ajoute_previsionnel_billetterie_anti_surreservation.sql:1-16` :

```sql
CREATE TYPE "public"."profil_organisation" AS ENUM('auto_entrepreneur', 'association', 'pme');--> statement-breakpoint
CREATE TYPE "public"."statut_billet" AS ENUM('confirme', 'liste_attente', 'annule');--> statement-breakpoint
CREATE TABLE "parametres_financiers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profil_organisation" "profil_organisation" DEFAULT 'association' NOT NULL,
	"taux_reserve_urssaf" numeric,
	"taux_reserve_tva" numeric,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "billets" ADD COLUMN "statut" "statut_billet" DEFAULT 'confirme' NOT NULL;--> statement-breakpoint
ALTER TABLE "billets" ADD COLUMN "rang_liste_attente" integer;--> statement-breakpoint
ALTER TABLE "echeances" ADD COLUMN "sens" text DEFAULT 'sortie' NOT NULL;--> statement-breakpoint
ALTER TABLE "echeances" ADD COLUMN "recurrence" text;--> statement-breakpoint
ALTER TABLE "echeances" ADD COLUMN "actif" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "evenements" ADD COLUMN "capacite" integer;
```

**Fichier 0022 restant (celui-là est légitime et journalisé)** — `drizzle/0022_ajoute_page_demandes_amelioration.sql:1` (59 octets) :

```sql
ALTER TABLE "demandes_amelioration" ADD COLUMN "page" text;
```

**Extraits exacts du journal** (`drizzle/meta/_journal.json`) :

```json
    {                                  // lignes 159-165
      "idx": 22,
      "version": "7",
      "when": 1798388867299,          // 2026-12-27 17:27:47 +01:00
      "tag": "0022_ajoute_page_demandes_amelioration",
      "breakpoints": true
    },
    {                                  // lignes 166-172
      "idx": 23,
      "version": "7",
      "when": 1798376220438,          // 2026-12-27 13:57:00 +01:00 — AVANT idx 22
      "tag": "0023_ajoute_diffusion",
      "breakpoints": true
    },
```

Dernière entrée (lignes 222-228) — **le journal s'arrête là, d'où l'orphelin 0033** :

```json
    {
      "idx": 31,
      "version": "7",
      "when": 1798413186702,          // 2026-12-28 00:13:06 +01:00
      "tag": "0031_ajoute_audit_log_et_versions",
      "breakpoints": true
    }
```

**Artefact fantôme** — `drizzle/meta/0032_ajoute_projets_gestion.json:1` (fichier unique, une ligne) :

```json
{"name": "ajoute_projets_gestion", "path": "drizzle/0032_ajoute_projets_gestion.sql", "description": "Ajoute la table projets pour la gestion de projets internes avec suivi des tâches", "added": "2026-12-29T00:00:00.000Z", "rollback": "drizzle/0032_rollback_supprime_projets_gestion.sql"}
```

→ `drizzle/0032_ajoute_projets_gestion.sql` **et** son rollback **n'existent pas** (glob `drizzle/**/*0032*` : 0 résultat ; inventaire dossier : aucun 0032).

---

## 4. Constats classés

### P1 — Bloquants (2)

**P1-1 — Migration orpheline `0033` : ni journal, ni snapshot.**
- *Fichiers* : `drizzle/0033_ajoute_previsionnel_billetterie_anti_surreservation.sql:1-16` ; `drizzle/meta/_journal.json:222-228` (dernière entrée = idx 31) ; `drizzle/meta/0033_snapshot.json` **absent**.
- *Justification* : `scripts/check-migrations-journal.mjs:26,36-42` compare tags journal ↔ fichiers `.sql` → « Fichiers SQL sans tag correspondant (1) : 0033_ajoute_previsionnel_billetterie_anti_surreservation » → **exit 1** (`package.json:32`, `npm run check:migrations`). `drizzle-kit migrate` (`package.json:15`) n'applique **que** les entrées du journal → ce SQL ne sera jamais appliqué sur les bases neuves (`docs/phase-4-migration-plan.md:54-60`), alors que le schéma TS déclare ses objets (`src/db/schema-metier.ts:937-943` pour `parametres_financiers`/`profil_organisation`, `:219-220` pour `billets.statut`/`rang_liste_attente` — source `docs/coord-coord-20261230-014315-Wdr6-report.md:131`) → erreurs applicatives prévisionnel de trésorerie / anti-surréservation sur le registre comme sur chaque conteneur client (`Wdr6-report.md:132`).

**P1-2 — Divergences de contenu à trancher AVANT correction (elles conditionnent le bon choix de l'option).**
- *Fichiers* : `drizzle/0033_…sql:2,11` (enum `statut_billet`, `ADD COLUMN "statut" "statut_billet"`) vs TS `src/db/schema-metier.ts:219` (`text("statut")` — source `Wdr6-report.md:137`) ; `drizzle/0033_…sql:16` (`evenements.capacite`) absent du schéma Drizzle (source `docs/coord-coord-20261229-233403-do0t-report.md:296`).
- *Justification* : si l'on journalise tel quel pendant que le TS/le snapshot divergent, le prochain `db:generate` proposerait un `ALTER COLUMN … TYPE` (**non additif**, interdit) ou un `DROP COLUMN` (colonne SQL présente dans le snapshot mais pas en TS) → la correction elle-même créerait la prochaine corruption. Arbitrage requis : aligner le SQL sur `text` (mais alors une base ayant reçu l'enum diverge) ou aligner le TS sur l'enum (changement de code, GO).

### P2 — Importants (3)

**P2-1 — Artefact fantôme `drizzle/meta/0032_ajoute_projets_gestion.json:1`.**
- *Justification* : réfère `drizzle/0032_ajoute_projets_gestion.sql` et `drizzle/0032_rollback_supprime_projets_gestion.sql` **inexistants**, aucune entrée de journal, **untracked et ignoré** (`git check-ignore -v` → `.gitignore:13: drizzle/meta` ; `git log` sur ce chemin : vide). Signale pour la 1re fois dans `docs/coord-20261230-125747-k3m9-report.md:88` (« à trancher avant db:generate (collision numéro 0032) »). N'affecte pas `drizzle-kit` (qui ne lit que `_journal.json` + `NNNN_snapshot.json`) ni `check-migrations-journal.mjs` (qui ne lit que les `.sql` du dossier racine), mais crée une **collision sémantique du numéro 0032** et peut faire croire à une migration inexistante.

**P2-2 — Trou de numérotation 0032 + risque de doublon de préfixe recréé (0033).**
- *Justification* : séquence SQL `0031 → 0033` (trou). Si l'on journalise le fichier `0033_*` en `idx 32` (le seul idx libre), le **prochain** `db:generate` créera `0033_<slug>.sql` (idx 33) → **deux fichiers préfixe 0033**, exactement la classe de problème traitée en T-025 (le tag/idx n'ont pas besoin de correspondre pour drizzle, mais la confusion est réelle). Sous-choix documenté en Option 1.

**P2-3 — État réel des bases inconnu (application manuelle possible).**
- *Justification* : l'orphelin n'a **jamais** été appliqué *par drizzle* (jamais journalisé), mais rien ne prouve qu'aucun environnement ne l'a reçu via psql ; `drizzle-kit migrate` n'est pas idempotent (`CREATE TYPE` déjà existant → échec) ; `psql` non disponible dans cet audit → **vérification humaine obligatoire** avant correction : `information_schema.tables` (`parametres_financiers`), colonnes `billets.statut/rang_liste_attente`, `echeances.sens/recurrence/actif`, `evenements.capacite`, types `pg_type` (`profil_organisation`, `statut_billet`), sur le registre central **et** chaque conteneur client (isolation D24/D25). Voir `docs/phase-4-migration-plan.md:61-64` et `Wdr6-report.md:181`.

### P3 — Mineurs / à corriger au passage (3)

**P3-1 — Horodatages `when` non monotones dans `_journal.json`.**
- *Fichiers* : `_journal.json:162` (`idx22 = 1798388867299` → 27/12 17:27:47) **>** `_journal.json:169` (`idx23 = 1798376220438` → 27/12 13:57:00) ; `_journal.json:190` (`idx26 = 1798393367360` → 18:42:47) **>** `_journal.json:197` (`idx27 = 1798388465573` → 17:21:05). Aussi idx28/idx29 < idx25.
- *Justification* : traces de **génération parallèle** (branches claude mergées le 27/12) — même racine que le doublon. Sans impact : drizzle applique par `idx`/ordre de liste, jamais par `when` (`docs/phase-4-migration-plan.md:65-67`, `docs/migrations-journal.md:2`). **Ne jamais trier le journal par `when`.**

**P3-2 — Documentation périmée après renommage.**
- `docs/phase-4-migration-plan.md:55` cite encore `drizzle/0022_ajoute_previsionnel_billetterie_anti_surreservation.sql` (renommé `0033` par `a5f751e`).
- `README.md:40` cite `drizzle/0022_ajoute_diffusion.sql` alors que le fichier réel est `drizzle/0023_ajoute_diffusion.sql` (aucun `0022_ajoute_diffusion` n'a jamais existé ; dérive de doc).

**P3-3 — Le contrôle journal n'est branché nulle part.**
- *Justification* : `scripts/run-qa.mjs` ne référence ni `check:migrations` ni `test-migration` (grep : 0 résultat) ; aucun `.github/workflows/` (glob : 0 fichier) → l'état rouge n'est détecté **que manuellement**, ce qui a laissé la désync vivre du 27/12 au 30/12 (cf. `Wdr6-report.md:144`).

### Info (4)

**Info-1 — Le doublon 0022 actif n'existe plus.**
Commit `a5f751e` (2026-12-30 16:14:06 +0100, « fix(migration): renumérotation doublon 0022 -> 0033 ») : rename seul (`1 file changed, 0 insertions, 0 deletions`). Reste un unique `0022_ajoute_page_demandes_amelioration.sql` (légitime, journalisé idx 22). `git status --porcelain -- drizzle/` → vide. **Le périmètre T-025 porte donc désormais sur le reliquat (orphelin 0033 + artefact 0032 + trou 0032), pas sur un doublon actif.**

**Info-2 — La peur d'un `0022_snapshot.json` régénéré pour l'orphelin est INFIRMÉE.**
`docs/coord-coord-20261230-004111-3ouu-report.md:285` (« snapshot régénéré le 29/12 pour la migration non journalisée ») : le contenu actuel de `drizzle/meta/0022_snapshot.json` contient `demandes_amelioration.page` (lignes 2462-2467, contexte colonnes `statut_demande_amelioration`/`utilisateur_id`/`horodatage`) et **aucun objet de l'orphelin** (grep `parametres_financiers|statut_billet|profil_organisation` sur tout `drizzle/meta/` : **0 résultat** ; idem `0031_snapshot.json`, dont la seule `capacite` (l.3960) appartient à `lieux` — `nom`/`adresse`/`ville`/`capacite`/`contact`). Chaîne `prevId` intacte (§2.3). Le mtime 29/12 19:30:30 de `_journal.json` **et** de `0022_snapshot.json` vient du merge `2ddb2b1` (« versions main gardées pour les conflits (… drizzle/meta …) ») ; dernier changement de contenu réel du snapshot : `d3aef8c` (27/12). **Conséquence : les snapshots sont sains, la correction ne doit pas « régénérer » le 0022.**

**Info-3 — Contenu de l'orphelin stable depuis son introduction.**
`git show 694b881:"drizzle/0022_ajoute_previsionnel_billetterie_anti_surreservation.sql"` == contenu actuel du fichier `0033` (16 lignes identiques) → jamais édité depuis la PR #38 (27/12 23:50) ; le mtime 29/12 19:29:33 est un artefact de merge/checkout (`2ddb2b1`), pas une réécriture.

**Info-4 — Config et scripts de référence.**
`drizzle.config.ts:4-9` : `out: ./drizzle`, schemas = **4 fichiers** (`schema.ts`, `schema-metier.ts`, `schema-webhooks.ts`, `schema-audit.ts`) — l'AGENTS.md (« couvre les deux ») est daté. `package.json:14-15` : `db:generate` = `drizzle-kit generate`, `db:migrate` = `drizzle-kit migrate` (lecture paresseuse de `DATABASE_URL`). `package.json:32` : `check:migrations` = `node scripts/check-migrations-journal.mjs`. Règles de non-régression : `docs/phase-4-migration-plan.md:68-71` (jamais `drizzle-kit push` — trigger `audit_log_immuable` de `0031`), `:65-67` (ne jamais trier par `when`).

---

## 5. Options de correction (classées du plus sûr au plus risqué — NON APPLIQUÉES)

### Prérequis communs (toutes options)

1. **GO COORD1** (règle `coord-tasks.md` : pas de code sans GO ; ce rapport n'écrit que lui-même).
2. **Vérification humaine des bases existantes** (P2-3, `psql` indisponible ici) : registre central **et** chaque conteneur client — présence de `parametres_financiers`, des types `profil_organisation`/`statut_billet`, des colonnes `billets.statut`, `billets.rang_liste_attente`, `echeances.sens/recurrence/actif`, `evenements.capacite` dans `information_schema`.
3. **Arbitrage P1-2** (enum `statut_billet` vs `text` ; `evenements.capacite` absent du TS) — conditionne la validité du snapshot futur.
4. **Validation QA** après exécution par un agent habilité : `npm run check:migrations` vert → `npx tsx scripts/test-migration.ts` (additif-only) → `npm run lint && npm test && npm run build`.
5. Rappel des règles : **une migration appliquée ne se modifie jamais** (`AGENTS.md`, `docs/phase-4-migration-plan.md:61-64`) ; seuls des fichiers **jamais appliqués nulle part** peuvent être retirés/renommés ; évolutions **uniquement additives**.

### Option 1 — Journaliser l'existant (le plus sûr ; SQL intact, metadata only) ✅ recommandée

- **Ce qui change** :
  - `drizzle/meta/_journal.json` += entrée `{ "idx": 32, "version": "7", "when": <date réelle>, "tag": "<0033 ou 0032>_ajoute_previsionnel_billetterie_anti_surreservation", "breakpoints": true }` ;
  - création `drizzle/meta/003X_snapshot.json` **à partir de `0031_snapshot.json`** (copie, nouveau `id` uuid, `prevId: "5224f295-f6cd-4690-bae7-a7779184f837"`, + enums `profil_organisation`/`statut_billet` dans `enums` (0031 : l.5995), + table `public.parametres_financiers`, + colonnes `billets.statut/rang_liste_attente`, `echeances.sens/recurrence/actif`, `evenements.capacite`) ;
  - suppression de l'artefact `drizzle/meta/0032_ajoute_projets_gestion.json` (untracked/ignoré → **aucun impact git**) ;
  - mise à jour des docs périmés (P3-2) ;
  - **sous-choix de numérotation** : *(a)* renommer `0033_*` → `0032_ajoute_previsionnel_billetterie_anti_surreservation.sql` pour aligner préfixe = idx 32 (le prochain `db:generate` créera alors un `0033_<slug>` unique) — **recommandé**, à faire dans le même GO que la suppression du descripteur fantôme 0032 ; ou *(b)* garder `0033_*` en idx 32 (drizzle tolère tag ≠ idx, `check-migrations` ne compare pas les numéros) en acceptant un futur doublon de préfixe 0033 au prochain `db:generate` (P2-2).
  - Le **SQL n'est pas modifié** (règle additive respectée).
- **Risque si la migration est déjà appliquée en base** : échec « type/column already exists » au `db:migrate` suivant de cette base (drizzle non idempotent) — d'où le prérequis 2 **obligatoire** ; les bases qui ne l'ont pas reçu sont servies proprement.
- **Prérequis** : GO ; vérif bases ; arbitrage P1-2 (sinon le snapshot faux provoquerait un DROP/ALTER non additif au prochain `db:generate`) ; revue humaine du snapshot (c'est le point faible de l'option : fait main) — validation par un `db:generate` à blanc qui **ne doit proposer aucun DROP/ALTER**.

### Option 2 — Régénérer proprement via drizzle-kit (artefacts canoniques, plus de points de mouvement)

- **Ce qui change** : aligner d'abord les schémas TS (ajouter `evenements.capacite` et toute colonne manquante, trancher `billets.statut`) → **supprimer** `drizzle/0033_*.sql` (jamais journalisé ⇒ jamais appliqué *par drizzle*, retrait autorisé sous réserve du prérequis 2) → exécuter `npm run db:generate` (produit automatiquement `0032_*.sql` + `0032_snapshot.json` + entrée idx 32, cohérents par construction) → supprimer l'artefact `meta/0032_ajoute_projets_gestion.json` → revue SQL additive (`test-migration.ts`).
- **Risque si déjà appliqué en base** : mêmes conflits « already exists » que l'option 1, **plus** un risque de divergence si le SQL généré diffère de l'orphelin (ex. `text` vs enum sur `billets.statut`) : une base ayant reçu l'orphelin divergerait du schéma généré.
- **Prérequis** : GO (y compris modification de code TS = GO distinct) ; **exécution de npm hors de cet audit** (interdite ici, à faire par un agent QA habilité) ; vérif bases ; QA complet (R6). *Avantage* : plus de snapshot fait main ; *inconvénient* : dépend de l'alignement TS préalable, sinon perte silencieuse (`evenements.capacite` ne serait jamais régénéré).

### Option 3 — Retirer l'orphelin sans le couvrir (le plus risqué, déconseillée seule)

- **Ce qui change** : suppression simple de `drizzle/0033_*.sql` (+ artefact 0032 + docs) → `check:migrations` **vert immédiat**, zéro risque d'application.
- **Risque** : ses objets ne seront **jamais** créés alors que le TS les déclare → erreurs applicatives **garanties** sur toute base neuve / tout nouveau conteneur client (prévisionnel de trésorerie, anti-surréservation — `Wdr6-report.md:132`, `do0t-report.md:296`) ; aucune traçabilité si une base les a déjà reçus manuellement ; la feature reste cassée.
- **Recevable uniquement comme étape interne de l'Option 2** (supprimer *puis* régénérer dans le même GO) — **jamais seule**.

---

## 6. Ce qui ne doit PAS être fait

- Éditer, réécrire ou réordonner une migration déjà appliquée ; supprimer `0022_ajoute_page_demandes_amelioration.sql` (journalisé, légitime).
- « Régénérer » ou réécrire `0022_snapshot.json` (sain — Info-2) ni toucher à la chaîne `prevId`.
- Trier/trier à nouveau `_journal.json` par `when` (`phase-4-migration-plan.md:65-67`).
- Utiliser `drizzle-kit push` (détruirait le trigger `audit_log_immuable` de 0031 — `phase-4-migration-plan.md:68-71`).
- Journaliser l'orphelin **avant** les vérifications de base (P2-3) et l'arbitrage enum/text (P1-2).

---

## 7. Comptage des constats par sévérité

| Sévérité | Nombre |
|---|---|
| **P1** (bloquants) | **2** (P1-1 orphelin 0033 sans journal/snapshot ; P1-2 divergences enum/text + capacite) |
| **P2** (importants) | **3** (P2-1 artefact fantôme 0032 ; P2-2 trou 0032 + risque doublon préfixe 0033 ; P2-3 état des bases inconnu) |
| **P3** (mineurs) | **3** (P3-1 `when` non monotones ; P3-2 docs périmés ; P3-3 contrôle hors CI/QA) |
| **Info** | **4** (Info-1 doublon renommé ; Info-2 snapshot 0022 sain ; Info-3 contenu stable ; Info-4 config/scripts) |
| **Total** | **12 constats** |

*Aucune modification n'a été appliquée : correction en attente de GO COORD1 (cf. `docs/lock-t025-migration-doublon-0022.md`).*
