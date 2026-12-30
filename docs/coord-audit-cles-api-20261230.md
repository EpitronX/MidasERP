# Audit P1 lecture seule — Routes `src/app/api/cles-api/**` (2026-12-30)

- **Périmètre assigné** : les routes API sous `src/app/api/cles-api/**` (clés API publiques côté registre central), avec vérification d'interaction T-023 (`src/lib/jeton-api-publique.ts`) et de l'audit `parametres-api` (chaîne `x-cle-interne` cassée → 401 → 503).
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, **aucun lock posé ni libéré**, aucun commit, aucune commande npm, aucune question à l'utilisateur. **Seul fichier créé : `docs/coord-audit-cles-api-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).
- **Modèle** : `docs/coord-audit-api-publique-20261230.md` (P1/P2/P3/INFO, `fichier:ligne`, constat + recommandation, chiffres exacts en fin).

---

## Étape 0 — Arbre exact des routes et contrôle des locks

### Arbre (glob `src/app/api/cles-api/**` → **5 fichiers**, 4 handlers)

```
src/app/api/cles-api/
├── route.ts              GET L23-61 + POST L65-131      131 l.
├── route.test.ts         6 tests (GET×3, POST×3)        188 l.
├── jeton/route.ts        POST L15-43                     43 l.
└── [id]/
    ├── route.ts          PATCH L18-64                    64 l.
    └── route.test.ts     5 tests (401/403/400/404/204)  168 l.
```

- **4 handlers** : `GET /api/cles-api`, `POST /api/cles-api`, `PATCH /api/cles-api/[id]`, `POST /api/cles-api/jeton`. Aucun `DELETE`/`PUT` (→ 405 natif Next, hors JSON, cf. T8).
- **338 lignes de routes** (131 + 64 + 43) + **2 fichiers de test, 11 tests** ; **0 fichier de test** pour `/api/cles-api/jeton`.
- Derniers commits sur le périmètre : `a3b81b3` (« fix: ajoute verifierDroit clesApi » sur `[id]`), `190fe07` / `c383632` (ajout des tests) — **aucun diff en working tree** sur les 3 routes (`git status` : aucun `src/app/api/cles-api/*` modifié).

### Contrôle des locks (population **en mouvement** pendant la session)

- **Scan initial** : 68 fichiers `docs/lock-*.md` (45 trackés + 23 untracked `??`). **Scan final** : **74 fichiers** (47 trackés + 27 untracked) — d'autres agents ont posé/libéré des locks pendant l'audit.
- **Grep du périmètre dans TOUS les locks** (pattern `cles-api`) → **3 fichiers**, tous sur ce périmètre :
  - `docs/lock-audit-3ouu-cles-api-route.md` — **libéré** (L6 : libéré 16:19:39, audit 10 livré) ;
  - `docs/lock-audit-3ouu-cles-api-id.md` — **libéré** (L7-8 : libéré 17:45:00Z, audit 15 livré) ;
  - `docs/lock-audit-k9t4-cles-api-id.md` — **LIBÉRÉ** (L4).
- **9 locks actifs** (statut ≠ libéré) au scan final : `23vr-instrumentation-client`, `3ouu-configuration-initiale-taux-tva-id`, `4b17-expiration-pages`, `e9ad-anonymisation-contact`, `efje-modeles-questionnaires`, `r3x9-env`, **`t024-limiteur-multi-instance`** (`src/lib/limiteur.ts`, lu en contexte pour T2), `t025-migration-doublon-0022`, `t035-modules-client`. **Aucun ne couvre un fichier sous `src/app/api/cles-api/**`.**
- **Résultat : 0 route exclue, 3/3 routes (4/4 handlers) auditable** — le lock signalé `lock-audit-3ouu-cles-api-route.md` est **libéré**, la famille n'est lockée par personne. Seul chevauchement : 1 lock actif sur une *lib* lue en contexte (`t024` → `limiteur.ts`), lu sans modification, exactement comme dans l'audit modèle.
- Libérations observées **pendant** la session (preuve de la concurrence) : `23vr-sentry-config`, `t036-brevo-quota`, `t037-erreurs`, `4b17-diffusion-calcul`, `3ouu-configuration-initiale-taux-tva` passaient de `locké` à `libéré` entre deux scans.

---

## Méthode

