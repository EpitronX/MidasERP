# Rapport d'audit — API publique v1 (VAGUE A, lecture seule)

- **Session** : sous-agent audit VAGUE A (COORD1 → audit, GO accordé)
- **Date** : 2026-12-30T21:29+01:00
- **Branche** : `phase-2-conception-design` (HEAD `acdc09ff`, dernier commit `docs(coord): commit 9 rapport 23VR`)
- **Périmètre visé** : `src/lib/api-publique-v1.ts` + `src/app/api/public/v1/**/route.ts`
  (5 routes : `lieux`, `evenements`, `contacts`, `demandes-amelioration`, `billets`)
- **Statut final** : **STOP — audit non démarré** (contrôle de lock préalable négatif)
- **AUCUN COMMIT** · aucun fichier `src/**` touché · aucun lint/build/test exécuté

---

## 1. FAITS (contrôles préalables obligatoires)

### 1.1 GATE MÉMOIRE (R2) — ✅ OK

```
wmic OS get FreePhysicalMemory /Value  →  FreePhysicalMemory=8510628
```

8 510 628 KB libres > seuil 1 300 000 KB → poursuite autorisée.

### 1.2 Contrôle des `docs/lock-*.md` — ❌ STOP

**Lock bloquant sur le périmètre** : `docs/lock-t048e-p21-post-ecriture.md`

| Ligne | Contenu (fichier sur disque)                                                                                                                                                                      |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `:3`  | `- id: coord-20261230-144137-efje`                                                                                                                                                                |
| `:4`  | `- tache: P2-1 … brancher DEFAUT_ECRITURE (30/min) sur les 6 POST /api/public/*`                                                                                                                  |
| `:5`  | `- fichiers cibles: src/app/api/public/billets/route.ts, evenements/route.ts, demandes-amelioration/route.ts, **v1/billets/route.ts, v1/evenements/route.ts, v1/demandes-amelioration/route.ts**` |
| `:6`  | `- horodatage: 2026-12-30T20:03:59Z`                                                                                                                                                              |
| `:8`  | `- statut: locke`                                                                                                                                                                                 |

→ Le lock couvre **3 des 5 routes** de mon périmètre (`v1/billets`, `v1/evenements`,
`v1/demandes-amelioration`) avec `statut: locke` → règle de contrôle préalable
**STOP + rapport** appliquée à la lettre.

**Preuves `git show` / `git`** :

1. Le lock est **non versionné** :
   - `git status --porcelain docs/lock-t048e-p21-post-ecriture.md` → `?? docs/lock-t048e-p21-post-ecriture.md`
   - `git show HEAD:docs/lock-t048e-p21-post-ecriture.md` →
     `fatal: path 'docs/lock-t048e-p21-post-ecriture.md' exists on disk, but not in 'HEAD'`
   - Preuve de contenu = fichier disque lu intégralement (14 lignes, cf. tableau ci-dessus) ;
     horodatage fichier `LastWriteTime = 2026-12-30 21:04:29 +01:00` (≈ 20:04Z, cohérent `:6`).
2. Lock **orphelin confirmé en HEAD** :
   - `git show HEAD:docs/conflits.md` **ligne 624** :
     `| lock-orphelin | lock-t048e-p21-post-ecriture.md | owner coord-20261230-144137-efje sans heartbeat actif |`
   - `git show HEAD:docs/conflits.md` (tableau heartbeats-stale) : `coord-20261230-144137-efje`
     figure parmi les 56 heartbeats « sans MAJ depuis 120 s ».
3. Aucune révocation trouvée : recherche `docs/*.md`
   `(libéré|annulé|révoqué).{0,80}p21-post-ecriture|p21-post-ecriture.{0,80}(libéré|annulé|révoqué)`
   → **0 match**. Le champ `statut: locke` (`:8`) est le dernier état connu.

### 1.3 Locks du périmètre contrôlés — tous libérés sauf le ci-dessus

