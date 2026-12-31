# Vérifications ciblées COORD1 (lecture seule) — branchement erreurs d'auth + statut des 2 tests QA

Date : 2026-12-30 · Branche : `phase-2-conception-design` · Mode : **lecture seule absolue** (aucun fichier modifié hormis ce rapport).

---

## FAITS (contexte)

1. **Correction de prémisse (Vérif 1)** : `assainirMessageErreur` n'est **pas** dans `src/lib/communaute-auth.ts`. Il est défini dans **`src/lib/erreurs.ts:113-128`** et exporté. `src/lib/communaute-auth.ts` (62 lignes) ne contient **aucun** enregistrement d'erreur (uniquement gestion de cookie/session communauté, lignes 12-62). La question Q3 de l'audit (`docs/coord-audit-communaute-auth.md:222`) formulait d'ailleurs le branchement sur **`enregistrerErreur`**, pas sur `assainirMessageErreur` directement.
2. Appels de `assainirMessageErreur` : **2 appels internes au même fichier**, **0 appel externe** :
   - `src/lib/erreurs.ts:140` (dans `serialiserErreur`),
   - `src/lib/erreurs.ts:187` (dans `enregistrerErreur`, à l'écriture en base),
   - aucun autre fichier `src/**` (grep complet sur tout le dépôt → seuls des docs/ le mentionnent).
3. La table d'erreur côté client **existe déjà** : `erreursApplication` → `src/db/schema-metier.ts:644-656` (table `erreurs_application`, migration `drizzle/0013_ajoute_suivi_erreurs.sql`).
4. La table d'audit **n'est ni dans `schema.ts` ni dans `schema-metier.ts`** : elle est dans un **3ᵉ fichier `src/db/schema-audit.ts:10-30`** (`auditLog` → table `audit_log`, migration `drizzle/0031_ajoute_audit_log_et_versions.sql`), et elle **importe `utilisateurs` depuis `./schema-metier`** (`schema-audit.ts:2`) → côté **client/métier**, pas côté registre `schema.ts`.
5. Les deux déploiements (registre central + conteneur client) appliquent **le même dossier `drizzle/`** : `drizzle.config.ts:4-9` liste les 4 schémas ; `infra/docker-compose.registre.yml:79-95` (service `migrate`, `npm run db:migrate`) et `docker-compose.yml:17` (service `migrate`) exécutent `drizzle-kit migrate`. **Conséquence : `erreurs_application` ET `audit_log` existent dans les deux bases.**
6. `consignerAudit` (`src/lib/audit.ts:24-49`) est déjà appelée **hors** `ecriture-auditee.ts` : `src/app/api/store/commandes/[id]/rembourser/route.ts:5,115` l'appelle directement avec `tx` → preuve d'usage direct dans une route.
7. **Aucune** route `src/app/api/communaute/**` n'appelle `enregistrerErreur`, `consignerAudit` ou `ecriture-auditee` (grep : 0 match dans `communaute/`).

---

## VÉRIFICATION 1 — faisabilité du branchement des erreurs d'auth

### 1.1 Ce que fait `assainirMessageErreur`

`src/lib/erreurs.ts:108-128` :

- `masquerSecrets(message)` (ligne 114, `erreurs.ts:100-106`) — remplace les motifs de secrets (`MOTIFS_SECRETS`),
- retire les détails internes via `MOTIFS_DETAILS_INTERNES` (lignes 115-119) — pile, SQL, base, chemins, variables d'env,
- si plus rien de « non-technique » ne subsiste → **message générique FR** `MESSAGE_ERREUR_GENRIQUE` (ligne 125),
- sinon troncature à `LONGUEUR_MAX_MESSAGE` (ligne 127).
- **Ne lève jamais** (commentaire ligne 112).

Où le brancher (endroits naturels, côté communauté) :

- `src/app/api/communaute/auth/connexion/route.ts:43-49` — échec identifiants (après `enregistrerEchec(cle)` ligne 44),
- `src/app/api/communaute/auth/inscription/route.ts:40-48` — `catch` qui **re-`throw`** (ligne 47) aujourd'hui sans aucune trace → c'est le trou C6,
- (optionnel) les 401/403 de `verifierSessionCommunaute`/`verifierModerateur` (`communaute-auth.ts:43-61`) : refus normaux, pas des erreurs — **ne pas** les journaliser (bruit).

### 1.2 Question clé : la lib d'audit est-elle utilisable depuis les routes communauté ?

**OUI, techniquement — mais la table est en `schema-audit.ts`, pas dans `schema.ts` (registre) ni dans `schema-metier.ts` (client).** C'est un 3ᵉ fichier, mais :

- `drizzle.config.ts:8` l'inclut → table créée par les migrations **des deux bases** (`drizzle/0031_...sql`),
- `schema-audit.ts:2` dépend de `schema-metier.ts` (`utilisateurs`) → c'est une table **métier/client** au sens de l'architecture,
- `src/lib/audit.ts:3` importe `auditLog` depuis `@/db/schema-audit`, `audit.ts:4` importe `obtenirSession`/`obtenirJetonApiPublique` depuis `@/lib/autorisation` — aucune dépendance registre,
- preuve d'usage direct : `rembourser/route.ts:5,115` (route `store`, même runtime que `communaute/`).

**Mais** le schéma `audit_log` est **sémantiquement inadapté** aux erreurs d'auth (`schema-audit.ts:18-20` / migration `0031`) :

- `action` : enum `audit_action` **strictement** `creation|modification|suppression` (NOT NULL) — il n'existe pas de valeur « echec_connexion » ;
- `entite_id` : `uuid NOT NULL` — un échec de connexion n'a **aucune entité** ;
- `table_metier` : `text NOT NULL` — idem ;
- `avant`/`apres` : jsonb, mais `audit.ts:44-45` n'y mettrait pas le message d'erreur sans changer la signature.

→ Brancher `consignerAudit` sur une erreur d'auth exigerait soit des valeurs sentinelles (mensongère : fausse entité, fausse action), soit une **migration additive** (nouveau membre d'enum + colonnes `message`/nullable `entite_id` — l'enum ALTER + UPDATE sont additives, mais l'enum est verrouillé par `audit.ts:6 type ActionAudit`).

