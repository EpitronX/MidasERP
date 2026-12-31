# Vérification de perte potentielle — `src/app/api/store/commandes/[id]/paiement/route.test.ts`

- **Agent** : subagent reconnaissance (lecture seule) — session COORD1
- **Branche** : `phase-2-conception-design`
- **Date de la vérification** : 2026-12-30 (fin de session)
- **Écriture** : CE FICHIER UNIQUEMENT. Aucun autre fichier créé/modifié/supprimé. Aucun `git add/commit/checkout/restore/reset/stash/clean/push`. Aucun test/lint/build. Aucun `kill`.

---

## 1. VERDICT

### ➡️ **(c) PRÉSENT — le mapping avait tort.**

Le fichier **existe sur disque**, est **tracké**, est **commité** (SHA `0d56f98`),
**identique octet à octet au blob HEAD**, **propre** (`git status` vide sur ce chemin),
**absent des 5 stashes** et **non requis dans les backups WIP** (il était déjà committé
et propre au moment du backup).

**Rien n'est perdu. Aucune perte.**

**Cause reconstituée du relevé « n'existe plus sur disque »** (deux hypothèses vérifiées, les deux reproductibles) :

1. **Wildcards PowerShell `[id]`** — `Test-Path "src\app\api\store\commandes\[id]\paiement\route.test.ts"`
   (sans `-LiteralPath`) traite `[id]` comme une classe de caractères → ne matche qu'une lettre `i` ou `d`
   → **`False`** alors que `Test-Path -LiteralPath <même chemin>` → **`True`**. Vérifié ci-dessous.
2. **Worktrees de QA détachés** — `midas-qa-head` (`b751568`) et `wt-qa-executer` (`c41476d`) sont des
   worktrees **détachés sur des commits antérieurs** et **ne contiennent pas** le fichier
   (`Test-Path -LiteralPath` = `False` dans les deux). Si le mapping a interrogé un de ces worktrees,
   il obtient légitimement « absent » — sans que le dépôt principal soit touché.

**Cause reconstituée du relevé WIP « absent du manifeste » (21:53:00Z)** :
le fichier avait été **commité 2 minutes plus tôt** (`0d56f98`, 21:50:54Z) et était **propre**
(`git status` = rien) → le manifeste ne liste que les entrées ` M` et ` ??` (13 fichiers = 11 ` M` + 2 ` ??`,
« 0 écart ») → **absence du manifeste = preuve de commit, pas de perte**. Le manifeste indique
d'ailleurs explicitement **`HEAD = 0d56f98`**.

**Cause du relevé QA « `??` non suivi » (22:34Z)** : incohérent chronologiquement avec le commit à
21:50:54Z — le constat QA est antérieur ou daté de travers ; dans les deux cas le fichier est aujourd'hui
tracké et propre. **Sans impact sur la perte.**

---

## 2. FAITS (chronologie, UTC)

| Heure (UTC)             | Événement                                                                                                | Preuve                                                  |
| ----------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 20:31:42 _heure locale_ | Dernière écriture du fichier sur disque                                                                  | `Get-Item` → `LastWriteTime 12/30/2026 8:31:42 PM`      |
| **21:50:54Z**           | **Commit `0d56f98` — `test: mock obtenirSession sur paiement (12/12 verts)`** (+297 lignes, 1 fichier)   | `git show --stat 0d56f98` → `2026-12-30 22:50:54 +0100` |
| 21:53:00Z               | Backup WIP — HEAD = `0d56f98`, fichier **propre** → non listé (attendu)                                  | `wip-backup-20261230\MANIFESTE.md`                      |
| ~22:00Z+                | Mapping : « n'existe plus sur disque » → **faux négatif reproductible** (wildcard `[id]` ou worktree QA) | §5                                                      |
| 22:34Z                  | QA : présent, `??`, 12/12 verts → conforme au contenu                                                    | §6                                                      |
| maintenant              | **Présent, tracké, propre, identique à HEAD**                                                            | §4                                                      |

