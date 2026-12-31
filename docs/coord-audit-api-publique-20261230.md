# Audit P1 lecture seule — Routes `src/app/api/public/**` (2026-12-30)

- **Périmètre assigné** : les 11 routes sous `src/app/api/public/**` (API publique à jetons Bearer), avec impact des diffs T-020 (`src/lib/api-publique-scopes.ts`) et T-023 (`src/lib/jeton-api-publique.ts`).
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question à l'utilisateur. **Seul fichier créé : `docs/coord-audit-api-publique-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).
- **Modèle** : `docs/coord-audit-recherche-20261230.md` (P1/P2/P3/INFO, `fichier:ligne`, constat + recommandation, chiffres exacts en fin).

---

## Étape 0 — Arbre exact des routes et contrôle des locks

### Arbre (glob `src/app/api/public/**/route.ts` → **11 fichiers**, 16 handlers)

```
src/app/api/public/
├── billets/route.ts                 GET (L9-16) + POST (L18-40)      40 l.
├── contacts/route.ts                GET (L11-17)                      17 l.
├── demandes-amelioration/route.ts   GET (L21-33) + POST (L35-94)     94 l.
├── docs/route.ts                    GET (L42-485)                    485 l.
├── evenements/route.ts              GET (L13-20) + POST (L22-43)      43 l.
├── lieux/route.ts                   GET (L8-14)                       14 l.
└── v1/
    ├── billets/route.ts             GET (L32-78) + POST (L80-109)    109 l.
    ├── contacts/route.ts            GET (L35-97)                      97 l.
    ├── demandes-amelioration/route.ts  POST (L11-49)                  49 l.
    ├── evenements/route.ts          GET (L36-82) + POST (L84-113)    113 l.
    └── lieux/route.ts               GET (L21-83)                      83 l.
```

- **11 routes / 16 handlers** : 9 legacy (sans préfixe) + 7 v1. Aucun `[id]`, aucune autre méthode (PUT/DELETE → 405 natif Next, hors JSON).
- **Répartition auth (16 handlers)** : `verifierDroitApiPublique` **6** (evenements ×2, billets ×2, contacts, lieux) · `verifierDroitApiV1` **6** (idem côté v1) · session `estAutorise` **1** (demandes GET) · session-ou-jeton **1** (demandes POST legacy) · jeton valide sans scope **1** (v1 demandes POST) · **aucune auth 1** (docs GET, délibéré D4).

### Contrôle des locks (51 fichiers `docs/lock-*.md` au moment du scan final)