### 1.3 Pattern d'enregistrement d'erreur déjà présent côté client

**OUI, complet et mature :**

- table : `erreursApplication` = `src/db/schema-metier.ts:644-656` (enum `type_erreur` ligne 642, `utilisateurId` **nullable** ligne 654 → OK pour un visiteur non connecté),
- helper : `enregistrerErreur` (`src/lib/erreurs.ts:169-204`) — **applique déjà `assainirMessageErreur` à l'écriture (ligne 187)**, pile nulle en production (ligne 181), et **attrape toute exception d'insertion** (lignes 195-203) → **ne peut jamais provoquer de 500** (dégradation silencieuse conforme D13),
- capture serveur automatique : `src/instrumentation.ts:4,40` (`onRequestError` → `enregistrerErreurServeur`),
- route d'écriture : `src/app/api/erreurs/route.ts:42,52` (POST, droit `ecriture`) ; lecture : `GET /api/erreurs/route.ts:14` + page `/erreurs/page.tsx`,
- purge : `src/scripts/purger-donnees-temporaires.ts:172-180` (rétention `RETENTION_LOGS_HEURES`),
- RBAC : `autorisation.ts:154-161` (écriture ouverte, lecture éditoriale), middleware `rbac-middleware.ts:28`.
- **0 appel** dans `src/app/api/communaute/**` et `src/lib/communaute-*` → le trou C6 est réel.

### 1.4 VERDICT Vérif 1 : **(a) faisable immédiatement avec la table existante**