| Fichier lock                                       | Statut (ligne exacte)                                           | Périmètre                                                                |
| -------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `docs/lock-t048e-limiteur-api-publique.md`         | `libéré` (`:9`, `:21`) — fichier modifié en working tree (` M`) | 11 routes `api/public/*`                                                 |
| `docs/lock-t048e-api-publique-ratelimit.md`        | `libéré` (`:8`)                                                 | `limiteur-api-publique.ts` + 11 routes                                   |
| `docs/lock-t048h-audit-d37d292e.md`                | `libéré — audit livré` (`:11`)                                  | audit v1 demandes-amelioration (contexte)                                |
| `docs/lock-t048h-demandes-amelioration.md`         | `libéré` (`:6`)                                                 | route v0 ; v1 explicitement « hors périmètre » (`:30`)                   |
| `docs/lock-audit-m3d7-public-lieux-route.md`       | `libéré` (`:7`)                                                 | route `api/public/lieux` (v0)                                            |
| `docs/lock-t023-revocation-jetons-api-publique.md` | `libéré` (`:4`, `:11`)                                          | `src/lib/jeton-api-publique.ts`                                          |
| **`docs/lock-t048e-p21-post-ecriture.md`**         | **`locke` (`:8`)**                                              | **`v1/billets`, `v1/evenements`, `v1/demandes-amelioration` → BLOQUANT** |

Aucun lock ne nomme `src/lib/api-publique-v1.ts` (grep `api-publique-v1` dans
`docs/lock-*.md` → 0 match).

---

## 2. CONSTATS

### Constats de pré-contrôle (aucun audit de code réalisé)

| #   | Niveau                       | Constat                                                                                                                                                                                                                                                                                                                                      | Preuve                                                                                                                                                          |
| --- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | **P1 (blocant, procédural)** | Lock `statut: locke` (`lock-t048e-p21-post-ecriture.md:8`) couvre explicitement 3 routes de mon périmètre (`:5`) → audit **non lancé** conformément à la règle de contrôle préalable                                                                                                                                                         | fichier disque `:3,:5,:6,:8` ; lock non versionné (`git status` = `??`)                                                                                         |
| C2  | P3                           | Lock C1 **orphelin** (owner `coord-20261230-144137-efje` sans heartbeat actif) et âgé de ~26 min au moment du contrôle (horodatage `2026-12-30T20:03:59Z`, contrôle à 20:29Z) alors que sa propre ligne `:7` invoque un « TTL 15 min » → ambiguïté : soit TTL dépassé et lock caduc, soit lock toujours valide ; **arbitrage COORD1 requis** | `git show HEAD:docs/conflits.md:624` ; `:7` du lock                                                                                                             |
| C3  | P3                           | `docs/lock-t048e-limiteur-api-publique.md` **committé avec marqueurs de conflit git non résolus** dans HEAD (hygiène du bus de locks)                                                                                                                                                                                                        | `git show HEAD:docs/lock-t048e-limiteur-api-publique.md` → lignes 1 `<<<<<<< local`, 12 `=======`, 24 `>>>>>>> stash` (working tree partiellement résolu, ` M`) |
| C4  | INFO                         | Le lock C1 est **partiellement appliqué** selon le rapport RSI vague 3 : plafond 30/min branché sur les 3 POST **v0**, les 3 POST **v1** resteraient à 120/min (`v1/evenements:93-95`, `v1/billets:92`, `v1/demandes-amelioration:16`) — à confirmer au ré-audit                                                                             | `docs/coord-coord-20261230-205000-rsi1-report.md:38` (rapport existant, non recoupé par `git show` ici car le lock est le motif du STOP)                        |

### Contrôles P1 attendus — NON ÉVALUÉS

Aucun des contrôles suivants n'a été examiné (audit arrêté avant toute lecture de code) :
`verifierDroitApiPublique` / scopes fermés · vérification Ed25519 locale + `clientId === CLIENT_ID` ·
comparaison constante des signatures · anti-rejeu · `validerCorps` zod → 400 `{ error }` ·
rate limiting écriture · injection SQL Drizzle · fuites (`error.stack`, chemins, secrets) ·
dégradation silencieuse D13 · cohérence des droits `/api/public/v1/*` vs `/api/<table>`.

---

## 3. RISQUES

- **Risque principal (pourquoi le STOP existe)** : le lock C1 concerne l'écriture des routes
  `v1/*` (branchement `DEFAUT_ECRITURE` P2-1, owner efje). Auditer pendant qu'un autre agent
  y écrit = constats périmés + violation de R4/R7 ; réciproquement, un lock orphelin ne doit
  pas paralyser indéfiniment la file d'audit.