- **Fichiers lus intégralement** : les 3 `route.ts` + les 2 fichiers de test ; en contexte : `src/lib/cle-interne.ts` (31 l.), `src/lib/autorisation.ts` (`MATRICE.clesApi` L209-211, `verifierDroit` L286-302), `src/lib/rbac-middleware.ts` (113 l.), `src/proxy.ts` (106 l.), `src/lib/cles-api-registre.ts` (82 l.), `src/lib/validation.ts` (`cleApiCreationSchema` L420-424, `cleApiJetonSchema` L426-429, `validerCorps` L739-751), `src/lib/jeton-api-publique.ts` (170 l.), `src/lib/api-publique-scopes.ts` (20 l.), `src/db/schema.ts` L223-244 (`cles_api`), `src/lib/auth.ts` (scrypt L13-27), `src/app/api/parametres-api/cles/*` (proxy client), `scripts/check-api-protection.mjs` (69 l.) ; greps `cles-api`, `refuserSiCleInterneInvalide`, `PREFIXES_RBAC`, `\bjti\b`, `revoquerJetonApiPublique`, `limiteur`, `console.`, `hasherMotDePasse(` ; lectures des rapports d'audits antérieurs sur le périmètre (k9t4, 3ouu §10/§15, m7wq §27, 9swh, parametres-api A1, m7q9, r9en C5).
- **Grille** : 1) auth/RBAC (garde S2S + `verifierDroit` + `PREFIXES_RBAC`), 2) cycle de vie des clés (création/révocation/idempotence), 3) validation (zod, `id` UUID, erreurs JSON), 4) exposition (secret, bornage, méthodes, tests).
- **Légende** : **P1** = exploitable sans condition rare (sécurité/access) · **P2** = faille réelle sous conditions précises · **P3** = robustesse/convention/sécurité défensive · **INFO** = documentation/comportement assumé.

---