- **Table : `erreurs_application`** (`src/db/schema-metier.ts:644`), déjà migrée des deux côtés (`drizzle/0013_...sql`), déjà exposée/lue/purgée.
- **Branchement recommandé** : `await enregistrerErreur({ type: "serveur", message: ..., route: request.nextUrl.pathname, methode: "POST", utilisateurId: null })` dans `connexion/route.ts` (échec 401) et `inscription/route.ts` (catch avant re-throw) — `assainirMessageErreur` est **appliqué automatiquement** par le helper (ligne 187), pas besoin de l'appeler soi-même.
- **Aucune migration nécessaire.** Réserve PII : `MOTIFS_SECRETS` ne masque **pas** les emails bruts (constat `docs/coord-audit-communaute-auth.md:130`) → **ne passer que des messages contrôlés** (pas `String(erreur)` brut pour les erreurs portant un email).
- Si COORD1 tient **absolument** à `audit_log` → verdict partiel **(b)** : migration additive `drizzle/00XX` = `ALTER TYPE audit_action ADD VALUE 'echec_auth'` (ou colonne dédiée) + `entite_id` rendu nullable **impossible sans régénérer le schéma** (colonne NOT NULL) → dans ce cas : soit `entite_id = uuid de la session tentée/non trouvée`, soit nouvelle colonne `message text`. **Déconseillé** : surcharge un journal append-only d'écritures métier.
- Alternative rejetée : log fichier — le projet n'a pas de journal fichier structuré (seul `console.error` avec `masquerSecrets`, `erreurs.ts:230-233`), ni lisible depuis l'UI.

---

## VÉRIFICATION 2 — état réel des 2 tests bloquants

### 2.1 Statut git (`git status --porcelain -- "src/app/api/store/commandes/"`, `-uall`)

```
?? src/app/api/store/commandes/[id]/paiement/route.test.ts
```

- **`paiement/route.test.ts` : encore NON SUIVI (`??`)** — ni commité, ni supprimé.
- **`rembourser/route.test.ts` : SUIVI** (`git ls-files` le listé, aucun `??`/` M`) — le rapport QA baseline était donc antérieur au commit.

### 2.2 Historique

- `git log -- paiement/route.test.ts` → **VIDE** (0 commit).
- `git log -- rembourser/route.test.ts` → **1 commit** : `0237878 fix(store): remboursement reel Stripe + desactivation abonnement + RBAC (T-045)` — **EpitronX, 2026-12-30**.
- **`faa72db` (T-049) n'a PAS touché ces 2 fichiers** : `git show --stat` → uniquement `commandes/[id]/route.ts` + `commandes/[id]/route.test.ts` (message : « QA … 11/11 tests »).
- **`49c5351` (T-050)** : uniquement `src/lib/universign.ts` + `universign.test.ts` (« 16/16 tests »).
- `git log -- paiement/route.ts` → dernier commit `1113afa` ; `-- rembourser/route.ts` → `0237878`.

### 2.3 Le mock est-il corrigé ?

- **`paiement/route.test.ts` : OUI** (fichier lu) :
  ```ts
  // src/app/api/store/commandes/[id]/paiement/route.test.ts:18-28
  const mocks = vi.hoisted(() => ({
    verifierDroit: vi.fn(),
    obtenirSession: vi.fn(),
    select: vi.fn(),
    update: vi.fn(),
  }));

  vi.mock("@/lib/autorisation", () => ({
    verifierDroit: mocks.verifierDroit,
    obtenirSession: mocks.obtenirSession, // <-- l'export qui manquait
  }));
  ```
  - commentaire lignes 11-17 explicitant la cause exacte du baseline (« un mock partiel ne declarant que verifierDroit fait echouer … `No obtenirSession export is defined on the mock` »). 10 tests `it(...)` (lignes 127-270), mock `@/db` présent (lignes 29-34) ; la route n'utilise que `verifierDroit` (route.ts:15) + `obtenirSession` (route.ts:22) → mocks complets.
- **`rembourser/route.test.ts` : pas de `vi.mock("@/lib/autorisation")` du tout** (grep = 0) → l'erreur du baseline est **structurellement impossible**. Il mocke `@/lib/auth` (lignes 29-31), `@/db` (32-39), `@/lib/stripe` (40-43), `@/lib/audit` (44-46), **laisse le RBAC réel** (commentaire lignes 12-17), stub `SESSION_SECRET` (ligne 9) et fournit un cookie de session fictif (`creerRequest`, lignes 83-88).

