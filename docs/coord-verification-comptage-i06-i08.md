# Vérification ciblée — 3 inconnues du comptage (I06 · I07 · I08)

- **Date** : 2026-12-31 · **Horodatage** : `2026-12-31T00:55:00Z` · **Branche** : `phase-2-conception-design`
- **Mode** : **lecture seule stricte**. Aucun fichier existant modifié (synthèse **lue**, jamais écrite), aucun `git add/commit/checkout/restore/reset/stash`, aucun test/lint/build lancé, aucun process tué. **Seule écriture : ce fichier.**
- **Méthode** : `git grep -c/-n <motif> HEAD -- <f>` (jamais `git show | grep`) · lectures `-LiteralPath` · blobs via `cmd /c git show HEAD:<f> > %TEMP%\x` · logs QA lus hors dépôt dans `C:\Users\hj\AppData\Local\Temp\opencode\`.
- **Gate mémoire R2** : `FreePhysicalMemory=8481636 KB` ≥ 1 300 000 → **poursuite autorisée**.
- **Contexte** : `docs/coord-reconciliation-ledger-p1.md` propose 67+8=75 ; COORD1 a tranché I01–I05 = conditionnés à A1 (famille E06/G09, non comptés). **Restaient 3 inconnues.**

---

## 1. FAITS

### 1.1 Inconnue 1 — périmètre réel de G09 (et E06)

**Libellé complet de G09** — `docs/synthese-p1-2026-12-30.md:136` (ligne identique au blob HEAD et au worktree) :

> `| **P1-G09** | 30 pages sans contrôle de rôle + 3 P1 « journal d'audit partiel » | authz | m7wq : contournement MATRICE sur PII/financier/GED | conflits.md:381,363 (#370/#352) | — | oui | corriger (dédup Groupe E) |`