- **Risque si on ignore le STOP** : écrasement/conflit git sur 3 routes v1, doublon du même
  scandale qu'`lock-t048e-limiteur-api-publique` (cf. C3, conflit commité).
- **Risque produit si l'audit est reporté** : la frontière Bearer la plus exposée du dépôt
  reste non audité en P1 (scopes, signature Ed25519, rate limit écriture) — dette de sécurité
  non qualifiée.

---

## 4. PROCHAINE ACTION

1. **COORD1 tranche le lock C1** (voir Q1/Q2) : révoquer (orphan + TTL dépassé) ou confirmer
   sa validité et fusionner/attendre la session efje.
2. Dès libération (ou fusion), **relancer cet audit** : périmètre identique, GO reconduit,
   rapport réécrit dans ce même fichier (lecture seule, aucun `src/**`).
3. Contrôle mémoire R2 + re-scan `docs/lock-*.md` à relancer en tête du ré-audit.

---

## 5. QUESTIONS POUR COORD1

- **Q1** — `lock-t048e-p21-post-ecriture.md` est `locke` (`:8`) mais **orphelin** (owner efje
  sans heartbeat, `conflits.md:624`) et âgé de ~26 min alors que `:7` cite un TTL de 15 min :
  **révoquez-vous ce lock** (purge orpheline) ou **confirmez-vous son maintien** ?
- **Q2** — Si maintien : la tâche P2-1 est réputée **3/6 appliquée** (v0 fait, v1 à 120/min,
  cf. C4). Faut-il **fusionner ma session dans la session efje** (audit + plafond en un seul
  passage) ou **attendre la clôture de P2-1** avant le ré-audit ?
- **Q3** — La règle « TTL 15 min » est citée dans un lock mais je n'ai trouvé **aucune
  règle écrite centralisée** (bus/AGENTS.md) disant qu'un lock expiré est automatiquement
  caduc : le statut `locke` d'un fichier non versionné doit-il être cru tel quel, ou
  puis-je traiter un lock > TTL + orphelin comme libéré ?
- **Q4** — C3 (marqueurs de conflit git committés dans `lock-t048e-limiteur-api-publique.md`)
  : à corriger par qui ? (hors de mon périmètre d'écriture — je n'ai modifié que ce rapport.)

---

_Rapport unique écrit : `docs/coord-audit-api-publique-v1.md` — aucun autre fichier créé ou
modifié, aucun commit, aucun lint/build/test._

---

---

# Ré-audit périmètre restreint (VAGUE A, GO accordé — lock MAINTENU)

- **Session** : même sous-agent audit VAGUE A, ré-audit sur décision COORD1 (lock maintenu et
  renouvelé, tâche `EN_COURS`, **pas** révoqué) → règle de périmètre : on n'audite que la
  partie **non couverte** par le lock.
- **Date** : 2026-12-30 (ré-audit) · **Branche** : `phase-2-conception-design`,
  HEAD `4f7eb8c` (`git rev-parse --short HEAD`)
- **Statut final** : **AUDIT RÉALISÉ sur périmètre restreint — 0 P1, 2 P2, 5 P3**
- **AUCUN COMMIT** · aucun fichier `src/**` modifié · aucun lint/build/test · lock intouché
  (toujours à `efje`) · aucune des 3 routes lockées ni de leurs 3 homologues legacy lue

---

## 1. FAITS

### 1.1 GATE MÉMOIRE (R2) — ✅ OK

```
wmic OS get FreePhysicalMemory /Value  →  FreePhysicalMemory=8503476
```

8 503 476 KB libres > seuil 1 300 000 KB → poursuite autorisée.

### 1.2 Relecture du lock — périmètre exclé confirmé

`docs/lock-t048e-p21-post-ecriture.md` (rel intégralement, 14 lignes) :

| Ligne | Contenu                                                                                                                                                                                                                            |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `:5`  | `- fichiers cibles: src/app/api/public/billets/route.ts, evenements/route.ts, demandes-amelioration/route.ts, v1/billets/route.ts, v1/evenements/route.ts, v1/demandes-amelioration/route.ts (+ ajustement test seuil si present)` |
| `:8`  | `- statut: locke`                                                                                                                                                                                                                  |