- **Aucun `checkout` / `reset` / `clean` dans le reflog** : les **30 dernières entrées sont toutes `commit:`**
  (voir §7). Aucune suppression trackée : `git status --porcelain -- src/` → **11 entrées, 0 ` D`**
  (9 ` M` + 2 ` ??`).
- **HEAD a avancé pendant l'investigation** (`ae55452` → `e9b3ecb`, commits des autres agents) :
  le fichier reste tracké et identique au blob HEAD à chaque instant mesuré.

---

## 3. TABLEAU DES TESTS DU PÉRIMÈTRE

| Fichier                                   | Sur disque                         | Tracké (HEAD)                            | Statut git        | Backup WIP                                                                                                             | Stash (5)                     | Commit                   | VERDICT                   |
| ----------------------------------------- | ---------------------------------- | ---------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ------------------------ | ------------------------- |
| `commandes/[id]/paiement/route.test.ts`   | **OUI** — 10 281 o, mtime 20:31:42 | **OUI** (`ls-files` + `cat-file` exit 0) | **propre** (vide) | non listé → **non requis** (déjà committé & propre)                                                                    | **NON** (`ls-tree` = 0 sur 5) | `0d56f98` (21:50:54Z)    | **(c) PRÉSENT**           |
| `commandes/[id]/rembourser/route.test.ts` | OUI                                | OUI (`cat-file` exit 0)                  | propre            | —                                                                                                                      | —                             | `0237878`                | PRÉSENT                   |
| `commandes/[id]/route.test.ts`            | OUI                                | OUI (`cat-file` exit 0)                  | propre            | —                                                                                                                      | —                             | dernier commit `faa72db` | PRÉSENT                   |
| `brevo/reserver-envoi/route.test.ts`      | OUI                                | non (`pas-HEAD`)                         | **`??`**          | **OUI** — `wip-backup-20261230\worktree\src_app_api_brevo_reserver-envoi_route.test.ts` (9 099 o, SHA-256 `F2E7C8C4…`) | —                             | jamais commité           | **(b) PRÉSERVÉ (backup)** |
| `public/contacts/route.test.ts`           | OUI                                | non (`pas-HEAD`)                         | **`??`**          | **OUI** — `wip-backup-20261230\worktree\src_app_api_public_contacts_route.test.ts` (2 209 o, SHA-256 `CACA5C9A…`)      | —                             | jamais commité           | **(b) PRÉSERVÉ (backup)** |

> Les 2 autres `??` signalés **existent toujours sur disque** (confirmé `Test-Path` + `git status`).

---

## 4. PREUVES (sorties)

### 4.1 Commit history du fichier exact

```
$ git log --all --oneline -- "src/app/api/store/commandes/[id]/paiement/route.test.ts"
0d56f98 test: mock obtenirSession sur paiement (12/12 verts)

$ git log --oneline -6 -- ":(literal)src/app/api/store/commandes/[id]/paiement/route.test.ts"
0d56f98 test: mock obtenirSession sur paiement (12/12 verts)

$ git show --stat --format='%H%n%ci%n%s' 0d56f98
0d56f988e8a28644b0415966fa66f9f038df2684
2026-12-30 22:50:54 +0100
test: mock obtenirSession sur paiement (12/12 verts)
 .../store/commandes/[id]/paiement/route.test.ts    | 297 +++++++++++++++++++++
 1 file changed, 297 insertions(+)
```

### 4.2 Présence dans HEAD + identité octet-à-octet

