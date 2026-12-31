# Vérification de couverture avant audit — `rls.ts`, `sante.ts`, locks 4b17/c411/T-053b + zone §3.2

- **Date** : 2026-12-31 · **Branche** : `phase-2-conception-design` · **HEAD** : `5b14752bbb721847c2016b037d8eccc9a02523ba` (2026-12-30 23:53:31 +0100)
- **Auteur** : subagent reconnaissance (COORD1 → vérification de couverture)
- **Mode** : **lecture seule stricte** — aucun fichier du dépôt modifié, aucun lock touché, aucun `git add/commit/checkout/restore/reset/stash/push`, aucun test/lint/build, aucun `kill`.
- **Unique fichier écrit** : `docs/coord-verification-couverture-rls-sante.md` (autorisé par la mission).
- **Gate mémoire (R2)** : `wmic OS get FreePhysicalMemory /Value` → `FreePhysicalMemory=8591348` KB (≈ 8,59 Go) ≥ 1 300 000 KB → **OK, poursuite autorisée**.
- **Méthode** : `git grep -c <motif> HEAD -- <f>` · `git diff --numstat -- <f>` · `git cat-file -e HEAD:<path>` · lectures de fichiers `docs/` sur disque. Aucun `git show | grep`.
- **Objet** : statuer 4 points de la liste « zones non couvertes » de `docs/synthese-p1-2026-12-30.md` §3.2 (l.309) pour éviter de relancer un audit déjà fait (doublon = incident type `409cf62`).

---

## 1. FAITS — les 4 missions

### 1.1 Mission 1 — `src/lib/rls.ts`

**Les deux chemins cités par la synthèse n'existent pas tels quels** (vérification `Test-Path` → `False` pour les deux) :