**Le lock actif ne nomme PAS `src/lib/api-publique-v1.ts`** (ni `api-publique-scopes.ts`) →
ces libs **restent en périmètre**. Confirmation : `grep "api-publique-v1|api-publique-scopes"
docs/lock-*.md` → **0 match** sur `lock-t048e-p21-post-ecriture.md` (inchangé depuis le
rapport STOP).

**Attention, `src/lib/limiteur-api-publique.ts` est nommé par 3 autres locks** — tous
**libérés**, donc non bloquants (statuts repris du rapport STOP §1.3) :
`lock-t048e-limiteur-api-publique.md:6` (fichiers cibles) + `:8` `statut: libéré (nettoyage RSI vague 3)`, `lock-t048e-api-publique-ratelimit.md:4-5` (fichiers cibles) + `:8` `statut: libéré`, `lock-t048h-demandes-amelioration.md:26` (« livré T-048e, non modifié ») ; le lock
actif `:12` le cite aussi en note de contexte (`lock residuel actif … non bloquant`). La lib
a donc été **relue sous réserve de ces statuts**.

### 1.3 Périmètre effectivement audité (7 fichiers + chaîne d'appel)

| Fichier                                                                                                                                                                                                                     | Rôle                           | État git                                                             |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | -------------------------------------------------------------------- |
| `src/app/api/public/v1/lieux/route.ts`                                                                                                                                                                                      | route v1 (GET seul)            | = HEAD (`git diff HEAD --stat` → vide)                               |
| `src/app/api/public/v1/contacts/route.ts`                                                                                                                                                                                   | route v1 (GET seul, PII)       | = HEAD                                                               |
| `src/app/api/public/contacts/route.ts`                                                                                                                                                                                      | homologue legacy **non locké** | = HEAD                                                               |
| `src/app/api/public/lieux/route.ts`                                                                                                                                                                                         | homologue legacy **non locké** | = HEAD                                                               |
| `src/app/api/public/docs/route.ts`                                                                                                                                                                                          | doc OpenAPI **non lockée**     | = HEAD                                                               |
| `src/lib/api-publique-v1.ts`                                                                                                                                                                                                | lib visée par le périmètre     | = HEAD (dernier commit `28ceca7`)                                    |
| `src/lib/api-publique-scopes.ts`                                                                                                                                                                                            | liste fermée des scopes        | = HEAD (`df64692`)                                                   |
| chaîne d'appel : `src/lib/autorisation.ts` (`obtenirJetonApiPublique`, `estAutoriseParScope`, `verifierDroitApiPublique`, `MATRICE`), `src/lib/jeton-api-publique.ts`, `src/lib/limiteur-api-publique.ts`, `src/lib/rls.ts` | auth/débit/RLS                 | = HEAD **sauf `jeton-api-publique.ts` (WIP non commité, voir P2-2)** |
| cohérence : `src/app/api/contacts/route.ts`, `src/app/api/lieux/route.ts`, `src/app/api/cles-api/route.ts`, `src/app/api/cles-api/jeton/route.ts`                                                                           | comparaison MATRICE            | = HEAD                                                               |

### 1.4 Périmètre EXCLU (lock `:5`) — ni lu ni analysé

- `src/app/api/public/v1/billets/route.ts`
- `src/app/api/public/v1/evenements/route.ts`
- `src/app/api/public/v1/demandes-amelioration/route.ts`
- `src/app/api/public/billets/route.ts` (homologue legacy du lock)
- `src/app/api/public/evenements/route.ts` (idem)
- `src/app/api/public/demandes-amelioration/route.ts` (idem)

> Les constats P2-1 ci-dessous portent sur `contacts` / `lieux`, seules tables publiques
> **hors lock** ; rien n'est extrapolé aux 6 routes exclues.

---

## 2. CONTRÔLES P1 — RÉSULTATS (périmètre restreint)