```
$ git cat-file -e "HEAD:src/app/api/store/commandes/[id]/paiement/route.test.ts"   → exit 0
$ git grep -c obtenirSession HEAD -- "src/app/api/store/commandes/[id]/paiement/route.test.ts"
HEAD:src/app/api/store/commandes/[id]/paiement/route.test.ts:11

$ git cat-file -s "HEAD:.../paiement/route.test.ts"   → 10281
$ (Get-Item -LiteralPath ...).Length                   → 10281
$ git hash-object -- ".../paiement/route.test.ts"      → 3e746e807085513432a7b0c84a6240ba1c93bd39
$ git rev-parse "HEAD:.../paiement/route.test.ts"      → 3e746e807085513432a7b0c84a6240ba1c93bd39
$ git diff HEAD -- ".../paiement/route.test.ts"        → 0 ligne

$ git merge-base --is-ancestor 0d56f98 HEAD            → exit 0  (0d56f98 EST un ancêtre de HEAD)
$ git ls-files -- "src/app/api/store/commandes/"
src/app/api/store/commandes/[id]/lignes/route.test.ts
src/app/api/store/commandes/[id]/lignes/route.ts
src/app/api/store/commandes/[id]/paiement/route.test.ts      ← tracké
src/app/api/store/commandes/[id]/paiement/route.ts
src/app/api/store/commandes/[id]/rembourser/route.test.ts
src/app/api/store/commandes/[id]/rembourser/route.ts
src/app/api/store/commandes/[id]/route.test.ts
src/app/api/store/commandes/[id]/route.ts
src/app/api/store/commandes/route.test.ts
src/app/api/store/commandes/route.ts
```

### 4.3 Statut exact

```
$ git status --porcelain -- "src/app/api/store/commandes/[id]/"
(vide)

$ git status --porcelain -- ":(literal)src/app/api/store/commandes/[id]/"
(vide)

$ git status --porcelain -- src/          → 11 entrées, 0 ligne commençant par " D"
 M src/app/api/brevo/reserver-envoi/route.ts
 M src/db/schema-metier.ts
 M src/lib/brevo-quota.ts
 M src/lib/jeton-api-publique.test.ts
 M src/lib/jeton-api-publique.ts
 M src/lib/modules-client.ts
 M src/lib/notification-feedback.test.ts
 M src/lib/notification-feedback.ts
 M src/lib/registre-cache.ts
?? src/app/api/brevo/reserver-envoi/route.test.ts
?? src/app/api/public/contacts/route.test.ts
```

### 4.4 Reproduction du faux négatif « n'existe plus sur disque »

```
$ Test-Path "src\app\api\store\commandes\[id]\paiement\route.test.ts"            → False   ← wildcard
$ Test-Path -LiteralPath "src\app\api\store\commandes\[id]\paiement\route.test.ts" → True    ← réalité
```

### 4.5 Backups — le fichier n'y est PAS (et n'a pas besoin d'y être)

```
$ wip-backup-20261230\ (13 fichiers, MANIFESTE, HEAD = 0d56f98, 2026-12-30T21:53:00Z)
   worktree/ : package.json, scripts_coord-automation.ts,
               src_app_api_brevo_reserver-envoi_route.test.ts (9099),
               src_app_api_brevo_reserver-envoi_route.ts,
               src_app_api_public_contacts_route.test.ts (2209),
               src_db_schema-metier.ts, src_lib_{brevo-quota,jeton-api-publique(.test.ts),
               modules-client,notification-feedback(.test.ts),registre-cache}.ts
   head/     : 11 copies
   → AUCUN fichier « paiement ». Attendu : le fichier était déjà committé et propre.
   → « Statut final : 13 fichiers sauvegardés / 13 vérifiés worktree / 11 vérifiés HEAD / 0 écart »

$ wip-backup-20261230-extended\  → aucun fichier *paiement* (B-docs, A-racine-config, C-locks-archive…)
$ stash-backup-20261230\        → coord-log-stash.md, coord-tasks-stash.md, synthese-v2.md (aucun src)
$ recherche récursive « *paiement* » dans %LOCALAPPDATA%\Temp\opencode :
   uniquement midas-qa-head\ et wt-qa-executer\ ... \paiement\route.ts  (jamais route.test.ts)
$ *.bak / *.orig / *~ dans le dépôt (hors node_modules/.next) :
   docs/phase1-coord-registry.md.utf16.bak   (sans rapport)
```