- **Aucune liste de fichiers dans le ledger** pour G09 : le périmètre est un **agrégat** renvoyant à `conflits.md:381,363`.
- `docs/conflits.md:381` (#370, m7wq) : « 30 pages P1 sans contrôle de rôle : lot dédié avec GO ? » → action « Lot dédié (**cf. ligne 31**) ».
- `docs/conflits.md:42` (#31, c411+eaa3+m7wq+r3x9) : « **Chantier pages Server Components sans garde de rôle (~30 pages, 4 familles confirmées)** ».
- Source primaire du décompte 30 : **`docs/coord-coord-20261230-140008-m7wq-report.md:544-553`** (vague 13, inventaire 111 pages) :
  - `:544` « **Compteur : 30 P1 / 20 P2 / 10 P3 / 0 INFO** » ;
  - `:546-550` **P1 (30)** — _PII/RGPD_ : `contacts` (liste + fiche, consentements), **`adherents`**, **`artistes`**, `consentements` (liste + fiche), **`echanges`**, **`utilisateurs`**, `sav` + `sav/[id]` · _Financier_ : `paiements`, `mouvements`, `budget`, `cotisations`, `dons`, `financements`, `echeances`, `releves-bancaires` · _GED_ : `documents` + `documents/[id]` ;
  - `:553` **P2 (20)** inclut **explicitement** : `billets` (+nouveau), « **pages `*/nouveau`** préchargeant la liste complète des contacts/adhérents/artistes en props », `lieux`, **`whatsapp-groupes`**, `parametres-api`, `parametres-prospection`, `prospection`, `support`, `questionnaires/[id]/statistiques`.
- Les **3 P1 « journal d'audit partiel »** = `docs/conflits.md:363` (#352, m7wq) : « API publique, utilisateurs et `commandesModules` non journalisés » → **périmètre distinct** (couverture `consignerAudit`, recoupe H01), pas des pages.

**Libellé d'E06** — `synthese:111` : `| **P1-E06** | familles pages : classement contradictoire 9 P1 vs 0 P1 | authz | ARBITRAGE EN COURS … SUS ARBITRAGE (QCM Q1) | coord-audit-pages-rsc vs c411-report VAGUE 5 | — | SUS ARBITRAGE | ne pas compter comme acquis`.

**Scénario A — quels fichiers (`synthese:113` et `:465`) :**

- `:113` « **Promotions hors échantillon (sous scénario A, à confirmer par re-scan)** : `billets/page.tsx` · `consentements/nouveau/page.tsx` · **~16 pages P2 de c411** à re-vérifier (`utilisateurs`×2, `adherents`×3, `dons`×2, `sav`×2, `echanges`×3, `mouvements`×2, `artistes/[id]`, `questionnaires/[id]/statistiques`) → **total potentiel ≈ 27 P1** ».
- `:465` « scénario A → **+18 dossiers pages potentiels** (11 re-vérifiés + ~16 promotions, ≈27 P1) ; … **Aucun des deux n'est compté ici.** »
- `coord-arbitrage-e06-pages.md:78` : les **11 re-vérifiés** = 9 pages-RSC (`releves-bancaires`, `paiements`×2, `echeances`×2, `financements`×2, `consentements`×2) **+ `billets/page.tsx` + `consentements/nouveau/page.tsx`**.
- `:80` : les ~16 promotions = même liste que `synthese:113`, « à confirmer par re-scan avant fix ».
- Source des familles : `docs/coord-20261230-160431-c411-report.md:396` (23 P2 : `adherents ×3`, `artistes/[id]`, `billets` ×3, `consentements` ×3, `dons` ×2, `echanges` ×3, `mouvements` ×2, `releves-bancaires`, `sav` ×2, `utilisateurs` ×2, `questionnaires/[id]/statistiques`) et **`:397` (29 P3 : `artistes` ×2, `whatsapp-groupes` ×3, `evenements` ×3, `lieux` ×3, `materiel` ×3…)**.

### 1.2 Inconnue 2 — fraîcheur et nature de I07

**Fichiers réels (noms exacts) :**

| Source citée                                                | Fichiers                                                                                                            | Lignes                                                                                                                                                   |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/coord-t045-audit-report.md:51-64` (section **P1-3**)  | `src/app/api/store/commandes/[id]/rembourser/route.test.ts` (424 l.) **vs** `route.ts`                              | `:53` localisation, `:54-62` 8 branches en contradiction, `:64` « CI bloquée tant que le fix n'est pas posé », `:146` « `npm test` est rouge en l'état » |
| `docs/coord-t048d-audit-report.md:62-72` (section **P1-3**) | `src/app/api/store/commandes/[id]/paiement/route.test.ts` (303 l., **« non tracké »** à l'époque) **vs** `route.ts` | `:64`, `:65-70` 5 incompatibilités, `:71` confirmations `e9ad:81` / `23VR:481`, `:72` « CI bloquée », `:134` « `npm test` est rouge en l'état »          |

**État ACTUEL (travail + HEAD) :**

- `git ls-files -- src/app/api/store/commandes/` → **les 2 fichiers sont trackés** (+ 3 paires `route.ts`/`route.test.ts` voisines).
- `git status --porcelain -- src/app/api/store/commandes` → **vide (arbre propre)**.
- Derniers commits porteurs :
  - `0237878` `2026-12-30 21:20:21 +0100` « fix(store): remboursement reel Stripe + desactivation abonnement + RBAC (T-045) » → `rembourser/route.test.ts` ;
  - `0d56f98` `2026-12-30 22:50:54 +0100` « test: mock obtenirSession sur paiement (12/12 verts) » → `paiement/route.test.ts`.
- `git grep -c "refunds" HEAD -- …/rembourser/route.ts` → **1** : la route implémente désormais Stripe.

**Fraîcheur (logs QA, lecture seule hors dépôt) :**

| Log (mtime local)                                    | Contenu                                                                                                                 |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `qa-final.log` (30/12 19:20)                         | **24 failed / 571** (rouge)                                                                                             |
| `qa-v3-test.log` (30/12 20:17)                       | **24 failed / 582** : `rembourser` 11 failed, `paiement` 9 failed, `brevo/reserver-envoi` 4 failed                      |
| `qa-run-20261230-223400.log` (30/12 22:34)           | QA complet : intégrité ✓ · lint ✓ · check:env ⚠ (non bloquant) · tsc ✓ · **test ✓** · build ✓ → **5 passés / 0 échoué** |
| `qa-tests-verbose.log` (30/12 22:38)                 | **les 2 fichiers I07 listés en `✓`** : `rembourser/route.test.ts` 18 tests ✓ · `paiement/route.test.ts` 10 tests ✓      |
| `qa-tests-final.log` (30/12 22:43)                   | **Test Files 79 passed (79) · Tests 667 passed (667)** — 0 échec                                                        |
| `test-finance.log` (31/12 00:38:41)                  | **81 files / 688 tests passed**                                                                                         |
| `c1-test.log` (31/12 00:40:18) — **dernière mesure** | **Test Files 81 passed (81) · Tests 688 passed (688)** ; `c1-tsc.log` = **0 o** ; `c1-build.log` OK                     |

> Aucun log postérieur à `c1-build.log` (31/12 00:40:52). Recherche `failed|FAIL ` sur **tous** les `*.log` du dossier : aucune correspondance dans un log daté d'après `qa-run-20261230-223400`. (Le seul autre log rouge trouvé, `wt-qa-executer\test.log` = 2 failed/360, est daté **30/12 03:10** — antérieur à tous les fixes, et dans un worktree séparé.)

### 1.3 Inconnue 3 — nature de I06 et I08

**I06 — `src/scripts/ack-monitor.ts`**

- Source : `docs/coord-audit-ff3b-ack-monitor.md` (mtime `2026-12-30T23:52Z`, postérieur au ledger), **`:26` P1-1** : « **Code orphelin couplé au chemin critique du build/lint/typecheck, imposant `winreg` (Windows-only) à tout le dépôt.** » ; fichiers `:27` (`src/scripts/ack-monitor.ts:1-372`, `tsconfig.json:31-37`, `package.json:66,76`, `Dockerfile:16,44`, `eslint.config.mjs`).
- **Ce n'est pas du code applicatif** : `git grep -c "ack-monitor" HEAD -- "*.ts" "*.tsx" "*.json" "*.mjs" "*.yml"` → **0 occurrence** (aucun import, aucun script `package.json`, aucune entrée crontab `Dockerfile:51-57`, aucune mention compose) — confirmé par l'audit `:16` (« grep littéral = 0 occurrence ») et Info-1 `:92`.
- **Nature du P1 = blocage d'infrastructure / dette CI**, pas un défaut sécurité ou fonctionnel : audit `:28` — « (a) `tsc --noEmit` **et** le typecheck de `next build` le compilent (`include: **/*.ts`) ; (b) `eslint .` le lint ; (c) copié dans l'image builder (`Dockerfile:16`) et cron (`Dockerfile:44`), jamais exécuté ; (d) impose `winreg` + `@types/winreg` … **Preuve de criticité** : `docs/coord-coord-20261229-233403-do0t-report.md:304,330` — lint/tsc/**build de tout le dépôt** échouaient à cause de ce seul fichier ».
- **Aujourd'hui VERT** : audit `:17` / Info-2 `:93` → `tsc --noEmit --incremental false` **exit 0**, `eslint src/scripts/ack-monitor.ts` **exit 0** ; recoupé par `qa-lint.log` (aucune erreur), `c1-tsc.log` (0 o), QA complet 5/5.
- **Dettes ouvertes** : `docs/conflits.md:412` = entrée **#401 « `ack-monitor.ts` (autre agent) bloque lint/tsc : le corriger ou l'isoler ? » — `ouverte`** ; `docs/lock-audit-ff3b-ack-monitor.md:6` → **`statut : libéré`** (non bloquant, I06 comptable si COORD1 le veut).
- **Verdict global de l'audit** `:20` : « **code mort sur le chemin critique de la CI**, qui impose une dépendance Windows-only à un dépôt cible Linux, et dont les trois moniteurs sont des no-op. »
- Dépendance : `package.json:66` `"@types/winreg": "^1.2.36"`, `:76` `"winreg": "^1.2.5"` (Windows-only, `spawn REG.exe`). `git status --porcelain -- package.json` → ` M` mais `git diff --numstat -- package.json` **vide** (delta de fins de ligne LF/CRLF uniquement) ; le contenu HEAD contient bien les 2 devDeps.

**I08 — `src/lib/notification-feedback.ts:13,66`**

- Source : `docs/coord-a7f3-slot7-audit-brevo-quota.md:83` (P1-1) : « **Mécanisme de quota inopérant** : **0 `fetch` appelant `/api/brevo/reserver-envoi` dans `src/`** (seuls `proxy.ts:19` exemption + commentaires `cles-api/route.ts:19`, `sav/tickets/route.ts:49`) et l'envoi feedback Brevo part en direct → **compteurs `brevo_usage_*` jamais incrémentés, plafond 300/j jamais arbitré.** Déjà tracé **P1-C05** / **rsi1 P1-3** / **do0t**. » — l'audit classe ce P1 « **reprise connue, hors lib** » (`:82`) et « Aucun P1 nouveau dans `brevo-quota.ts` lui-même » (`:86`).
- **Les compteurs existent** : `src/db/schema.ts:102,116` (tables `brevo_usage_compte`, `brevo_usage_client`), `drizzle/0003_ajoute_quotas_brevo.sql`, incrément `src/lib/brevo-quota.ts:153,157` (`UPDATE … nombre_envoye = nombre_envoye + 1`), consommés uniquement par `reserverEnvoiBrevo` (`brevo-quota.ts:67`).
- **Jamais appelés** : `git grep -n "reserverEnvoiBrevo" HEAD -- src/` → **1 seul appelant réel** : `src/app/api/brevo/reserver-envoi/route.ts:143` (le reste = le libellé + `brevo-quota.test.ts`).
- **La route n'a aucun client HTTP** : `git grep -n "reserver-envoi" HEAD` → dans `src/` **uniquement** le corps de route (`route.ts:80`), 4 commentaires (`cles-api/route.ts:19`, `sav/tickets/route.ts:49`, `webhooks/universign/route.ts:46`, `brevo-quota.ts:21`) et **`src/proxy.ts:19` (exemption `CHEMINS_PUBLICS`) + `:57`**. **Zéro `fetch`.**
- **L'envoi part en direct** : `src/lib/notification-feedback.ts:13` `const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";` et `:69` `await fetch(BREVO_API_URL, …)` — **c'est le seul `api.brevo.com` de `src/`** (grep confirmé) → l'email part **sans réservation de quota**.
- **Non compté au ledger** : `git grep -n "C05" HEAD -- docs/synthese-p1-2026-12-30.md` → **0 dossier** (Groupe C = C01…C04 uniquement) ; `git grep -i "inopérant|0 appelant|compteurs"` → A05/B02/D04/D10/devises, **aucun dossier Brevo-quota-inopérant**. Distinct de **B09** (`synthese:65`, fail-open HMAC `BREVO_QUOTA_SECRET_CLIENT`) et du **+1 livrable** `notification-feedback` (fix timeout T-053b, toujours ` M` : `git status --porcelain -- src/lib/notification-feedback.ts` → ` M`).
- Recoupements indépendants : `coord-coord-20261230-160429-4b17-report.md:46` (« I3 — Absence totale d'appelant… »), `:33`, `coord-coord-20261230-004111-3ouu-report.md:605,645`, `coord-coord-20261230-161304-23VR-report.md:390` (« grep `reserver-envoi` → 0 `fetch` »), `coord-coord-20261230-193444-10bb-report.md:45` (« Brevo quota (3 P1 au total) — 0 appelant … `notification-feedback.ts:61-66` appelle l'API Brevo en direct sans réservation »).

---

## 2. LES 3 VERDICTS

### VERDICT 1 (Inconnue 1) — **G09 = couvre UNE PARTIE de I01–I05 (pas le périmètre total)** ; E06 scénario A couvre I01–I03 mais ni I04 ni I05

- **G09** n'a **aucune liste de fichiers** dans le ledger : c'est un agrégat « 30 pages » repris de l'inventaire **famille par famille** de m7wq (`m7wq-report:544-553`). À ce niveau de lecture :
  - **couvert** : familles `adherents`, `utilisateurs`, `echanges`, `artistes` (liste + fiche) ;
  - **NON couvert** : **`whatsapp-groupes`** (classé **P2** explicitement, `m7wq-report:553`) et **toutes les pages `*/nouveau`** (`m7wq-report:553`, donc `adherents/nouveau` et `echanges/nouveau`) ;
  - les **3 P1 « journal d'audit partiel »** de G09 (`conflits.md:363` #352 : API publique / utilisateurs / `commandesModules`) sont un **sous-périmètre distinct** (audit), recoupant H01.
- **E06 scénario A** (`synthese:113`, `:465`) inclut **bien** `utilisateurs`×2, `adherents`×3, `echanges`×3, `artistes/[id]` → **I01, I02, I03 entièrement dedans**, mais **PAS `artistes/page.tsx`** (la liste c411 ne cite que `artistes/[id]`, `c411-report:396`) et **PAS `whatsapp-groupes`** (classé **P3** chez c411, `:397`).
- **Conséquence** : I01–I03 = **dédup total possible avec E06/A1** (ce que COORD1 a déjà tranché) ; **I04 (`artistes/page.tsx`) et I05 (`whatsapp-groupes` ×2) sont hors des deux périmètres annoncés** — G09 les couvre pour I04 (famille `artistes`) et ne les couvre pour aucun des deux côté E06.

| Fichier I01–I05                                | G09 (30 P1 m7wq)                                                         | E06 scénario A (~16 promotions) |
| ---------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------- |
| `src/app/adherents/page.tsx`                   | **OUI** (famille `adherents`)                                            | **OUI** (`adherents ×3`)        |
| `src/app/adherents/[id]/page.tsx`              | **OUI**                                                                  | **OUI**                         |
| `src/app/adherents/nouveau/page.tsx`           | **NON** (P2 `*/nouveau`, `:553`)                                         | **OUI**                         |
| `src/app/utilisateurs/page.tsx`                | **OUI**                                                                  | **OUI** (`utilisateurs ×2`)     |
| `src/app/utilisateurs/[id]/page.tsx`           | **OUI**                                                                  | **OUI**                         |
| `src/app/echanges/page.tsx`                    | **OUI**                                                                  | **OUI** (`echanges ×3`)         |
| `src/app/echanges/nouveau/page.tsx`            | **NON** (P2 `*/nouveau`)                                                 | **OUI**                         |
| `src/app/artistes/page.tsx`                    | **OUI** (famille `artistes`) — _au niveau famille, pas de liste fichier_ | **NON** (seul `artistes/[id]`)  |
| `src/app/whatsapp-groupes/page.tsx:8`          | **NON** (P2 explicite `:553`)                                            | **NON** (P3 chez c411 `:397`)   |
| `src/app/whatsapp-groupes/[id]/page.tsx:16-24` | **NON**                                                                  | **NON**                         |

> Formulation retenue : **`G09 = couvre une partie`** — manque `adherents/nouveau`, `echanges/nouveau`, `whatsapp-groupes` ×2. `E06 (+18 / ≈27)` inclut `utilisateurs`×2, `adherents`×3, `echanges`×3, `artistes/[id]`, `dons`×2, `sav`×2, `mouvements`×2, `billets/page`, `consentements/nouveau`, `questionnaires/[id]/statistiques` — **soit I01+I02+I03 intégralement, pas I04 ni I05**.

### VERDICT 2 (Inconnue 2) — **I07 = OBSOLETE (tests verts)**

- Les 2 suites citées **existent, sont trackées et l'arbre est propre** sur tout `src/app/api/store/commandes/`.
- Elles étaient **rouges** jusqu'au 30/12 20:17 (`qa-v3-test.log` : `rembourser` 11/14 failed, `paiement` 9/10 failed ; `23VR-report:481` « 24 échecs sur 571 »).
- **Corrections committées** : `0237878` (21:20:21 +0100, fix T-045) et `0d56f98` (22:50:54 +0100, mock `obtenirSession`).
- **À partir de `qa-run-20261230-223400` la QA est 5/5** (lint ✓ · tsc ✓ · **test ✓** · build ✓) ; `qa-tests-final.log` = **79/79 fichiers, 667/667 tests, 0 échec**, avec les 2 fichiers visibles en `✓` dans `qa-tests-verbose.log`.
- **Dernière mesure (31/12 00:40:18)** : `c1-test.log` = **81/81 fichiers, 688/688 tests, 0 échec** + `c1-tsc.log` vide + `c1-build.log` OK.
- **Impact : 0.** Le constat « suites en contradiction → `npm test` rouge » n'est plus vrai à l'instant de la mesure.

### VERDICT 3 (Inconnue 3)

**I06 = `BLOCAGE (hors ledger code)`** — **impact 0**

- Ce n'est **pas du code applicatif** : 0 occurrence d'`ack-monitor` dans tout le code/config du dépôt (aucun import, aucun script, aucune crontab) ; le fichier n'est **jamais exécuté**.
- Le P1 n'est **ni un défaut de sécurité ni un défaut fonctionnel** : c'est un **blocage d'infrastructure / dette CI** — un fichier **mort** inclus dans `tsconfig include: **/*.ts` et dans `eslint .`, copié dans les images `builder`/`cron`, qui impose `winreg` (Windows-only) à un dépôt Linux et **peut re-rouger le lint/tsc/build de tous les agents** à la moindre évolution (preuve historique do0t `:304,330` ; entrée `conflits.md:412` #401 **ouverte**).
- **Vert aujourd'hui** (`tsc` exit 0, `eslint` exit 0, QA 5/5) → **risque latent**, pas un incident actif. Même nature que F-P1-4 (marqueurs de conflit) et que le D05 reclassé « blocage d'exploitation ». Lock `lock-audit-ff3b-ack-monitor.md` **libéré** → comptable si COORD1 veut, mais **hors total « P1 code »**.

**I08 = `P1 CODE`** — **impact +1**

- **Défaut de code réel, pas seulement une fonctionnalité non câblée** : le mécanisme de quota (tables, `FOR UPDATE`, incrément `+1`, plafond 300/j, route `POST /api/brevo/reserver-envoi`) **existe, est testé (15/15 `brevo-quota.test.ts`) et est atteignable**, mais **aucun code du dépôt ne l'appelle** — donc les compteurs `brevo_usage_*` **ne sont jamais incrémentés en réel** et le plafond **n'est jamais arbitré**.
- La seule envoi réel (`notification-feedback.ts:69`) **contourne** la réservation en appelant `https://api.brevo.com/v3/smtp/email` en direct.
- C'est **exactement la classe de défaut que le ledger compte déjà** : `P1-D10` = « `reserverBilletAvecGestionCapacite` **0 appelant** → sur-réservation » (`synthese:90`). Même racine, périmètre distinct.
- **Distinct de B09** (fail-open HMAC de la route) et du **+1 livrable** `notification-feedback` (fix timeout). **Non compté** : aucun dossier `C05` ni « quota inopérant » dans les 67.
- Réserve honnête : l'audit le qualifie lui-même de « reprise connue, **hors périmètre vague 1**, déjà sous GO » — **comptable comme P1, mais déjà en file de traitement**.

---

## 3. TABLEAU RÉCAPITULATIF

| item    | périmètre                                                                                                                                                                                                                                                        | verdict                                                                                                                                                                                     | impact sur le total (0 / +1 / +2) |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| **I06** | `src/scripts/ack-monitor.ts` (372 l., orphelin) + `winreg`/`@types/winreg` (`package.json:66,76`) + coupling `tsconfig:31-37` / `Dockerfile:16,44` — source `coord-audit-ff3b-ack-monitor.md:26-29`, dette `conflits.md:412` (#401 **ouverte**), lock **libéré** | **BLOCAGE (hors ledger code)** — outillage CI, pas de code applicatif exécuté ; pas un défaut sécurité/fonctionnel ; **vert** en l'état (`tsc`/`eslint` exit 0)                             | **0**                             |
| **I07** | `src/app/api/store/commandes/[id]/rembourser/route.test.ts` (424 l.) + `src/app/api/store/commandes/[id]/paiement/route.test.ts` (303 l.) — sources `coord-t045-audit-report.md:51-64` et `coord-t048d-audit-report.md:62-72`                                    | **OBSOLETE (tests verts)** — trackées, arbre propre, fixes `0237878` + `0d56f98` ; **667/667** puis **688/688** tests verts, QA 5/5                                                         | **0**                             |
| **I08** | `src/lib/notification-feedback.ts:13,69` (envoi direct) + 0 `fetch` vers `/api/brevo/reserver-envoi` → compteurs `brevo_usage_*` (`brevo-quota.ts:153,157`) jamais incrémentés — source `coord-a7f3-slot7-audit-brevo-quota.md:83`                               | **P1 CODE** — mécanisme de quota réel mais **jamais appelé** (classe « 0 appelant », analogue de D10) ; distinct de B09 et du livrable `notification-feedback` ; **non compté** dans les 67 | **+1**                            |

**Effet sur le décompte** : 3 inconnues retenues → **67 + 1 = 68** (au lieu de 67+3 = 70, et au lieu de la proposition 75 qui intégrait I01–I05).

---

## 4. PREUVES (citations)

1. **G09 libellé** — `docs/synthese-p1-2026-12-30.md:136` : « **30 pages sans contrôle de rôle + 3 P1 « journal d'audit partiel »** … `conflits.md:381,363` (#370/#352) … **corriger (dédup Groupe E)** ».
2. **G09 sans liste de fichiers** — `docs/conflits.md:381` (#370) → « Lot dédié (**cf. ligne 31**) » ; `docs/conflits.md:42` (#31) → « Chantier pages Server Components sans garde de rôle (**~30 pages, 4 familles confirmées**) ».
3. **Périmètre réel des 30** — `docs/coord-coord-20261230-140008-m7wq-report.md:544` « **30 P1 / 20 P2 / 10 P3** » ; `:546-550` familles P1 (contacts, **adherents**, **artistes**, consentements, **echanges**, **utilisateurs**, sav, paiements, mouvements, budget, cotisations, dons, financements, echeances, releves-bancaires, documents) ; **`:553` P2 = « pages `*/nouveau` …, `lieux`, `whatsapp-groupes`, … »**.
4. **E06 scénario A = quels fichiers** — `synthese:113` : « ~16 pages P2 de c411 … (`utilisateurs`×2, `adherents`×3, `dons`×2, `sav`×2, `echanges`×3, `mouvements`×2, `artistes/[id]`, `questionnaires/[id]/statistiques`) → **total potentiel ≈ 27 P1** » ; `synthese:465` : « scénario A → **+18 dossiers pages potentiels** (11 re-vérifiés + ~16 promotions, ≈27 P1) … **Aucun des deux n'est compté ici** » ; `coord-arbitrage-e06-pages.md:78` = les 11 re-vérifiés.
5. **c411 classe `whatsapp-groupes` en P3** — `docs/coord-20261230-160431-c411-report.md:397` : « **29 P3** — … `artistes` ×2, `evenements` ×3, `lieux` ×3, `materiel` ×3, … **`whatsapp-groupes` ×3**, `billets/scan` » (vs `:396` les 23 P2).
6. **I07 fichiers** — `coord-t045-audit-report.md:53` « `src/app/api/store/commandes/[id]/rembourser/route.test.ts` (424 lignes) **vs** `route.ts` » ; `coord-t045-audit-report.md:146` « La suite `route.test.ts` (424 lignes) attend exactement le comportement du fix → **`npm test` est rouge en l'état** » ; `coord-t048d-audit-report.md:64` « `src/app/api/store/commandes/[id]/paiement/route.test.ts` (303 lignes, **non tracké**) **vs** `route.ts` » ; `:134` « **`npm test` est rouge en l'état** (confirmé `e9ad:81`, `23VR:481`) ».
7. **I07 tracké et propre** — `git ls-files -- src/app/api/store/commandes/` liste les 10 fichiers dont les 2 tests ; `git status --porcelain -- src/app/api/store/commandes` → **vide**.
8. **I07 fixes committés** — `git log -1 -- …/rembourser/route.test.ts` → `0237878 2026-12-30 21:20:21 +0100 fix(store): remboursement reel Stripe + desactivation abonnement + RBAC (T-045)` ; `git log -1 -- …/paiement/route.test.ts` → `0d56f98 2026-12-30 22:50:54 +0100 test: mock obtenirSession sur paiement (12/12 verts)`.
9. **I07 verts** — `%TEMP%\opencode\qa-tests-final.log` « **Test Files 79 passed (79) / Tests 667 passed (667)** » ; `qa-tests-verbose.log` « ✓ …`rembourser/route.test.ts` » (18) et « ✓ …`paiement/route.test.ts` » (10) ; **dernière mesure** `c1-test.log` (31/12 00:40:18) « **Test Files 81 passed (81) / Tests 688 passed (688)** » ; `qa-run-20261230-223400.log` « ✅ Passés: 5 · ❌ Échoués: 0 ».
10. **I06 orphelin** — `coord-audit-ff3b-ack-monitor.md:16` « grep littéral `ack-monitor` sur `*.{ts,tsx,json,mjs,yml}` = **0 occurrence** » ; `git grep -c "ack-monitor" HEAD -- "*.ts" "*.tsx" "*.json" "*.mjs" "*.yml"` → **0 hit** ; `:17` « `tsc --noEmit` → exit **0**, `eslint src/scripts/ack-monitor.ts` → exit **0** » ; `:28` « lint/tsc/**build de tout le dépôt** échouaient à cause de ce seul fichier (« module 'winreg' introuvable ») » ; `conflits.md:412` = `| 401 | do0t | ack-monitor.ts (autre agent) bloque lint/tsc … | ouverte |`.
11. **I06 lock non bloquant** — `docs/lock-audit-ff3b-ack-monitor.md:6` « `- statut : libéré` ».
12. **I08 0 appelant** — `git grep -n "reserver-envoi" HEAD` (dépôt entier) : dans `src/` uniquement `route.ts:80`, commentaires `cles-api/route.ts:19` / `sav/tickets/route.ts:49` / `universign/route.ts:46` / `brevo-quota.ts:21`, et `proxy.ts:19,57` — **aucun `fetch`** ; `git grep -n "reserverEnvoiBrevo" HEAD -- src/` → 1 seul appelant réel `reserver-envoi/route.ts:143`.
13. **I08 compteurs existants mais jamais incrémentés en réel** — `src/db/schema.ts:102,116` (`brevo_usage_compte`, `brevo_usage_client`) ; `src/lib/brevo-quota.ts:153,157` `UPDATE … SET nombre_envoye = nombre_envoye + 1` ; **seul** `api.brevo.com` de `src/` = `src/lib/notification-feedback.ts:13` + `:69` `await fetch(BREVO_API_URL, …)`.
14. **I08 non compté** — `git grep -n "C05" HEAD -- docs/synthese-p1-2026-12-30.md` → **0 dossier** ; `synthese:65` (B09) ne traite que `BREVO_QUOTA_SECRET_CLIENT` → `return true`.
15. **I08 recoupements** — `coord-a7f3-slot7-audit-brevo-quota.md:83` ; `4b17-report:46` ; `3ouu-report:605,645` ; `23VR-report:390` ; `10bb-report:45`.

---

## 5. AUCUNE ÉCRITURE DÉPÔT

- **Écrit** : `docs/coord-verification-comptage-i06-i08.md` **uniquement** (UTF-8 sans BOM, 0 mojibake, horodatages `Z`).
- **Aucun** fichier `src/**` modifié · **aucun** `docs/` existant modifié (`docs/synthese-p1-2026-12-30.md` **lu** uniquement ; `docs/coord-reconciliation-ledger-p1.md` **lu** uniquement) · **aucun** lock posé/libéré · **aucun** `git add/commit/checkout/restore/reset/stash` · **aucun** test/lint/build/lancé · **aucun** process tué.
- **Commandes** : `git grep`, `git ls-files`, `git status --porcelain`, `git log`, `git diff --numstat`, `cmd /c git show HEAD:<f> > %TEMP%\…`, lectures `read`/`grep`/`glob`, lecture des logs QA hors dépôt — **toutes en lecture**.
- **Mémoire R2** : `FreePhysicalMemory=8481636 KB` au gate (≥ 1 300 000) → poursuite.

---

## 6. RISQUES

- **R1 — G09 listé « au niveau famille ».** m7wq n'a pas publié de liste fichier : « couvre `adherents` » n'implique pas mécaniquement `adherents/page.tsx` **et** `adherents/[id]`. Un re-scan fichier par fichier reste nécessaire avant de déduire quoi que ce soit de G09.
- **R2 — G09 = dossier unique agrégé.** Compter I04 à cause de la famille `artistes` alors que G09 est **déjà** un dossier des 67 crée un double compte si COORD1 tranche « 1 lot = 1 dossier ». Identique aux 3 P1 « journal d'audit partiel » (recoupement H01).
- **R3 — E06 non tranchée.** Les verdicts « I01–I03 dans le scénario A » supposent le **scénario A** validé ; sous scénario B, ces 3 dossiers disparaissent avec E01/E04/E05/A11 requalifiés P2.
- **R4 — Fraîcheur des logs.** Les logs QA sont hors dépôt et **supprimables** ; la dernière mesure observée est `c1-test.log` (31/12 00:40:18 local). Toute écriture postérieure dans `src/` n'est pas couverte par ces chiffres.
- **R5 — I07 pourrait re-devenir rouge.** Les 2 suites sont des « spécifications de fix » (`t045:159`, `t048d:160`) : un futur rétrograde de `route.ts` les re-rouge. Le verdict « obsolète » est **instantané**, pas permanent.
- **R6 — I06 peut re-rouger la CI** à la moindre règle ESLint, bump `winreg` ou `tsconfig` (dette #401 toujours `ouverte`) — même vert aujourd'hui.
- **R7 — I08 déjà sous GO.** Le compter en P1 alors que l'audit dit « déjà sous GO / hors périmètre vague 1 » risque un double suivi avec la tâche existante ; à rattacher explicitement à la file Brevo (B09/T-048b annulé).
- **R8 — Statut ` M` résiduels** : `package.json`, `src/lib/notification-feedback.ts(.test.ts)`, `src/app/api/brevo/reserver-envoi/route.ts` (+ `?? …/reserver-envoi/route.test.ts`) sont modifiés/non trackés → un `git status` ultérieur peut changer le profil ; hors périmètre des 3 inconnues mais à surveiller.

---

## 7. QUESTIONS POUR COORD1

1. **Q1 — Retenir I08 (+1) ?** → total **68** (67 + 1). Confirmer que la règle « 0 appelant = P1 » s'applique aussi hors dossier D10 (même famille que `reserverBilletAvecGestionCapacite`).
2. **Q2 — Confirmer l'exclusion de I06 du « P1 code »** (BLOCAGE, au même titre que F-P1-4 et le D05 reclassé) : le compter à part (« nature blocage »), l'ignorer, ou le traiter via `conflits.md:412` #401 en dehors du ledger ?
3. **Q3 — Acter l'obsolescence de I07** et le retirer définitivement de la liste des 8, avec pour preuve `c1-test.log` (81/81 · 688/688) + `qa-run-20261230-223400` (QA 5/5) ?
4. **Q4 — Ventilation de G09** : vu que G09 ne couvre ni `adherents/nouveau`, ni `echanges/nouveau`, ni `whatsapp-groupes` ×2, faut-il (a) ventiler G09 en dossiers par fichier, (b) garder G09 et n'ouvrir que les fichiers hors son périmètre (I05 + les 2 `nouveau`), (c) garder les deux en explicitant la dédup ?
5. **Q5 — Statut d'I04** : `artistes/page.tsx` est **dans** G09 (famille) mais **hors** E06 scénario A — I04 doit-il rester un dossier distinct ou être rattaché à G09 ?
6. **Q6 — Re-scan fichier** : faut-il une passe de confirmation « G09 ↔ liste exacte des 30 fichiers » avant tout re-comptage (risque R1) ?

_Fin du rapport — lecture seule, création de `docs/coord-verification-comptage-i06-i08.md` uniquement, aucun commit._