| Contrôle attendu                                                               | Verdict               | Preuve                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------ | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `verifierDroitApiV1` + **scopes fermés** `table:droit`, aucun wildcard         | ✅                    | `v1/lieux/route.ts:34`, `v1/contacts/route.ts:40` ; `api-publique-scopes.ts:7-14` (6 scopes, `as const`) ; `autorisation.ts:312-318` = `scopes.includes(\`${table}:${droit}\`)`**exact**,`table`/`droit`codés en dur dans la route ;`grep "scopes.*(===                                                                                                                | includes\(\")\*")`dans`src/lib`→ **0 match** ; scopes revalidés à la création de clé par`scopeValide` (`cles-api/route.ts:83-89`) |
| Jeton Ed25519 vérifié **localement** + `clientId === CLIENT_ID`                | ✅                    | `jeton-api-publique.ts:248-253` `verifierEd25519(null, …, clePublique(), …)` locale (`API_PUBLIQUE_CLE_PUBLIQUE`) ; `autorisation.ts:327` `if (jeton.clientId !== process.env.CLIENT_ID) return null;` (fail-closed : `CLIENT_ID` absent → rejet) ; appelé **après** le débit (`v1/contacts:37` puis `:40`)                                                            |
| Comparaison constante · rejet sans en-tête                                     | ⚠️ partiel → **P3-1** | rejet sans en-tête ✅ `api-publique-v1.ts:74-77` → 401 `reponseProbleme` ; signature = primitive constante (`crypto.verify`) ✅ ; **mais `clientId` comparé avec `!==`** (`autorisation.ts:327`) alors que `auth.ts:151` / `webhooks.ts:49` / `cle-interne.ts:26` utilisent `timingSafeEqual`                                                                          |
| Validation zod `validerCorps` → 400 `{ error }` · dates `AAAA-MM-JJ`           | ✅ / N/A              | périmètre **GET seul** : aucun corps, aucune date en entrée ; params de liste validés en dur → 400 (`api-publique-v1.ts:139-194`) ; `validerCorps` bien utilisé côté cohérence (`/api/lieux:20`, `/api/contacts:42`)                                                                                                                                                   |
| Rate limiting sur les routes d'écriture                                        | ✅ (hors lock)        | les 2 routes auditées sont **lecture** : `verifierDebitProbleme` **1re ligne** (`v1/lieux:31`, `v1/contacts:37`) → `DEFAUT_LECTURE` 120/min (`limiteur-api-publique.ts:27-30`) ; les 6 routes **écriture** sont celles du lock → **non auditées ici**                                                                                                                  |
| Injection (Drizzle préparé, pas de `sql` interpolé)                            | ✅                    | `db.select().from(lieux).where(apres)` avec colonnes Drizzle (`v1/lieux:63-77`) ; `tri.champ` issu d'une **liste blanche** (`analyserTri:109`), `champ` non injecté dans le SQL ; curseur décodé/typé (`decoderCurseur:90-103`) puis passé en **paramètre lié** ; `grep` `sql\`                                                                                        | \.execute\(` sur les 5 fichiers audités → 0 match                                                                                 |
| Aucune fuite (`error.stack`, SQL, secrets, chemins) · erreurs JSON `{ error }` | ✅                    | `grep console\|error\.stack` sur `src/app/api/public/**/route.ts` + `api-publique-v1.ts` → **0 match** ; erreurs = `reponseProbleme` (`about:blank`, titre statut)                                                                                                                                                                                                     |
| **D13** registre absent → repli propre, **jamais de 500**                      | ✅                    | **aucun appel registre** dans `api-publique-v1.ts` ni dans les 2 routes v1 (`grep fetch(` → 0 match) ; seul risque 500 = `clePublique()` si `API_PUBLIQUE_CLE_PRIVEE/PUBLIQUE` absente, mais l'appel est **dans le `try`** (`jeton-api-publique.ts:247-256` → `catch { return null }` → 401) et liste de révocation saturée = **fail-closed** (`:288`) en working tree |
| Cohérence droits `/api/public/v1/<table>` vs `/api/<table>`                    | ⚠️ → **P2-1**         | `contacts` : divergence RLS (ci-dessous) ; `lieux` : **cohérent** (table sans `responsableId`, `schema-metier.ts:62-71`, et `/api/lieux:12` non filtré non plus)                                                                                                                                                                                                       |

**Aucun P1 bloquant sur le périmètre restreint.**

---

## 3. CONSTATS