## Constats transverses (T1-T8) — traités d'abord car impactent les 3 routes

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| **T1** | **P1** | `cles-api/route.ts:24-28,66-70` + `cles-api/[id]/route.ts:22-26` vs `cles-api-registre.ts:22-24,34-39,72-78` + `parametres-api/cles/[id]/route.ts:13-19` | **Chaîne d'autorisation à double verrou contradictoire = les 3 handlers S2S sont inopérants.** Les routes enchaînent `refuserSiCleInterneInvalide` (OK) puis `verifierDroit(request,"clesApi",…)` qui lit le **cookie `session`** (`autorisation.ts:291-295` → 401 sinon), alors que le seul appelant est le conteneur client qui n'envoie que `x-cle-interne` + `Content-Type` (**aucun cookie**, `cles-api-registre.ts:36,74`), le proxy ayant **exempté** `/api/cles-api` (`proxy.ts:58`, early-return `:73-75`). Conséquence : 401 → `!reponse.ok` → `undefined` → **503** côté client sur **liste, création ET révocation** ; `revoquerMaCleApi` = `false` → `cles_api.revoqueeLe` reste `NULL` → **une clé compromise continue d'émettre des jetons** (`cles-api/jeton/route.ts:25` filtre `isNull(revoqueeLe)`) pendant tout le délai d'intervention. Impact sécurité + disponibilité D13. **Recoupements** (tous non corrigés) : `coord-audit-parametres-api-20261230.md` A1 (P2), `coord-k9t4-audit-cles-api-id.md` n°1 (P1), 3ouu audit 15 P1-1, `m7q9-report.md` scénario B + recommandation « retirer `verifierDroit` », `r9en-report.md` C5 (P2), `phase-3-architecture-decision.md:7` (« verifierDroit = contrôle principal », commit `a3b81b3`) **contredit** par `phase-3-plan-developpement.md:27` (« ✅ RÉSOLU ») et `constats-securite-routes-6-2026-12-28.md:5` (« pas de verifierDroit by design »). Hypothèse déduite de la lecture statique (non testée en runtime, cf. T4). | **Arbitrage COORD1 bloquant, dans cet ordre** : (a) trancher le modèle (retirer `verifierDroit` des 3 handlers **en conservant** `refuserSiCleInterneInvalide`, OU propager une identité signée), (b) **dans le même lot** traiter l'autodéclaration `clientId` (A1/B2 — sinon le retrait de `verifierDroit` **rouvre l'IDOR trans-locataire**), (c) corriger le commentaire `proxy.ts:55-57` et les 3 documents contradictoires. Aucune modification avant GO. |
| **T2** | **P1** | `cles-api/jeton/route.ts:15-42` (0 occurrence de `limiteur` dans le périmètre) vs `src/lib/limiteur.ts` + `src/lib/auth.ts:21` | **Aucun rate-limit sur l'échange de secret, endpoint public sans session** (`proxy.ts:58` l'exempte) : `grep "limiteur\|estLimite\|enregistrerEchec"` dans `src/app/api/cles-api/**` → **0 résultat** (les 3 seuls appelants du limiteur restent `auth/login`, `communaute/auth/connexion`, `brevo/reserver-envoi`). Double impact : (a) **brute-force à débit illimité** du secret (scrypt 32 octets → devinette impossible, mais le coût CPU est payé par le serveur à chaque essai) ; (b) **DoS event-loop** : `candidates.find` exécute `scryptSync` **synchrone** (≈50-100 ms) **par clé active** du `clientId` (`auth.ts:15,21`, `route.ts:27-29`) sans borne → une salve de requêtes bloque le thread Node du registre central ; de plus `clientId` **inconnu ⇒ zéro scrypt ⇒ réponse instantanée** (oracle d'énumération de `clientId` par chronométrage). **Déjà ouvert et non corrigé** : T-022 (audit FAIT, `coord-tasks.md:36`), **T-024 `locké`** (`limiteur.ts` Postgres, `coord-tasks.md:38`), `m7wq-report.md` Q20-21, `constats-securite-routes-36`, `r9en-report.md:275`. | Brancher `estLimite`/`enregistrerEchec` (clé = `clientId` + IP) **après** libération de T-024 (rupture API async, `coord-tasks.md:85`) ; basculer sur `scrypt` **asynchrone** (annule le blocage d'event-loop même sans limiteur) ; compenser l'oracle de timing par un hash factice si `clientId` inconnu (motif `auth/login/route.ts:16`). |
| **T3** | **P2** | `cles-api/[id]/route.ts:42-51` vs `jeton-api-publique.ts:72-78,112-117,164-167` + `schema.ts:233-244` | **Interaction T-023 vérifiée : la révocation de jetons reste non alimentée (constat T2 de l'audit api-publique confirmé à date).** Preuves : (1) le `PATCH` ne fait que `UPDATE cles_api SET revoqueeLe` (L42-51) — **aucune persistance du `jti`** (grep `\bjti\b` dans `src/` → uniquement `jeton-api-publique.ts` + son test ; **aucune colonne** sur `cles_api`, `schema.ts:233-244`) ; (2) `revoquerJetonApiPublique` n'a **aucun appelant hors tests** (définition `jeton-api-publique.ts:72` + `jeton-api-publique.test.ts:123,136,163,180`) ; (3) le payload signé ne porte **pas `cleId`** (L112-117 : `jti`, `clientId`, `scopes`, `expiresAt` seulement) donc même en voulant révoquer « toutes les clés de ce client », le registre ne peut pas relier un jeton à sa clé ; (4) le store de révocation est une `Map` **mémoire par process** (L41-51), non partagée entre le registre central (qui révoque) et les conteneurs clients (qui vérifient, `autorisation.ts` → `verifierJetonApiPublique`). **Résultat : un jeton volé reste valide jusqu'à 1 h après révocation de sa clé**, et la propagation multi-instances est impossible en l'état. Le `jti` **est bien émis** (L113 `randomUUID()`) — c'est sa **persistance et son alimentation** qui manquent. | (1) persister `jti` + `cle_id` à l'émission (`cles-api/jeton/route.ts:40`) ; (2) appeler `revoquerJetonApiPublique` (ou rejeter sur `clesApi.revoqueeLe` consulté en base) depuis le `PATCH` ; (3) ajouter `cleId` au payload signé ; (4) trancher le store partagé (Postgres) — au-delà de T-024. **À traiter en même temps que T1** (le PATCH qui devrait alimenter la révocation est lui-même bloqué en 401). |
| **T4** | **P2** | `route.test.ts:8-17,71` + `[id]/route.test.ts:27-35,81` ; glob `cles-api/jeton/**test**` → 0 fichier | **11 tests sur 2 fichiers, tous mockant les deux gardes concernées** (`verifierDroit` → `null` par défaut, `refuserSiCleInterneInvalide` → `null`) : **aucun test n'exécute la chaîne réelle S2S sans session**, donc T1 est structurellement invisible de la suite (les tests « 401 » vérifient qu'un mock *renvoie* 401, pas que la route renvoie 401 à un appelant sans cookie). **0 test** sur `POST /api/cles-api/jeton` (le seul endpoint public du périmètre : ni le 401 unique, ni le filtre `revoqueeLe`, ni le corps malformé). Cas manquants côté `route.ts` : scope inconnu → 400 (L83-89), `clientId` inexistant → 404 (L98-103), corps JSON malformé → 400 (L79-81), **absence de `secretHash` dans la réponse GET** (L42-54) ; côté `[id]` : corps malformé (L30-34) et `clientId` inexistant → 404. | Une fois T1 tranché : test d'intégration du **contrat réel** (appel S2S `x-cle-interne` sans cookie → comportement attendu) + cas listés ci-dessus ; au minimum un test de non-régression « la route renvoie bien 401/204 selon le modèle choisi ». Motif AGENTS.md (logique pure + stubs d'env) : extraire la décision d'autorisation dans une fonction testable. |
| **T5** | **P3** | `src/lib/rbac-middleware.ts:17-46` (seule entrée `clesApi` = `/api/parametres-api/cles`, L38) + `src/proxy.ts:73-75,96-99` | **`/api/cles-api` est absent de `PREFIXES_RBAC`** : le filet redondant « route + middleware » (`rbac-middleware.ts:4-8`) ne couvre **aucun** des 4 handlers, et ne peut pas les couvrir en l'état — le proxy **sort avant** `verifierRbacCentralise` pour tout chemin de `CHEMINS_PUBLICS` (L73-75), dont `/api/cles-api` (L58). Après un éventuel retrait de `verifierDroit` (T1), la **couche unique** restante serait `refuserSiCleInterneInvalide` (secret global partagé, cf. B2). Constat de transparence, pas une faille exploitable aujourd'hui (la route a bien ses propres gardes). | Documenter dans `rbac-middleware.ts` la famille exemptée (liste `CHEMINS_PUBLICS` ↔ `PREFIXES_RBAC`), et noter qu'aucune redondance n'existe pour `cles-api` — le contrôle repose alors sur la clé interne seule. |
| **T6** | **P3** | `cles-api/route.ts:55-59,125-130` ; `[id]/route.ts:52-57` ; `cles-api/jeton/route.ts:22-38` (0 import) | **Zéro journalisation sur tout le périmètre** : aucun `consignerAudit` (`src/lib/audit.ts`), aucun usage d'`ecriture-auditee.ts`, **aucun `console.*`** (grep → 0) — création de clé (secret émis !), révocation et émission de jeton sont **intraceables** ; les `catch` sont **silencieux** (erreur DB masquée sous un 500 générique, aucune trace serveur/Sentry). Déjà noté 3ouu P2-1 et k9t4 n°5 sur le `PATCH`, étendu ici aux 3 routes. | `consignerAudit` (table + ligne, **jamais le secret**) sur création et révocation ; log d'erreur structuré dans les 3 `catch` (motif des autres routes). |
| **T7** | INFO | `scripts/check-api-protection.mjs:8-17,44` | Le script de contrôle « API Protection » considère une route comme protégée dès qu'elle **contient le mot-clé** `refuserSiCleInterneInvalide` (ou `verifierDroit`) — **aucune vérification d'ordre, de contrat ni de session** : la famille `cles-api` « passe » le contrôle alors même que T1 la rend inopérante. | Signaler la limite dans l'en-tête du script (contrôle lexical ≠ contrôle fonctionnel) ; s'appuyer sur un test de contrat (T4) à la place. |
| **T8** | INFO | 3 routes (aucun handler `PUT`/`DELETE`) ; `cles-api/jeton/route.ts:42` | Méthodes non gérées → **405 natif Next** (page générique, hors convention `{ error }`) ; la réponse jeton n'a **pas d'en-tête `Cache-Control: no-store`** (bénin sur un POST, mais la convention l'applique aux secrets). | Accepté ; si souhaité, renvoyer 405 JSON explicite + `no-store` sur l'échange de jeton. |

---

## Route A — `GET/POST /api/cles-api` (route principale registre)

`src/app/api/cles-api/route.ts` (131 lignes) · appelée **S2S** par le conteneur client (`cles-api-registre.ts:46-65`), exempte de session (`proxy.ts:58`).

**Points solides** : `refuserSiCleInterneInvalide(request,"CLES_API_CLE_INTERNE")` en **première instruction** des 2 handlers (L24, L66) — `timingSafeEqual` (`cle-interne.ts:24-29`), **503** si variable absente (jamais d'accès ouvert, conforme D13/AGENTS), 401 sinon ; `verifierDroit` ensuite avec la table/droit justes (`clesApi`/`lecture`/`ecriture`, MATRICE admin-only `autorisation.ts:209-211`, deny-by-default, aucun rôle ad hoc) ; **`request.json()` protégé** → 400 `{error}` (L73-81) ; **`scopeValide` vérifié à la création** (L83-89, liste fermée `api-publique-scopes.ts:7-14`) — *meilleur* que le côté vérification de jeton (T3 de l'audit api-publique) ; `clientId` **UUID validé** en query (L13-15, 400 en L33-38) et en corps (schéma zod) ; existence du client vérifiée → **404** (L91-103) ; **secret affiché une seule fois** (`randomBytes(32)` base64url, L105) et **hashé en base** (`hasherMotDePasse` scrypt, L114) ; **réponse GET à projection explicite** (L43-50) : ni `secretHash`, ni `clientId` ; UPDATE/INSERT Drizzle **paramétrés** ; erreurs JSON `{error}` ; **aucun secret journalisé** (0 `console.*`).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A1 | **P2** | `route.ts:31,52` (GET) et `:95` (POST) vs `cles-api-registre.ts:50,63` + `cle-interne.ts:13` | **`clientId` auto-déclaré dans les deux handlers** : le scoping repose sur un paramètre/corps fourni par l'appelant, sur la base d'un **secret global unique** partagé registre + *tous* les conteneurs (aucune dérivation par client, `docker-compose.prod.yml:34`, `provisionner-client.sh:38,75`). Le commentaire `proxy.ts:57` (« clientId vérifié dans la route elle-même ») décrit un contrôle qui n'existe pas. **IDOR trans-locataire conditionnel** : un conteneur compromis (ou fuite d'un seul `.env`) peut **lister les métadonnées de clés d'un autre locataire** (`GET ?clientId=<autre>`) et en **créer** pour lui. Mitigation actuelle = l'accident de T1 (le 401 bloque tout le monde) ; **corriger T1 sans traiter A1/B2 rouvre l'IDOR**. Recoupement : k9t4 n°3 (P2) — qui relève à juste titre que `coord-audit-parametres-api-20261230.md:104,125` (« aucun risque trans-locataire ») ne protège que le client honnête. | Lier `clientId` côté registre (secret/jeton **par client** signé, ou mapping `clients` vérifié serveur) au lieu de le lire de l'appelant — **à arbitrer avec T1 avant tout correctif** ; ou assumer « réseau interne = confiance » et réécrire `proxy.ts:55-57`. |
| A2 | P3 | `route.ts:42-53` | **GET non borné** : aucun `limit`, ni curseur, ni pagination — dump complet des clés du `clientId`. Volume plafonné en pratique par le nombre de clés d'un client et la projection est déjà minimale (L43-50), d'où P3 (et non P2 comme les dumps de l'audit api-publique). | `.limit(n)` défensif + tri déjà en place (L53) ; documenter le plafond. |
| A3 | P3 | `route.ts:91-124` + `validation.ts:423` | **Création sans quota** : aucun nombre maximum de clés par client, et `scopes: z.array(z.string()).min(1)` **sans `.max()` ni dédoublonnage** → une liste arbitrairement longue/duplicata est stockée en `text[]` (L111) puis **signée dans chaque jeton** (`cles-api/jeton/route.ts:40`) et vérifiée par `includes` sur chaque appel. | `.max(20)` + dédoublonnage sur `scopes`, quota de clés par client (même palier que les autres ressources). |
| A4 | P3 | `cle-interne.ts:13-19` (appels `route.ts:24,66`) + `.env.example:17` | **Garde S2S sans contrôle de qualité du secret** : la variable est acceptée dès qu'elle est non vide — pas de rejet des **placeholders** (`changez-moi-avec-une-valeur-aleatoire-longue` est la valeur d'exemple publique du dépôt), pas de longueur minimale, pas de `trim()` ; `env.ts:66` la déclare en `secret()` mais `verifierEnvAuDemarrage` ne la contrôle pas. Déployée telle quelle, la garde deviendrait contournable par quiconque lit le dépôt (recouvrement r9en P1-3, bng9 P2). | Refuser placeholder/`"   "`/longueur < 32 au point d'usage (503), comme déjà recommandé pour `brevo/reserver-envoi`. |
| A5 | INFO | `route.ts:24-28,66-70` | **Ordre des gardes correct** : clé interne **d'abord** (fail-closed 503 si non configuré), droit **ensuite** — un navigateur ne peut pas fournir `x-cle-interne` (secret serveur), un appelant S2S sans session est rejeté (→ T1). La route ne fait jamais d'accès ouvert. | — |
| A6 | INFO | `docs/etat-courant.md:89` | Documentation **obsolète** : « GET : `clientId` requis mais **non validé UUID** » — la validation existe (`route.ts:13-15,30-39` → 400). Idem `phase-3-plan-developpement.md:27` et `constats-securite-routes-6` (cf. T1). | Mettre à jour les 3 documents après arbitrage T1. |

