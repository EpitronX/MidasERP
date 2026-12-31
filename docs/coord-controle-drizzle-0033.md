# Contrôle D05 — état de `drizzle/` (0033 / 0032) — LECTURE SEULE

- **Mission** : contrôle urgent D05 pour COORD1, avant décision sur T-025 (statut `EN_COURS`).
- **Mode** : LECTURE SEULE ABSOLUE. Aucun `git add/commit/checkout/reset/restore/stash`, aucun fichier créé/modifié/supprimé (hors le présent rapport, seule écriture autorisée), aucun `npm run db:*`, aucun test.
- **Branche** : `phase-2-conception-design` (HEAD = `c4d0493`, dernier commit de la branche touchant `drizzle/` = `a5f751e`).
- **Date du relevé** : 2026-12-30 (soirée, après les écritures T-025 des ~18:20–19:20 UTC).

---

## 1. FAITS (réponse aux 8 questions)

1. **`git status --short -- drizzle/` → exactement 3 lignes** :

   ```
    D drizzle/0033_ajoute_previsionnel_billetterie_anti_surreservation.sql
    M drizzle/meta/_journal.json
   ?? drizzle/0032_ajoute_previsionnel_billetterie_anti_surreservation.sql
   ```

   → 1 migration **D** (supprimée de l'arbre de travail, non stagée), 1 **??** (non suivie), 1 **M** (journal). Aucune autre ligne dans `drizzle/`.

2. **0033 existe encore dans HEAD** : `git ls-tree HEAD drizzle/ --name-only` liste `drizzle/0033_ajoute_previsionnel_billetterie_anti_surreservation.sql` (et **pas** de `0032_*.sql`). Son contenu dans HEAD est **identique byte-à-byte** à celui introduit par `694b881` / `8884147` sous le nom `0022_ajoute_previsionnel…` (hash SHA256 `5CFFD08F…`, 2168 octets) : le commit `a5f751e` n'est qu'un rename `R100` (0 insertion / 0 suppression).

3. **Sur disque, 0033 N'EXISTE PLUS** ; il y a 33 fichiers `drizzle/*.sql` : `0000_neat_darkstar.sql` → `0031_ajoute_audit_log_et_versions.sql` (32 fichiers contigus) **+ `0032_ajoute_previsionnel_billetterie_anti_surreservation.sql`** (2310 octets, mtime 30/12 19:22 locale). Aucun dossier `drizzle/.backup*`, aucun rollback.

4. **`git diff -- drizzle/meta/_journal.json` = AJOUT pur** d'une entrée en fin de liste :

   ```diff
   +    { "idx": 32, "version": "7", "when": 1798654800261,
   +      "tag": "0032_ajoute_previsionnel_billetterie_anti_surreservation",
   +      "breakpoints": true }
   -}   +   }   (newline de fin de fichier supprimée)
   ```

   Ni entrée retirée, ni réordonnancement, aucun autre bloc modifié. `when` = **2026-12-30T18:20:00.261Z**.

5. **Oui, une version non trackée `?? drizzle/0032_*.sql` existe** (jamais committée : `git log --all -- drizzle/0032_*.sql` → vide ; seule l'historique `0022_ajoute_previsionnel…` puis `0033_…` existe). **Mais surtout** : `drizzle/meta/0032_snapshot.json` (165 835 octets, mtime 30/12 19:20 locale) **existe sur disque et n'apparaît PAS dans `git status`**, car `.gitignore:13` ignore `drizzle/meta` (`git check-ignore -v` → `.gitignore:13:drizzle/meta`). Aucun `drizzle/.backup*`. L'artefact fantôme `drizzle/meta/0032_ajoute_projets_gestion.json` décrit par l'audit T-025 **a disparu du disque** (il était ignoré → sa suppression ne laisse aucune trace git).

6. **`git log --oneline -5 -- drizzle/`** :

   ```
   a5f751e fix(migration): renumérotation doublon 0022 -> 0033 (previsionnel billetterie anti-surreservation)   ← 30/12 16:14, EpitronX
   2ddb2b1 merge: integre origin/main avant push (fin phase 1) ; versions main gardees pour les conflits (src/, drizzle/meta/, .env.example)
   3623579 Ajoute le journal d audit immuable et le verrouillage optimiste
   28ceca7 Ajoute l'API publique v1, la documentation interactive et les webhooks sortants (P1.10, P1.11)
   694b881 Prévisionnel de trésorerie, liste d'attente billetterie et anti-surréservation (#38)
   ```

   Les écritures **non committées** de T-025 datent du 30/12 18:20–19:19 UTC (mtimes) — après `a5f751e`.

7. **Cohérence journal ⇄ fichiers (working tree) : PARFAITE.** Journal disque = **33 entrées**, `idx` 0→32, tous les tags ont leur `.sql` (**0 manquant**), tous les `.sql` ont leur tag (**0 orphelin**). Vérifié par script PowerShell sur `_journal.json` + `Get-ChildItem drizzle\*.sql` (équivalent exact de `scripts/check-migrations-journal.mjs`) → **`npm run check:migrations` serait VERT**. `drizzle/meta/0000…0031_snapshot.json` + `0032_snapshot.json` présents ; `prevId` du 0032 = `5224f295-f6cd-4690-bae7-a7779184f837` = **`id` du `0031_snapshot.json`** → chaîne de snapshots intacte.
   - **À l'inverse, HEAD est déséquilibré** : journal HEAD = 32 entrées (idx 0→31, dernière = `0031_ajoute_audit_log_et_versions`) alors que l'arbre HEAD contient aussi `0033_*.sql` → **orfelin 0033** (aucune entrée, aucun `0033_snapshot.json`). Preuve du retrait d'entrée : `0022_ajoute_previsionnel…` était bien journalisé dans `2ddb2b1^2` et **absent de `2ddb2b1^1` et de HEAD** (merge « versions main gardées pour les conflits (… drizzle/meta …) »).

8. **VERDICT : l'arbre de travail EST SAIN pour `npm run db:migrate`** — chaque entrée du journal a son fichier SQL, aucun fichier orphelin, séquence `0000…0032` continue, snapshots cohérents (`db:migrate` ne lit que `_journal.json` + les `.sql`). Trois réserves bloquantes pour le **commit**, pas pour **migrate** : snapshot `0032` non tracké (R1), état réel des bases inconnu (R3), QA non exécutée ici (interdite).

---

## 2. TABLEAU — fichier / état HEAD / état disque / verdict

| Fichier                                                                       | État HEAD                                                                                                                        | État disque                                                                                                                                                                                            | Verdict                                                                                                                                               |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `drizzle/0000…0031_*.sql` (32 fichiers)                                       | présents                                                                                                                         | présents                                                                                                                                                                                               | ✅ inchangés, journalisés 0→31                                                                                                                        |
| `drizzle/0033_ajoute_previsionnel…sql`                                        | **présent** (rename de `0022_ajoute_previsionnel…`, contenu identique à `694b881`)                                               | **ABSENT** (` D`, non stagé)                                                                                                                                                                           | ⚠️ suppression cohérente avec la renumérotation en `0032`, **mais non committée** ; orphelin au commit tant que le `M` journal n'est pas commité avec |
| `drizzle/0032_ajoute_previsionnel…sql`                                        | absent                                                                                                                           | **présent, `??` non suivi**                                                                                                                                                                            | ⚠️ **nouveau contenu** (réécrit idempotent) — à suivre (`git add`) ; voir §4/§5                                                                       |
| `drizzle/meta/_journal.json`                                                  | 32 entrées (idx 0→31), aucune entrée previsionnel                                                                                | 33 entrées (idx 0→32, tag `0032_ajoute_previsionnel…`), ajout pur + newline EOF retirée                                                                                                                | ✅ rend le journal ⇄ fichiers 1:1 ; à committer avec le `D` et le `??` **dans le même commit**                                                        |
| `drizzle/meta/0032_snapshot.json`                                             | absent                                                                                                                           | présent, **ignoré par `.gitignore:13`** (invisible dans `git status`)                                                                                                                                  | 🔴 **non committable sans `git add -f`** → commit incomplet = journal sans snapshot                                                                   |
| `drizzle/meta/0032_ajoute_projets_gestion.json` (artefact fantôme de l'audit) | absent                                                                                                                           | **disparu du disque**                                                                                                                                                                                  | ✅ nettoyé (était ignoré, sans effet git)                                                                                                             |
| `drizzle/meta/0031_snapshot.json` (référence chaîne)                          | présent                                                                                                                          | présent, `id 5224f295…`                                                                                                                                                                                | ✅ `prevId` du 0032 pointe dessus                                                                                                                     |
| Contenu SQL 0032 vs 0033                                                      | `0033` = ancien SQL PR#38 : `CREATE TYPE statut_billet`, `parametres_financiers.updated_at`, `ADD COLUMN statut "statut_billet"` | `0032` = version **réécrite** : `DO $$ IF NOT EXISTS` sur `profil_organisation`, `CREATE TABLE IF NOT EXISTS`, colonne **`mis_a_jour_le`**, `statut` en **`text`**, tout en `ADD COLUMN IF NOT EXISTS` | ⚠️ voir §5 R2/R4 — **différents**, pas un simple renommage                                                                                            |
| Alignement sur le schéma TS                                                   | `0033` **diverge** (`updated_at` ≠ TS `mis_a_jour_le` ; enum ≠ TS `text`)                                                        | `0032` **aligné** : `src/db/schema-metier.ts:958` (`mis_a_jour_le`), `:223` (`statut: text`), `:150` (`capacite`) ; snapshot 0032 ne contient aucun `statut_billet` (0 occurrence)                     | ✅ le 0032 corrige les écarts P1-2 de l'audit T-025                                                                                                   |

---

## 3. PREUVES (sorties citées)

**P1 — `git status --short -- drizzle/`** (voir FAIT 1, 3 lignes exactes).

**P2 — `git ls-tree HEAD drizzle/ --name-only`** : se termine par
`drizzle/0031_ajoute_audit_log_et_versions.sql` puis `drizzle/0033_ajoute_previsionnel_billetterie_anti_surreservation.sql`, `drizzle/meta` — **aucun `0032_*.sql` dans HEAD**.

**P3 — Inventaire disque `Get-ChildItem drizzle -Name`** : `meta`, `0000…0031`, `0032_ajoute_previsionnel_billetterie_anti_surreservation.sql` — **aucun `0033`**.

**P4 — `git diff -- drizzle/meta/_journal.json`** :

```
@@ -225,6 +225,13 @@
       "tag": "0031_ajoute_audit_log_et_versions",
       "breakpoints": true
+    },
+    {
+      "idx": 32, "version": "7", "when": 1798654800261,
+      "tag": "0032_ajoute_previsionnel_billetterie_anti_surreservation",
+      "breakpoints": true
     }
   ]
-}
+}
\ No newline at end of file
```

(1 ajout de bloc, 0 retrait, 0 déplacement ; warning git `LF will be replaced by CRLF`.)

**P5 — `git show --name-status -M a5f751e`** :

```
R100  drizzle/0022_ajoute_previsionnel_billetterie_anti_surreservation.sql
      drizzle/0033_ajoute_previsionnel_billetterie_anti_surreservation.sql
1 file changed, 0 insertions(+), 0 deletions(-)
```

**P6 — Hashes (SHA256, extrait via `cmd /c git show … >` pour comparaison binaire fiable)** :

```
5CFFD08F4D1166FD  2168  694b881:drizzle/0022_ajoute_previsionnel…sql
5CFFD08F4D1166FD  2168  8884147:drizzle/0022_ajoute_previsionnel…sql
5CFFD08F4D1166FD  2168  HEAD:drizzle/0033_ajoute_previsionnel…sql
99B32913151FD17E  2310  drizzle/0032_ajoute_previsionnel…sql   ← DIFFÉRENT
```

**P7 — Contenu de l'en-tête du 0032 disque (lignes 1-9)** :

```sql
-- Migration 0032 — alignement schéma TS (T-025, GO COORD1 du 2026-12-30).
--
-- Générée par `npm run db:generate -- --name ajoute_previsionnel_billetterie_anti_surreservation`
-- puis reprise à la main pour être **idempotent** : entre le 2026-12-27 23:50
-- (commit 694b881) et le 2026-12-29 19:31 (merge 2ddb2b1), le contenu de cette
-- migration était journalisé sous le tag `0022_ajoute_previsionnel_billetterie_anti_surreservation`
-- et a donc été appliqué sur certaines bases. Sans cette tolérance, `npm run db:migrate`
-- échoue sur ces bases (objet déjà existant) et bloque le démarrage du conteneur.
```

→ **T-025 est allé au-delà du simple renommage** : `db:generate` + réécriture idempotente, sous GO COORD1 daté du 2026-12-30.

**P8 — Diff `HEAD:0033` ⇄ `disque:0032` (extrait)** :

```diff
-CREATE TYPE "public"."statut_billet" AS ENUM('confirme','liste_attente','annule');
-CREATE TABLE "parametres_financiers" ( … "updated_at" timestamp … );
+DO $$ BEGIN IF NOT EXISTS (… typname = 'profil_organisation' …)
+  THEN CREATE TYPE "public"."profil_organisation" …; END IF; END $$;
+CREATE TABLE IF NOT EXISTS "parametres_financiers" ( … "mis_a_jour_le" timestamp … );
-ALTER TABLE "billets" ADD COLUMN "statut" "statut_billet" DEFAULT 'confirme' NOT NULL;
+ALTER TABLE "billets" ADD COLUMN IF NOT EXISTS "statut" text DEFAULT 'confirme' NOT NULL;
 … (rang_liste_attente, echeances.sens/recurrence/actif, evenements.capacite : idem + IF NOT EXISTS)
```

**P9 — Journal dans les revisions** :

```
2ddb2b1^1 -> pas d entree previsionnel
2ddb2b1^2 -> "tag": "0022_ajoute_previsionnel_billetterie_anti_surreservation",
2ddb2b1   -> pas d entree previsionnel
HEAD      -> pas d entree previsionnel
git log --all -S '0022_ajoute_previsionnel' -- drizzle/meta/_journal.json
  → 694b881, 8884147
```

**P10 — Cohérence (script lecture seule sur le journal disque)** :

```
journal disque: 33 entrees; idx max=32; manquants: AUCUN
fichiers SQL orphelins (pas dans journal): AUCUN
```

**P11 — Ignore du snapshot** :

```
git check-ignore -v drizzle/meta/0032_snapshot.json
  → .gitignore:13:drizzle/meta   (rc=0)
git status --short -- drizzle/meta/
  →  M drizzle/meta/_journal.json      (le snapshot n'y figure pas)
```

**P12 — Snapshots** : `0031_snapshot.json:2` → `"id": "5224f295-f6cd-4690-bae7-a7779184f837"` ; `0032_snapshot.json` → `"prevId": "5224f295-…"` ; occurrences dans 0032 : `statut_billet` **0**, `parametres_financiers` 2, `profil_organisation` 5, `mis_a_jour_le` 8, `rang_liste_attente` 2.

**P13 — Lock T-025** : `docs/lock-t025-migration-doublon-0022.md` **existe et est actif** :

```
id: T-025 / owner: COORD1 / statut: locké
horodatage: 2026-12-30T19:20:04Z
note: reposé par COORD1 après incident clean-locks (purge involontaire, script sans dry-run)
```

→ le lock est **visible** (déposé à 19:20:04Z, c'est-à-dire _après_ les écritures 18:20–19:19Z) ; l'information « sans lock visible » de COORD1 est possiblement antérieure à ce dépôt.

**P14 — Schéma TS (alignement)** : `src/db/schema-metier.ts:223` `statut: text("statut").notNull().default("confirme")` ; `:958` `updatedAt: timestamp("mis_a_jour_le")` ; `:150` `capacite: integer("capacite")` ; aucun `pgEnum("statut_billet")` dans le code TS.

---

## 4. AUCUN COMMIT

Aucun `git add`, `git commit`, `checkout`, `reset`, `restore` ni `stash` exécuté. Aucun fichier du dépôt modifié hors `docs/coord-controle-drizzle-0033.md` (écriture unique autorisée). Aucun `npm` (ni `db:*`, ni test). **Tout l'état git actuel est celui constaté, inchangé.**

---

## 5. RISQUES

- **R1 (P1, commit) — `drizzle/meta/0032_snapshot.json` est ignoré par `.gitignore:13` (`drizzle/meta`).** Un `git add drizzle/` classique commit le journal (tracké) + le SQL 0032 mais **PAS le snapshot** → état committé incohérent (journal `idx 32` sans snapshot) : au prochain `db:generate` sur clone, la chaîne repartirait du 0031 et **re-proposerait les mêmes objets** → nouvelle migration dupliquée. `git add -f drizzle/meta/0032_snapshot.json` obligatoire.
- **R2 (P1, bases) — Deux histoires d'application coexistent.** Les bases de la fenêtre 27/12→29/12 ont reçu l'ancien SQL sous le tag `0022_ajoute_previsionnel…` (enum `statut_billet`, colonne `updated_at`) ; les bases neuves recevront le 0032 (text, `mis_a_jour_le`, idempotent). `drizzle-kit migrate` réappliquera (le `when` 18:20:00Z est postérieur aux `created_at` déjà enregistrés) la nouvelle version sur ces bases : l'idempotence (`IF NOT EXISTS`) évite le crash, mais **double colonne `updated_at` + `mis_a_jour_le`** et **type divergent (`enum` vs `text`) sur `billets.statut`** subsisteront → divergence inter-bases à documenter (règle « migration appliquée ne se modifie jamais » respectée techniquement car le 0033 n'a **jamais** été journalisé ; l'objet historique, lui, date du tag 0022).
- **R3 (P1, non vérifié ici) — État réel des bases inconnu** (interdit de commande DB) : présence de `parametres_financiers`, types, colonnes, sur le registre **et** chaque conteneur client. Prérequis de l'audit T-025 (P2-3) toujours non couvert.
- **R4 (P2) — perte de l'ancien SQL `0033`** : une fois le commit fait, le contenu enum/`updated_at` (2168 o) n'existe plus dans l'arbre (il reste dans l'historique `a5f751e`/`694b881` → récupérable, donc faible).
- **R5 (P2) — QA non exécutée** : `npm run check:migrations`, `lint`, `test`, `build` non lancés (interdits ici) ; le verdict de sain porte sur la **structure journal ⇄ fichiers**, pas sur le build.
- **R6 (P3) — journal sans newline final + warning CRLF/LF** : cosmétique, peut générer du bruit au prochain `db:generate`.
- **R7 (info) — HEAD seul reste « rouge »** : tant que le couple (` D 0033` + ` M _journal`) n'est pas committé ensemble, tout `git commit` partiel (ex. `git commit drizzle/0032_*.sql` seul) recrée un état déséquilibré.

---

## 6. PROCHAINE ACTION

**REPRISE de T-025 (pas de rollback)** — l'arbre est sain et l'exécution est avancée ; un rollback perdrait le travail 18:20–19:19Z et réinstallerait l'orphelin 0033 (état de départ documenté rouge par l'audit). Séquence recommandée, **sous GO COORD1** :

1. Vérifications **hors git** (agent habilité, prérequis R3) : état des bases (registre + conteneurs clients) — `information_schema` : `parametres_financiers`, `billets.statut/rang_liste_attente`, `echeances.*`, `evenements.capacite`, types `profil_organisation`/`statut_billet`.
2. QA structurelle autorisée ensuite : `npm run check:migrations` (attendu **vert** au vu de P10), puis `npm run lint && npm test && npm run build`.
3. Commit **atomique unique** des 4 éléments : `git add drizzle/0033_*.sql` (suppression), `git add drizzle/0032_*.sql`, `git add drizzle/meta/_journal.json`, **`git add -f drizzle/meta/0032_snapshot.json`** (R1) — message du type `fix(migration): T-025 — journalisation idempotente 0032 (remplace orphelin 0033)`.
4. Mise à jour du lock `docs/lock-t025-…` (statut) et clôture T-025 par COORD1.

**Rollback uniquement** si (a) les vérifications de base révèlent une incompatibilité non couverte par l'idempotence, ou (b) GO refusé sur l'arbitrage `text`/`enum`.

---

## 7. QUESTIONS POUR COORD1

1. **GO pour la reprise (étape 3 : commit atomique avec `git add -f` du snapshot)**, ou souhaitez-vous d'abord les vérifications de base (étape 1) ?
2. **Arbitrage `billets.statut`** : le 0032 en cours tranche pour **`text`** (aligné TS, l'enum `statut_billet` disparaît des futures bases) — **validé ?** Les bases ayant déjà reçu l'enum garderont un type divergent : acceptable/documented, ou faut-il une migration complémentaire (non additif → GO distinct) ?
3. **Double colonne `parametres_financiers` (`updated_at` ancien + `mis_a_jour_le` nouveau)** sur les bases de la fenêtre 27/12–29/12 : on accepte (documenté), ou instruction de nettoyage (nécessiterait un GO, opération non additive) ?
4. **Lock** : `docs/lock-t025-migration-doublon-0022.md` existe, `statut: locké`, owner COORD1, déposé 2026-12-30T19:20:04Z (« reposé après incident clean-locks ») — l'information « sans lock visible » était-elle antérieure à ce dépôt ? Confirmez-vous le maintien du lock jusqu'au commit ?
5. **Qui exécute la QA** (étape 2) : je suis en lecture seule ; désignation d'un agent habilité (R6) avant le commit ?