### P2-1 — Export PII `contacts` sans filtre RLS : divergence avec `/api/contacts`

- **Lignes exactes** :
  - `src/app/api/public/v1/contacts/route.ts:72-75` → `db.select().from(contacts).where(apres)` : **aucune clause `clauseResponsable`**, alors que la pagination bornée (≤100) et le débit sont en place.
  - `src/app/api/public/contacts/route.ts:19` → `const liste = await db.select().from(contacts);` : **ni filtre, ni pagination** (toutes les lignes, toutes les colonnes : `email`, `telephone`, `adresse`, `siret`, `tvaIntracommunautaire`, `dateConsentement`, `responsableId`, `origineImportId` — `schema-metier.ts:97-125`).
  - **vs** `src/app/api/contacts/route.ts:26` → `.where(clauseResponsable(obtenirSession(request), contacts.responsableId))` : le portefeuille d'un `gestionnaire`/`mc` est filtré (`rls.ts:18,35-36`).
- **Preuve `git show`** (règle d'outils respectée) :
  - `git show HEAD:src/app/api/public/v1/contacts/route.ts` → l.36-40 (`verifierDebitProbleme` puis `verifierDroitApiV1`), l.72-75 (`.where(apres)` seul).
  - `git show HEAD:src/app/api/public/contacts/route.ts` → l.19 `const liste = await db.select().from(contacts);`
  - `git show HEAD:src/app/api/contacts/route.ts` → `.where(clauseResponsable(obtenirSession(request), contacts.responsableId))`
  - `git diff HEAD --stat --` sur les 5 fichiers auditées → **vide** (= HEAD `4f7eb8c`).
- **Pourquoi P2 et non P1** : pas de contournement MATRICE par un rôle restreint —
  `clesApi` est **réservé à l'administrateur** (`autorisation.ts:209-211` :
  `clesApi: { administrateur: ["lecture","ecriture","suppression"] }`, vérifié par
  `verifierDroit(request, "clesApi", "ecriture")` `cles-api/route.ts:69`) → aucun
  `gestionnaire` ne peut se fabriquer une clé pour revoir le portefeuille des autres. La clé
  publique = **vue globale assumée** (équivalent `administrateur`), mais ce n'est **écrit
  nulle part** ni testé.
- **Agravants** : aucun journal d'accès (le `derniereUtilisation` de la clé n'est mis à jour
  qu'au mint du jeton, `cles-api/jeton:35-38`, pas par usage réel) ; la route legacy n'a
  toujours **pas de pagination** (contrairement à la v1).
- **Écho** : déjà signalé en P2 par un audit antérieur —
  `docs/coord-audit-api-publique-20261230.md:116` (C1) et
  `docs/coord-coord-20261230-014651-r3x9-report.md:68`. **Partie « sans rate-limit » du C1
  désormais obsolète** : T-048e (`5ba1d86`) a branché le débit sur les 11 routes.

### P2-2 — `jeton-api-publique.ts` : fail-open **en HEAD**, corrigé en working tree **non commité**

- **Lignes exactes** :
  - **HEAD (`4f7eb8c`)** : `nettoyerRevocations()` fait `while (revocations.size > PLAFOND_REVOCATIONS) { … revocations.delete(plusAncien) }` → au-delà de 5 000 révocations vivantes, l'entrée **la plus ancienne est évacuée** alors qu'elle est encore valide : un jeton révoqué **redevient accepté** jusqu'à son `exp` (≤ 1 h) — échec silencieux de révocation (fail-open).
  - **Working tree (WIP non commité)** : même fonction **sans éviction** + `estSaturation()` (coupe globale) à l'émission (`:160`) et à la vérification (`:288`) → fail-closed. `git diff HEAD --stat -- src/lib/jeton-api-publique.ts` → `178` lignes changées (150+/28-), + `jeton-api-publique.test.ts` (137+).
- **Preuve `git show`** : `git show HEAD:src/lib/jeton-api-publique.ts | Select-String "PLAFOND|size >|delete"` → boucle d'éviction présente en HEAD (sortie citée en §1.4 du diff ci-dessus).
- **Niveau** : **P2 sur l'état commité uniquement** ; le correctif existe déjà mais n'est **pas commité** et **n'est couvert par aucun lock actif** (`docs/lock-t023-revocation-jetons-api-publique.md:4` et
  `:11` → `Statut: libéré`, vérifiés sur disque ; idem dans le rapport STOP §1.3).