**Route A : 0 P1 / 1 P2 / 3 P3 / 2 INFO** (T1, T2, T4, T6 en transverse).

---

## Route B — `PATCH /api/cles-api/[id]` (révocation)

`src/app/api/cles-api/[id]/route.ts` (64 lignes) · appelée S2S par `cles-api-registre.ts:67-82`.

**Points solides** : garde S2S en tête (L22-23) + `verifierDroit(…,"ecriture")` (L25-26) ; **`request.json()` protégé** → 400 (L30-34) ; `revocationSchema` avec `clientId` **UUID** via `validerCorps` → 400 `{error}` (L35-38) ; `UPDATE` **paramétré** avec `WHERE id AND clientId` (L45-50), projection `.returning({id})` stricte ; **404 constant** « Clé introuvable » pour id inexistant *et* clientId différent (pas d'oracle différencié, L59-61) ; **204 sans corps** — aucun secret ni `secretHash` (le secret n'est manipulé nulle part dans cette route) ; messages statiques ; idempotence **HTTP** (204 à chaque appel).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B1 | **P2** | `route.ts:28,47,52-57` | **`id` de chemin non validé en UUID** : `const { id } = await params` puis `eq(clesApi.id, id)` → pour un id malformé, Postgres lève `invalid input syntax for type uuid`, attrapé par le `catch` L52 → **500** « Erreur lors de la révocation » au lieu de 400/404 (le même `catch` masque aussi une vraie erreur DB). Code HTTP trompeur + bruit d'alerte/monitoring (recoupement k9t4 n°2). | `z.string().uuid()` sur `params.id` **avant** la requête → 404 (ou 400) constant ; garder le `catch` DB mais le journaliser (T6). |
| B2 | **P2** | `route.ts:10-12,14-17,47-49` | **`clientId` auto-déclaré au corps** (identique à A1) : le `WHERE` filtre `clientId` fourni par l'appelant, non dérivé d'une identité — le commentaire L14-17 (« pour qu'un client ne puisse révoquer que **ses propres** clés ») promet un cloisonnement **inexistant** (secret global unique partagé, cf. A1). Un conteneur compromis peut révoquer les clés d'un autre locataire ; mitigé aujourd'hui *par accident* par T1. | Cf. A1 : liaison du `clientId` côté registre, **avant** de corriger T1 ; sinon réécrire le commentaire. |
| B3 | P3 | `route.ts:44` | **Révocation non idempotente sur l'horodatage** : `.set({ revoqueeLe: new Date() })` sans `isNull(clesApi.revoqueeLe)` — un second PATCH **réécrit la date d'origine** (le statut, lui, reste idempotent : 204). La date révocable est un élément d'investigation de compromission (recoupement k9t4 n°4). | Ajouter `isNull(revoqueeLe)` au `WHERE` et conserver 204 si la clé existe. |
| B4 | INFO | `route.ts:14-17` vs `schema.ts:230-232` | La route documente elle-même la limite : « Irréversible… refuse tout nouveau jeton » — elle ne parle que des **nouveaux** jetons ; la fenêtre sur les jetons déjà émis (1 h) est documentée en base (`schema.ts:230-232`) et traitée en T3. | Conserver si le compromis assumé convient ; sinon T3. |

**Route B : 0 P1 / 2 P2 / 1 P3 / 1 INFO** (T1, T3, T4, T6 en transverse).

---

## Route C — `POST /api/cles-api/jeton` (échange secret → jeton Bearer)

`src/app/api/cles-api/jeton/route.ts` (43 lignes) · **endpoint public** (`proxy.ts:58`), appelé par l'outil tiers ; l'authentification **est** le secret (D1), jamais une session — absence de `verifierDroit` et de `refuserSiCleInterneInvalide` = **déviation volontaire documentée** (commentaire L9-14), pas un oubli.

**Points solides** : `cleApiJetonSchema` (clientId **UUID** + secret min 1) via `validerCorps` → 400 `{error}` (L16-19) ; **filtre `isNull(revoqueeLe)`** (L25) → une clé révoquée ne tire plus de jeton ; comparaison par `verifierMotDePasse` = **scrypt + sel aléatoire + `timingSafeEqual` avec garde de longueur** (`auth.ts:19-27`) ; **401 unique** « Clé invalide ou révoquée » (L32) : ni oracle de révocation, ni distinction client inconnu/secret faux *par le contenu* ; réponse = `{jeton, expiresAt, scopes}` uniquement — **aucun secret, aucun `secretHash`** ; requêtes Drizzle paramétrées ; `derniereUtilisation` borné à la clé trouvée (L35-38).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| C1 | P3 | `route.ts:16` | **`await request.json()` non protégé** : corps malformé → `SyntaxError` non attrapé → **500** (page générique Next) au lieu de **400 `{error}`** — seul écart du périmètre à la convention (les 2 autres routes canonnent : `route.ts:73-81`, `[id]/route.ts:30-34` ; cf. T5 de l'audit api-publique). | Canner `request.json()` (motif des routes sœurs). |
| C2 | P3 | `route.ts:22-29,35-40` vs `jeton-api-publique.ts:92-96` | **Requêtes DB et signature non canées** : exception Drizzle ou `clePrivee()` qui **throw** si `API_PUBLIQUE_CLE_PRIVEE` absente/invalide → 500 non-JSON sans trace ; de plus `derniereUtilisation` est **commité avant la signature** : un échec en aval annule l'émission alors que le secret était bon. | `try/catch` → 500 `{error}` JSON + journal (T6) ; ordonner signature puis mise à jour (ou mettre à jour en best-effort). |
| C3 | P3 | `route.ts:40` vs `validation.ts:420-424` + `api-publique-scopes.ts:18-20` | **Aucun filtre `scopeValide` à l'émission** : `signerJetonApiPublique(clientId, trouvee.scopes)` signe les scopes **tels quels depuis la colonne `text[]`**. Aujourd'hui sans effet (scopes validés à la création, `route.ts:83-89`), mais si la liste fermée se resserre, d'anciennes clés continuent de faire signer des scopes **retirés** — même lacune que le P3/m7q9 « MATRICE jamais consultée pour un jeton Bearer ». | `trouvee.scopes.filter(scopeValide)` à l'émission (une ligne, fail-closed) + test. |
| C4 | INFO | `route.ts:9-14,25,32,40` | **Déviations assumées et correctes** : pas de session (l'auth EST le secret), pas de clé interne (l'appelant est un tiers) ; pas d'oracle de révocation ; `clientId` re-vérifié à la vérification du jeton (`autorisation.ts:327`) ; signature Ed25519 **verify-then-parse** (`jeton-api-publique.ts:133-153`). | — |
| C5 | INFO | `route.ts:35-38` | `derniereUtilisation` n'est mis à jour **qu'à l'émission d'un jeton**, jamais à l'usage réel des appels Bearer → la colonne affichée dans l'UI (`route.ts:47`) signifie en fait « dernier tirage de jeton » (déjà noté C1 de l'audit api-publique). | Renommer/documenter le champ ou le mettre à jour côté vérification. |

**Route C : 0 P1 / 0 P2 / 3 P3 / 2 INFO** (T2, T4, T6 en transverse — son P1 est le rate-limit transverse).

---

## Interactions demandées

### 1. T-023 (révocation des jetons) — **interaction confirmée, chaîne incomplète des deux côtés**

- **Côté émission** : `cles-api/jeton/route.ts:40` émet un `jti` (`jeton-api-publique.ts:113`) mais **ne le persiste nulle part** (aucune colonne `cles_api`, `schema.ts:233-244`) ; le payload n'embarque **pas `cleId`** → impossible de révoquer « par clé ».
- **Côté révocation** : `cles-api/[id]/route.ts:42-51` ne fait que `UPDATE revoqueeLe` — **n'appelle jamais `revoquerJetonApiPublique`** (0 appelant hors tests) et ne connaît aucun `jti`.
- **Côté vérification** : `verifierJetonApiPublique` consulte bien la `Map` de révocation (`jeton-api-publique.ts:164-167`) — **mais rien ne l'alimente**, et le store est **mémoire par process** : le registre central qui révoque ≠ conteneurs clients qui vérifient.
- **Compromis double** : (a) T1 empêche le `PATCH` d'atteindre la base (401 → 503), (b) même débloqué, il ne ciblerait que `revoqueeLe` → **fenêtre de 1 h sur les jetons en circulation** (documentée `schema.ts:230-232`). T-023 est marqué **FAIT** (`coord-tasks.md:37`, commit `5c5e90d`) alors que l'alimentation reste à faire → **lignes 37 et 89 de `coord-tasks.md` à ré-qualifier**.

### 2. Audit `parametres-api` (chaîne `x-cle-interne` cassée → 401 → 503) — **confirmé et réévalué en P1**

- Chaîne exacte revalidée ligne à ligne : `cles-api-registre.ts:36` envoie `x-cle-interne` **sans cookie** → `refuserSiCleInterneInvalide` = `null` (L24/66/22) → `verifierDroit` lit `cookies.session` absent → **401** (`autorisation.ts:293-295`) → `appelRegistre` `!reponse.ok` → `undefined` (`cles-api-registre.ts:39`) → `listerMesClesApi`/`creerMaCleApi` = `undefined` → **503** (`parametres-api/cles/route.ts:16-21,47-52`) ; pour la révocation, `revoquerMaCleApi` = `false` (`:78`) → **503** (`[id]/route.ts:14-19`).
- **Écart de sévérité** : l'audit `parametres-api` classe A1 en **P2** (« échec sûr, rien ne fuit ») ; je classe le **même** constat en **P1** (T1) parce que l'impact n'est pas seulement la disponibilité de l'écran : **la capacité de révoquer un secret compromis est nulle** (k9t4 n°1, 3ouu audit 15, `m7q9` scénario B partagent ce classement ; r9en C5 reste en P2). C'est un **désaccord de sévérité documenté, à trancher par COORD1** — pas un nouveau constat.
- **Point de vigilance commun** : les deux audits convergent sur le fait que le correctif probable (retirer `verifierDroit`, comme suggéré dans `parametres-api` A1) **doit être couplé** au traitement de l'autodéclaration `clientId` (A1/B2 ici, k9t4 n°3), sinon il transforme un bug de disponibilité en IDOR trans-locataire.

---

## Bilan global

| Sévérité | Routes (A-C) | Transverse (T1-T8) | **Total** |
|----------|--------------|--------------------|-----------|
| **P1** | 0 | 2 (T1, T2) | **2** |
| **P2** | 3 (A1, B1, B2) | 2 (T3, T4) | **5** |
| **P3** | 7 (A2-A4, B3, C1-C3) | 2 (T5, T6) | **9** |
| **INFO** | 5 (A5-A6, B4, C4-C5) | 2 (T7, T8) | **7** |
| **Total** | **15** | **8** | **23** |

**Chiffres exacts : 2 P1 / 5 P2 / 9 P3 / 7 INFO = 23 constats.**
Répartition : A `0/1/3/2` (6) · B `0/2/1/1` (4) · C `0/0/3/2` (5) · transverse `2/2/2/2` (8).

### Points solides (non retenus comme constat)

- **4/4 handlers** avec garde de clé interne ou (C) déviation documentée ; **3/3** avec `refuserSiCleInterneInvalide` en **première instruction** pour les routes S2S — `timingSafeEqual`, 503 si variable absente (D13), 401 sinon.
- **MATRICE `clesApi` = administrateur seul** (`autorisation.ts:209-211`), deny-by-default, aucun contrôle de rôle ad hoc ; `verifierDroit` bien paramétré table/droit sur les 3 concerned handlers.
- **Validation zod `validerCorps` sur 4/4 handlers** ; `request.json()` **protégé 3/4** (seul écart : C1) ; `clientId` **UUID** partout où il est exigé (query + 2 corps) ; erreurs JSON `{error}` en 400/401/403/404/500/503 ; **aucun champ date** dans le périmètre → `dateSchema`/`AAAA-MM-JJ` non applicable (les timestamps `revoqueeLe`/`createdAt`/`derniereUtilisation` sont produits côté serveur).
- **Cycle de vie** : secret affiché **une seule fois** (201) et **hashé scrypt** en base ; GET **sans `secretHash`** (projection explicite) ; révocation **scopée** `id + clientId`, **404 compté sur lignes**, **204** sans corps, **idempotence HTTP** ; un jeton n'est jamais émis pour une clé révoquée (`isNull(revoqueeLe)`).
- **Exposition** : **0 `console.*`**, **0 secret** dans les réponses/logs, `x-cle-interne` jamais journalisée, 401 unique sur l'échange de jeton (pas d'oracle de révocation), requêtes Drizzle entièrement paramétrées ; `scopeValide` vérifié à la **création** (meilleur que le côté vérification de jeton).
- **Tests** : 11 tests verts sur 2 fichiers, mock DB propre (chaîne `update().set().where().returning()`), vérifient l'absence d'appel DB en cas de refus — *mais* mockent les deux gardes (→ T4).

### Les 2 P1 à corriger en priorité (aucun GO demandé, audit lecture seule)

1. **T1 — chaîne à double verrou contradictoire sur les 3 handlers S2S** (`cles-api/route.ts:24-28,66-70`, `[id]/route.ts:22-26` vs `cles-api-registre.ts:36,74`) : liste/création/révocation inopérantes (401 → 503) et **révocation de clé compromise impossible**. Fix : arbitrage COORD1 (retirer `verifierDroit` *ou* identité signée) **couplé** au traitement de l'autodéclaration `clientId` (A1/B2), puis correction de `proxy.ts:55-57` et des 3 documents contradictoires.
2. **T2 — aucun rate-limit sur `POST /api/cles-api/jeton`** (endpoint public, 0 occurrence du limiteur) + `scryptSync` synchrone par clé candidate : brute-force à débit illimité, DoS d'event-loop sur le registre, oracle de timing sur `clientId`. Fix : `limiteur` par `clientId`+IP **après** libération de **T-024** (locké), + `scrypt` asynchrone en attendant.

### Interdictions respectées

- Aucun fichier hors `docs/coord-audit-cles-api-20261230.md` créé/édité ; aucun fichier `src/` modifié ; **aucun lock posé ni libéré** (les 74 `docs/lock-*.md` n'ont été que lus) ; aucun commit ; aucune commande npm (uniquement `git branch --show-current`, `git status`, `git ls-files`, `git log -- <chemins>`, lectures/greps/globs/PowerShell en lecture) ; **aucune question posée à l'utilisateur**.
