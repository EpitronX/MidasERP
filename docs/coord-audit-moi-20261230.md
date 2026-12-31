# Audit P1 lecture seule — Routes `src/app/api/moi/**` (accès scopé artiste) (2026-12-30)

- **Périmètre** : routes self-service artiste `src/app/api/moi/**` (3 fichiers `route.ts`, 3 handlers GET), enjeu `utilisateurs.artiste_id`, modèle `docs/coord-audit-parametres-api-20261230.md`.
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question posée à l'utilisateur. **Seul fichier créé : `docs/coord-audit-moi-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).
- **Légende** : **P1** = exploitable sans condition rare · **P2** = faille réelle sous conditions précises · **P3** = robustesse/convention·sécurité défensive · **INFO** = documentation/comportement assumé.

---

## Étape 0 — Arbre exact des routes et contrôle des locks

### Arbre (glob `src/app/api/moi/**/*`, vérifié deux fois, aucun fichier ajouté entre les deux)

```
src/app/api/moi/
├── documents/
│   └── route.ts      GET (L11-52)   — contrats/attestations de l'artiste
├── evenements/
│   └── route.ts      GET (L13-45)   — dates de l'artiste (jointure evenements_artistes)
└── paiements/
    └── route.ts      GET (L9-43)    — paiements de l'artiste
```

**3 fichiers, 3 handlers, tous `GET`** : aucun `POST`/`PUT`/`PATCH`/`DELETE`, aucune sous-route `[id]`, aucun paramètre d'URL ni de corps. Consommateurs UI : **0 appelant** (grep `api/moi` dans `src/**/*.ts(x)` → 0 `fetch` ; les pages `src/app/mes-{evenements,paiements,documents}/page.tsx` refont elles-mêmes les requêtes en Server Component).

### Contrôle des locks — scan LIVE itéré (y compris untracked `??`, les locks apparaissent en cours de session)

- **Scan initial** (53 `docs/lock-*.md`) : grep du périmètre `api/moi|moi/|mes-evenements|mes-paiements|mes-documents|artiste_id` dans **tous** les locks → **0 occurrence**. Périmètre intégralement auditable.
- **Lock apparu en cours de session** : `docs/lock-audit-3ouu-moi-paiements-route.md` (owner `coord-20261230-004111-3ouu`, périmètre `src/app/api/moi/paiements/route.ts` **seulement**) — passé par statut `locké` **puis `libéré`** (« audit 14 livré le 2026-12-30T15:55:00Z … 0 P1 / 1 P2 / 5 P3 », rapport `coord-20261230-004111-3ouu-report.md:927-986`). **Verrou libéré au moment du scan final → route non exclue**, mais son audit antérieur est croisé plus bas (constats concordants, aucun conflit).
- **Scan final** (62 `docs/lock-*.md`, 10 actifs) : `23vr-sentry-config`, `c411-diffusion-calcul`, `c411-expiration-pages`, `c411-modeles-questionnaires`, `c411-modules-capacites`, `e9ad-export-fec-route`, `efje-feature-flags`, `t025-migration-doublon-0022`, `t035-modules-client`, `t036-brevo-quota` — **tous hors `/api/moi`** (cibles : sentry, `src/lib/*`, export-fec, feature-flags, migration 0022, modules-client, brevo-quota). Le seul lock ayant cité `/api/moi` (`lock-audit-3ouu-moi-paiements-route.md`) est **libéré**.
- Zones interdites : `documents` figure dans les exclusions de plusieurs locks — il s'agit de `src/app/api/documents/**` (T-004 **FAIT**, `coord-tasks.md:18`), **pas** de `src/app/api/moi/documents` (jamais cité ni en périmètre ni en exclusion d'un lock ; la question ouverte de k3m9 `coord-20261230-125747-k3m9-report.md:132` — « à confirmer zone interdite ou non » — est tranchée par ce scan : aucun verrou ne le couvre).

**Résultat : 0 route exclue, périmètre intégralement auditable (3/3 fichiers, 3/3 handlers).**

---

## Méthode et contexte d'architecture (indispensable à la lecture des constats)