### P3

| #                     | Ligne exacte                                                                               | Constat                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Preuve                                                        |
| --------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| **P3-1**              | `src/lib/autorisation.ts:327`                                                              | `jeton.clientId !== process.env.CLIENT_ID` : comparaison **non constante**, contrairement aux autres secrets du projet (`auth.ts:61,151`, `webhooks.ts:49`, `cle-interne.ts:26` → `timingSafeEqual`). **Non exploitable en l'état** (la comparaison n'est exécutée qu'après une signature Ed25519 valide, donc l'attaquant ne contrôle pas la valeur testée) — écart de convention, à aligner pour homogénéité.                                                                                                                                                                                            | lecture + `grep timingSafeEqual src/lib`                      |
| **P3-2**              | `src/lib/api-publique-v1.ts:199-211`                                                       | `filtrerChamps(ligne, null)` renvoie **la ligne entière** : sans paramètre `champs`, sortent `responsableId`, `origineImportId`, `version` (contacts) et `version` (lieux), qui **ne figurent pas** dans `champsAutorises` (`v1/contacts:20-33`, `v1/lieux:19-27`) → liste blanche contournable par **omission**. Comportement **documenté et testé** (`api-publique-v1.test.ts:76` : `expect(filtrerChamps(ligne, null)).toBe(ligne)`) et cohérent avec le legacy qui renvoie tout → P3, mais à trancher : soit on impose `champs` par défaut, soit on ajoute les colonnes internes à la liste interdite. | `git show HEAD:src/lib/api-publique-v1.ts`                    |
| **P3-3**              | `src/lib/api-publique-v1.ts:57-64, 66-68`                                                  | Toutes les erreurs v1 sont en **RFC 7807 `application/problem+json`**, pas `{ error: string }` comme le veut AGENTS.md (« Erreurs JSON : `{ error }` »). Divergence **délibérée et commentée** (lib l.66-68, doc OpenAPI `docs/route.ts:114-125`) → cohérent en interne, mais les intégrations doivent gérer 2 formats. De plus les 401 n'ont **pas d'en-tête `WWW-Authenticate`** (RFC 7235 SHOULD).                                                                                                                                                                                                      | lecture, recoupée `git show`                                  |
| **P3-4**              | `src/lib/autorisation.ts:312-318`                                                          | `estAutoriseParScope` fait un simple `includes` sur les scopes du jeton **sans reconsulter la liste fermée** `SCOPES_API_PUBLIQUE_DISPONIBLES` à chaque appel (alors que `README` décrit ce contrôle). Sans impact pratique : `scopeValide` filtre à la création (`cles-api/route.ts:83-89`) et la signature protège — mais une clé **antérieure** à `df64692` garderait un scope périmé. Déjà signalé par r3x9 (`coord-coord-20261230-014651-r3x9-report.md:68`), je le **confirme** et le classe P3.                                                                                                     | `grep api-publique-scopes src/lib/autorisation.ts` → 0 import |
| **P3-5 (procédural)** | `git status` : ` M src/lib/jeton-api-publique.ts`, ` M src/lib/jeton-api-publique.test.ts` | **WIP de sécurité non commité et non locké** en cours sur une lib de la chaîne d'audit (P2-2) : risque de collision R4/R1 (« 1 fichier = 1 agent ») si un autre agent y écrit, et risque que le correctif fail-closed soit perdu/écrasé. À rattacher à un owner explicite.                                                                                                                                                                                                                                                                                                                                 | `git status --porcelain`                                      |

### Points conformes (aucun constat)

- `public/docs` : débit borné 360/min (`docs/route.ts:48-52`), aucun secret, aucun chemin interne.
- `public/lieux` + `v1/lieux` : lecture seule, pas de scope `lieux:ecriture` dans la liste fermée
  (commentaire `public/lieux:7` conforme au code `api-publique-scopes.ts:7-14`).
- Aucune écriture, aucune suppression, aucun `POST` dans le périmètre restreint.
- Aucune variable optionnelle non dégradée (D13) : le périmètre n'appelle ni registre ni
  integration externe.

