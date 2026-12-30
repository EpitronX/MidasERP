# Audit P1 lecture seule — Routes `src/app/api/utilisateurs/**` (2026-12-30)

- **Périmètre assigné** : les routes API sous `src/app/api/utilisateurs/**` ; contexte : rôles (`administrateur`, `gestionnaire`, `mc`, `artiste`, `pilotage`, `editeur`), création d'utilisateurs, réinitialisation de mot de passe — enjeux escalation de privilèges, hash, envoi d'e-mail.
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, **aucun lock posé ni libéré**, aucun commit, aucune commande npm, aucune question à l'utilisateur. **Seul fichier créé : `docs/coord-audit-utilisateurs-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current` ; `git status --porcelain -- src/app/api/utilisateurs/` → vide, arbre propre sur le périmètre).
- **Modèle** : `docs/coord-audit-licence-20261230.md` (P1/P2/P3/INFO, `fichier:ligne`, constat + recommandation, chiffres exacts en fin).
- **Non-duplication** : la famille a déjà été auditées plusieurs fois — `coord-coord-20261229-233403-do0t-report.md:94,103` (`route.ts`, 0/2/4/5) et `:287,300` (`[id]`, 0/3/8/5), `coord-coord-20261230-160428-7k2m-report.md:169-175` (Audit 15 `[id]`, 3 P1 / 4 P2 / 6 P3 / 6 Info), `coord-coord-20261230-153132-hdz4-report.md:147-162` (Audit 11 `mentionnables` + pages UI), `coord-coord-20261230-014953-22s8-report.md:126-136,201-202` (filet RBAC/middlewarE), `docs/constats-securite-routes-5/8/16/37`, `docs/etat-courant.md:180-186`, `docs/coord--report.md:719,906,929`. Je **confirme à date** chaque constat avec sa source au lieu de le refaire ; **4 constats sont nouveaux** (A3, A6, C1, A7 — signalés « NOUVEAU »).

---

## Étape 0 — Arbre exact des routes et contrôle des locks

### Arbre (glob `src/app/api/utilisateurs/**` → **3 fichiers, 4 handlers**)

```
src/app/api/utilisateurs/
├── route.ts                 GET L21-31 (11 l.) + POST L33-72 (40 l.)   72 lignes
├── [id]/
│   └── route.ts             PATCH L35-104 (70 l.) + DELETE L106-161 (56 l.)  161 lignes
└── mentionnables/
    └── route.ts             GET L12-24 (13 l.)                          24 lignes
```