- **Fichiers lus (intégral)** : les 3 routes ; en contexte : `src/lib/autorisation.ts` (MATRICE L12-275, `obtenirSession` L281-284, `verifierDroit` L286-302), `src/lib/auth.ts` (SESSION_DUREE_MS 12 h L3, `creerJetonSession` L35-44, `verifierJetonSession` L46-69 HMAC-SHA256 `timingSafeEqual` + expiration), `src/proxy.ts` (CHEMINS_PUBLICS L8-63, session exigée L81-91, filet RBAC L96-99), `src/lib/rbac-middleware.ts` (exclusion `/api/moi/*` L13-16, `PREFIXES_RBAC` L17-46 — **aucun préfixe `/api/moi`**), `src/lib/ged-activation.ts` + `src/lib/registre-cache.ts` (repli D13), `src/db/schema-metier.ts` (`utilisateurs` L48-60 dont `actif` L54 et `artisteId` L58, `evenementsArtistes` L194-201, `paiements` L246+, `documents` L595-627), pages consommatrices `src/app/mes-*/page.tsx`, `src/components/barre-navigation.tsx:113-127`, `src/app/utilisateurs/[id]/utilisateur-form.tsx:90-94`.
- **Grille** : 1) scopage `artiste_id` (IDOR), 2) auth/RBAC + écart `verifierDroit`, 3) validation corps zod/dates/erreurs JSON, 4) exposition (fuite, méthodes, écritures).
- **Le fait central** : ces 3 routes sont le **seul accès table-wide-refusé du rôle `artiste`**. Contrairement aux routes classiques, elles n'appellent **jamais** `verifierDroit` — c'est le design documenté, pas un oubli :
  - `MATRICE` n'a **aucune clé `artiste`** sur `evenements` (L22-27), `paiements` (L54-58) ni `documents` (L167-170) → `verifierDroit` renverrait 403 à l'artiste lui-même.
  - `autorisation.ts:162-166` : « L'accès en lecture scopé de l'artiste à ses propres documents passe par GET /api/moi/documents, pas par cette matrice table-wide (même logique que /mes-evenements et /mes-paiements) » ; AGENTS.md L35 et README L130-142 idem.
  - `rbac-middleware.ts:13-16` : `/api/moi/*` **volontairement hors** `PREFIXES_RBAC` (le filet central est table-wide, il ne fait pas d'autorisation par ligne) ; test explicite `rbac-middleware.test.ts:49`.
  - **Défense en profondeur réelle** : `/api/moi` absent de `CHEMINS_PUBLICS` (`proxy.ts:8-63`) → le proxy exige déjà un cookie `session` HMAC valide (401 JSON sinon, `proxy.ts:81-91`) **avant** d'atteindre la route ; la route re-vérifie elle-même session + rôle.
- **Scopage commun aux 3 routes** : **aucun identifiant client nulle part** (pas de `[id]`, pas de query, pas de corps) ; la route relit `utilisateurs.artiste_id` **depuis la base** à partir du `session.userId` signé, puis filtre dessus → l'IDOR par ID modifiable dans l'URL/corps est **structurellement impossible** sur ce périmètre. `artisteId` absent → `[]` (fail-safe, pas de 500).

---

## Route A — `GET /api/moi/evenements`

`src/app/api/moi/evenements/route.ts` (45 lignes, handler GET L13-45)

### Points solides

- 401 sans session (`L14-17`), 403 si `session.role !== "artiste"` (`L18-20`) — fail-closed sur rôle inconnu ; session HMAC 12 h vérifiée `timingSafeEqual` (`auth.ts:46-69`).
- Relecture `artisteId` en base (`L22-26`) puis jointure `evenementsArtistes` filtrée `eq(artisteId, utilisateur.artisteId)` (`L39-41`) : **aucun IDOR**.
- Projection minimale `id, nom, date, statut` (`L33-38`) : ni `lieuId`, ni `responsableId`, ni `archive`, ni colonnes d'autres tables.
- `artisteId` NULL → `[]` (`L28-30`) ; 401/403 en `{ error }` conforme AGENTS.md.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A1 | P3 | `route.ts:32-42` | **GET sans `.limit()` ni pagination** : `select().from(evenementsArtistes).innerJoin(evenements…)` trié par date desc, volume non borné (motif identique au P3 des audits paiements/documents). | `.limit(200)` ou curseur ; aujourd'hui volume plafonné par le carnet de l'artiste. |
| A2 | P3 | `route.ts:22-42` | **Exceptions DB non capturées** : aucun `try/catch` — une coupure Drizzle sort en 500 Next générique, hors format `{ error: string }` imposé par AGENTS.md (pas de fuite de stack en prod, mais contrat d'erreur rompu). | `try/catch` → 500 `{ error }` (patron `api/documents/route.ts:209`). |
| A3 | P3 | `route.ts:18` | **Contrôle de rôle ad hoc non typé** : `session.role !== "artiste"` en dur, hors `MATRICE`/`estAutorise` — écart au principe AGENTS « ne pas coder de vérification de rôle ad hoc », ici **fail-closed et documenté** (voir contexte) mais invisible au compileur : un nouveau rôle légitime serait ignoré silencieusement. | `session.role satisfies Role` ou helper dédié `refuserSiPasArtiste(session)` centralisant l'écart pour les 3 routes. |
| A4 | INFO | `route.ts:14-44` | Scoping, auth, projection et 401/403 conformes ; double couche proxy+route ; aucun champ de tiers ni secret. | — |
| A5 | INFO | `route.ts:11,32-42` | **GET pur** : aucun corps → `validerCorps`/zod/`request.json()`/dates `AAAA-MM-JJ` **non applicables** (point 3 de la grille : N/A, aucun `request.json()` non protégé possible). | — |
| A6 | INFO | `route.ts` vs `src/app/mes-evenements/page.tsx:21-41` ; grep | **Route sans appelant UI** (0 `fetch` dans `src/`) et **table `evenements_artistes` jamais alimentée par le code** (seules lectures : `schema-metier.ts:194`, la page, la route ; aucune écriture hors migration `drizzle/0000_neat_darkstar.sql:159`) → la route renvoie structurellement `[]` en l'état. Constat déjà posé par do0t (`coord-coord-20261229-233403-do0t-report.md:190`). | Décision produit : alimenter `evenements_artistes` (puis la route et la page auront du sens) ou retirer la route. |

**Route A : 0 P1 / 0 P2 / 3 P3 / 3 INFO.**

---

## Route B — `GET /api/moi/documents`

`src/app/api/moi/documents/route.ts` (52 lignes, handler GET L11-52)

### Points solides

- 401 (`L12-15`), 403 rôle ≠ artiste (`L16-18`) **avant** tout accès registre/base.
- Relecture `artisteId` en base (`L23-27`) + **triple filtre de scopage** : `eq(documents.artisteId, utilisateur.artisteId)` **et** `inArray(typeDocument, ["contrat","attestation"])` **et** `isNull(retireLe)` (`L42-48`) → aucun IDOR, aucune facture/relevé bancaire/correspondance d'autrui ni de document retiré.
- `gedActive()` en garde fonctionnelle (`L19-21`) : repli D13 **fail-safe** — `registre-cache.ts` renvoie `false` sans registre/env (`:94,105,120` attrapent tout) → `[]`, jamais d'erreur (conforme AGENTS « dégradation silencieuse »).
- Projection `id, nom, typeDocument, dateDocument, statutSignature` (`L34-40`) : pas de `cheminFichier` (colonne sensible, `schema-metier.ts:611`), pas de `creeParId`, pas d'URL de signature.
- Le `id` renvoyé est safe à exposer : le lien `/api/documents/[id]/fichier` re-vérifie `peutLireArtiste` (`fichier/route.ts:75-89`, égalité `utilisateur.artisteId === document.artisteId`) — pas de relais d'IDOR.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B1 | P3 | `route.ts:8-10` vs `:45` | **Commentaire « contrats et attestations signés » non appliqué par le filtre** : aucun critère `statutSignature = "signe"` (enum `schema-metier.ts:588-593`) — l'artiste reçoit aussi ses documents `brouillon`/`envoye_signature`. Écart déjà signalé et non corrigé : `docs/constats-securite-routes-5-2026-12-28.md:16`. Impact contenu limité (propres documents de l'artiste, `statutSignature` étant de toute façon retourné dans la réponse `L39`). | Ajouter `eq(documents.statutSignature, "signe")` ou corriger le commentaire (choix produit : l'artiste doit-il voir ses contrats en cours de signature ?). |
| B2 | P3 | `route.ts:23-49` | **Exceptions DB non capturées** → 500 hors format `{ error }` (même racine que A2). | `try/catch` → `{ error }`. |
| B3 | P3 | `route.ts:33-49` | **GET sans `.limit()`** sur la liste des documents (motif identique A1 ; la variante liste admin a déjà été notée P3-09 dans `coord-audit-documents-stockage-20261230.md:64`). | `.limit(200)`. |
| B4 | P3 | `route.ts:16` | **Contrôle de rôle ad hoc non typé** (même racine que A3, même recommandation helper unique). | Helper partagé. |
| B5 | INFO | `route.ts:23-48` | Scoping triple + `artisteId` relu en base : **aucun IDOR** ; projection sans chemin fichier ni secret. | — |
| B6 | INFO | `route.ts:19-21` ; `registre-cache.ts` | Repli GED D13 conforme : registre absent/injoignable → `false` → `[]`, 401/403 toujours passés avant, aucun détail fuité. | — |
| B7 | INFO | `route.ts:11` | GET pur : validation zod/`request.json()`/dates **N/A** ; 401/403 `{ error }`. | — |
| B8 | INFO | `route.ts` vs `src/app/mes-documents/page.tsx:25-50` ; grep | **Route sans appelant UI** — la page refait la requête en local (logique dupliquée, cf. T2). | — |

**Route B : 0 P1 / 0 P2 / 4 P3 / 4 INFO.**

---

## Route C — `GET /api/moi/paiements`

`src/app/api/moi/paiements/route.ts` (43 lignes, handler GET L9-43)

> **Antériorité croisée** : audit 3ouu n°14 (`coord-20261230-004111-3ouu-report.md:927-986`, livré, lock libéré) = 0 P1 / 1 P2 / 5 P3 ; do0t (`coord-coord-20261229-233403-do0t-report.md:123,131`) = 0 P1 / 1 P2 / 4 P3 ; r9en (`…r9en-report.md:218,302`) « scoping conforme ». **Constats ci-dessous réobtenus par lecture indépendante** — concordants ; leur P2 (actif/role 12 h) est consolidé en **T1** ci-dessous, leurs P3 « aucun test » et « page sans rôle » en **T3**/**T2**.

### Points solides

- 401 (`L10-13`), 403 rôle ≠ artiste (`L14-16`).
- Relecture `artisteId` en base (`L18-22`) puis `where(eq(paiements.artisteId, utilisateur.artisteId))` (`L39`) : **aucun IDOR**, cas `artisteId` NULL → `[]` (`L24-26`).
- Projection limitée à `id, montantSaisi, montantCalcule, factureRecue, dateVersement, evenementNom` (`L29-36`) : **jamais** `referenceFacture`, `tauxApplique`, `devise` ni colonnes d'autres tables (colonnes non exposées : `schema-metier.ts:246-260`). Le `leftJoin evenements` (`L38`) n'apporte que le nom de l'événement **du propre paiement de l'artiste**.
- Aucun écrit → convention `audit_log` (écritures uniquement, `audit.ts:17-22`) non requise.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| C1 | P3 | `route.ts:18-40` | **Exceptions DB non capturées** → 500 hors format `{ error }` (même racine que A2/B2). | `try/catch` → `{ error }`. |
| C2 | P3 | `route.ts:28-40` | **GET sans `.limit()`** sur l'historique financier (motif identique A1/B3 ; déjà noté P3-4 par 3ouu et do0t). | `.limit(200)`. |
| C3 | P3 | `route.ts:14` | **Contrôle de rôle ad hoc non typé** (même racine que A3/B4, même recommandation). | Helper partagé. |
| C4 | INFO | `route.ts:10-42` | Scoping, auth, projection financière minimale conformes ; 0 champ tiers/secret ; 401/403 `{ error }`. | — |
| C5 | INFO | `route.ts:9` | GET pur : validation zod/`request.json()`/dates **N/A** ; pas d'écriture → `supprimerParId` (204/404/409) et idempotence de comptage **non applicables**. | — |
| C6 | INFO | `route.ts` vs `src/app/mes-paiements/page.tsx:26-47` ; grep | **Route sans appelant UI** — logique dupliquée dans la page (cf. T2). | — |

**Route C : 0 P1 / 0 P2 / 3 P3 / 3 INFO.**

---

## Constats transversaux (toutes routes)

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| T1 | **P2** | `auth.ts:3,35-43,46-69` ; routes `evenements:22-26`, `paiements:18-22`, `documents:23-27` ; `schema-metier.ts:54` | **Rôle et `actif` jamais revalidés en base : un utilisateur désactivé ou reclassé garde l'accès à ses données (dont financières) jusqu'à 12 h.** Le jeton embarque `role` en clair et n'est vérifié que sur signature + `expiresAt` ; les 3 routes **litent déjà la ligne `utilisateurs`** mais ne sélectionnent que `artisteId` — ajouter `actif` + `role` à la projection et refuser (401/403) si `!actif` ou rôle ≠ `artiste` **en base** coûte une colonne de plus sur une requête déjà faite. Atténuants (d'où P2) : accès limité aux **propres** données de l'utilisateur, fenêtre bornée 12 h, désactivation rare, contrôle revu et confirmé identique par do0t (`…do0t-report.md:131`) et 3ouu (`…3ouu-report.md:954`). | Relecture `actif`/`role` dans la requête existante des 3 routes, refus si inactif (sous GO). |
| T2 | P3 | `mes-evenements/page.tsx:21`, `mes-paiements/page.tsx:26`, `mes-documents/page.tsx:25` vs routes `evenements:18`, `paiements:14`, `documents:16` | **Divergence de contrôle page ↔ route** : les 3 pages `/mes-*` ne vérifient que la présence de session (**jamais `role === "artiste"`**) alors que les routes imposent 403 pour tout autre rôle — un compte non-artiste conservant `artiste_id` renseigné (le form n'affiche le champ que pour `role === "artiste"`, `utilisateur-form.tsx:90`, mais l'état persiste si le rôle change ensuite) ouvre les mêmes données via l'URL de page. Amplifié par la **duplication exacte des requêtes** (page ≡ route) : un correctif de scopage appliqué à un seul des deux endroits crée un décalage silencieux. Même racine que le P3-2 de 3ouu sur la page paiements. | La page partage une fonction `src/lib/` unique avec la route (ou appelle la route) **et** applique le même garde-fou `role === "artiste"`. |
| T3 | P3 | grep `moi/` dans `src/**/*.test.ts` → 1 occurrence (`rbac-middleware.test.ts:49`) | **0 test unitaire de la logique des 3 routes** : le cœur anti-IDOR (relecture `artisteId` + filtre) est 100 % inline avec appels DB, non testable au pattern AGENTS (logique pure dans `src/lib/` + stubs d'env). Seul le filet middleware est couvert, pas les handlers. | Extraire `artisteIdDeSession()` / helpers de filtre dans `src/lib/` et tester : 401, 403 rôle, bornage au `artisteId` relû, `[]` sans `artisteId`. |
| T4 | P3 | routes `evenements:44`, `paiements:42`, `documents:51` ; précédents `documents/[id]/fichier/route.ts:70`, `contacts/export/route.ts:39` | **Aucun en-tête `Cache-Control: private, no-store`** sur des JSON de données personnelles/financières (les deux seules routes du projet qui les posent sont un téléchargement et un export CSV) — un cache navigateur/proxy intermédiaire pourrait conserver une liste de paiements au-delà de la session. | Ajouter `"Cache-Control": "private, no-store"` aux 3 réponses (patron `fichier/route.ts:70`). |
| T5 | INFO | `proxy.ts:8-63,81-91,96-99` ; `rbac-middleware.ts:13-16,17-46` ; `autorisation.ts:162-166` | **Double authentification** (session proxy exigée + re-vérification dans la route) et **filet RBAC central volontairement exclu** sur `/api/moi/*` (documenté + test `rbac-middleware.test.ts:49`) : cohérent avec le design AGENTS (accès scopé par ligne, jamais par droit table-wide) ; aucun contournement de la MATRICE — l'écart est consigné dans `autorisation.ts:162-166`. | — |
| T6 | INFO | arbre Étape 0 | **Méthodes/erreurs** : GET uniquement (405 Next sur POST/PUT/PATCH/DELETE), 3× 401/403 JSON `{ error }`, 3× `[]` sur repli ; **aucune écriture** → `supprimerParId`, idempotence de comptage et journal `audit_log` non applicables ; Drizzle 100 % paramétré (aucun SQL brut, aucune entrée utilisateur autre que le cookie) → aucune injection. | — |
| T7 | INFO | scan locks (Étape 0) | **Antériorité** : aucun P1 historique sur ce périmètre (`constats-securite-routes-5:15-16`, `-16:8`, `-37:63-65,103`, `synthese-audits-routes-2026-12-28.md:21`, `do0t-report.md:123,131,177,190`, `3ouu-report.md:927-986`, `r9en-report.md:218,302`, UAT `…LxHq-t018-uat.md:65`) ; leurs constats P2 (12 h) et P3 (tests, pages, limit, try/catch, rôle ad hoc) sont **confirmés inchangés** ci-dessus — pas de régression, pas de nouveau P1. | — |

---

## Bilan global (chiffres exacts)

- **Routes du périmètre** : **3 fichiers `route.ts` · 3 handlers** (GET ×3) · **0 route exclue** (scan initial 0 occurrence ; lock `lock-audit-3ouu-moi-paiements-route` apparu puis **libéré** en cours de session → route réintégrée, audit antérieur 3ouu croisé ; scan final 62 locks / 10 actifs, **tous hors `/api/moi`**).
- **Constats** : **0 P1 · 1 P2 · 13 P3 · 13 INFO** = **27 constats**.
  - **P2 (1)** : T1 — rôle et `actif` non revalidés en base, fenêtre ≤12 h sur les 3 routes (correctif unique : relecture `actif`/`role` dans la requête existante).
  - **P3 (13)** : A1 (limit), A2 (try/catch), A3 (rôle ad hoc) · B1 (filtre « signés » absent), B2 (try/catch), B3 (limit), B4 (rôle ad hoc) · C1 (try/catch), C2 (limit), C3 (rôle ad hoc) · T2 (pages `/mes-*` sans contrôle de rôle + duplication), T3 (0 test unitaire), T4 (pas de `Cache-Control no-store`).
  - **INFO (13)** : A4, A5, A6 (route morte + table `evenements_artistes` jamais alimentée) · B5, B6 (repli GED D13), B7, B8 · C4, C5, C6 · T5 (double couche + exclusion RBAC documentée), T6 (méthodes/erreurs/écritures N/A), T7 (antériorité).
- **IDOR / scopage `artiste_id`** : **0 faille** — les 3 routes n'acceptent aucun identifiant client et relèvent `utilisateurs.artiste_id` en base depuis `session.userId` signé ; filtrage systématique sur cette valeur ; `artisteId` NULL → `[]`.
- **Auth/RBAC** : **0 contournement** — 401/403 en tête des 3 handlers, session proxy en amont, écart `verifierDroit` **consigné** (`autorisation.ts:162-166`, AGENTS.md, README) et fail-closed ; le rôle `artiste` reste sans aucun droit table-wide dans la MATRICE (vérifié : seules clés `artiste` = `erreursApplication:ecriture` L158 et `demandesAmelioration:ecriture` L245).
- **Validation corps/dates/erreurs** : **N/A sur les 3 routes** (GET pur, aucun `request.json()` possible, aucune entrée de date) ; erreurs d'auth bien en `{ error }` ; réserve : exceptions DB → 500 hors format (A2/B2/C1).
- **Écritures/suppressions** : **0** — `supprimerParId`, idempotence et `audit_log` non applicables ; lecture seule intégrale.
