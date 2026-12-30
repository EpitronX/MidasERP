# Vérification migration 0032 — lecture seule (COORD1 → subagent vérification)

- **Date** : 2026-12-30 (après-commit `c87e32f`)
- **Branche** : `phase-2-conception-design` (confirmée via `git branch --show-current`)
- **Nature** : **LECTURE GIT SEULE**. Aucun fichier modifié/supprimé, aucun `git add/commit/checkout/restore/reset/stash`, aucun `npm run db:*`, aucun test, aucun docker. Seul ce rapport a été créé.

---

## 1. FAITS

1. Le commit **`66d5a7a`** (« docs(coord): verification finale avant push … migration 0032 alignee journal, tooling QA », auteur/committer **EpitronX**, **mer. 30 déc. 2026 21:55:34 +0100**) **est un ancêtre de HEAD** (`git merge-base --is-ancestor 66d5a7a HEAD` → exit 0) et contient **exactement 3 fichiers `drizzle/`** :
   - `A  drizzle/0032_ajoute_previsionnel_billetterie_anti_surreservation.sql`
   - `D  drizzle/0033_ajoute_previsionnel_billetterie_anti_surreservation.sql`
   - `M  drizzle/meta/_journal.json`
   - **Aucun `*_snapshot.json` n'est embarqué** (confirmé par `git show 66d5a7a --name-status -- drizzle/`).
2. **`0032_snapshot.json` N'EST PAS tracké dans HEAD** :
   `git cat-file -e HEAD:drizzle/meta/0032_snapshot.json` → `fatal: path 'drizzle/meta/0032_snapshot.json' exists on disk, but not in 'HEAD'` (exit 128).
   Le fichier **existe dans le worktree** mais est **ignoré** : `git status --short --ignored -- drizzle/meta/` → `!! drizzle/meta/0032_snapshot.json`.