- **4 handlers** : `GET/POST /api/utilisateurs`, `PATCH/DELETE /api/utilisateurs/[id]`, `GET /api/utilisateurs/mentionnables`. Aucun `PUT` → 405 natif Next (hors format `{ error }`, cf. A8). **0 `route.test.ts`** dans la famille (glob `src/app/api/utilisateurs/**/*.test.ts` → 0).
- **Aucune autre route de la famille** ; **aucune route de réinitialisation de mot de passe n'existe** : `src/app/api/auth/` ne contient que `login/` et `logout/` (glob) — le « reset » = PATCH administrateur, sans token ni e-mail (T3).
- **État git** : working tree propre sur le périmètre ; `git log -- src/app/api/utilisateurs/` = **3 commits seulement** : `cc4d8c9` (« gestion des comptes utilisateurs »), `52e9745` (« suivi d'erreurs applicatif »), `cefa656` (« chatter + RGPD ») — **aucun commit de correctif** postérieur aux audits 7k2m/do0t → les P1 listés ci-dessous sont ouverts à date (preuve : `node_modules/drizzle-orm/errors.js:10-19` inchangé, `erreurs-postgres.ts:5-11` inchangé).

### Contrôle des locks (population volatile — 3 scans pendant l'audit)

- **Scan initial : 82 fichiers `docs/lock-*.md`** ; scans intermédiaires 85 puis 86 ; **re-scan final : 89 fichiers** (la population **a cru de 82 à 89** pendant l'audit : nouveaux `lock-audit-3ouu-billets-route`, `lock-audit-3ouu-evenements-route`, `lock-audit-efje-rapprochement-bancaire`, `lock-audit-c411-adherents-route`, `lock-audit-c411-artistes-route`, `lock-audit-c411-materiel-route`, entre autres — aucun ne touche `src/app/api/utilisateurs/**`).
- **7 locks actifs** (statut ≠ libéré) au re-scan final : `3ouu-billets-route`, `c411-adherents-route`, `c411-artistes-route`, `c411-materiel-route`, `efje-rapprochement-bancaire`, `t025-migration-doublon-0022` (`drizzle/0022_*.sql`), `t035-modules-client` (`src/lib/modules-client.ts`, lu en contexte si besoin, non modifié). Le lock `t024-limiteur-multi-instance` était actif au scan initial et **a été libéré** pendant l'audit (re-scan final : libéré).
- **Lock signalé `hdz4-utilisateurs-mentionnables`** : `docs/lock-audit-hdz4-utilisateurs-mentionnables.md:6` → **`statut : libéré`** (L7 : « Libéré: 2026-12-30T15:44:01Z ») — périmètre `mentionnables/route.ts` + `route.ts` → **non exclu**.
- **Grep du périmètre (`api/utilisateurs`) dans TOUS les locks** → **2 fichiers** : `lock-audit-hdz4-utilisateurs-mentionnables` (**libéré**) et `lock-audit-hdz4-chatter-racine` (lecture comparative uniquement, **libéré**, L7). **Aucun des 7 locks actifs ne mentionne `src/app/api/utilisateurs/**`** (les locks `lock-audit-utilisateurs-id-route.md` et `lock-audit-utilisateurs-route.md` cités par `coord-coord-20261230-014900-w4n7-report.md:38` **n'existent plus** au dépôt : nettoyés).
- **Résultat : 0 route exclue, 3/3 routes (4/4 handlers) auditable.** Rapport cible **inexistant** au début et à la fin : `Test-Path docs/coord-audit-utilisateurs-20261230.md` → `False` (scan initial + final) → pas d'arrêt.

---

## Points solides (non retenus comme constat)

- **Auth double barrière** : `proxy.ts:84-99` (session obligatoire pour tout `/api/*` + filet RBAC) **et** `verifierDroit` en tête de chaque handler (`route.ts:22,34`, `[id]/route.ts:39,110`) ; `mentionnables` contrôlé par `obtenirSession` (`:13-16`).
- **`MATRICE.utilisateurs` = `administrateur` seul** (`autorisation.ts:117-121`) → aucun `gestionnaire`/`mc`/`artiste`/`pilotage` ne peut lire, créer, éditer ou supprimer un compte → **aucune escalation de privilèges** (confirmé, do0t `:103` + 7k2m Info).
- **`PREFIXES_RBAC`** : entrée `{ prefix: "/api/utilisateurs", table: "utilisateurs" }` présente (`rbac-middleware.ts:42`) ; exclusion documentée + testée pour `mentionnables` (`rbac-middleware.ts:51-58`, `rbac-middleware.test.ts:41`).
- **Rôle `editeur` exclu de l'assignation** : `utilisateurSchema.role = z.enum([...5 rôles])` sans `editeur` (`validation.ts:279`) + même liste UI (`utilisateur-form.tsx:8`) ; cible `editeur` masquée en 404 sur PATCH/DELETE (`[id]/route.ts:51-53,122-124`) et filtrée sur GET (`route.ts:25-29`, `mentionnables/route.ts:21`).
- **Hash** : `scryptSync` + sel aléatoire 16 octets, comparaison `timingSafeEqual` (`auth.ts:13-27`) ; **jamais de `motDePasseHash` en réponse** (projection `COLONNES_PUBLIQUES` `route.ts:11-19` = `[id]/route.ts:10-18`, `.returning(COLONNES_PUBLIQUES)` `:60,88`) ; mdp ≥ 12 caractères (`validation.ts:282-286`) ; mdp requis à la création (`route.ts:42-47`).
- **Gardes métier** : auto-suppression refusée 409 (`[id]/route.ts:126-132`), dernier administrateur actif protégé en démotion (`:60-72`) **et** en suppression (`:134-149`), unicité e-mail en 409 **en théorie** (mais voir A1/B3), 401/403/404/409/201/204 en JSON `{ error }`.
- **Aucun `console.*`, aucun secret, aucun hash journalisé** dans la famille ; requêtes Drizzle paramétrées (aucune injection) ; `artisteId` validé `uuid` à l'entrée (`validation.ts:287`).

---

## Grille d'analyse — Route A : `GET/POST /api/utilisateurs`

`src/app/api/utilisateurs/route.ts` (72 lignes) · appelée par `src/app/utilisateurs/nouveau/page.tsx:21` (création) et la liste de l'écran.

### 1. Auth / RBAC

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A9 | INFO | `route.ts:22,34` + `proxy.ts:84-99` + `rbac-middleware.ts:42` | **Double barrière conforme** : session exigée par le proxy, filet `utilisateurs:lecture/ecriture` central, `verifierDroit` en tête du handler, MATRICE admin seul — 3 couches indépendantes pour 2 handlers. | — |

### 2. Privilèges / hash / reset

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| **A1** | **P1** | `route.ts:63-71` (`catch` → `estViolationUniciteEmail`) vs `erreurs-postgres.ts:5-11` vs `node_modules/drizzle-orm/errors.js:10-19` (v0.45.4) | **409 « e-mail déjà utilisé » mort : l'insert en doublon sort en 500** (confirmé à date — source 7k2m P1-1, non corrigé : aucun commit postérieur à `cc4d8c9`) : Drizzle enveloppe l'erreur Postgres dans `DrizzleQueryError` (`this.cause = cause`, **jamais `code`**) → `("code" in erreur)` = `false` → `estViolationUniciteEmail` = `false` → `throw erreur` → 500 HTML hors convention `{ error }`. Le test `erreurs-postgres.test.ts:7-20` ne passe que des objets `{code}` plats → la branche morte est invisible en CI. | Déballer `.cause` dans `erreurs-postgres.ts` (ou matcher `erreur.cause?.code`) **et** ajouter un test avec `DrizzleQueryError` simulé ; l'arbre de correctif transverse « DrizzleQueryError » signalé par 7k2m :211. |
| **A2** | **P2** | `route.ts:49-72` (aucun import `ecriture-auditee`/`consignerAudit`) vs 26 routes sœurs (`lieux/route.ts:5`, `contacts/route.ts:8`…) | **Création de compte non journalisée** (confirmé — source do0t `:103` P2) : ni `creerAvecAudit`, ni `consignerAudit` → un compte créé (rôle, e-mail, mdp) ne laisse aucune trace exploitable. ⚠️ Recommandation do0t à respecter : brancher `creerAvecAudit` **avec projection `COLONNES_PUBLIQUES`**, sinon `audit_log.apres` copierait `motDePasseHash`. | Transaction + `creerAvecAudit` projeté (jamais le hash dans l'audit). |

### 3. Validation (zod / corps / e-mail / GET)

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A3 | **P3 (NOUVEAU)** | `route.ts:26-30` (aucun `limit`/`orderBy`/pagination) | **GET non borné sur une table PII** : `select(COLONNES_PUBLIQUES).from(utilisateurs)` renvoie la totalité des comptes (e-mails compris) sans limite ni cache (`Cache-Control` absent) — aujourd'hui 0 test de charge, mais le coût croît avec la table et la réponse peut être mise en cache par un intermédiaire. | `limit(...)` borné + tri déterministe + `Cache-Control: no-store` sur la liste PII. |
| A4 | P3 | `route.ts:37,54` + `validation.ts:278` (`z.string().trim().email()`) vs `schema-metier.ts:51` (`unique()` sur `text`) vs `login/route.ts:57` (`eq(email, email)`) | **E-mail non normalisé en casse** (confirmé — 7k2m P3, do0t) : `Admin@asso.fr` et `admin@asso.fr` passent toutes les deux le zod, la contrainte `unique()` est sensible à la casse → **comptes jumeaux possibles**, et le login est exactement case-sensitive (cohérent entre eux, mais source de comptes dupliqués et d'oubli de mot de passe). | Normaliser en entrée (`.toLowerCase()` après `trim`, motif déjà présent `validation.ts:458,511`) ou index `lower(email)`. |
| A5 | P3 | `route.ts:37` (`await request.json()` nu) vs `login/route.ts:32-37` | **`request.json()` sans garde** (confirmé — 7k2m P3) : corps non JSON → `SyntaxError` → 500 hors convention `{ error }`, alors que la route de login gagne déjà le cas. | try/catch → 400 `{ error: "Corps JSON invalide" }` (motif `login/route.ts:33-37`). |
| A6 | **P3 (NOUVEAU)** | imports `route.ts:1-8` ; grep `estLimite\|enregistrerEchec` sur `src/app/api/utilisateurs/**` → **0** | **POST création sans limitation de débit** : contrairement à `auth/login/route.ts:10,47-52`, aucun appel au limiteur — risque limité (admin seul) mais un compte compromis peut créer des comptes en boucle (remplissage de table, spam de PII). | `estLimite` clé `userId` sur `POST` (après libération de `t024` si `src/lib/limiteur.ts` reste verrouillé). |

### 4. Exposition

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A7 | **INFO (NOUVEAU)** | `route.ts` (0 import mailer/Brevo) ; grep `brevo\|envoyerEmail\|sendinblue` sur le périmètre → 0 | **Aucun e-mail envoyé à la création** : pas d'invitation, pas de mot de passe provisoire envoyé, donc **aucun oracle d'e-mail côté créateur** et aucun envoi sortant à dégrader (conforme au principe « dégradation silencieuse ») — mais le mot de passe circule hors bande (copié par l'admin), sans rotation forcée. | Documenter le choix (pas d'invitation) ou ajouter un e-mail d'invitation avec jeton à durée limitée (T3). |
| A8 | INFO | `route.ts` (seuls `GET`/`POST` exportés) | Méthodes non gérées → **405 natif Next** (page générique, hors `{ error }`) ; réponses 201/400/409 en JSON conforme. | Accepté (constat T8 du modèle cles-api). |
| — | N/A | — | Aucun hash/PII superflu : `motDePasseHash` absent de la projection (`route.ts:11-19`) ; `email` exposé **uniquement à l'administrateur** (MATRICE) ; aucune stack/URL/variable en réponse. | — |

---

## Grille d'analyse — Route B : `PATCH/DELETE /api/utilisateurs/[id]`

`src/app/api/utilisateurs/[id]/route.ts` (161 lignes) · appelée par `utilisateur-form.tsx:40` (PATCH) et `bouton-suppression` (DELETE).

### 1. Auth / RBAC

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B13 | INFO | `[id]/route.ts:39,110` + `rbac-middleware.ts:42` + `proxy.ts:96-99` | **RBAC triple et verbe correct** : `ecriture` sur PATCH, `suppression` sur DELETE, admin seul (MATRICE), filet central sur le préfixe — **aucun IDOR possible pour un rôle non-admin** (l'admin a légitimement tous les droits sur la table) ; `editeur` (cible ou appelant) en 404/403 respectivement. | — |
| B14 | INFO | `validation.ts:276-288` + `utilisateur-form.tsx:43-50` | **Pas de mass assignment partiel** : `nom`, `email`, `role` **obligatoires** dans le PATCH (zod strip → champs inconnus ignorés), enum fermée de 5 rôles (sans `editeur`), `artisteId` en `uuid` — un appelant ne peut ni forcer `role: "editeur"`, ni injecter `motDePasseHash`. | — |

### 2. Privilèges / hash / reset

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| **B1** | **P1** | `[id]/route.ts:151-154` (`.delete().returning()` **hors** `try`) vs `schema-metier.ts` : **15+ FK** `references(() => utilisateurs.id)` (`:58,86,116,136,217,376,398,529,619,626,650,672,828,841,866,896,967`) | **Suppression d'un compte « qui a vécu » → 500 au lieu de 409** (confirmé à date — source 7k2m P1-2, non corrigé) : toute FK `ON DELETE no action` déclenchée sort du handler sans `catch` → `DrizzleQueryError` → 500 HTML hors convention, alors que `supprimerParId`/`api.ts:31-37` impose 409 `{ error }` pour `conflit_fk`. | Envelopper dans `try/catch` + `estViolationContrainteFk` → 409 (motif `api.ts:31-37`), ou migrer vers `supprimerParId` (voir B2 pour l'audit). |
| **B2** | **P1** | `[id]/route.ts:74-88` (UPDATE) et `:151-154` (DELETE) ; grep `ecriture-auditee` → 0 import ; 26 routes sœurs utilisent `creerAvecAudit/modifierAvecAudit/supprimerAvecAudit` | **Aucune trace d'audit sur les écritures sensibles** : promotion/demotion de rôle, changement de mot de passe, désactivation, suppression de compte — exactement les actions d'escalade — ne passent ni par `consignerAudit` ni par `modifierAvecAudit` (confirmé — 7k2m P1-3 ; do0t `:300` le classait P2). La table `utilisateurs` n'a pas non plus de colonne `version` (pas de verrou optimiste, B12). | Passer par `ecriture-auditee.ts` avec **projection `COLONNES_PUBLIQUES`** (jamais `motDePasseHash` dans `audit_log.apres`, alerte do0t `:103`). |
| **B3** | **P1** | `[id]/route.ts:95-103` (même `catch` mort que A1) | **409 unicité e-mail mort aussi en PATCH** (confirmé — même racine que A1, 7k2m P1-1 `:96-102`) : changement d'e-mail vers un e-mail déjà pris → **500** au lieu de 409, message d'erreur Drizzle potentiellement journalisé. | Correctif unique transverse sur `erreurs-postgres.ts` (A1) couvre les deux routes + `communaute/auth/inscription`. |
| **B4** | **P2** | `auth.ts:3,35-68` (jeton HMAC auto-portant, `expiresAt = +12 h`, **aucune relecture DB**) ; appelé par `proxy.ts:82` et `obtenirSession` (`autorisation.ts:281-284`) | **Aucune révocation après changement de mot de passe / rôle / désactivation** (confirmé — do0t `:300` P2) : un compte **désactivé** ou un **ex-administrateur déchu** continue d'être accepté jusqu'à 12 h (le JWT porte son ancien `role`), et un changement de mdp imposé à un compte compromis **ne déconnecte pas l'attaquant** qui détient toujours le cookie valide. | Version de session (jti/`sessions` table, ou `dateRevocation` relu depuis la DB dans `verifierJetonSession`) ou durée réduite + invalidation au login. |
| B5 | P2 | `[id]/route.ts:42-49` et `:113-121` (`eq(utilisateurs.id, id)` sans contrôle UUID) | **`id` de chemin non validé UUID** (confirmé — 7k2m P2) : `PATCH /api/utilisateurs/pas-un-uuid` → erreur Postgres `22P02` → 500 au lieu de 400 (DrizzleQueryError, même chemin que A1). | `z.string().uuid()` sur le paramètre → 400 avant toute requête. |
| B6 | P2 | `[id]/route.ts:82-87` (`artisteId: … \|\| null`) et `route.ts:57` (insert) ; FK `schema-metier.ts:58` | **Violation FK `artiste_id` non gérée → 500** (confirmé — 7k2m P2) : un `artisteId` UUID-valide mais inexistant (ou désactivé) casse l'UPDATE/INSERT, `catch` de unicité ne traite que 23505 → rethrow. | `catch` → 409/400 si 23503 (motif `estViolationContrainteFk` déjà exporté, `api.ts:7`). |

### 3. Validation / défauts destructeurs

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B7 | P3 | `[id]/route.ts:81` (`actif: validation.donnees.actif ?? true`) vs `validation.ts:280` (`.optional()`) | **PATCH partiel réactive silencieusement un compte désactivé** (confirmé — do0t `:300`, 7k2m P3) : un appel API qui omet `actif` remet `actif = true`. L'UI actuelle l'envoie toujours (`utilisateur-form.tsx:47`) donc le bug est latent, mais tout client API/curl le déclenche. | `actif` « omis = inchangé » (spread conditionnel, comme `motDePasse` `:83-85`). |
| B8 | P3 | `[id]/route.ts:82` (`artisteId \|\| null`) | **Dissociation silencieuse de l'artiste** si le champ est omis (confirmé — do0t/7k2m) : même motif que B7, perte de la liaison `utilisateur ↔ artistes` invisible. | Spread conditionnel « omis = inchangé ». |
| B9 | P3 | `[id]/route.ts:60-72` et `:134-149` (comptage **puis** écriture, hors transaction) | **TOCTOU sur la garde « dernier administrateur actif »** (confirmé — do0t/7k2m) : deux PATCH/DELETE concurrents passent le contrôle puis retirent les deux admins → instance sans administrateur (verrouillage de l'écran Utilisateurs). | Transaction + `SELECT … FOR UPDATE` ou contrainte d'au moins 1 admin (trigger/check) en migration additive. |
| B10 | P3 | `[id]/route.ts:55` | **`request.json()` sans garde** (idem A5) : corps non JSON → 500. | 400 `{ error }` (motif login). |
| B11 | P3 | `[id]/route.ts:154` (`.returning()` sans projection) | **Ligne entière retournée sur DELETE** : réponse `204` vide donc **aucune fuite actuelle**, mais la ligne (hash comprise) transite en mémoire de réponse — si le code évolue vers un 200, la fuite serait immédiate. | `.returning(COLONNES_PUBLIQUES)` (cohérent avec `:88`). |
| B12 | P3 | `schema-metier.ts:48-60` (table sans colonne `version`) + `[id]/route.ts:74-88` | **Pas de verrou optimiste sur rôle/mot de passe** (confirmé — 7k2m P2/`do0t`) : deux admins éditant le même compte se écrasent sans conflit 409 (le motif `reponseConflitVersion` existe et est utilisé par 14 routes sœurs). | Colonne `version` additive + `modifierAvecAudit` (couple avec B2). |

### 4. Exposition / tests

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B15 | INFO | `route.ts:11-18` / `[id]/route.ts:10-18` + `.returning(COLONNES_PUBLIQUES)` (`:60,88`) | **Aucune fuite de hash/PII au-delà du nécessaire** : réponses limitées à `id, nom, email, role, actif, artisteId, createdAt` (e-mail visible **admin seul**), 404/409/400 en JSON statique, 500 = page Next sans stack. | — |

---

## Grille d'analyse — Route C : `GET /api/utilisateurs/mentionnables`

`src/app/api/utilisateurs/mentionnables/route.ts` (24 lignes) · appelée par `chatter.tsx:56` (autocomplétion `@mention`).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| C1 | **P3 (NOUVEAU)** | `mentionnables/route.ts:18-23` ; grep `estLimite` → 0 ; aucun `Cache-Control` | **Énumération illimitée sans limiteur ni `no-store`** : tout rôle authentifié (même `artiste`) peut appeler en boucle et recevoir `id + nom` de **tous** les comptes actifs (hors `editeur`) — exposure voulue et minimale (commentaire `:7-11`), mais **sans garde de débit ni de cache** : la liste peut atterrir dans un cache intermédiaire et alimenter un répertoire de comptes. | `Cache-Control: no-store` + éventuellement `estLimite` clé IP (motif `brevo/reserver-envoi`). |
| C2 | INFO | `mentionnables/route.ts:13-16,19-21` + `rbac-middleware.ts:51-58` + `rbac-middleware.test.ts:41` | **Écart RBAC délibéré, documenté et testé à triple niveau** : session obligatoire, exclusion `CHEMINS_EXCLUS` commentée, test qui fige l'exclusion, projection `id+nom` uniquement (ni e-mail, ni rôle, ni hash), `editeur` filtré — conforme à l'audit hdz4 (rapport `:126`) et `etat-courant.md:180-186`. | — |
| C3 | INFO | glob `src/app/api/utilisateurs/**/*.test.ts` → 0 ; seul touchpoint `rbac-middleware.test.ts:41` | **Aucun test du handler lui-même** (contrat 401 sans session, filtre `editeur`, projection) — cf. T1. | Voir T1. |

---

## Transverse

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| **T1** | **P2** | glob `src/app/api/utilisateurs/**/*.test.ts` → **0** ; seul `rbac-middleware.test.ts:41` mentionne la famille ; `erreurs-postgres.test.ts:7-20` ne teste que des objets `{code}` | **0 test de route sur les 4 handlers** (confirmé — do0t/7k2m classaient « 0 test » en P2) : ni le 409 mort (A1/B3), ni les gardes dernier-admin/auto-suppression (B9), ni la non-exposition du hash (B15) ne sont couverts — le fix à venir passerait invisible en CI. | Tests unitaires avec `db` mocké (motif des routes sœurs) : 400/401/403/404/409/201/204 + non-régession `COLONNES_PUBLIQUES`. |
| T2 | P3 | `rbac-middleware.ts:77-90` (`droitPourMethode` : GET/POST/PATCH/PUT/DELETE, **ni HEAD ni OPTIONS**) vs `proxy.ts:96-99` | **Le filet central ignore `HEAD`** : `HEAD /api/utilisateurs` n'est pas mappé → passe muet pour un rôle non-lecteur (la route Next déléguant à GET reste la vraie barrière, qui répond 403) — **déjà signalé** par `coord-coord-20261230-014953-22s8-report.md:134-136`, non redoublé, toujours ouvert à date. | Mapper `HEAD` → `lecture` + test `HEAD /api/utilisateurs` avec `mc` → 403. |
| T3 | INFO | glob `src/app/api/auth/**` → `login/`, `logout/` seulement ; grep `reinitialis\|mot-de-passe-oublie\|reset` sur `src/app/api/**` → 0 route | **Aucun flux « mot de passe oublié »** : réinitialisation = l'admin saisit un nouveau mdp dans le PATCH (hashé scrypt, jamais en clair en base) ; **pas de token aléatoire/expiré/unique à évaluer** (le mécanisme demandé par la grille n'existe pas) → ni oracle d'e-mail de réinitialisation, ni compte à rebours de token, mais **pas d'autorétablissement** et l'admin connaît transitoirement le mdp (pas de rotation forcée après saisie). | Si le flux est requis : jeton `randomBytes` stocké hashé + `expires_at` + usage unique (table additive) ; sinon documenter le choix produit. |
| T4 | INFO | `coord-coord-20261230-153132-hdz4-report.md:150-151` (P1) vs périmètre (API uniquement) | **P1 hors périmètre déjà signalé et non redoublé** : les pages Server Components `/utilisateurs` et `/utilisateurs/[id]` n'appliquent aucune garde de rôle → tout rôle authentifié reçoit la liste PII côté rendu (le filet RBAC ne couvre que `/api/*`). Toujours ouvert à date (aucun commit postérieur). | Correctif hdz4 : `redirect` + `estAutorise(role,"utilisateurs","lecture")` en tête des 2 pages (hors ce rapport). |

---

## Interactions demandées

1. **Locks** : aucun lock actif ne couvre le périmètre → **0 route exclue**, audit mené à bien sur 3/3 routes (étape 0). Le lock signalé `hdz4-utilisateurs-mentionnables` est **libéré**. Re-scan final obligatoire avant toute reprise : population volatile **82 → 89 fichiers** pendant l'audit.
2. **Non-duplication** : 27 constats **confirmés à date** avec source citée (do0t, 7k2m, hdz4, 22s8, constats-securite-routes) — les P1 de 7k2m (409 mort, DELETE 500, audit absent) sont **tous toujours ouverts** (preuve : `git log` sans commit de fix, `erreurs-postgres.ts` et `errors.js` inchangés). **4 constats nouveaux** : A3 (GET non borné), A6 (POST sans rate-limit), C1 (mentionnables sans no-store/limiteur), A7 (aucun envoi d'e-mail / pas d'invitation).
3. **Enjeux assignés** : *escalation* → **aucune** (MATRICE admin seul, enum sans `editeur`, gardes dernier-admin/auto-suppression, triple barrière RBAC) ; *hash* → **solide** (scrypt+sel+timingSafeEqual, jamais en réponse, mdp ≥ 12) ; *envoi e-mail* → **inexistant** dans la famille (T3/A7) ; *reset* → **flux absent**, c'est un PATCH admin (T3).
4. **GO demandé** : aucun — audit strictement lecture seule.

---

## Bilan global

| Sév. | Route (grille) | **Total** |
|------|----------------|-----------|
| **P1** | A1, B1, B2, B3 | **4** |
| **P2** | A2, B4, B5, B6, T1 | **5** |
| **P3** | A3, A4, A5, A6, B7, B8, B9, B10, B11, B12, C1, T2 | **12** |
| **INFO** | A7, A8, A9, B13, B14, B15, C2, C3, T3, T4 | **10** |
| **Total** | 31 | **31** |

**Chiffres exacts : 4 P1 / 5 P2 / 12 P3 / 10 INFO = 31 constats** (27 confirmés d'audits antérieurs avec source citée + 4 nouveaux : A3, A6, C1, A7).
Répartition par route : **A** `GET/POST` `1/1/4/3` (9) · **B** `PATCH/DELETE [id]` `3/3/6/3` (15) · **C** `mentionnables` `0/0/1/2` (3) · **Transverse** `0/1/1/2` (4).
Étape 0 : **3 scans** de locks → **82 → 89** fichiers, **7 actifs** au final (0 couvrant le périmètre), **0 route exclue** ; arbre = **3 fichiers / 4 handlers / 257 lignes / 0 test de route** ; **0 fichier `src/` modifié, 0 lock posé/libéré, 0 commit, 0 question utilisateur, 1 fichier créé** (ce rapport).

### Les 4 P1 (aucun GO demandé, audit lecture seule)

1. **A1/B3 — 409 d'unicité e-mail mort** (`route.ts:63-71`, `[id]/route.ts:95-103`) : `DrizzleQueryError` n'expose pas `code` (drizzle 0.45.4, `errors.js:10-19`) → doublon d'e-mail = 500 au lieu de 409, sur POST **et** PATCH (+ inscription communauté). Correctif unique : déballer `.cause` dans `erreurs-postgres.ts` + test.
2. **B1 — DELETE → 500 FK** (`[id]/route.ts:151-154`) : 15+ FK référencent `utilisateurs.id`, le `delete` est hors `try` → tout compte « qui a vécu » est indeletable en 500 non-JSON au lieu du 409 imposé par `api.ts:31-37`.
3. **B2 — aucune audit des écritures sensibles** (`[id]/route.ts:74-88,151-154`) : promotions de rôle, changements de mot de passe, désactivations et suppressions n'ont **aucune trace**, alors que 26 routes sœurs passent par `ecriture-auditee` — à faire avec projection `COLONNES_PUBLIQUES` (jamais le hash dans `audit_log`).

### Interdictions respectées

- Aucun fichier hors `docs/coord-audit-utilisateurs-20261230.md` créé/édité ; aucun fichier `src/` modifié ; **aucun lock posé ni libéré** (les 89 `docs/lock-*.md` n'ont été que lus) ; aucun commit ; aucune commande npm (uniquement `git branch --show-current`, `git status`, `git log -- <chemin>`, lectures/greps/globs/PowerShell en lecture) ; **aucune question posée à l'utilisateur**.