### 4.6 Stashes (5) — le fichier n'y est PAS

```
stash@{0}: WIP on phase-2-conception-design: f74fe42 docs(coord): audit P1 liste billets (4 P1)…
stash@{1}: lint-staged automatic backup (d98f6a11)
stash@{2}: On phase-2-conception-design: t032-baseline
stash@{3}: On phase-2-conception-design: local-9-wip-before-recovery
stash@{4}: On phase-2-conception-design: wip avant merge phase-2 vers main

$ foreach N in 0..4 : git ls-tree -r --name-only stash@{N} | Select-String "commandes/[id]/paiement/route.test.ts"
stash@{0} chemin present: 0
stash@{1} chemin present: 0
stash@{2} chemin present: 0
stash@{3} chemin present: 0
stash@{4} chemin present: 0
```

### 4.7 Contenu conforme au rapport QA (mock `obtenirSession` lignes 25-28)

```
25: vi.mock("@/lib/autorisation", () => ({
26:   verifierDroit: mocks.verifierDroit,
27:   obtenirSession: mocks.obtenirSession,
28: }));
```

---

## 5. Contexte de perte — reflog cité

```
e9b3ecb HEAD@{0}: commit: docs(coord): audit P1 billets/nouveau (2 P1) + controle ACK/STOP/file — coord-20261230-160429-4b17
df8be96 HEAD@{1}: commit: docs(coord-eaa3): consignation hash commit audits schema-metier et api-public
bb1963f HEAD@{2}: commit: docs(coord-eaa3): audits P1 schema-metier et couverture api/public
82c358e HEAD@{3}: commit: docs(rsi): cloture T-059 lint-staged, mentions obsolete T-058, IDs actes
ae55452 HEAD@{4}: commit: docs(coord): commit 13 rapport 23VR - renseignement hash
456eb8b HEAD@{5}: commit: docs(coord-ff3b): lock audit pages-publiques (2 pages) + heartbeat/registry
1b595f7 HEAD@{6}: commit: docs(coord): audit P1 bouton-revocation-cle + cloture tour 13 (23VR)
9ce3072 HEAD@{7}: commit: docs(rsi): ratifications vague 3 — T-049/T-050 verifie, T-058 lint-staged, renumeration actee
211158a HEAD@{8}: commit: docs(coord): audit P1 billets/scan (1 P1 camera a arbitrer) — coord-20261230-160429-4b17
1f5f614 HEAD@{9}: commit: docs(coord-7k2m): audits vague 29 (mes-paiements 1 P1, moi/evenements, moi/documents) + heartbeat/registre
4a20624 HEAD@{10}: commit: docs(coord): vague 11 - 3 verifications post-correctif coord-20261230-160431-c411
0d56f98 HEAD@{11}: commit: test: mock obtenirSession sur paiement (12/12 verts)     ← LE FICHIER
d34bec1 HEAD@{12}: commit: qa: etape integrite fichiers (NUL + marqueurs) dans run-qa.mjs
621aedb HEAD@{13}: commit: docs(coord-7k2m): audits vague 28 (billets/page.tsx 2 P1, pilotage, moi/paiements) + heartbeat/registre
db5cbdf HEAD@{14}: commit: refactor(locks): extraire la logique d'exemption T-054 + 23 tests
… (jusqu'à HEAD@{29}, toutes `commit:`)
```

- **30/30 entrées = `commit:`** → **aucun `checkout`, aucun `reset`, aucun `clean`, aucun `stash`** récent.
- `git log --oneline -6 -- src/app/api/store/commandes/` :
  `0d56f98` · `0237878` (T-045 remboursement) · `faa72db` (T-049) · `57528a4` (tests lignes) ·
  `82ca334` (tests commandes [id]) · `ee40469` (POST rembourser) → historique intact, aucun trou.

### Worktrees détachés (source possible du constat « absent »)