3. **`0033_snapshot.json` n'existe nulle part** (ni HEAD, ni worktree) — cohérent : la migration 0033 a été renumérotée en 0032, il ne doit y en avoir qu'une.
4. **`_journal.json` dans HEAD contient l'entrée `idx 32`** (bloc complet ci-dessous) ; 33 entrées au total (idx 0→32) et 33 fichiers `.sql` dans `drizzle/` (0000→0032) : **côté SQL, chaîne cohérente, aucun orphelin ni non référencé**.
5. **Piège D05 : CONFIRMÉ** — journal `idx 32` tracké + `0032_snapshot.json` ignoré/non tracké → sur clone frais (CI, autre machine, conteneur build), `npm run db:generate` n'a **aucun snapshot de référence pour l'entrée 32** et **re-proposera les mêmes objets** (migration incohérente/doublon).
6. **Worktree `drizzle/` : PROPRE** — `git status --short -- drizzle/` → **sortie vide** (plus aucun ` D`, `??` ou ` M`). Le ` D drizzle/0033` signalé a bien disparu du status parce qu'il a été **commité** (supprimé) dans `66d5a7a`.
7. **`.gitignore` ligne 13 = `drizzle/meta`** (commentaire ligne 12 : `# Drizzle ORM metadata temporaires`, introduit par `739229c`) → **`git add -f` aurait été obligatoire** pour versionner `0032_snapshot.json`. Les snapshots 0000→0031 sont trackés malgré l'ignore (ajout historique en force, ex. `0031_snapshot.json` ajouté par `3623579`) : **le précédent existe, 0032 a été laissé de côté**.
8. **`_journal.json` réécrit en partie par `66d5a7a`** : le diff montre la modification des champs `when` de **entrées déjà commitées** `idx 22, 26, 27, 28, 29` (ex. idx 22 : `1798388867299` → `1798376220437`), l'ajout du bloc `idx 32`, et **la suppression du newline de fin de fichier** (`\ No newline at end of file`).
9. Trace d'autorité : message du commit = « … **migration 0032 alignee journal** … » ; **aucune mention d'un GO** (pas de « GO COORD1 », pas de référence au ticket T-025 ni à l'escalade GO A3). Auteur/committer unique : **EpitronX**.

### Bloc `idx 32` cité (`git show HEAD:drizzle/meta/_journal.json`)

```json
{
  "idx": 32,
  "version": "7",
  "when": 1798654800261,
  "tag": "0032_ajoute_previsionnel_billetterie_anti_surreservation",
  "breakpoints": true
}
```

> **`prevId`** : ce champ **n'existe dans aucune entrée** du journal (format drizzle v7 : `idx`, `version`, `when`, `tag`, `breakpoints`). Il n'y a donc **pas de `prevId` à citer** pour idx 32 ni pour aucun autre.

---

## 2. TABLEAUX

### 2.1 Commit `66d5a7a` — fichiers `drizzle/` embarqués (liste complète)

| Fichier                                                                | Statut dans le commit                   |
| ---------------------------------------------------------------------- | --------------------------------------- |
| `drizzle/0032_ajoute_previsionnel_billetterie_anti_surreservation.sql` | **A** (ajouté)                          |
| `drizzle/0033_ajoute_previsionnel_billetterie_anti_surreservation.sql` | **D** (supprimé)                        |
| `drizzle/meta/_journal.json`                                           | **M** (modifié)                         |
| `drizzle/**/*_snapshot.json`                                           | **aucun** ← anomalie                    |
| `drizzle/0032_snapshot.json`                                           | **ABSENT** (ignoré par `.gitignore:13`) |

### 2.2 Journal ⇄ fichier SQL ⇄ snapshot (HEAD) — table de cohérence

| idx    | tag / fichier SQL dans HEAD                                    | fichier SQL              | snapshot tracké                                                   | statut                          |
| ------ | -------------------------------------------------------------- | ------------------------ | ----------------------------------------------------------------- | ------------------------------- |
| 0      | `0000_neat_darkstar`                                           | ✅                       | ✅ `0000_snapshot.json`                                           | OK                              |
| 1      | `0001_ajoute_sous_domaine_deploiements`                        | ✅                       | ✅ `0001_snapshot.json`                                           | OK                              |
| 2      | `0002_ajoute_plafonds_brevo`                                   | ✅                       | ✅ `0002_snapshot.json`                                           | OK                              |
| 3      | `0003_ajoute_quotas_brevo`                                     | ✅                       | ✅ `0003_snapshot.json`                                           | OK                              |
| 4      | `0004_ajoute_artiste_id_utilisateurs`                          | ✅                       | ✅ `0004_snapshot.json`                                           | OK                              |
| 5      | `0005_ajoute_pages_publiques`                                  | ✅                       | ✅ `0005_snapshot.json`                                           | OK                              |
| 6      | `0006_ajoute_expiration_pages_publiques`                       | ✅                       | ✅ `0006_snapshot.json`                                           | OK                              |
| 7      | `0007_ajoute_vitrine_informations`                             | ✅                       | ✅ `0007_snapshot.json`                                           | OK                              |
| 8      | `0008_ajoute_options_abonnement`                               | ✅                       | ✅ `0008_snapshot.json`                                           | OK                              |
| 9      | `0009_ajoute_traductions_vitrine`                              | ✅                       | ✅ `0009_snapshot.json`                                           | OK                              |
| 10     | `0010_ajoute_questionnaires`                                   | ✅                       | ✅ `0010_snapshot.json`                                           | OK                              |
| 11     | `0011_ajoute_role_pilotage`                                    | ✅                       | ✅ `0011_snapshot.json`                                           | OK                              |
| 12     | `0012_ajoute_champs_export_fec`                                | ✅                       | ✅ `0012_snapshot.json`                                           | OK                              |
| 13     | `0013_ajoute_suivi_erreurs`                                    | ✅                       | ✅ `0013_snapshot.json`                                           | OK                              |
| 14     | `0014_ajoute_ged_documents`                                    | ✅                       | ✅ `0014_snapshot.json`                                           | OK                              |
| 15     | `0015_ajoute_sav_tickets`                                      | ✅                       | ✅ `0015_snapshot.json`                                           | OK                              |
| 16     | `0016_rgpd_consentement_par_defaut`                            | ✅                       | ✅ `0016_snapshot.json`                                           | OK                              |
| 17     | `0017_ajoute_store_modules`                                    | ✅                       | ✅ `0017_snapshot.json`                                           | OK                              |
| 18     | `0018_ajoute_espace_communautaire`                             | ✅                       | ✅ `0018_snapshot.json`                                           | OK                              |
| 19     | `0019_acces_mobile_push_scan_billets`                          | ✅                       | ✅ `0019_snapshot.json`                                           | OK                              |
| 20     | `0020_ajoute_whatsapp_groupes`                                 | ✅                       | ✅ `0020_snapshot.json`                                           | OK                              |
| 21     | `0021_ajoute_api_publique`                                     | ✅                       | ✅ `0021_snapshot.json`                                           | OK                              |
| 22     | `0022_ajoute_page_demandes_amelioration`                       | ✅                       | ✅ `0022_snapshot.json`                                           | OK (`when` réécrit par 66d5a7a) |
| 23     | `0023_ajoute_diffusion`                                        | ✅                       | ✅ `0023_snapshot.json`                                           | OK                              |
| 24     | `0024_ajoute_tiers_contacts_et_devis`                          | ✅                       | ✅ `0024_snapshot.json`                                           | OK                              |
| 25     | `0025_ajoute_dons_et_rapprochement_bancaire`                   | ✅                       | ✅ `0025_snapshot.json`                                           | OK                              |
| 26     | `0026_ajoute_responsable_assigne`                              | ✅                       | ✅ `0026_snapshot.json`                                           | OK (`when` réécrit)             |
| 27     | `0027_chatter_et_rgpd_adresse`                                 | ✅                       | ✅ `0027_snapshot.json`                                           | OK (`when` réécrit)             |
| 28     | `0028_ajoute_prospection_multicanal`                           | ✅                       | ✅ `0028_snapshot.json`                                           | OK (`when` réécrit)             |
| 29     | `0029_mise_en_marche_onboarding_devises_i18n`                  | ✅                       | ✅ `0029_snapshot.json`                                           | OK (`when` réécrit)             |
| 30     | `0030_ajoute_webhooks_sortants`                                | ✅                       | ✅ `0030_snapshot.json`                                           | OK                              |
| 31     | `0031_ajoute_audit_log_et_versions`                            | ✅                       | ✅ `0031_snapshot.json`                                           | OK                              |
| **32** | **`0032_ajoute_previsionnel_billetterie_anti_surreservation`** | **✅ tracké**            | **❌ ABSENT de HEAD** (présent mais `!!` ignoré dans le worktree) | **PIÈGE D05**                   |
| —      | `0033_*` (ancien doublon)                                      | ❌ supprimé dans 66d5a7a | ❌ n'a jamais existé                                              | résolu (renuméroté 0033→0032)   |

**Bilan** : 33 entrées ⇄ 33 fichiers SQL — **aucun orphelin (entrée sans fichier), aucun non référencé (fichier sans entrée)**. Snapshot : **32/33** — seul **idx 32** manque dans HEAD.

### 2.3 Snapshots idx ≥ 30 (étape 5)

| idx    | snapshot dans HEAD                                            | verdict            |
| ------ | ------------------------------------------------------------- | ------------------ |
| 30     | ✅ `drizzle/meta/0030_snapshot.json`                          | OK                 |
| 31     | ✅ `drizzle/meta/0031_snapshot.json`                          | OK                 |
| **32** | ❌ **absent** (existe sur disque, ignoré par `.gitignore:13`) | **PIÈGE CONFIRMÉ** |
| 33     | n/a (aucune entrée 33, aucun fichier 0033)                    | résolu             |

---

## 3. VERDICT

### **(a) PIÈGE CONFIRMÉ**

Le `_journal.json` tracké dans HEAD porte l'entrée **`idx 32`**, mais **`drizzle/meta/0032_snapshot.json` n'est pas tracké** (ignoré par `.gitignore:13` → `drizzle/meta`, jamais forcé avec `git add -f`). Conséquences :

1. **Sur tout clone frais / CI / machine distante** : `drizzle/meta/` ne contient que les snapshots 0000→0031 + le journal. `npm run db:generate` ne trouve **aucun snapshot de référence pour l'entrée 32** → **re-propose les mêmes objets** (nouvelle migration doublon ou écart de numbering) = **migration incohérente**.
2. Localement le worktree « sauve » l'apparence (le snapshot existe sur disque, `!!` ignoré) : **l'incohérence est invisible en statut git** — c'est exactement le scénario piègeur D05 décrit.
3. Chaîne SQL/journal elle-même est intacte (0000→0032 sans trou) : le défaut est **uniquement latéral snapshot**.

---

## 4. PREUVES (sorties git citées)

```
$ git show 66d5a7a --name-status -- drizzle/
A	drizzle/0032_ajoute_previsionnel_billetterie_anti_surreservation.sql
D	drizzle/0033_ajoute_previsionnel_billetterie_anti_surreservation.sql
M	drizzle/meta/_journal.json
```

```
$ git ls-tree HEAD drizzle/meta/ --name-only
… 0029_snapshot.json
drizzle/meta/0030_snapshot.json
drizzle/meta/0031_snapshot.json
drizzle/meta/_journal.json          ← PAS de 0032_snapshot.json, PAS de 0033_snapshot.json
```

```
$ git cat-file -e HEAD:drizzle/meta/0032_snapshot.json
fatal: path 'drizzle/meta/0032_snapshot.json' exists on disk, but not in 'HEAD'   (exit 128)
$ git status --short --ignored -- drizzle/meta/
!! drizzle/meta/0032_snapshot.json
```

```
$ git status --short -- drizzle/
(sortie vide — worktree drizzle/ propre)
```

```
$ git show 66d5a7a -- drizzle/meta/_journal.json
+    {
+      "idx": 32,
+      "version": "7",
+      "when": 1798654800261,
+      "tag": "0032_ajoute_previsionnel_billetterie_anti_surreservation",
+      "breakpoints": true
     }
…
-      "when": 1798388867299,   (idx 22 → 1798376220437, idx 26/27/28/29 idem : when réécrits)
\ No newline at end of file
```

```
$ git log --format=fuller -3 -- drizzle/meta/_journal.json
commit 66d5a7afdcb921be8d2f51c5604bbe1252aa9c6a
Author:     EpitronX <65421985+EpitronX@users.noreply.github.com>
AuthorDate: Wed Dec 30 21:55:34 2026 +0100
    docs(coord): verification finale avant push - bus docs sans NUL ni conflit, RSI coord-status +
    preservation des sections, statuts T-049/T-050/T-051 FAIT, migration 0032 alignee journal, tooling QA
commit 36235798… (Ajoute le journal d audit immuable…)
commit 28ceca7a… (Ajoute l'API publique v1…)
```

```
$ Select-String -Path .gitignore -Pattern "drizzle"
12: # Drizzle ORM metadata temporaires
13: drizzle/meta            ← ignore, d'où l'obligation d'un `git add -f`
```

```
$ git ls-tree HEAD drizzle/ --name-only | *.sql     → 33 fichiers (0000 → 0032)
$ journal (git show HEAD:…/_journal.json) | "idx"   → 33 entrées (0 → 32)
```

**BONUS :**

- **Fichier parasite `0`** : **supprimé** par `66d5a7a` (`D	0` ; créé par `5c5e90d` « fix(coord): C1-C6 corrections structurelles »). **Absent de HEAD** (`git ls-tree HEAD --name-only` : aucun `0`). Il n'a donc pas été « embarqué » comme ajout mais **nettoyé** dans ce commit.
- **`.lintstagedrc.json`** : **n'est PAS en `D`** — il n'existe **ni dans le worktree (`Test-Path` → False) ni dans HEAD** (`git ls-tree HEAD -- .lintstagedrc.json` → vide). Sa suppression est **déjà commitée** dans `54e0918` (« fix(qualite): T-058 lint-staged — lecture config sans stash destructeur (GO COORD1) »). Le repo utilise `lint-staged.config.js`. Rien à faire.

---

## 5. RISQUES

| #   | Risque                                                                                                                                                                                  | Sévérité    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| R1  | **D05 confirmé** : snapshot 0032 ignoré/non tracké → `db:generate` diverge sur clone frais (CI, build docker, autre poste)                                                              | **ÉLEVÉ**   |
| R2  | Réécriture des `when` de 5 entrées historiques (idx 22, 26, 27, 28, 29) dans `66d5a7a` : perte de provenance du journal, changement non sollicité                                       | MOYEN       |
| R3  | newline de fin supprimé dans `_journal.json` → churn de diff au prochain `db:generate`                                                                                                  | FAIBLE      |
| R4  | **Autorité** : commit drizzle émis par une autre session pendant suspension T-025 / GO A3 sans réponse ; message **sans mention de GO**                                                 | GOUVERNANCE |
| R5  | Worktree `drizzle/` propre mais **statut global sale** (beaucoup de ` M docs/…`, `MM .husky/pre-commit`) — hors périmètre de cette vérification, à ne pas confondre avec l'état drizzle | INFO        |

---

## 6. PROCHAINE ACTION (nécessite un GO — non exécutée ici)

1. **Obtenir le GO A3** (toujours en attente auprès du parent) pour corriger R1 :
   `git add -f drizzle/meta/0032_snapshot.json` puis commit dédié et isolé (message type `fix(migration): versionne 0032_snapshot.json (GO A3)`), **sans** rien d'autre indexé.
2. **Validation post-correction** (par QA, hors périmètre lecture seule) : sur clone frais ou `git stash`-free, `npm run db:generate` doit **ne proposer aucun nouveau fichier**.
3. Arbitrer R2/R3 (restaurer les `when` d'origine ? rétablir le newline ?) — décision COORD1.
4. Clore T-025 (levée de la suspension) seulement après 1+2.

---

## 7. QUESTIONS POUR COORD1

1. **GO A3** délivré pour le `git add -f drizzle/meta/0032_snapshot.json` (commit isolé) ? — sans lui, le piège D05 reste ouvert sur toute clone/build neuf.
2. Qui a **autorisé** `66d5a7a` à embarquer la partie drizzle (renumérotation 0033→0032 + journal) alors que **T-025 est suspendu** et le GO A3 **sans réponse** ? Faut-il un rétrospectif / un lock `docs/lock-t025-migration-doublon-0022.md` à mettre à jour ?
3. **Réécrire ou non les `when`** des idx 22, 26–29 (remise en état des valeurs d'origine `1798388867299`, `1798393367360`, `1798388465573`, `1798397498517`, `1798388986331`) ?
4. Rétablir le **newline de fin** de `_journal.json` dans le même commit correctif ?
5. Faut-il enregistrer un **lock** empêchant tout autre session de toucher `drizzle/` en l'absence de GO (le statut global montre des sessions concurrentes actives) ?

---

_Rapport généré en lecture seule. Aucune écriture hormis ce fichier `docs/coord-verification-migration-0032.md`._