| Citation reçue                  | Fichier réel                                      | Ligne citée | Ligne réelle du constat rls                                                                                                                            |
| ------------------------------- | ------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `docs/coord-q4t9-report.md:20`  | `docs/coord-20261230-001134-q4t9-report.md`       | `:20`       | ✅ `:20` = `## Audit P1 lecture seule — src/lib/rls.ts` (correspondance exacte)                                                                        |
| `docs/coord-r9en-report.md:291` | `docs/coord-coord-20261230-020354-r9en-report.md` | `:291`      | ❌ `:291` = « ACK COORD1 toujours absent à cette heure → mission non validée » (fin de l'audit **texte-riche**) ; la section rls est au **`:333-351`** |

**Rapport A — `docs/coord-20261230-001134-q4t9-report.md` (statut git : WT = HEAD, committé)**
Section `:20-64`, 6 constats avec citations de lignes du source :

- `:27` « **`ROLES_FILTRES` liste noire** — `src/lib/rls.ts:18` : fail-open confirmé … neutralisé par la `MATRICE` deny-by-default de `src/lib/autorisation.ts:255-256` → verdict **NUANCÉ** »
- `:28` « **`clauseResponsable()` retourne `undefined` si session nulle** — `src/lib/rls.ts:35` : les 7 appelants sont derrière `verifierDroit` »
- `:29` « Lignes `responsable_id NULL` visibles par tous les rôles filtrés — `src/lib/rls.ts:36` »
- `:30` « **`accesAutorise()` → `true` par défaut** — `src/lib/rls.ts:48-49` »
- `:31` « Cast `role as Role` non validé — `src/lib/rls.ts:23` » · `:32` tests `rls.test.ts` partiels
- `:36` Verdict : « **FAUX POSITIF en P1** → reclassé **P2** + **P3** » + annexes `api.ts:17-26`, `contacts/[id]/export/route.ts:34-35` + Q1-Q5.
  → **Vrais contrôles P1** (fail-open, scoping, couverture tests), citations de lignes présentes.

**Rapport B — `docs/coord-coord-20261230-020354-r9en-report.md` (statut git : WT = HEAD, committé)**
Section `:333-351`, titrée `## Audit P1 lecture seule — src/lib/rls.ts (2026-12-30)`, `:351` « Statut : audit P1 src/lib/rls.ts FAIT — lecture seule, 0 fichier modifié », **6 P1** avec citations :

- `:339` P1-1 — `supprimerParId (api.ts:17-41)` / `supprimerAvecAudit (ecriture-auditee.ts:138-167)` sans `conditionAcces` → fail-open structurel
- `:340` P1-2 — `evenements/[id]/diffusion/route.ts:14-27,29-71` sans `accesAutorise`/`clauseResponsable` (« aucun import de `@/lib/rls` »)
- `:341` P1-3 — « **`rls.ts:31-37` `if (!session \|\| !filtrageActif(session.role)) return undefined;`** … **`rls.ts:44-51` `if (!session) return false;`** (fail-closed) » → asymétrie fail-open/fail-closed
- `:342` P1-4 anonymisation contacts sans RLS · `:343` P1-5 oracle 404/403 · `:344` P1-6 import sans `responsableId` (« règle RLS `rls.ts:13-17,36,50` »)
- `:346` points conformes + couverture tests (`rls.test.ts` 6 tests, manques listés) · `:347` R1-R6 · `:348` Q65-Q69.
  → **Vrais contrôles P1** (policies RLS, fail-open, scoping, anti-oracle), citations de lignes présentes.

**Rapport C (bonus) — `docs/coord-coord-20261230-153132-hdz4-report.md:132-140`** : section « `src/lib/rls.ts` + `src/lib/texte-riche.ts` », **1 P1 corroboration / 5 P2 / 7 P3**, dont `:139` « `clauseResponsable(null)` fail-open vs `accesAutorise(null)` fail-closed (asymétrie) ».
⚠️ **NON COMMITÉ** : `git diff --numstat` → `232 0 docs/coord-coord-20261230-153132-hdz4-report.md` (232 lignes ajoutées uniquement dans le working tree ; `git grep -c "rls.ts" HEAD -- <ce fichier>` → exit 1 = 0 occurrence à HEAD).

**Locks `rls.ts` (état réel)**

- `docs/lock-audit-rls-ts.md` (celui que q4t9 déclare avoir committé dans `112954b`) → **ABSENT du disque et de HEAD** : `git cat-file -e HEAD:docs/lock-audit-rls-ts.md` → `fatal: path … does not exist in 'HEAD'` (purgé, cf. `scripts/clean-locks.ts` TTL 30 min, `coord-coord-20261230-160429-4b17-report.md:446`).
- `docs/lock-audit-hdz4-rls-texte-riche.md` → **`statut: libéré`** (ouvert `2026-12-30T15:31:32Z`, fermé `2026-12-30T20:57:00Z`, ligne `Libéré: 2026-12-30T21:53:21Z`, owner `coord-20261230-153132-hdz4`) — âge ≈ 1 j.
- Aucun lock `statut: locké` du dépôt ne mentionne `rls.ts` (re-scan `docs/lock-*.md`, §2).

**→ VERDICT `rls.ts` : COUVERT** (2 audits dédiés commités + 1 non commité ; 6 P1 au total côté r9en + 6 constats côté q4t9 + 1 P1 corroboré hdz4). **Éligible à un nouvel audit : NON** — motif : doublon avéré (risque incident type `409cf62`).

### 1.2 Mission 2 — `src/lib/sante.ts` + `lock-audit-c411-*`

**Lock `docs/lock-audit-c411-sante.md` (lu intégralement, 9 lignes)**

- `:2` id / `:3` **owner : `coord-20261230-160431-c411`** · `:4` cible `src/lib/sante.ts` (+ test en lecture seule)
- `:6` horodatage `2026-12-30T16:40:00+01:00`
- `:7` **`statut : libéré — libéré le 2026-12-30T16:45:00+01:00 — audit P1 livré (1 P1 / 1 P2 / 3 P3 / 9 Info) dans docs/coord-20261230-160431-c411-report.md`**
- `:9` exclusions : zones interdites (contacts, documents, **prospection**, support, webhooks, vitrine, **finance/lot25**, `src/lib/auth.ts`, panier)
- **Statut réel : `libéré`** · durée du verrou : 5 min · âge depuis la libération : ≈ 1 j (au 2026-12-31) · owner `coord-20261230-160431-c411`.

**Rapports couvrant `sante.ts` (2 audits dédiés)**

1. `docs/coord-20261230-160431-c411-report.md` (**WT = HEAD, committé**) — `:18` « AUDIT P1 LECTURE SEULE sur `src/lib/sante.ts` », `:24` fichiers lus (`sante.ts` 44 l.), constats :
   - `:28` **S1 (P1)** — `src/proxy.ts:12-13` + `src/app/api/health/route.ts:11-13` + **`src/lib/sante.ts:13,29-35`** : endpoint public déclenchant `db.execute(select 1)` à chaque appel anonyme, **sans rate-limit** → saturation du pool postgres.js ;
   - `:32` S2 (P2) — **`src/lib/sante.ts:15-27,35`** `Promise.race` sans `AbortSignal` ;
   - `:36` S3 (P3) — **`src/lib/sante.ts:36-38`** `catch {}` sans journalisation ;
   - `:94` « sante.ts = 1 P1/1 P2/3 P3/9 Info ».
2. `docs/coord-coord-20261230-160428-7k2m-report.md:418` — « **Audit 44 — `src/lib/sante.ts` (+ `src/app/api/health/route.ts`) : 1 P1 / 1 P2 / 4 P3 / 9 Info** » (2ᵉ audit dédié indépendant).
3. Inventaire : `docs/coord--report.md:612` « ### 26. src/lib/sante.ts — risque FAIBLE ».

**→ VERDICT `sante.ts` : COUVERT** (×2 audits dédiés, preuves avec lignes). **Éligible : NON** — doublon.

### 1.3 Mission 3 — `modeles-questionnaires.ts` & `modules-capacites.ts` (lock `4b17`)

| Lock                                             | Statut réel         | Owner                        | Horodatages                                                       | Audit annoncé à la libération                                      |
| ------------------------------------------------ | ------------------- | ---------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------ |
| `docs/lock-audit-4b17-modeles-questionnaires.md` | **`libéré`** (`:9`) | `coord-20261230-160429-4b17` | ouvert `2026-12-30 16:45` locale (=15:45Z), libéré `16:55` locale | « audit P1 livré (**2 P1 / 7 P2 / 5 P3**) » (`:10`)                |
| `docs/lock-audit-4b17-modules-capacites.md`      | **`libéré`** (`:9`) | idem                         | ouvert `17:50` locale (=16:50Z), libéré `17:55` locale            | « audit P1 livré (**1 P1 + 1 à trancher / 3 P2 / 6 P3**) » (`:10`) |
| `docs/lock-audit-4b17-questionnaire-stats.md`    | **`libéré`** (`:9`) | idem                         | ouvert `17:05` locale (=16:05Z), libéré `17:10` locale            | « audit P1 livré (**3 P1 / 4 P2 / 4 P3**) » (`:10`)                |

Âge depuis libération ≈ 1 j. Annotations COORD1 `:7-8` (heure locale sans fuseau, lock clos, historique intouchable).

**Rapport unique couvrant les 3** : `docs/coord-coord-20261230-160429-4b17-report.md` (**WT = HEAD, committé**) —

- `:82` `## Audit P1 — src/lib/modeles-questionnaires.ts (vague 2, 16:45)` → `:89-91` P1-1/P1-2 avec citations **`modeles-questionnaires.ts:7-18`, `:27-97`** ;
- `:130` `## Audit P1 — src/lib/questionnaire-stats.ts (vague 3, 17:05)` → 3 P1 (dont emails en clair, `questionnaire-stats.ts:44,47,70-74`) ;
- `:301` `## Audit P1 — src/lib/modules-capacites.ts (vague 6, 17:50)` → `:310` P1-1 invariant D3 non incarné en DB (`src/db/schema.ts:331-337`, `drizzle/0017_*.sql:84-85`), `:316` P2-2 `modules-capacites.ts:12` vs `modules-sandbox.ts:35-38` ;
- `:463` bilan chiffré « modeles-questionnaires 2 P1/7 P2/5 P3 ; questionnaire-stats 3 P1/4 P2/4 P3 ; … modules-capacites 1 P1 + 1 à trancher/3 P2/6 P3 ».

**→ VERDICT : COUVERT** pour les 2 fichiers de la mission (+ `questionnaire-stats.ts`). **Éligible : NON** — doublon.

### 1.4 Mission 4 — les 8 fichiers de la zone §3.2 (`synthese-p1-2026-12-30.md:309`)

Re-scan des locks actifs (`docs/lock-*.md`, motif `statut.{0,10}lock` insensible à la casse, 23 occurrences) : **11 fichiers réellement `locké`** — `lock-audit-4b17-layout-racine`, `lock-t062-materiel-champversion`, `lock-audit-efje-locks-exemption`, `lock-t025-migration-doublon-0022`, `lock-t056`, `lock-t055-erreurs-route`, `lock-champversion-{paiement,financement,echange,budget}-form`, `lock-drizzle`, `lock-p1b-materiel-form-version`, `lock-t024-limiteur-multi-instance` (+ `lock-t049-commandes-payee` et `lock-t048f-webhooks-universign-route` cités en contexte). **Aucun ne cible l'un des 8 fichiers §3.2.**

| #   | Fichier                             | Lock (statut / owner / âge)                                                                                                                                                                                           | Rapport existant (nom + ligne)                                                                                                                                                                                                                                                                                                                                                                                                                | Contrôles P1 réels ? (citation)                                                                                                                                                                         | Verdict                                                                                       | Éligible nouvel audit ?                                                                                                                                                            |
| --- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `src/lib/modeles-questionnaires.ts` | `lock-audit-4b17-modeles-questionnaires` **libéré** / `coord-20261230-160429-4b17` / ~1 j                                                                                                                             | `coord-coord-20261230-160429-4b17-report.md:82-129` (committé)                                                                                                                                                                                                                                                                                                                                                                                | **OUI** — P1-1/P1-2, `modeles-questionnaires.ts:7-18`, `:27-97` (`:89-91`)                                                                                                                              | **COUVERT**                                                                                   | **NON** — audit dédié livré                                                                                                                                                        |
| 2   | `src/lib/modules-capacites.ts`      | `lock-audit-4b17-modules-capacites` **libéré** / idem / ~1 j                                                                                                                                                          | `coord-coord-20261230-160429-4b17-report.md:301-345` (committé)                                                                                                                                                                                                                                                                                                                                                                               | **OUI** — P1-1 `schema.ts:331-337`, P2-2 `modules-capacites.ts:12` (`:310,316`)                                                                                                                         | **COUVERT**                                                                                   | **NON**                                                                                                                                                                            |
| 3   | `src/lib/notification-feedback.ts`  | `lock-t053b-notification-feedback-timeout` **`libéré (finalisé)`** / `coord-20261230-154130-2783` / début `2026-12-30T21:20:24+01:00`, libéré `2026-12-30T20:40:00Z` ⚠️ horodatage incohérent                         | `coord-audit-notification-feedback.md:97-218` — section « **Relance post-lock (VAGUE A, GO accordé)** », **1 P1 / 1 P2 / 4 P3** (committé, WT=HEAD)                                                                                                                                                                                                                                                                                           | **OUI** — P1-1 fix timeout non committé (`:144`), P2-1 `notification-feedback.ts:69-83` sans `res.ok` (`:151`), P3-1 `:44-46,:53` (`:157`) + tableau de 12 contrôles conformes `:182-195`               | **COUVERT** (la synthèse §3.2/§7 le dit encore « STOP, 0 contrôle » → **obsolète**)           | **NON** — audit livré (mais voir R1 : fix non committé)                                                                                                                            |
| 4   | `src/lib/prospection.ts`            | `lock-audit-hdz4-prospection-lib` **`libéré`** / `coord-20261230-153132-hdz4` / libéré `2026-12-30T22:10:56Z` (≈ 1 j)                                                                                                 | `coord-coord-20261230-153132-hdz4-report.md:157-166` — « **4 P1** / 5 P2 / 4 P3 »                                                                                                                                                                                                                                                                                                                                                             | **OUI** — P1-1 injection en-têtes SMTP, P1-2 zéro quota, P1-3 `envoye` mensonger, P1-4 TLS non imposé (`:161-164`)                                                                                      | **COUVERT** ⚠️ **sur disque seulement** (`git diff --numstat` = `232 0`, 0 occurrence à HEAD) | **NON** — couvert + **zone interdite « prospection »** (`lock-audit-c411-sante.md:9`)                                                                                              |
| 5   | `src/lib/questionnaire-stats.ts`    | `lock-audit-4b17-questionnaire-stats` **libéré** / idem / ~1 j                                                                                                                                                        | `coord-coord-20261230-160429-4b17-report.md:130-171` (committé)                                                                                                                                                                                                                                                                                                                                                                               | **OUI** — 3 P1, dont emails en clair (`:191`)                                                                                                                                                           | **COUVERT**                                                                                   | **NON**                                                                                                                                                                            |
| 6   | `src/lib/rapprochement-bancaire.ts` | `lock-audit-efje-rapprochement-bancaire` **ABSENT du disque** (purgé ~18:1x-18:3x, libération non tracée — `coord-20261230-024941-lcln-report.md:118`, `coord-audit-push-health-20261230.md:34`) → **libéré de fait** | **A** `coord-20261230-024941-lcln-report.md:116-123` « Audit P1 #22 » = **0 P1 / 0 P2 / 3 P3** ⚠️ **NON COMMITÉ** (`git diff --numstat` = `55 0`) · **B** inventaire `coord--report.md:641-644` (« risque FAIBLE », sans lignes) · **C** déclaration `coord-coord-20261230-144137-efje-report.md:179` + `phase1-coord-log.md:333` = « audit livré **4 P1 / 3 P2 / 5 P3 / 6 INFO** » **dont le contenu n'apparaît dans aucun fichier `docs/`** | **PARTIEL** — A : citations `rapprochement:58-59` (`:121`), tests 7/7 (`:118`) ; B : `coord--report.md:643` (normaliser(""), `Number("12,50")`, faux positifs) sans ligne ; **C : contenu introuvable** | **PARTIELLEMENT COUVERT** (contradiction 0 P1 ↔ 4 P1)                                         | **NON pour l'instant** — couvert partiellement **et** zone interdite « finance/lot25 » (`lock-audit-c411-sante.md:9`) ; **seulement** si COORD1 tranche la contradiction (voir Q3) |
| 7   | `src/lib/sante.ts`                  | `lock-audit-c411-sante` **libéré** / `coord-20261230-160431-c411` / libéré `2026-12-30T16:45:00+01:00` (≈ 1 j)                                                                                                        | `coord-20261230-160431-c411-report.md:18-36,94` **et** `coord-coord-20261230-160428-7k2m-report.md:418` (Audit 44)                                                                                                                                                                                                                                                                                                                            | **OUI** — S1 `sante.ts:13,29-35` (P1), S2 `:15-27,35`, S3 `:36-38`                                                                                                                                      | **COUVERT**                                                                                   | **NON** — ×2 audits dédiés                                                                                                                                                         |
| 8   | `src/lib/rls.ts`                    | `lock-audit-rls-ts` **ABSENT** (purgé) + `lock-audit-hdz4-rls-texte-riche` **libéré** `2026-12-30T21:53:21Z` / `coord-20261230-153132-hdz4`                                                                           | `coord-20261230-001134-q4t9-report.md:20-64` (committé) **et** `coord-coord-20261230-020354-r9en-report.md:333-351` (committé) **et** `coord-coord-20261230-153132-hdz4-report.md:132-140` (⚠️ non commité)                                                                                                                                                                                                                                   | **OUI** — 6 P1 r9en (`rls.ts:31-37`, `:44-51`, `:18`, `:13-17,36,50`), 6 constats q4t9 (`rls.ts:18,23,35,36,48-49`), 1 P1 corroboré hdz4                                                                | **COUVERT**                                                                                   | **NON** — doublon ×3                                                                                                                                                               |

**Bilan §3.2 : 8 fichiers → 7 `COUVERT` + 1 `PARTIELLEMENT COUVERT` → 0 audit réellement relançable.**

### 1.5 Liste ordonnée des audits réellement relançables

**AUCUN.** Sur les 8 fichiers de la zone §3.2 : 7 sont couverts par un rapport dédié livré (dont 2 ×2 audits) et 1 (`rapprochement-bancaire.ts`) est partiellement couvert **et** en zone interdite « finance/lot25 ». Aucun n'est `locké`, mais la condition « non couvert » n'est remplie pour aucun.

Ordre de re-scan recommandé si COORD1 ouvre malgré tout une fenêtre (uniquement après arbitrage explicite) :

1. `rapprochement-bancaire.ts` — **uniquement** si Q3 (contradiction 0 ↔ 4 P1) est tranchée favorablement et si la zone « finance/lot25 » est levée pour ce périmètre ;
2. aucun autre.

---

## 2. PREUVES complémentaires

- Chemins cités inexistants : `Test-Path -LiteralPath docs/coord-q4t9-report.md` → `False` ; `Test-Path -LiteralPath docs/coord-r9en-report.md` → `False`.
- Lock rls déclaré committé mais absent : `git cat-file -e HEAD:docs/lock-audit-rls-ts.md` → `fatal: path 'docs/lock-audit-rls-ts.md' does not exist in 'HEAD'` (exit 128) ; `git log --oneline -- docs/lock-audit-rls-ts.md` → `5c2016c`, `112954b` (le fichier y a été, il a été retiré depuis).
- Statut git des rapports clés : `git diff --numstat` → `WT=HEAD` pour q4t9, r9en, c411, 4b17, notification-feedback ; `232 0` pour hdz4 ; `55 0` pour lcln ; `5 0` pour efje.
- `git grep -c "rls.ts" HEAD -- docs/coord-coord-20261230-153132-hdz4-report.md` → exit 1 (0 occurrence à HEAD) ; même résultat pour `prospection.ts`.
- Locks actifs : `git grep -c -i "statut.{0,10}lock" HEAD -- "docs/lock-*.md"` → 11 fichiers en `statut: locké/locke` (liste §1.4), **0** ciblant un des 8 fichiers §3.2.
- Cohérence des totaux : `coord-log.md:44` « audit P1 lecture seule src/lib/sante.ts | 1 P1 / 1 P2 / 3 P3 / 9 Info | … lock libéré » ; `phase1-coord-log.md:333` « rapprochement-bancaire.ts livre (4 P1 / 3 P2 / 5 P3 / 6 INFO) ».

---

## 3. RISQUES

- **R1 (livraison)** — 3 rapports d'audit **non commités** : `coord-coord-20261230-153132-hdz4-report.md` (+232 l. : rls + prospection + audit.ts), `coord-20261230-024941-lcln-report.md` (+55 l. : rapprochement #22), `coord-coord-20261230-144137-efje-report.md` (+5 l.). Perte possible au prochain `git checkout/clean` → les verdicts « COUVERT » de `rls.ts` (hdz4) et `rapprochement-bancaire` (lcln) reposeraient alors sur des preuves disparues. Même classe que le P1-1 déjà identifié sur `notification-feedback`.
- **R2 (couverture fausse)** — `rapprochement-bancaire.ts` : **contradiction non résolue** entre lcln « 0 P1 » (`lcln-report:119,123`) et efje « 4 P1 livrés » (`efje-report:179`, `phase1-coord-log.md:333`), le détail efje étant **introuvable** dans `docs/`. Compter ce fichier comme « couvert » peut masquer 4 P1 réels.
- **R3 (synthèse périmée)** — `docs/synthese-p1-2026-12-30.md` §3.2 (l.309), §4.1 A-7 (l.342 « `src/lib/rls.ts` seule … **restant** »), §7/§9.2 (l.508-509) et `docs/coord-rsi-finale-vague2.md:104` sont **obsolètes** : les 8 entrées sont couvertes/partielles ; relancer sur la base de cette liste = doublon.
- **R4 (citations erronées)** — les chemins `coord-q4t9-report.md` / `coord-r9en-report.md` et la ligne `r9en:291` ne pointent pas où la mission le suppose ; toute recherche automatique sur ces entrées échoue silencieusement.
- **R5 (volatilité des locks)** — inventaire reconstruit à chaque session, purge par `scripts/clean-locks.ts` (TTL 30 min) : `lock-audit-rls-ts` et `lock-audit-efje-rapprochement-bancaire` ont disparu sans trace de libération ; **re-scan obligatoire** avant toute prise.
- **R6 (horodatage incohérent)** — `lock-t053b` : `début: 2026-12-30T21:20:24+01:00` (=20:20:24Z) mais `libéré … 2026-12-30T20:40:00Z` (libération antérieure au début) ; la synthèse cite encore `statut: locké`. Statut final lu : `libéré (finalisé)`.
- **R7 (zones interdites)** — `prospection.ts` et `rapprochement-bancaire.ts` sont dans les zones interdites listées `lock-audit-c411-sante.md:9` (« prospection », « finance/lot25 ») : tout audit qui les viserait serait hors mandat même sans lock.

---

## 4. QUESTIONS POUR COORD1

1. **Q-C1** — Marquer la zone §3.2 comme **soldée (8 → 0)** dans la prochaine version de la synthèse, ou conserver `rapprochement-bancaire.ts` en « zone douteuse » le temps de Q-C2 ?
2. **Q-C2** — Faut-il exiger le **commit des rapports non stadiés** (hdz4 +232 l., lcln +55 l., efje +5 l.) avant toute nouvelle vague d'audits, afin de figer les preuves de couverture ?
3. **Q-C3** — Contradiction `rapprochement-bancaire` **0 P1 (lcln) ↔ 4 P1 (efje)**, contenu efje introuvable : (a) retrouver/Restituer le rapport efje, (b) ordonner un **ré-audit** (nécessite levée de la zone « finance/lot25 »), ou (c) acter 0 P1 et clôturer ?
4. **Q-C4** — Retirer explicitement **A-7 `src/lib/rls.ts`** de la file §4.1 de la synthèse (risque de relance à doublon) ?
5. **Q-C5** — Le P1 `notification-feedback.ts` (fix timeout **non committé**, `notification-feedback` P1-1) doit-il rouvrir T-053b alors que son lock porte déjà `libéré (finalisé)` ?

---

_Fin du rapport — lecture seule respectée, AUCUNE ÉCRITURE hors ce fichier._