```
$ git worktree list
C:/projets/MidasERP                                    e9b3ecb [phase-2-conception-design]
C:/Users/hj/AppData/Local/Temp/opencode/midas-qa-head  b751568 (detached HEAD)
C:/Users/hj/AppData/Local/Temp/opencode/wt-qa-executer c41476d (detached HEAD)

$ Test-Path -LiteralPath ...\midas-qa-head\src\app\api\store\commandes\[id]\paiement\route.test.ts → False
$ Test-Path -LiteralPath ...\wt-qa-executer\src\app\api\store\commandes\[id]\paiement\route.test.ts → False
```

→ Ces deux copies sont sur des commits **antérieurs** à `0d56f98` : le fichier y est légitimement absent.

---

## 6. AUCUNE ÉCRITURE

- Fichiers créés : **1** — `docs/coord-verification-perte-paiement-test.md` (autorisé).
- Fichiers modifiés/supprimés : **0**.
- Commandes git exécutées (toutes lecture) : `git log`, `git status --porcelain`, `git reflog`,
  `git cat-file -e/-s`, `git grep`, `git show --stat`, `git ls-files`, `git ls-tree`,
  `git hash-object` (sans `-w`), `git rev-parse`, `git diff`, `git merge-base --is-ancestor`,
  `git worktree list`, `git stash list`.
- **Jamais** `git show | grep` sur blob accentué ; **jamais** de redirection `>` PowerShell sur un blob.
- **Aucun** test/lint/build/lancement de processus ; **aucun** `kill`.

---

## 7. RISQUES

1. **Faible** : le fichier est untracked-à-l'origine devenu tracké via `0d56f98` **sans passer par un
   commit « add » visible dans `src/`** → si un `git clean -fd` est lancé plus tard sur un worktree
   **autre** que le dépôt principal, les 2 autres `??` (**brevo** et **contacts**, seulement dans le
   backup WIP) seraient perdus. → **Commit recommandé de ces 2 fichiers.**
2. **Faible** : le mapping et d'autres agents risquent de re-produire le faux négatif `[id]`
   (PowerShell wildcard / pathspec glob). → **Toujours `-LiteralPath` et `:(literal)`**.
3. **Très faible** : les worktrees QA détachés (`midas-qa-head`, `wt-qa-executer`) donnent une vue
   obsolète du dépôt ; tout constat « absent » doit préciser le worktree + SHA.
4. **Informationnel** : HEAD a avancé de 5+ commits pendant l'investigation (activité d'autres agents) ;
   les faits ont été revérifiés sur `e9b3ecb`.

---

## 8. PROCHAINE ACTION (proposée à COORD1)

1. **Clôture** : classer `paiement/route.test.ts` en **PRÉSENT (c)** — aucune action de récupération,
   aucun `git checkout`/`restore` à tenter (inutile et interdit de toute façon).
2. **Commit des 2 `??` restants** (`brevo/reserver-envoi/route.test.ts`, `public/contacts/route.test.ts`)
   pour sortir du risque de perte — décision COORD1 (moi : lecture seule).
3. **Consigne transversale** : `Test-Path -LiteralPath` + pathspec `:(literal)` pour tout chemin `[id]`.
4. Recommander au QA de **re-dater/relire** son constat `??` à 22:34Z (incohérent avec `0d56f98` à 21:50:54Z).

---

## 9. QUESTIONS POUR COORD1

1. **Q1** : valide-t-on le **verdict (c) PRÉSENT** et la clôture de l'alerte « perte » ?
2. **Q2** : GO pour **commiter les 2 fichiers `??`** (brevo + contacts) — sinon ils ne survivent pas à
   un `git clean` ? _(exécution hors ma compétence : lecture seule)_
3. **Q3** : faut-il **verrouiller/consigner** l'usage de `Test-Path` sans `-LiteralPath` dans la check-list QA ?
4. **Q4** : le constat QA 22:34Z doit-il être **corrigé dans le rapport** (il décrit un état antérieur au
   commit `0d56f98`), ou laissons-nous la trace telle quelle ?