### 2.4 Routes correspondantes : aucune modification non committée

`git status --porcelain -uall` sur `src/app/api/store/commandes/` → **seul** le `??` du test paiement. `paiement/route.ts` et `rembourser/route.ts` sont **propres** (working copy = HEAD).

### 2.5 VERDICT QA : **QA débloquée** (sur ce point précis)

- Cause unique du baseline (`No "obtenirSession" export …`) **absente des deux fichiers** : mock corrigé côté `paiement` (obtenirSession déclaré), mock inexistant/évit côté `rembourser` (auth réelle + cookie fourni).
- **Sans exécution de test** (interdiction respectée) : déduction = plus aucun chemin vers cette erreur.
- **RISQUE RÉSIDUEL bloquant potentiel** : `paiement/route.test.ts` est **toujours non suivi** → absent d'un clone/CI (`npm test` ne le verrait pas ailleurs) et **perdable** (nettoyage git, autre agent). Correctif à faire par un agent dédié (COPIE = 1 fichier) : **`git add` + commit** (COORD1 uniquement, règle R8 sur branche).

---

## PREUVES (citations principales)

| Fait                              | Citation                                                                                                                                                                                                                          |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Définition assainir               | `src/lib/erreurs.ts:113` `export function assainirMessageErreur(message: string): string {`                                                                                                                                       |
| Appels (2, même fichier)          | `src/lib/erreurs.ts:140` `const error = assainirMessageErreur(brut);` · `:187` `message: assainirMessageErreur(parametres.message),`                                                                                              |
| 0 appel externe                   | grep `assainirMessageErreur` sur tout le repo → `src/lib/erreurs.ts` (3) + `docs/*` uniquement                                                                                                                                    |
| Table erreurs côté client         | `src/db/schema-metier.ts:644` `export const erreursApplication = pgTable("erreurs_application", {`                                                                                                                                |
| Migration erreurs                 | `drizzle/0013_ajoute_suivi_erreurs.sql` `CREATE TABLE "erreurs_application" (…)`                                                                                                                                                  |
| Table audit **3ᵉ fichier**        | `src/db/schema-audit.ts:10-30` `export const auditLog = pgTable("audit_log", { … "entite_id" uuid NOT NULL … })` + `:2` `import { utilisateurs } from "./schema-metier";`                                                         |
| Schémas drizzle                   | `drizzle.config.ts:4-9` `schema: [schema.ts, schema-metier.ts, schema-webhooks.ts, schema-audit.ts]`                                                                                                                              |
| Registre migre le même drizzle    | `infra/docker-compose.registre.yml:79-95` `migrate: … command: npm run db:migrate`                                                                                                                                                |
| Audit direct dans une route       | `src/app/api/store/commandes/[id]/rembourser/route.ts:5,115` `import { consignerAudit } … await consignerAudit(tx, request, {`                                                                                                    |
| Pas d'audit/erreur en communauté  | grep `consignerAudit\|enregistrerErreur\|ecriture-auditee` dans `src/app/api/communaute/**` → 0                                                                                                                                   |
| Jamais d'explosion                | `src/lib/erreurs.ts:195-203` `catch (erreurInsertion) { … console.error(…) }`                                                                                                                                                     |
| Q3 formulée                       | `docs/coord-audit-communaute-auth.md:222` « Brancher `enregistrerErreur` sur les échecs d'auth communauté : GO ? (à noter : `erreursApplication` est une table de `schema-metier.ts` — le registre central la possède-t-il ? …) » |
| Git paiement non suivi            | `?? src/app/api/store/commandes/[id]/paiement/route.test.ts`                                                                                                                                                                      |
| Git rembourser suivi              | `git ls-files` → listé ; log = `0237878 … (T-045)` EpitronX 2026-12-30                                                                                                                                                            |
| T-049 hors périmètre              | `git show --stat faa72db` → `commandes/[id]/route.ts`, `commandes/[id]/route.test.ts` seulement                                                                                                                                   |
| T-050 hors périmètre              | `git show --stat 49c5351` → `src/lib/universign.ts`, `src/lib/universign.test.ts` seulement                                                                                                                                       |
| Mock paiement corrigé             | `paiement/route.test.ts:25-28` `vi.mock("@/lib/autorisation", () => ({ verifierDroit: mocks.verifierDroit, obtenirSession: mocks.obtenirSession }))`                                                                              |
| Rembourser sans mock autorisation | grep `vi.mock("@/lib/autorisation")` dans `rembourser/route.test.ts` → **0 match** ; mocks `:29-46` (`@/lib/auth`, `@/db`, `@/lib/stripe`, `@/lib/audit`)                                                                         |
| Routes propres                    | `git status --porcelain -uall -- "src/app/api/store/commandes/"` → 1 seule ligne `??`                                                                                                                                             |