---

## 4. AUCUN COMMIT

- Aucun `git commit`, `git add`, `git checkout`, `git stash`.
- Aucun fichier `src/**` modifié (lecture seule) ; seul **ce rapport** a été écrit
  (ajout de la présente section, section STOP d'origine **inchangée**).
- Aucun lint / test / build / `tsc` exécuté ; aucun bus (tasks/registry/log/locks) touché ;
  `docs/lock-t048e-p21-post-ecriture.md` **non modifié** (toujours `statut: locke`, owner `efje`).

---

## 5. RISQUES

- **Risque P2-1 non traité** : toute clé `contacts:lecture` reste un export RGPD intégral
  (legacy : sans pagination) **sans journal d'accès** ; une clé volée/compromise n'est
  pas détectable (`derniereUtilisation` ne bouge qu'au mint). Exposition de données
  personnelles + SIRET/TVA.
- **Risque P2-2** : tant que le fix fail-closed n'est pas commité, un déploiement depuis
  HEAD embarque une révocation **contournable** après saturation du plafond (fenêtre ≤1 h) ;
  à l'inverse, si le WIP est écrasé par un autre agent, la correction est perdue.
- **Risque de périmètre** : les 6 routes lockées (dont les 3 POST `v1/*` censés passer à
  `DEFAUT_ECRITURE` 30/min, tâche `EN_COURS`) **restent non auditées** : la couverture P1 de
  l'API publique est incomplète tant que P2-1 (efje) n'est pas livrée.
- **Risque de lecture** : mes constats portent sur l'état **working tree** (HEAD `4f7eb8c`
  - WIP non commité d'autrui) ; tout commit entre-temps peut rendre les numéros de ligne
    périmés — à revérifier par `git show` avant toute correction.

---

## 6. PROCHAINE ACTION

1. **COORD1** : trancher Q5/Q6 ci-dessous (P2-1 : arbitrage « vue globale assumée » à
   documenter vs filtre RLS côté public ; P2-2 : owner du WIP `jeton-api-publique.ts`).
2. **Dès la livraison de P2-1 (efje)** : relancer l'audit sur les **6 routes lockées**
   (3 POST `v1/*` + 3 legacy) — seul périmètre restant de l'API publique.
3. Corriger P3-1 (`timingSafeEqual` sur `clientId`) et P3-4 (revalidation de la liste
   fermée) dans une vague ultérieure, hors lock — **pas par moi** (lecture seule).

---

## 7. QUESTIONS POUR COORD1

- **Q5** — **P2-1** : la clé publique `contacts:lecture` lit **tout** le portefeuille, sans
  `clauseResponsable` ni journal d'accès, alors que l'UI limite un `gestionnaire` au sien.
  Confirmez-vous que **la clé publique = vue globale assumée** (alors : à documenter dans le
  commentaire de route + README) ou exigez-vous un filtre/`scope` renforcé
  (`contacts:export`) ? **P1 ou P2 selon votre arbitrage** — je maintiens P2 faute de voie
  de contournement par un rôle restreint (preuve `autorisation.ts:209-211`).
- **Q6** — **P2-2 / P3-5** : `src/lib/jeton-api-publique.ts` porte un WIP non commité
  (fix fail-open → fail-closed, 150 insertions) **sans lock actif** (`lock-t023` libéré).
  Qui l'own ? Faut-il le faire commité en priorité (sécurité) ou le remettre en lock avant
  qu'un autre agent n'y touche ?
- **Q7** — **P3-2** : faut-il **imposer** un paramètre `champs` par défaut (liste blanche
  effective) sur les routes v1, au prix d'une rupture d'API pour les intégrations qui
  n'envoient pas `champs` ? (Le test `api-publique-v1.test.ts:76` verrouille le comportement
  actuel → toute évolution passe par un changement de test, donc une décision produit.)
- **Q8** — Périmètre : j'ai inclus **`public/contacts`, `public/lieux`, `public/docs`**
  (non cités par le lock, non cités dans la liste v1 de ma consigne) car le glob
  `src/app/api/public/**/route.ts` les révèle. **Validez-vous cette extension**, ou
  faut-il rester strictement sur `v1/**` + lib ?
