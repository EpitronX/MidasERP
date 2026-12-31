# ENQUÊTE FORENSIC — writer destructeur de `docs/coord-tasks.md` (+ victime `synthese-p1`)

- Agent : sous-agent reconnaissance **lecture seule** (COORD1 → ENQUÊTE FORENSIC)
- Branche : `phase-2-conception-design` · Fenêtre observée : **2026-12-30 20:14 → 21:22 (locale, UTC+1)**
- **Aucune écriture** hors du présent rapport · aucun `git add/commit/checkout/restore/stash/reset` · aucun test · aucun kill

---

## 1. FAITS (constatés, reproductibles)

### F1 — Ce n'est PAS un script du dépôt

Aucun script du repo n'écrit `docs/coord-tasks.md` :

| Fichier                                                        | Écriture ?                        | Ligne / cible exacte                                                                                                                                     |
| -------------------------------------------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/coord-status.ts`                                      | NON                               | `const TASKS_FILE = path.join(process.cwd(),'docs','coord-tasks.md')` (l.21) — **lecture seule**                                                         |
| `scripts/coord-polling.ts`                                     | NON (sur ce fichier)              | lit `lireDernieresLignes(..., "coord-tasks.md")` (l.359) ; ses `writeFileSync` visent `coord-status.md` (l.706), `conflits.md` (l.724), registry (l.586) |
| `scripts/coord-automation.ts`                                  | NON                               | `CHEMINS.log = phase1-coord-log.md` (l.70), `CHEMINS.registre = phase1-coord-registry.md` (l.71), `coord-automation-state.json` (l.74)                   |
| `scripts/fix-bus.mjs`, `rotate-coord-log.ts`, `clean-locks.ts` | NON                               | ciblent `coord-log.md`, `coord-registry.md`, `lock-*.md`                                                                                                 |
| `scripts/coord-git.ts`                                         | git **add/commit/push seulement** | l.59 `git add -A`, l.66 `git commit`, l.73 `git push` — **jamais `stash`/`checkout`/`restore`**                                                          |
| `.husky/pre-commit`, `package.json`                            | NON                               | aucun script `coord:*` sauf `coord:rotate-log`                                                                                                           |

Grep `stash|checkout|restore|revert` dans `scripts/**` → **0 occurrence**. **Aucun processus ne boucle sur ce fichier.**

### F2 — Processus actifs (mesuré à 21:18–21:21)

```
PID 3600  node.exe --import tsx scripts/coord-automation.ts   démarré 21:12:34
PID 1240  node.exe --import tsx scripts/coord-polling.ts      démarré 21:12:45
PID 8164/4844  git.exe --git-dir .local/share/opencode/snapshot/... diff-files / ls-files   (fils de opencode-cli 5484, lecture seule)
```

- **Aucun `git stash`/`merge`/`rebase` en cours.**
- **Aucune 2ᵉ instance `opencode`** : un seul `opencode-cli.exe serve --service` (**PID 5484**, démarré **20:13:50**) héberge **toutes** les sessions. → **impossible de discriminer les sessions par le PID.**
- Les deux scripts `coord-*` sont nés **après** les dégâts (20:54 / 21:06) et n'écrivent pas `coord-tasks.md`.

### F3 — La cause racine est une opération **`git stash`** dans l'arbre de travail partagé

`git reflog --date=iso` + `git reflog stash` :

| Horaire (local)              | Entrée reflog                                                                                                | Signification                                                                                |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| **20:54:18**                 | `f74fe42 HEAD@{…}: reset: moving to HEAD` + `stash@{0}: 9b5533d WIP on phase-2-conception-design: f74fe42 …` | **`git stash push`** → capture tout le WIP puis **reset arbre → HEAD**                       |
| **21:06:36 → 21:06:41**      | (pas d'entrée reflog)                                                                                        | **`git stash apply`** → ~40 fichiers réécrits en 5 s, marqueurs `>>>>>>> stash` apparaissent |
| **21:14:23** et **21:14:24** | deux `586cbd6 … reset: moving to HEAD`                                                                       | **2ᵉ `stash apply`/`pop`** → ~50 fichiers réécrits en **30 ms** (21:14:24.082 → .113)        |
| 21:15 → 21:21                | écritures répétées                                                                                           | écritures continues (stash ou sessions)                                                      |

**Le `git stash push` de 20:54:18 est l'événement destructeur** :

- il a **capturé** les 5 éditions COORD1 (T-041/T-042/T-051-053), la ligne « Resync RSI fin vague 3 », la **synthese v2 (437 l.)** et `coord1-report.md` dans `stash@{0}` ;
- il a **reset l'arbre vers `f74fe42`**, blob `docs/coord-tasks.md` = **90 737 o, 998 NUL** → **NUL réintroduits + ligne Resync perdue** ;
- corrélation exacte avec le verrou COORD1 : `horodatage 19:52:13.822Z` / `libération 19:54:43.066Z` = **20:52:13 → 20:54:43 locales** → le stash tombe **pile dans la fenêtre**.

**Corroboration indépendante** (écrite par un autre agent) : `docs/coord-a7f3-slot2-t048d-audit.md:214`

> « Marqueurs de conflit git (`<<<<<<< local` / `>>>>>>> stash`) dans l'arbre de travail **depuis 20:06:42Z** » → 21:06:42 locales = l'apply de 21:06:36-41.

### F4 — Origine des 998 NUL : elle est **dans git depuis 20:18:56**, pas dans le working tree

| Commit                                                                                          | Horaire      | Taille blob | NUL                                        |
| ----------------------------------------------------------------------------------------------- | ------------ | ----------- | ------------------------------------------ |
| `4742ced`                                                                                       | 19:01:56     | 31 716      | **0**                                      |
| **`23f7a53`** `docs(coord): audit P1 initialiser-plateformes-diffusion + cloture tour 8 (23VR)` | **20:18:56** | 88 758      | **998 ← entrée de la corruption dans git** |
| `9c215c9`                                                                                       | 20:34:43     | 90 737      | 998                                        |
| `f74fe42` (HEAD au moment du stash)                                                             | 20:52:05     | 90 737      | 998                                        |
| `9a0c717` `docs(rsi): consolidation vague 3 …`                                                  | 21:07:07     | 77 524      | 998 **+ 3 blocs `<<<<<<<` commités**       |

- Les 998 NUL sont **contigus** : offsets **76 214 → 77 211** dans les blobs 90 737 / 77 524.
- Variante working tree de **95 729 o** observée à **21:05:09** : premier NUL à **94 448** (COORD1 mesurait 94 044–95 041) → **deux variantes différentes, toutes deux à 998 NUL**.
- **Conséquence : HEAD n'est PAS sain** (cf. §4).

### F5 — Aucune opération git ouverte, un verrou périmé uniquement

```
MERGE_HEAD      : absent      REVERT_HEAD   : absent
CHERRY_PICK_HEAD: absent      REBASE_HEAD   : absent
ORIG_HEAD       : PRÉSENT, mtime 2026-12-30 21:14:23   ← reste de l'apply de 21:14
.git/next-index-25864.lock : présent, mtime 19:23:40, 125 689 o  ← verrou périmé (PID 25864 mort)
.git/index.lock : absent  ·  .git/index.corrupt-20261230 (114 Ko, 20:14) ← 2ᵉ incident git
```

→ **pas de merge en cours** : les marqueurs sont des **reliquats** d'un `stash apply` conflictuel, pas d'une opération vivante.

### F6 — Empreinte temporelle des réécritures de `coord-tasks.md`

| Horaire                          | Taille | SHA-256/worktree              | NUL         | Origine probable                                  |
| -------------------------------- | ------ | ----------------------------- | ----------- | ------------------------------------------------- |
| 21:05:09                         | 95 729 | `0C343D32…`                   | 998 @94 448 | variante « COORD1 » (périmée)                     |
| 21:07:09.225                     | 77 524 | `FFFEE88F…` = blob `f93ec231` | 998 @76 214 | commit `9a0c717` (21:07:07)                       |
| 21:14:24.100                     | 77 518 | `3cd49c6b`                    | 998         | 2ᵉ apply (stash)                                  |
| 21:21:37.019                     | 77 628 | `b418dbb0`                    | 998         | écriture en cours                                 |
| Échantillon ×3 à 30 s (21:07:09) | stable | —                             | —           | écritures **par rafales**, pas en boucle continue |

**Fréquence** : ~1 rafale toutes les 5–8 minutes (21:06 → 21:14 → 21:15 → 21:18 → 21:21).

---

## 2. VICTIMES

| Fichier                                                                    | État attendu                                                      | État réel (constaté)                                                                                                           | Récupérable ?                                                      | Où                                                                                                                               |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| **`docs/coord-tasks.md`**                                                  | sans NUL, sans marqueur, 5 éditions COORD1 + ligne Resync         | 77 628 o · **998 NUL** · **3 blocs `<<<<<<<`** · ligne Resync **présente** · ` M`                                              | **PARTIEL** — HEAD contient déjà NUL + marqueurs                   | `HEAD` = blob `f93ec231` (**non sain**) ; version propre = `stash@{0}` blob `85f4bd7b` (**92 400 o, 0 NUL, Resync présent**)     |
| **`docs/synthese-p1-2026-12-30.md`**                                       | **437 lignes** (v2 : E06, P2-T1, D05, couverture, file d'attente) | 436 l / 58 155 o **sur disque**, ` M`, **0 NUL, 0 marqueur** — **v2 RESTAURÉE à 21:14:24.113** ; HEAD = v1 **76 l / 15 214 o** | **OUI, 2 sources**                                                 | ① **`stash@{0}` blob `ad024ce2` = 57 719 o (LF) / 437 l — identique octet à octet au disque** ② le disque lui-même (non commité) |
| **`docs/coord1-report.md`**                                                | —                                                                 | = blob stash `c833a994` (restauré)                                                                                             | OUI                                                                | `stash@{0}`                                                                                                                      |
| **`docs/conflits.md`**                                                     | 768 105 o (HEAD)                                                  | **598 320 o → perte 169 785 o** + marqueurs dans HEAD                                                                          | OUI                                                                | `HEAD` = `b252a3bd` (mais **contient des marqueurs**)                                                                            |
| **`docs/handoff-coordinateurs.md`**                                        | 20 691 o (HEAD)                                                   | **19 556 o → perte 1 135 o**                                                                                                   | OUI                                                                | `HEAD` = `8837cc2e` (**sain**)                                                                                                   |
| **`docs/coord-status.md`**                                                 | 697 o (HEAD)                                                      | 391 o → perte 306 o                                                                                                            | OUI                                                                | `HEAD` = `bf1f2d48` (**sain**)                                                                                                   |
| **`docs/coord-log.md`**                                                    | —                                                                 | marqueurs `<<<<<<<`                                                                                                            | **NON via HEAD** (HEAD `a128f85b` **contient déjà les marqueurs**) | stash ou re-scan                                                                                                                 |
| **`docs/coord-registry.md`**                                               | —                                                                 | marqueurs                                                                                                                      | **NON** (HEAD `b9ecf834` **contient les marqueurs**)               | stash                                                                                                                            |
| **`docs/master-directives.md`**                                            | —                                                                 | marqueurs                                                                                                                      | **NON** (HEAD `26a0899c` **contient les marqueurs**)               | stash                                                                                                                            |
| **`docs/lock-t048e-limiteur-api-publique.md`**                             | —                                                                 | marqueurs                                                                                                                      | **NON** (HEAD `2e4376df` **contient les marqueurs**)               | stash                                                                                                                            |
| **`src/app/layout.tsx`**                                                   | compilable                                                        | **marqueurs l.1 → l.143** (`<<<<<<< local` … `>>>>>>> stash`) → **`npm run test` ROUGE**                                       | **OUI** — HEAD `c50972c9` (1 812 o) **sain, 0 marqueur**           | `HEAD`                                                                                                                           |
| **`src/app/api/store/commandes/[id]/rembourser/route.ts`**                 | compilable                                                        | marqueurs (constat audit F-P1-4)                                                                                               | à vérifier                                                         | `HEAD`                                                                                                                           |
| **`drizzle/0033_ajoute_previsionnel_billetterie_anti_surreservation.sql`** | présent                                                           | **` D` supprimé** (0032 = `??`)                                                                                                | OUI                                                                | `HEAD`                                                                                                                           |
| **`.lintstagedrc.json`**, **`0`**                                          | présents                                                          | **` D` supprimés**                                                                                                             | OUI                                                                | `HEAD`                                                                                                                           |

### 2.1 Liste complète des fichiers porteurs de marqueurs `<<<<<<<` (scan corrigé, 24 fichiers)

```
docs/coord-20261230-024941-lcln-report.md   docs/coord-a7f3-slot2-t048d-audit.md
docs/coord-bootstrap.md                      docs/coord-coord-20261230-014927-l79q-report.md
docs/coord-coord-20261230-020354-r9en-report.md (2 blocs)
docs/coord-coord-20261230-025001-9hol-report.md docs/coord-coord-20261230-025258-k9t4-report.md
docs/coord-coord-20261230-140008-m7wq-report.md docs/coord-coord-20261230-153132-hdz4-report.md
docs/coord-coord-20261230-154130-2783-report.md docs/coord-coord-20261230-160427-ff3b-report.md
docs/coord-coord-20261230-160429-4b17-report.md docs/coord-log.md
docs/coord-protocol.md                       docs/coord-registry.md
docs/coord-tasks.md                 (3 blocs)
docs/heartbeat-coord-20261230-153132-hdz4.md docs/lock-t048e-limiteur-api-publique.md
docs/master-directives.md                    docs/phase1-coord-registry.md   (2 blocs)
docs/phase1-heartbeat-coord-20261230-025258-k9t4.md
docs/phase1-heartbeat-coord-20261230-125747-k3m9.md
docs/phase1-heartbeat-coord-20261230-140008-m7wq.md
docs/phase1-heartbeat-coord-coord-20261230-154130-2783.md
src/app/layout.tsx                           src/app/api/store/commandes/[id]/rembourser/route.ts
```

### 2.2 HEAD est-il sain ? (critère « restaurer depuis HEAD »)

| Fichier                                    | Blob HEAD  | NUL     | Marqueurs   | Restauration depuis HEAD ?                 |
| ------------------------------------------ | ---------- | ------- | ----------- | ------------------------------------------ |
| `src/app/layout.tsx`                       | `c50972c9` | 0       | non         | ✅ **OUI**                                 |
| `docs/handoff-coordinateurs.md`            | `8837cc2e` | 0       | non         | ✅ OUI                                     |
| `docs/coord-status.md`                     | `bf1f2d48` | 0       | non         | ✅ OUI                                     |
| `docs/synthese-p1-2026-12-30.md`           | `f711bf57` | 0       | non         | ⚠️ OUI mais **= v1 76 l (perte de la v2)** |
| **`docs/coord-tasks.md`**                  | `f93ec231` | **998** | **3 blocs** | ❌ **NON — HEAD est contaminé**            |
| `docs/conflits.md`                         | `b252a3bd` | 0       | **oui**     | ❌ NON                                     |
| `docs/coord-log.md`                        | `a128f85b` | 0       | **oui**     | ❌ NON                                     |
| `docs/coord-registry.md`                   | `b9ecf834` | 0       | **oui**     | ❌ NON                                     |
| `docs/master-directives.md`                | `26a0899c` | 0       | **oui**     | ❌ NON                                     |
| `docs/lock-t048e-limiteur-api-publique.md` | `2e4376df` | 0       | **oui**     | ❌ NON                                     |

---

## 3. LIGNE « Resync RSI fin vague 3 » — INTÉGRALE (donnée à restaurer)

**Présente** dans `9a0c717` (21:07:07), `fbeceda`, `36ac7c1` et dans **HEAD actuel** (ligne **81**), et dans `stash@{0}` (ligne 76). Absente du disque de 20:54:18 à 21:07:07.

```
- 2026-12-30T19:49:01.561Z — Resync RSI fin vague 3 (COORD1) : preuves = `git log --oneline -3 -- docs/coord-tasks.md` (9c215c9, 2196b40, 23f7a53), `git show --stat 5ba1d86` (11 routes /api/public/* + limiteur-api-publique.ts + test = périmètre T-048e couvert → FAIT), `git show --stat b2f4f45` (route.test.ts 429/431/auth/MATRICE + lock), `docs/coord-t048h-audit-report.md` (0 P1, recouvrement T-048e = OUI), locks `lock-t048e-api-publique-ratelimit.md` / `lock-t048h-demandes-amelioration.md` / `lock-t048h-audit-d37d292e.md` libérés. T-048e → FAIT (doublon « FAIT ligne ~220 » introuvable au HEAD : fichier = 218 lignes, 1 seule occurrence T-048e — aucune fusion nécessaire) ; T-048h → FAIT. Écarts locks signalés SANS correction : `lock-t048e-limiteur-api-publique.md` statut `locké` sur tâche devenue FAIT ; `lock-t048e-api-publique-ratelimit.md` auto-contradictoire (l.8 « libéré (T-048e FAIT…) » vs l.11 « statut annulé ») ; T-041 EN_COURS avec `lock-t041.md` libéré ; T-023 EN_COURS avec lock libéré (ligne 42 l'indique déjà) ; T-048b A_FAIRE avec `lock-t048b-…` statut `locké (BLOQUÉ…)` ; locks `lock-t049`/`lock-t050` actifs alors que T-049/T-050 sont absentes du fichier. Résiduel non corrigé : P2-1 plafond POST 30/min → efje (T-048e).
```

> ⚠️ Elle **n'a jamais été commitée avant `9a0c717`** (`git log -S "Resync RSI" --all` ne renvoie que `9a0c717`).

---

## 4. TABLEAU CANDIDAT / PREUVE / CONFIANCE

| #      | Candidat                                                                                                                       | Preuve                                                                                                                                                                                                                                                                 | Confiance                                           |
| ------ | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| **C1** | **`git stash push` exécuté par une session opencode à 20:54:18** (cause des NUL réapparus + perte de la ligne Resync)          | reflog `reset: moving to HEAD` + `stash@{0}=9b5533d` @20:54:18 ; blob reset = `f74fe42` = 90 737 o **avec 998 NUL** ; fenêtre = lock COORD1 20:52:13→20:54:43                                                                                                          | **🔴 ÉLEVÉE (~95 %)**                               |
| **C2** | **`git stash apply`/`pop` conflictuel répété** (cause des marqueurs + des restaurations d'instantané périmé, dont synthese v2) | marqueurs `<<<<<<< local` / `>>>>>>> stash` ; bulk-write 40 f@21:06:36-41 et 50 f@21:14:24.082-.113 ; 2× `reset: moving to HEAD` @21:14:23/24 ; audit slot2 « depuis 20:06:42Z » ; `ORIG_HEAD` @21:14:23                                                               | **🔴 ÉLEVÉE (~95 %)**                               |
| **C3** | **Un script `scripts/*.ts` du dépôt**                                                                                          | grep : **0 écriture** de `coord-tasks.md` ; **0** `git stash/checkout/restore` dans `scripts/**`                                                                                                                                                                       | **🟢 EXCLUE**                                       |
| **C4** | **Un processus bouclant / daemon**                                                                                             | `coord-automation.ts` + `coord-polling.ts` démarrés à **21:12:34/44**, donc **après** les dégâts (20:54, 21:06) ; ils n'écrivent pas ce fichier ; rafales espacées de 5–8 min, pas en boucle                                                                           | **🟢 EXCLUE**                                       |
| **C5** | **Autre instance `opencode` / autre COORD1**                                                                                   | un seul `opencode-cli.exe serve --service` **PID 5484** héberge toutes les sessions ; commits tous `EpitronX`                                                                                                                                                          | **🟡 NON DÉCIDABLE techniquement**                  |
| **C6** | **Restore depuis `.bak` / `.merge-backup`**                                                                                    | seuls artefacts : `phase1-coord-registry.md.utf16.bak` (12 463 NUL, **0 relation** avec coord-tasks), `phase1-coord-log.md.merge-backup` (980 o), `phase1-coord-registry.md.merge-backup` (2 738 o), `coord-2783-report-backup.md` — **aucun ne contient coord-tasks** | **🟢 EXCLUE**                                       |
| **C7** | **Restore depuis HEAD**                                                                                                        | HEAD contient lui-même les 998 NUL **et** 3 blocs de marqueurs → le working tree (77 628 o) diffère de HEAD (77 524 o)                                                                                                                                                 | **🟡 PARTIELLE** (le stash est la meilleure source) |
| **C8** | **`lint-staged` / husky**                                                                                                      | `stash@{1}: lint-staged automatic backup (d98f6a11)` @20:21:49 existe **mais** `stash@{0}` est un **`WIP on …` = `git stash push` manuel**, pas lint-staged                                                                                                            | 🟢 EXCLUE (pour {0})                                |

### Candidat unique retenu

> **Une session OpenCode (agent LLM) qui exécute des commandes `git stash push` puis `git stash apply` / `git stash pop` dans l'arbre de travail PARTAGÉ du dépôt, en ignorant `docs/lock-coord-tasks.md`.**
> **Ce n'est ni un script du repo, ni un daemon, ni un restore-github.**
> Le verrou est d'ailleurs **déjà libéré** (`statut: libéré`, `clôture 20:01:00.278Z`, « quota « un seul réessai » épuisé ») → **tout concurrent le voit libre** : le verrou ne protège plus rien.

**Identité de la session : NON IDENTIFIABLE** avec les artefacts disponibles (PID unique, auteur git unique `EpitronX`, pas de journal d'appels shell des sessions dans le dépôt).

---

## 5. PREUVES (sorties citées)

```
$ git reflog stash --date=iso
9b5533d stash@{2026-12-30 20:54:18 +0100}: WIP on phase-2-conception-design: f74fe42 …

$ git reflog --date=iso   (extrait)
586cbd6 HEAD@{21:14:24}: reset: moving to HEAD
586cbd6 HEAD@{21:14:23}: reset: moving to HEAD
f74fe42 HEAD@{20:54:18}: reset: moving to HEAD

$ git cat-file -s f74fe42:docs/coord-tasks.md  → 90737 octets, 998 NUL (offsets 76214-77211)
$ git cat-file -s 4742ced:docs/coord-tasks.md  → 31716 octets, 0 NUL      ← avant corruption
$ git cat-file -s 23f7a53:docs/coord-tasks.md  → 88758 octets, 998 NUL    ← entrée corruption (20:18:56)
$ git cat-file -s HEAD:docs/coord-tasks.md     → 77524 octets, 998 NUL, 3 blocs <<<

$ git cat-file -p stash@{0}:docs/synthese-p1-2026-12-30.md → 57719 o, 437 lignes, 0 NUL
$ git hash-object docs/synthese-p1-2026-12-30.md = ad024ce2… = blob stash@{0}   ← IDENTIQUE
$ git hash-object docs/coord1-report.md         = c833a994… = blob stash@{0}   ← IDENTIQUE

$ git status --short -- docs/coord-tasks.md      →  M
$ git status --short -- docs/synthese-p1-2026-12-30.md →  M   (435 ajout / 74 retrait vs HEAD)

$ Get-Process … coord-tasks.md
21:07:09.225 len=77524  sha=FFFEE88F…   (3 échantillons à 30 s : identiques → rafales)
21:14:24.100 len=77518  sha=3cd49c6b…
21:21:37.019 len=77628  sha=b418dbb0…

$ src/app/layout.tsx
L1:   <<<<<<< local
L70:  =======
L143: >>>>>>> stash
```

---

## 6. RISQUES

1. **R1 — `npm run test` / `npm run build` sont ROUGES** : marqueurs dans `src/app/layout.tsx` (+ `rembourser/route.ts`) et, côté docs, `coord-tasks.md`, `conflits.md`, `coord-log.md`.
2. **R2 — Toute « restauration depuis HEAD » de `coord-tasks.md` réintroduirait 998 NUL + 3 blocs de marqueurs** (HEAD est contaminé depuis `9a0c717`).
3. **R3 — `synthese-p1` v2 (437 l.) n'existe QUE dans le stash et sur le disque** : un `git checkout`, un `git stash drop` ou un nouveau `stash push` la **définitivement détruit**.
4. **R4 — `stash@{0}` est la seule source propre de `coord-tasks.md` (92 400 o, 0 NUL, ligne Resync)** → **ne pas le drop**.
5. **R5 — Un `git stash push`/`apply` supplémentaire par une autre session re-détruirait tout** (arbre partagé, verrou libéré).
6. **R6 — Corruption d'index récurrente** : `.git/index.corrupt-20261230` (20:14) + `next-index-25864.lock` périmé.
7. **R7 — `conflits.md` a perdu 169 785 o** ; `handoff-coordinateurs.md` 1 135 o ; `coord-status.md` 306 o.
8. **R8 — 3 fichiers supprimés** : `drizzle/0033_*.sql`, `.lintstagedrc.json`, `0`.

---

## 7. PROCHAINE ACTION — commandes de neutralisation **RECOMMANDÉES** (⚠️ NON EXÉCUTÉES)

> Ordre délibéré : **sauvegarder avant tout**, ne jamais `stash drop`, ne jamais `reset --hard`.

**Étape 0 — geler (COORD1 seule)**

1. Interdire tout nouveau `git stash*` / `git checkout*` / `git restore*` / `git reset*` aux sessions (consigne dans `master-directives.md`).
2. Sécuriser l'instantané précieux **avant** toute autre chose :
   `git show stash@{0}:docs/synthese-p1-2026-12-30.md > docs/synthese-p1-2026-12-30.v2-recup.md`
   `git show stash@{0}:docs/coord-tasks.md > docs/coord-tasks.stash-recup.md`
   `git show stash@{0}:docs/coord1-report.md > docs/coord1-report.stash-recup.md`
3. Copie de sauvegarde du working tree actuel : `Copy-Item docs\coord-tasks.md docs\coord-tasks.wt-avant-reparation.md`

**Étape 1 — source de vérité par fichier** 4. Fichiers **sains en HEAD** → `git checkout -- <fichier>` (uniquement la liste §2.2 ✅ : `src/app/layout.tsx`, `rembourser/route.ts`, `handoff-coordinateurs.md`, `coord-status.md`, `drizzle/0033_*.sql`, `.lintstagedrc.json`). 5. `docs/synthese-p1-2026-12-30.md` → **ne rien faire** (v2 déjà sur disque) **ou** re-étaler depuis le stash : `git checkout stash@{0} -- docs/synthese-p1-2026-12-30.md`. 6. `docs/coord-tasks.md` → **pas HEAD** : merger manuellement les 3 blocs `<<<<<<<`, retirer les 998 NUL, **en conservant** la ligne Resync (§3) et les éditions T-041/T-042/T-051-053 présentes dans `stash@{0}` (l.76+). 7. Fichiers **contaminés dans HEAD** (`coord-log`, `coord-registry`, `master-directives`, `conflits`, `lock-t048e-limiteur`) → résolution manuelle ou re-scan, **jamais `checkout --`**. [OBSOLÈTE depuis T-058 (54e0918)]

**Étape 2 — nettoyage git (après validation)** 8. `git diff --check` pour repérer les marqueurs restants. 9. **Ne PAS `git stash drop`** tant que la v2 de `synthese-p1` n'est pas commitée. 10. Supprimer le verrou périmé : `Remove-Item .git\next-index-25864.lock` (PID 25864 mort). 11. Un seul commit de réparation dédié, message `docs(coord): reparation bus — marqueurs stash + NUL + victimes`.

**Étape 3 — prévention** 12. Interdire `git stash*` aux sous-agents (règle écrite + garde-fou `pre-commit`). 13. Remettre `docs/lock-coord-tasks.md` en **statut `locké`** (il est `libéré` → inefficace). 14. Ajouter un check CI : `grep -rl $'\x00' docs/` + `grep -rn '^<<<<<<< ' docs/ src/`.

---

## 8. QUESTIONS POUR COORD1

- **Q1** — Peux-tu lister les sessions opencode ouvertes (autre que la tienne) et leurs `sessionID` ? C'est le seul moyen d'attribuer le `git stash push` de 20:54:18 : un PID unique héberge tout.
- **Q2** — As-tu (ou un sous-agent) lancé `git stash push` vers **20:54:18** ? Sinon, la session fautive est **extérieure à ton équipe COORD1**.
- **Q3** — Ordre de priorité pour la réparation : (a) `src/app/layout.tsx` (CI rouge) / (b) `synthese-p1` v2 à committer / (c) `coord-tasks.md` sans NUL ni marqueurs ?
- **Q4** — Autorises-tu la création des 3 fichiers de sauvegarde `*-recup.md` (étape 1.2) ? Je ne les ai **pas** créés (lecture seule).
- **Q5** — Les timestamps « Z » de tes constats (19:49:01Z, 19:53:13Z) sont-ils de l'UTC ou du local ? Si **local**, tout se recoupe parfaitement (stash 20:54:18 local) ; si **UTC**, il reste un décalage d'1 h à expliquer.
- **Q6** — Veux-tu que je relance un échantillonnage `coord-tasks.md` (3×30 s) après réparation pour confirmer l'arrêt des réécritures ?

---

_Rapport rendu à 2026-12-30 21:22 (locale) — lecture seule respectée, aucune écriture hors de ce fichier._