---

## AUCUNE ÉCRITURE

- Outils utilisés : `grep`, `glob`, `read`, `shell` (uniquement `git status/log/show/ls-files/branch` **lecture** + `Select-String`/`Get-Content` lecture).
- **Aucun** `git add/commit/checkout/restore/stash` · **aucun** test/lint/build exécuté · **aucun** fichier modifié · **aucun** fichier créé hormis **`docs/coord-verification-2-points.md`** (autorisé).

## RISQUES

1. **`paiement/route.test.ts` non versionné** → perte possible, absent de toute CI/clone. Risque QA réel même si le contenu est aujourd'hui correct.
2. Vérif 2 faite **sans exécution** : « QA débloquée » est une déduction sur les mocks, pas un vert `npm test` observé (rappel historique : 38 échecs préexistants documentés dans `docs/phase1-coord-log.md:407`, autres causes).
3. Vérif 1 : si `type: "serveur"` est utilisé pour un échec d'auth **normal** (401 identifiants invalides), la page `/erreurs` se remplira de bruit → prévoir un `type` dédié (enum `type_erreur` = `serveur|client` seulement → soit `client`, soit migration additive d'un membre, soit message constant identifiable).
4. PII : emails bruts non masqués par `MOTIFS_SECRETS` (réserve audit C6/S10) → messages d'erreur contrôlés uniquement.
5. Dépôt `erreursApplication.utilisateurId → utilisateurs.id` : `NULL` obligatoire côté communauté (contributeur ≠ utilisateur) — la colonne est nullable, OK, mais **ne jamais** passer un id de contributeur (violation FK → attrapée silencieusement, ligne perdue).

## PROCHAINE ACTION (recommandée à COORD1)

1. **Vérif 2** : assigner 1 agent « git/qa » pour commiter `src/app/api/store/commandes/[id]/paiement/route.test.ts` (seul fichier à toucher), puis lancer `npx vitest run` sur les 2 fichiers pour confirmer le vert (moi non autorisé).
2. **Vérif 1** : si GO Q3 → tâche `db-api`/`biz-logic` : brancher `enregistrerErreur` dans `communaute/auth/connexion/route.ts` + `inscription/route.ts` (2 fichiers, messages constants, `utilisateurId: null`), **zéro migration** ; QA `lint → test → tsc → build` (R6).

## QUESTIONS POUR COORD1

1. **Q3 GO ?** Si oui : valider le choix **`enregistrerErreur` / `erreurs_application`** plutôt que `audit_log` (recommandation (a)) — ou exiger `audit_log` (→ (b), migration additive `audit_action` + `entite_id`, à arbitrer).
2. Type d'erreur à employer pour un échec d'auth : `client` (sans migration) ou ajout d'un membre enum `auth` (migration additive) ?
3. Faut-il journaliser **tous** les 401 « identifiants invalides » (volume × brute-force) ou uniquement les 429/erreurs internes ?
4. Qui commit le test `paiement` : COORD1 directement ou agent dédié (R8 : branche `phase-2-conception-design`, jamais `main`) ?