- **Grep du périmètre dans TOUS les locks** (patterns `api/public|api-publique|public/v1|public/(lieux|billets|contacts|evenements|demandes|docs)` + chemins littéraux) → **8 occurrences dans 5 fichiers** :
  - `lock-audit-m3d7-public-lieux-route.md` (couvre `src/app/api/public/lieux/route.ts`) — **statut : libéré** (L7, « audit livré » 16:14) → non bloquant ;
  - `lock-t022-rate-limiting-api-publique.md` — **libéré** (L8) ; périmètre `src/lib/limiteur.ts`, « routes /api/public/* non éditées » (L5) ;
  - `lock-t023-revocation-jetons-api-publique.md` — **libéré** (L4/L11, clôturé par COORD1 16:17) ; périmètre `src/lib/jeton-api-publique.ts` + store ;
  - `lock-audit-r3x9-api-publique-v1.md` — **locké**, périmètre **`src/lib/api-publique-v1.ts`** (lib consommée par les 5 routes v1, pas une route) → chevauchement de **lecture seule**, non bloquant pour un audit sans écriture ;
  - `lock-audit-e9ad-lieux-id-route.md` — **locké**, mais cible `src/app/api/lieux/[id]` (route interne) ; mentionne T-023 en *exclusion* de son périmètre.
- **18 locks actifs** (statut ≠ libéré) au scan : `hdz4-chatter-racine`, `23vr-creer-admin`, `hdz4-chatter-pieces-jointes`, `k9t4-cles-api-id`, `hdz4-chatter-mentions-lu`, `hdz4-store-signalements-id`, `efje-feature-flags`, `hdz4-store-revue`, `c411-sante`, `hdz4-utilisateurs-mentionnables`, `t035-modules-client`, **`t024-limiteur`** (`src/lib/limiteur.ts`, lu en lecture seule), **`r3x9-proxy`** (`src/proxy.ts`, lu), **`r3x9-api-publique-v1`** (`src/lib/api-publique-v1.ts`, lu), `t025-migration`, `v0hf-budget-id`, `hdz4-couverture-rbac`, `e9ad-lieux-id-route`. **Aucun ne couvre un fichier sous `src/app/api/public/**`.**
- **Résultat : 0 route exclue, 11/11 auditable** (seul chevauchement : 3 locks actifs sur des *libs/contexte* lues sans modification — t024, r3x9-proxy, r3x9-api-publique-v1).

### Impact des diffs T-020 / T-023 sur l'analyse

- **T-020 = audit seul, aucun diff code** : `git log -- src/lib/api-publique-scopes.ts` → dernier commit `df64692` (feature initiale), rien dans `5c5e90d` ni dans le working tree (`git diff HEAD` vide). La liste fermée (6 scopes, `api-publique-scopes.ts:7-14`) est intacte ; son **P2 d'audit (filtre `scopeValide` absent à la vérification) reste ouvert** → constat **T3** ci-dessous.
- **T-023 = +89 lignes dans `src/lib/jeton-api-publique.ts` (commit `5c5e90d`)** : store de révocation (L47-89) + vérification à chaque requête (L164-167). **La vérification est branchée, l'alimentation ne l'est pas** (aucun appelant hors tests) → constat **T2** ci-dessous. Tâche `T-023` toujours `EN_COURS` dans `docs/coord-tasks.md:37` (« implémentation sous GO COORD1 »).

---

## Méthode

- **Fichiers lus (intégralité des 11 routes)** ; en contexte : `src/lib/autorisation.ts` (`estAutoriseParScope` L312-318, `obtenirJetonApiPublique` L320-330, `verifierDroitApiPublique` L332-351, `MATRICE` L12-275), `src/lib/jeton-api-publique.ts` (170 l.), `src/lib/api-publique-scopes.ts` (20 l.), `src/lib/api-publique-v1.ts` (218 l.), `src/lib/limiteur.ts` (39 l.), `src/lib/validation.ts` (`dateSchema` L7-9, `evenementSchema` L35-42, `billetSchema` L128-133, `demandeAmeliorationSchema` L431-435, `validerCorps` L739-751), `src/proxy.ts` (L8-63), `src/lib/rbac-middleware.ts`, `src/lib/notification-feedback.ts` (81 l.), `src/lib/webhooks.ts` (déclenchement), `src/app/api/cles-api/[id]/route.ts` (révocation), `src/db/schema-metier.ts` (colonnes exposées).
- **Grille** : 1) auth (helper + scope en tête, Ed25519 verify-then-parse, `clientId === CLIENT_ID`, révocation T-023) · 2) validation (zod, dates `AAAA-MM-JJ`, erreurs JSON `{ error }`) · 3) exposition (scopes ↔ routes, fuite d'info) · 4) rate-limit (`src/lib/limiteur.ts`).
- **Légende** : **P1** = exploitable sans condition rare (sécurité/access) · **P2** = faille réelle sous conditions précises · **P3** = robustesse/convention/sécurité défensive · **INFO** = documentation/comportement assumé.

---

## Constats transverses (T1-T9) — traités d'abord car impactent toutes les routes

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| **T1** | **P1** | `src/app/api/public/**` (11 routes, 16 handlers) vs `src/lib/limiteur.ts:6-7` | **Aucun rate-limit sur l'intégralité de l'API publique** : `grep "limiteur\|estLimite\|enregistrerEchec\|rate"` dans `src/app/api/public/**` → **0 occurrence** (les seules mentions de « rate » sont des commentaires `docs/route.ts:75,433`). Les 3 seuls appelants du limiteur sont `api/auth/login/route.ts:10`, `api/communaute/auth/connexion/route.ts:11`, `api/brevo/reserver-envoi/route.ts:5` — **0/16 handlers couverts**. Conséquences : bourrage de jetons (`POST /api/cles-api/jeton` voisin), dump complet des tables (A3/B3/C1/D1), flood d'e-mails Brevo (E2/K1), régénération CPU de la doc (F1). Déjà ouvert en P1 par l'audit T-022 (`docs/coord-tasks.md:36`), **toujours non corrigé** car T-024 (`limiteur` Postgres) est `locké`. | Brancher `estLimite/enregistrerEchec` (clé par `clientId` + IP) sur les 16 handlers **après** libération de T-024 (rupture API async, cf. `docs/coord-tasks.md:80`) ; sur `/api/public/demandes-amelioration` et `/api/public/docs` en priorité (attaques sans donnée). |
| **T2** | **P1** | `src/lib/jeton-api-publique.ts:72-78,164-167` vs `src/app/api/cles-api/[id]/route.ts:42-51` | **Révocation T-023 : vérification câblée mais jamais alimentée en production.** `revoquerJetonApiPublique` n'a **aucun appelant hors tests** (grep repo : définition `jeton-api-publique.ts:72` + `jeton-api-publique.test.ts:136,163,180`). La route de révocation `PATCH /api/cles-api/[id]` ne fait que `UPDATE cles_api SET revoqueeLe` (L42-51) : elle ne connaît pas les `jti` émis (**aucune persistance des `jti`** : grep `\bjti\b` dans `src/` → uniquement `jeton-api-publique.ts` + son test ; le payload ne porte pas non plus d'identifiant de clé, `jeton-api-publique.ts:21-30`). **Résultat : un jeton volé reste valide jusqu'à 1 h après révocation de la clé** — exactement la menace que T-023 devait neutraliser. Deuxième lacune, déjà documentée en code : store en mémoire par process (L41-46), donc non partagé entre instances (le registre central qui révoque ≠ conteneurs clients qui vérifient). | (1) Persister `jti` + `cle_id` à l'émission (`POST /api/cles-api/jeton:40`) ; (2) appeler `revoquerJetonApiPublique` (ou rejeter sur `clesApi.revoqueeLe` consulté en base) depuis `PATCH /api/cles-api/[id]` ; (3) ajouter `cleId` au payload signé pour pouvoir révoquer par clé ; (4) trancher le store partagé (Postgres) côté coordination — au-delà de T-024. |
| **T3** | **P2** | `src/lib/autorisation.ts:312-318` (`estAutoriseParScope`) | **P2 d'audit T-020 toujours ouvert** : aucun filtre `scopeValide` à la vérification du jeton — `scopes.includes(\`${table}:${droit}\`)` sur les scopes **tels qu'ils sortent du payload signé**. Un scope hors liste fermée (dérive registre↔conteneur sur `SCOPES_API_PUBLIQUE_DISPONIBLES`) serait honoré sur toute route correspondante. Non exploitable aujourd'hui (aucune route publique hors des 4 tables de la liste → échec fermé ailleurs), d'où P2. | `jeton.scopes.filter(scopeValide)` dans `verifierDroitApiPublique` (une ligne, préserve le fail-closed) + test de non-régression. |
| **T4** | **P2** | `src/lib/jeton-api-publique.ts:146-155` + `src/lib/autorisation.ts:317,327` | **P2 d'audit T-021 (T021-P2-2) toujours ouvert** : payload du jeton jamais validé après `JSON.parse` (cast `as JetonApiPublique`, aucun zod). Dégradations : (a) `scopes` absent/non-tableau → `TypeError` → **500** ; (b) `expiresAt` absent → `undefined < Date.now()` = `false` → **jeton accepté indéfiniment** (`jeton-api-publique.ts:155`) ; (c) `clientId` absent **et** `CLIENT_ID` absent de l'env (`env.ts:69`, `texte = optionnel`, `env.ts:15-18`) → `undefined !== undefined` = `false` → **contrôle de conteneur contourné** (`autorisation.ts:327`). Exploitation conditionnée à un jeton signé par le registre → défense en profondeur, d'où P2. | Schéma zod sur le payload dans `verifierJetonApiPublique` (`Array.isArray(scopes)`, `typeof expiresAt === "number"`, `typeof clientId === "string"`) + exiger `CLIENT_ID` en prod (erreur explicite si absent). |
| **T5** | **P3** | 7 handlers : legacy `evenements:26`, `billets:22`, `demandes:36` (json non protégé) ; `evenements:31-38`, `billets:27-35`, `v1/evenements:100-108`, `v1/billets:96-104` (insert sans try/catch) ; 9 GET legacy (select sans try/catch) | **Erreurs non-JSON sur exception** : `await request.json()` sur corps non-JSON → `SyntaxError` non attrapé → **500** (page générique Next) au lieu de **400 `{ error }`** (les 3 routes v1 ont le `try/catch` : `v1/evenements:88-93`, `v1/billets:84-89`, `v1/demandes:17-22`). Idem violation FK (`evenementId`/`contactId`/`lieuId`/`responsableId` inexistant) → exception Drizzle → **500 non-JSON** au lieu de 404/409 (convention `supprimerParId`, `src/lib/api.ts`). | Canner `request.json()` et les requêtes DB dans les handlers legacy avec le même motif que v1 ; mapper FK → 409 `{ error }`. |
| **T6** | INFO | `src/proxy.ts:62` + `src/lib/rbac-middleware.ts:14-16` | `/api/public` est dans `CHEMINS_PUBLICS` (proxy sort avant toute session, L73-75) et **exclu de `PREFIXES_RBAC`** → les routes publies n'ont **qu'une seule couche de contrôle** (celle de la route), sans le filet redondant dont bénéficient les autres routes API (contrairement à « deux contrôles indépendants », `rbac-middleware.ts:4-8`). Comportement assumé et documenté (pas de session), mais toute route future oublieuse d'auth sous `/api/public` serait **ouverte sans aucun garde-fou**. | Test de non-régression : chaque `route.ts` sous `src/app/api/public/**` appelle `verifierDroitApiPublique`/`verifierDroitApiV1`/`obtenirJetonApiPublique` en première instruction (16/16 aujourd'hui, hors docs + demandes par conception). |
| **T7** | INFO | `src/lib/autorisation.ts:327` | `jeton.clientId !== process.env.CLIENT_ID` en comparaison non constant-time, incohérente avec `timingSafeEqual` des secrets (`src/lib/auth.ts:19-27`) — déjà noté T021-P3-3. `clientId` n'est pas un secret (transite en clair) → impact nul. | `timingSafeEqual` ou commentaire justifiant le choix. |
| **T8** | INFO | glob `src/app/api/public/**/*.test.ts` → **0 fichier** | **Aucun test de handler** sur le périmètre. La logique pure est testée (`api-publique-v1.test.ts` 10 cas, `jeton-api-publique.test.ts`, `api-publique-scopes.test.ts`), mais ni le `refus` retourné tel quel, ni l'ordre auth→validation, ni le 401/403 ne sont non-régressionnés côté routes. | Extraire la logique handler ou tester les handlers avec stubs `db` (pattern AGENTS.md), au minimum sur T1/T2 une fois corrigés. |
| **T9** | INFO | étape 0 (locks) | Chevauchement **lecture seule** : `r3x9-api-publique-v1` (`src/lib/api-publique-v1.ts`), `r3x9-proxy` (`src/proxy.ts`), `t024` (`src/lib/limiteur.ts`) sont `locké` par d'autres agents — **lus uniquement, jamais modifiés** ; aucun lock actif sur une route du périmètre. | — |

---

## Route A — `GET/POST /api/public/evenements` (legacy)

`src/app/api/public/evenements/route.ts` (43 lignes) · scopes `evenements:lecture` / `evenements:ecriture`.

**Points solides** : `verifierDroitApiPublique(request, "evenements", …)` en **première instruction** des deux handlers (L14, L23) → 401 `{error}` si jeton absent, 403 `{error}` si scope manquant (`autorisation.ts:339-348`) ; jeton Ed25519 **verify-then-parse** (`jeton-api-publique.ts:133-153` : signature vérifiée **avant** `JSON.parse`) + `clientId === CLIENT_ID` (`autorisation.ts:327`) + rejet des `jti` révoqués (`jeton-api-publique.ts:164-167`) ; corps validé par `evenementSchema` via `validerCorps` (L26-29) avec `date: dateSchema` = **`AAAA-MM-JJ` strict** (`validation.ts:7-9,37`) → 400 `{error}` ; webhook en best-effort (`webhooks.ts:71` catch interne).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A1 | P3 | `route.ts:26` | `validerCorps(evenementSchema, await request.json())` : **corps non-JSON non protégé** → `SyntaxError` → 500 non-JSON au lieu de 400 `{error}` (v1 a le `try/catch`, `v1/evenements:88-93`). | Canner `request.json()` (motif v1). |
| A2 | P3 | `route.ts:31-38` | **Insert sans try/catch** : `lieuId`/`responsableId` inexistant → violation FK Drizzle → exception → **500 non-JSON**, aucune trace serveur ; ni 404 ni 409 (convention `supprimerParId`). | try/catch → 409 `{ error: "Référence inconnue" }`. |
| A3 | P3 | `route.ts:17` | **GET sans pagination ni sélection de champs** : `db.select().from(evenements).orderBy(desc(date))` → dump complet de la table à chaque appel, **colonnes internes exposées** (`statut`, `archive`, `communicationForcee`, `version`, `responsableId`) **au-delà du schéma documenté** dans `/api/public/docs` (`evenementSchema` = nom/date/lieuId/responsableId, `docs/route.ts:80`). | Réutiliser le modèle v1 (curseur + `limite ≤ 100`) sur legacy, ou documenter/aligner les colonnes renvoyées. |
| A4 | INFO | `route.ts:31-38` vs `v1/evenements:106` | **Divergence legacy/v1** : `responsableId` est validé par le schéma mais **ignoré à l'insert** en legacy, alors que v1 l'inscrit (champ RLS assigné depuis l'extérieur). | Aligner les deux comportements et documenter l'écriture de `responsableId` par clé API. |

**Route A : 0 P1 / 0 P2 / 3 P3 / 1 INFO** (rate-limit → T1).

---

## Route B — `GET/POST /api/public/billets` (legacy)

`src/app/api/public/billets/route.ts` (40 lignes) · scopes `billets:lecture` / `billets:ecriture`.

**Points solides** : auth en tête des deux handlers (L10, L19) ; `billetSchema` + `validerCorps` (L22-25), `prix` non négatif (`validation.ts:131`) ; webhook best-effort (L37).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B1 | P3 | `route.ts:22` | `await request.json()` non protégé → corps invalide = 500 non-JSON au lieu de 400 `{error}` (cf. T5). | Canner `request.json()`. |
| B2 | P3 | `route.ts:27-35` | **Insert sans try/catch** : `evenementId`/`contactId` inexistant → FK → 500 non-JSON (pas de 404/409), aucune trace. | try/catch → 409 `{ error }`. |
| B3 | P3 | `route.ts:13` | **GET sans pagination** : dump complet de `billets`, colonnes internes exposées (`scannePar` = UUID d'un utilisateur, `scanneLe`, `rangListeAttente`, `version`, `statut`) — sensibilité supérieure à A3 (traçabilité de scan). | Pagination v1 sur legacy + sélection de champs. |

**Route B : 0 P1 / 0 P2 / 3 P3 / 0 INFO** (rate-limit → T1).

---

## Route C — `GET /api/public/contacts` (legacy)

`src/app/api/public/contacts/route.ts` (17 lignes) · scope `contacts:lecture` (lecture seule, **aucun POST** — conforme D3).

**Points solides** : auth en tête (L12) ; allowlist des scopes ne contient **pas** `contacts:ecriture` (`api-publique-scopes.ts:7-14`) → écriture impossible par construction ; commentaire de conscience RGPD en tête de fichier (L6-10).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| C1 | **P2** | `route.ts:15` | **Extraction massive de PII sans aucun garde-fou** : `db.select().from(contacts)` → **toutes les lignes, toutes les colonnes** (`nom`, `email`, `telephone`, `adresse`, `siret`, `tvaIntracommunautaire`, `dateConsentement`, `responsableId`, `origineImportId` — `schema-metier.ts:97-125`) d'un seul coup, **sans pagination, sans quota palier, sans journal d'accès, sans rate-limit** (T1). Condition : une clé avec `contacts:lecture` (scope délibérément accordable, mais le commentaire interdit de l'accorder « sans besoin réel » — aucun contrôle technique ne l'applique). C'est le seul endpoint du périmètre qui expose des données personnelles à ce volume. | Imposer le modèle v1 (curseur, `limite ≤ 100`) en **remplacement** du legacy, journaliser les tirages (`derniereUtilisation` côté clé n'est mis à jour que sur `/api/cles-api/jeton`, `cles-api/jeton:35-38`, pas par usage réel), et optionnellement exiger un scope renforcé `contacts:export`. |
| C2 | INFO | `route.ts:15-16` + `docs/route.ts:83` | Tous les champs PII sont renvoyés **en clair** (aucun masquage e-mail/téléphone) et le document OpenAPI expose `contactSchema` complet — conforme au scope, mais la sensibilité RGPD n'apparaît que dans le `summary` (`docs/route.ts:229`). | Reporter la mention RGPD + volume maximal par page dans la description du scope côté UI des clés (`nouvelle-cle-form`). |

**Route C : 0 P1 / 1 P2 / 0 P3 / 1 INFO** (rate-limit → T1).

---

## Route D — `GET /api/public/lieux` (legacy)

`src/app/api/public/lieux/route.ts` (14 lignes) · scope `lieux:lecture` (lecture seule, conforme D3).

**Points solides** : auth en tête (L9) ; aucune écriture possible (pas de `lieux:ecriture` dans la liste fermée) ; données non sensibles.

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| D1 | P3 | `route.ts:12` | **GET sans pagination** : `db.select().from(lieux)` → dump complet. Volume faible en pratique (référentiel de salles), risque de saturation réel mais limité ; cohérence de modèle seulement (v1 est paginé). | Aligner sur le modèle v1 pour l'uniformité. |

**Route D : 0 P1 / 0 P2 / 1 P3 / 0 INFO** (rate-limit → T1). *Aucune autre anomalie — route la plus propre du périmètre.*

---

## Route E — `GET/POST /api/public/demandes-amelioration` (legacy)

`src/app/api/public/demandes-amelioration/route.ts` (94 lignes) · modèle hybride : GET = session interne (`editeur`), POST = session **ou** jeton valide **quel que soit son scope** (délibéré D5, commenté L16-20).

**Points solides** : GET = `obtenirSession` + `estAutorise(…, "demandesAmelioration", "lecture")` (L22-25) — la `MATRICE` n'accorde `lecture` qu'à `editeur` (`autorisation.ts:241-248`) → fail-closed ; POST : session → contrôle `ecriture` (L46-48), sinon jeton **vérifié** via `obtenirJetonApiPublique` (L52, Ed25519 + `clientId`) → 401 `{error}` (L54-57) ; notification email en best-effort (`notification-feedback.ts:75-80`, désactivée si env absentes L53).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| E1 | P3 | `route.ts:36` vs `route.ts:41-60` | **Validation avant authentification** : `validerCorps(…, await request.json())` s'exécute **avant** tout contrôle de session/jeton → un appelant **non authentifié** reçoit 400 sur corps invalide (oracle de schéma, coût de validation zod avant auth) et 401 seulement sur corps valide. Contraire à la règle « contrôle en tête » ; v1 fait l'inverse (`v1/demandes:12` jeton puis `:17` corps). De plus `request.json()` non protégé (cf. T5). | Déplacer la validation **après** le contrôle d'auth, comme v1 ; canner `request.json()`. |
| E2 | **P2** | `route.ts:85-91` → `notification-feedback.ts:61-74` | **Flood d'e-mails Brevo par toute clé valide** : chaque POST déclenche un `fetch` vers l'API Brevo (`api.brevo.com/v3/smtp/email`) vers `FEEDBACK_EMAIL_DESTINATAIRE`, **sans rate-limit, sans quota ni déduplication** — et le POST est ouvert à **toute** clé valide, même sans aucun scope (L52-59, délibéré D5). Condition : possession d'une clé valide (y compris une clé périmée mais non révoquée — cf. T2) → épuisement du quota Brevo payant + harcèlement de la boîte de l'équipe. Jumelé à T1 (0 rate-limit). | `limiteur` (clé = `clientId`) + quota journalier par clé sur ce canal ; ou exiger un scope dédié (déjà soulevé T021-P3-5). |
| E3 | P3 | `route.ts:36` | Corps non-JSON → 500 non-JSON (cf. T5). | Canner `request.json()`. |
| E4 | INFO | `route.ts:23-24` | GET renvoie **403** `{error:"Non autorisé"}` même **sans session** (au lieu de 401 « Non authentifié ») — `obtenirSession` null tombe dans la même branche. Écart mineur au code HTTP ; le format JSON `{error}` est respecté. | Distinguer 401 (pas de session) / 403 (rôle insuffisant), comme `verifierDroit` (`autorisation.ts:293-299`). |

**Route E : 0 P1 / 1 P2 / 2 P3 / 1 INFO** (rate-limit → T1, alimente E2).

---

## Route F — `GET /api/public/docs` (OpenAPI)

`src/app/api/public/docs/route.ts` (485 lignes) · **aucune auth** (délibéré D4, présent dans `CHEMINS_PUBLICS` via `/api/public`).

**Points solides** : document **généré depuis les schémas zod réels** (`z.toJSONSchema`, L80-84) → synchronisation code/doc structurelle ; correspondance **exacte** vérifiée entre le document et le code : 6 scopes listés (L50) ↔ `SCOPES_API_PUBLIQUE_DISPONIBLES`, chemins `/evenements`, `/lieux`, `/billets`, `/contacts`, `/demandes-amelioration` + les 5 `/v1/…` ↔ 11 routes réelles ; **aucun secret** dans le document (pas de `CLIENT_ID`, ni de clé, ni de schéma interne) ; `security` correctement déclaré par opération (L160, 174, 187, 203, 217, 230, 247…).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| F1 | P3 | `route.ts:42-484` | **Document régénéré à chaque requête, sans cache ni rate-limit** : 6 × `z.toJSONSchema` + construction d'un objet de ~480 lignes par appel, aucune mémoïsation ni en-tête `Cache-Control`, et 0 rate-limit (T1) → pic CPU répétable sur un endpoint **sans auth**. | Mémoïsation au niveau module (document immuable : schémas + listes constantes) + `Cache-Control: public, max-age=300` + `limiteur` léger. |
| F2 | INFO | `route.ts:49-57,430-451` | La description expose la **cartographie interne** (chemins admin `POST/GET /api/webhooks/abonnements`, `POST /api/cles-api/jeton`, mécanique de signature `X-Midas-Signature`) — informations utiles à un attaquant (reconnaissance) mais **aucun secret**, et la doc interactive `/api/docs` est déjà publique. Comportement assumé (D4). | Accepté ; si souhaité, sortir les routes admin de la description publique. |

**Route F : 0 P1 / 0 P2 / 1 P3 / 1 INFO** (rate-limit → T1).

---

## Route G — `GET/POST /api/public/v1/evenements`

`src/app/api/public/v1/evenements/route.ts` (113 lignes) · `verifierDroitApiV1` en tête (L37, L85) → 401/403 **RFC 7807** `application/problem+json` (écart volontaire au `{error}`, documenté `api-publique-v1.ts:66-68`).

**Points solides** : auth en tête des 2 handlers ; corps `try/catch` + `validerCorps` + `reponseProbleme(400,…)` (L88-98) ; paramètres bornés : `limite` 1-100 (`api-publique-v1.ts:139-160`), `tri` et `champs` en **listes fermées** (L19-34, `analyserTri`/`analyserChamps` L105-133) → aucune injection de colonne ; curseur opaque base64url (L84-103) ; `date` `AAAA-MM-JJ` via `evenementSchema`.

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| G1 | P3 | `route.ts:47-53` vs `v1/billets:44-47`, `v1/contacts:53-56`, `v1/lieux:39-42` | **Curseur `date` non validé** : pour `tri=date`, `curseur.valeur` est injecté tel quel dans `gt(evenements.date, valeur)` — contrairement aux 3 routes sœurs qui testent `Number.isNaN(new Date(valeur).getTime())` → 400. Une valeur non-ISO (`tri=date&curseur=<base64 {v:"abc"}>`) provoque une erreur Postgres « invalid input syntax for type date » → exception → **500 non-JSON** (pas d'injection SQL : paramétrage Drizzle, mais DoS/robustesse). | Reproduire le garde NaN des routes sœurs → `reponseProbleme(400, "Parametre curseur invalide")`. |
| G2 | P3 | `route.ts:100-108` | **Insert sans try/catch** : `lieuId`/`responsableId` inexistant → FK → 500 non-JSON (cf. T5). | try/catch → 409. |

**Route G : 0 P1 / 0 P2 / 2 P3 / 0 INFO** (rate-limit → T1).

---

## Route H — `GET/POST /api/public/v1/billets`

`src/app/api/public/v1/billets/route.ts` (109 lignes) · `verifierDroitApiV1` en tête (L33, L81).

**Points solides** : **curseur date correctement validé** (L44-47 → 400) ; `limite` bornée ; `tri`/`champs` listes fermées (L17-30) ; corps `try/catch` + zod (L84-94) ; webhook best-effort (L106).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| H1 | P3 | `route.ts:96-104` | **Insert sans try/catch** : `evenementId`/`contactId` inexistant → FK → 500 non-JSON (cf. T5). | try/catch → 409. |

**Route H : 0 P1 / 0 P2 / 1 P3 / 0 INFO** (rate-limit → T1).

---

## Route I — `GET /api/public/v1/contacts`

`src/app/api/public/v1/contacts/route.ts` (97 lignes) · `verifierDroitApiV1` en tête (L36) · lecture seule (aucun POST).

**Points solides** : **pagination curseur** (L64-78, `limite ≤ 100`) — bien meilleure exposition que le legacy C1 ; curseur `createdAt` validé NaN (L53-56) ; `tri`/`champs` listes fermées (L16-33) qui **excluent** `origineImportId` et `version` (colonnes internes) — mais `filtrerChamps` ne filtre que si `champs` est demandé (`api-publique-v1.ts:199-201`, `null` → ligne entière) ; auth en tête.

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| I1 | INFO | `route.ts:19-33` + `api-publique-v1.ts:199-201` | La **liste fermée de champs inclut les PII** (`email`, `telephone`, `adresse`, `siret`, `tvaIntracommunautaire`) — cohérent avec `contacts:lecture` et documenté RGPD ; par défaut (sans paramètre `champs`) **toutes les colonnes** sont renvoyées, y compris `origineImportId`/`version` absents de l'allowlist : l'allowlist ne s'applique que sur demande explicite. | Par défaut, appliquer l'allowlist (et non `null`), ou ajouter `version`/`origineImportId` à la liste pour cohérence doc/code. |

**Route I : 0 P1 / 0 P2 / 0 P3 / 1 INFO** (rate-limit → T1).

---

## Route J — `GET /api/public/v1/lieux`

`src/app/api/public/v1/lieux/route.ts` (83 lignes) · `verifierDroitApiV1` en tête (L22) · lecture seule.

**Points solides** : curseur `createdAt` validé NaN (L39-42) ; `tri`/`champs` listes fermées (L15-19) ; pagination née ; aucun champ sensible.

**Route J : 0 P1 / 0 P2 / 0 P3 / 0 INFO — aucun constat** (rate-limit → T1). *Route conforme de bout en bout.*

---

## Route K — `POST /api/public/v1/demandes-amelioration`

`src/app/api/public/v1/demandes-amelioration/route.ts` (49 lignes) · jeton valide **sans exigence de scope** (délibéré D5, commenté L9-10).

**Points solides** : **auth en tête** (L12-15, contrairement à E1) ; corps `try/catch` + zod + `reponseProbleme(400,…)` (L17-27) ; notification best-effort (L40-46) ; réponse minimale `{id, statut}` — aucune fuite.

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| K1 | **P2** | `route.ts:40-46` → `notification-feedback.ts:61-74` | **Même flood Brevo que E2** sur la version v1 : un e-mail par POST, ouvert à toute clé valide, aucun rate-limit ni quota (T1). | Idem E2 : `limiteur` par `clientId` + quota journalier. |

**Route K : 0 P1 / 1 P2 / 0 P3 / 0 INFO** (rate-limit → T1).

---

## Bilan global

| Sévérité | Routes (A-K) | Transverse (T1-T9) | **Total** |
|----------|--------------|--------------------|-----------|
| **P1** | 0 | 2 (T1, T2) | **2** |
| **P2** | 3 (C1, E2, K1) | 2 (T3, T4) | **5** |
| **P3** | 13 (A1-A3, B1-B3, D1, E1+E3, F1, G1-G2, H1) | 1 (T5) | **14** |
| **INFO** | 5 (A4, C2, E4, F2, I1 — J = 0) | 4 (T6-T9) | **9** |
| **Total** | **21** | **9** | **30** |

**Chiffres exacts : 2 P1 / 5 P2 / 14 P3 / 9 INFO = 30 constats.**
Répartition : A `0/0/3/1` · B `0/0/3/0` · C `0/1/0/1` · D `0/0/1/0` · E `0/1/2/1` · F `0/0/1/1` · G `0/0/2/0` · H `0/0/1/0` · I `0/0/0/1` · J `0/0/0/0` · K `0/1/0/0` (routes : 0/3/13/5 = 21) · transverse `2/2/1/4` = 9.

**Points solides (non retenus comme constat)** : 14/16 handlers avec contrôle d'auth en **première instruction** (les 2 exceptions = docs GET et demandes, tous deux délibérés et documentés) · jeton Ed25519 **verify-then-parse** (`jeton-api-publique.ts:133-153`) + `clientId === CLIENT_ID` (`autorisation.ts:327`) + rejet des `jti` révoqués (`:164-167`) · scopes **exactement** en cohérence routes↔liste fermée (6↔6, aucoute route plus permissive que son scope ; `lieux:ecriture` et `contacts:ecriture` **absents** de la liste = écriture impossible par construction) · dates **`AAAA-MM-JJ`** (`dateSchema`, `validation.ts:7-9`) sur le seul champ date du périmètre (`evenementSchema.date`) · validation zod `validerCorps` sur **6/6 POST** · erreurs `{error}` 401/403/400 sur les 9 routes legacy, RFC 7807 documenté sur v1 · `tri`/`champs`/`limite` en listes fermées côté v1 (aucune injection de colonne, `limite ≤ 100`, curseurs opaques) · webhooks et notifications en **best-effort** (jamais de 500 propagé) · document OpenAPI **généré depuis les schémas zod**, sans secret.

### Les 2 P1 à corriger en priorité (aucun GO demandé, audit lecture seule)

1. **T1 — 0 rate-limit sur 16/16 handlers** (`src/app/api/public/**` vs `src/lib/limiteur.ts`) : dump de tables, flood Brevo (E2/K1) et CPU doc (F1) tous amplifiés. Fix : `limiteur` par `clientId`+IP après libération de **T-024** (même fichier, rupture async — ne pas intervenir avant).
2. **T2 — révocation T-023 inopérante** (`jeton-api-publique.ts:72-78,164-167` vs `cles-api/[id]/route.ts:42-51`) : la vérification est câblée mais **rien ne l'alimente** (0 appelant hors tests, aucun `jti` persisté, pas de `cleId` dans le payload, store non partagé entre instances) → un jeton volé survit jusqu'à 1 h à la révocation de sa clé. Fix : persister `jti`+`cle_id` à l'émission, alimenter le store depuis `PATCH /api/cles-api/[id]`, ajouter `cleId` au payload, trancher le store partagé.

### Interdictions respectées

- Aucun fichier hors `docs/coord-audit-api-publique-20261230.md` créé/édité ; aucun fichier `src/` modifié ; **aucun lock posé ni libéré** (les 51 `docs/lock-*.md` n'ont été que lus) ; aucun commit ; aucune commande npm (uniquement `git branch --show-current`, `git status`, `git log`, `git show`, lectures/greps/globs) ; **aucune question posée à l'utilisateur**.
