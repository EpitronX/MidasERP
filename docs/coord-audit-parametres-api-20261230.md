# Audit P1 lecture seule — Routes `src/app/api/parametres-api/**` (2026-12-30)

- **Périmètre** : routes proxy conteneur client → registre central `src/app/api/parametres-api/**` (2 fichiers, 3 handlers), enjeu D13, modèle `docs/coord-audit-sav-20261230.md`.
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question posée à l'utilisateur. **Seul fichier créé : `docs/coord-audit-parametres-api-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).
- **Légende** : **P1** = exploitable sans condition rare · **P2** = faille réelle sous conditions précises (ou panne D13 silencieuse documentée) · **P3** = robustesse/convention·sécurité défensive · **INFO** = documentation/comportement assumé.

---

## Étape 0 — Arbre exact des routes et contrôle des locks

### Arbre (glob `src/app/api/parametres-api/**`, 2 fichiers `route.ts`, 3 handlers)

```
src/app/api/parametres-api/
└── cles/
    ├── route.ts                  GET (L11-24) / POST (L26-55)
    └── [id]/
        └── route.ts              PATCH (L5-22)
```

Aucun autre fichier dans le dossier (pas de `DELETE`, pas de `PUT`, pas de sous-route `jetons/` ici — contrairement à ce que mentionne `docs/constats-securite-routes-2-2026-12-28.md:13` qui cite `parametres-api/jetons/route.ts` : **ce fichier n'existe pas** dans l'arbre actuel). Consommateurs UI : `src/app/parametres-api/nouvelle/nouvelle-cle-form.tsx:39` (POST) et `src/app/parametres-api/bouton-revocation-cle.tsx:13` (PATCH).

### Contrôle des locks — scan LIVE (y compris untracked `??`)

- **`git status --porcelain`** : 6 locks **untracked** présents (`lock-audit-3ouu-cles-api-route`, `lock-audit-e9ad-lieux-id-route`, `lock-audit-hdz4-chatter-pieces-jointes`, `lock-audit-hdz4-utilisateurs-mentionnables`, `lock-t036-brevo-quota`, `lock-t037-erreurs`) + locks trackés modifiés — **tous analysés**.
- **Grep du périmètre `parametres-api` dans TOUS les `docs/lock-*.md` (trackés + untracked)** → **0 occurrence**. Grep `cles-api-registre` → **0 occurrence**. Grep `cles` → **4 occurrences, toutes** dans `docs/lock-audit-3ouu-cles-api-route.md:1,5,11,12` : périmètre déclaré = **`src/app/api/cles-api/route.ts` (registre central), fichier unique, hors `src/app/api/parametres-api/**`** ; statut final **libéré** (« audit P1 livré 2026-12-30T16:19:39+01:00 »).
- **Locks actifs au moment du scan final (statut `locké`)** : `4035-stripe-lib`, `e9ad-lieux-id`, `efje-feature-flags`, `hdz4-chatter-mentions-lu`, `hdz4-chatter-pieces-jointes`, `hdz4-store-revue`, `hdz4-store-signalements-id`, `hdz4-utilisateurs-mentionnables`, `v0hf-budget-id`, `t024-limiteur-multi-instance`, `t025-migration-doublon-0022`, `t035-modules-client`, `t036-brevo-quota`, `t037-erreurs` — **tous hors périmètre** (cibles : stripe, lieux, feature-flags, chatter, store, utilisateurs/mentionnables, budget, limiteur, migration 0022, modules-client, brevo-quota, erreurs).

**Résultat : 0 route exclue, aucun conflit de lock, périmètre intégralement auditable (2/2 fichiers, 3/3 handlers).**

---

## Méthode et contexte d'architecture (indispensable à la lecture des constats)

- **Fichiers lus (intégral)** : les 2 routes ; en contexte : `src/lib/cles-api-registre.ts` (82 l., proxy client→registre), `src/lib/rbac-middleware.ts` (113 l.), `src/lib/autorisation.ts` (MATRICE `clesApi` L207-211, `verifierDroit` L286-302), `src/lib/validation.ts` (`cleApiCreationSchema` L420-424, `validerCorps` L739+), `src/lib/api-publique-scopes.ts`, `src/proxy.ts` (L1-60+), côté registre : `src/app/api/cles-api/route.ts` (131 l.) et `src/app/api/cles-api/[id]/route.ts` (64 l.) — contexte de lecture sous `lock-audit-3ouu` **libéré**.
- **Grille** : 1) auth/RBAC + transmission de secrets, 2) D13 (registre absent/injoignable/timeout/fuite d'erreur), 3) validation zod + erreurs JSON, 4) exposition (SSRF, données, méthodes).
- **Le fait central** : les 3 handlers sont protégés **par eux-mêmes** (contrairement aux routes SAV du modèle) :
  - `src/proxy.ts:81-88` : `/api/parametres-api/*` n'est **pas** dans `CHEMINS_PUBLICS` (`proxy.ts:8-63`) → toute requête sans cookie `session` valide reçoit 401 avant d'atteindre la route.
  - `src/proxy.ts:96-99` + `src/lib/rbac-middleware.ts:38` : filet RBAC centralisé sur le préfixe `/api/parametres-api/cles` → table `clesApi` (MATRICE `autorisation.ts:209-211` : **`administrateur` uniquement**, les 3 droits) → 403 pour tout autre rôle.
  - Chaque handler appelle `verifierDroit` en tête (`cles/route.ts:12,27`, `[id]/route.ts:9`) → deny-by-default 401/403 JSON (`autorisation.ts:293-299`).
  - **Le seul secret qui transite est `x-cle-interne`** (`cles-api-registre.ts:22-24`), envoyé **serveur→serveur vers `REGISTRE_URL` uniquement**, jamais vers le navigateur ; `clientId` et `REGISTRE_URL` ne figurent dans aucune réponse (`CleApi` type L5-12 sans `clientId` ; POST relaie `{id,nom,scopes,createdAt,secret}`).

---

## Route A — `GET /api/parametres-api/cles`

`src/app/api/parametres-api/cles/route.ts` (55 lignes, handler GET L11-24)

### Points solides

- `verifierDroit(request, "clesApi", "lecture")` en tête (`route.ts:12-13`) + double filet proxy (`proxy.ts:96-99`, `rbac-middleware.ts:38,108-110`).
- **D13 respecté sur l'absence de registre** : `configuration()` fail-closed si `REGISTRE_URL`/`CLIENT_ID`/`CLES_API_CLE_INTERNE` manquant (`cles-api-registre.ts:14-20`) → `undefined` → **503 `{ error: "Registre central injoignable ou non configuré." }`** (`route.ts:16-21`) — message générique, ni stack, ni URL interne, ni clé.
- **Timeout borné** : `AbortSignal.timeout(5000)` (`cles-api-registre.ts:37`) + `try/catch` → `undefined` (L33-43) : aucun blocage indéfini, aucune exception propagée.
- Exposition minimale : la liste est **filtrée par `clientId` côté registre** (`cles-api/route.ts:52` `eq(clesApi.clientId, clientId)`) avec projection sans `secretHash` (L44-49) — seul le conteneur du client voit ses propres clés, aucun secret.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A1 | **P2** | `route.ts:15-21` + `cles-api-registre.ts:46-52` ; registre `src/app/api/cles-api/route.ts:24-28` | **Chemin nominal cassé (panne D13 silencieuse, fail-closed)** : le proxy n'envoie que `x-cle-interne` (aucun cookie session) ; le registre passe `refuserSiCleInterneInvalide` puis tombe sur `verifierDroit(request,"clesApi","lecture")` qui lit le cookie `session` absent → **401** → `!reponse.ok` → `undefined` → **503** côté client. L'admin valide pourtant localement. Déjà documenté non corrigé : `coord-coord-20261230-000813-m7q9-report.md:95` (Scénario A). Sécurité : échec sûr (rien ne fuit) ; disponibilité : écran liste toujours en 503. | Aligner le contrat S2S des 3 routes registre `cles-api` : retirer `verifierDroit` et conserver `refuserSiCleInterneInvalide` (recommandation RIAT `m7q9-report.md:98`), le contrôle `administrateur` restant garanti côté client. |
| A2 | P3 | `route.ts:15,23` ; `cles-api-registre.ts:40` | **Réponse registre non validée** : `(await reponse.json()) as T` — cast de type sans schéma zod ; `NextResponse.json(liste)` relaie tel quel au navigateur. Si le registre renvoie un objet/JSON inattendu en 200, la route le transmet (contenu arbitraire de l'admin admin) et/ou fait planter le consommateur serveur `/parametres-api` (`.map`, cf. RIAT P2). Violation D13 « repli propre sur forme invalide ». | Valider avec un schéma zod `z.array(cleApiSchema)` ; `undefined` (→ 503) sur forme invalide + log. |
| A3 | INFO | `route.ts:12-13,16-21` | Auth/RBAC et fuite d'erreur conformes : 401/403 JSON, 503 générique, aucune donnée registre au-delà du besoin (pas de `clientId`, pas de `secretHash`). | — |

**Route A : 0 P1 / 1 P2 / 1 P3 / 1 INFO.**

---

## Route B — `POST /api/parametres-api/cles`

`src/app/api/parametres-api/cles/route.ts` (55 lignes, handler POST L26-55)

### Points solides

- `verifierDroit(request, "clesApi", "ecriture")` en tête (`route.ts:27-28`) + double filet proxy/RBAC (identique à A3).
- **Validation zod complète** : `validerCorps(cleApiCreationSchema.omit({ clientId: true }), await request.json())` → 400 `{ error }` (`route.ts:30-36`) — `nom` trim 1-200, `scopes` ≥1 (`validation.ts:420-424`) ; `validerCorps` (`validation.ts:739+`) renvoie `{ error }` conforme AGENTS.md.
- **Liste fermée des scopes** : `scopeValide` sur chaque scope → 400 `Scope(s) inconnu(s) : …` (`route.ts:38-44`), copie conforme du filtre registre (`cles-api/route.ts:83-89`).
- **`clientId` PAS auto-déclaré** (contrairement au SAV) : omis du schéma (`omit({clientId:true})`, `route.ts:31`) et forcé côté serveur depuis `process.env.CLIENT_ID` (`cles-api-registre.ts:63`) — l'utilisateur ne peut cibler qu'un autre locataire ; le registre re-vérifie l'existence du client (404, `cles-api/route.ts:98-103`).
- **D13** : 503 générique sur registre absent/injoignable (`route.ts:46-52`), timeout 5 s + catch (`cles-api-registre.ts:33-43`), aucun détail fuité.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B1 | **P2** | `route.ts:46-52` ; registre `cles-api/route.ts:69-70` | **Chemin nominal cassé (même racine que A1)** : registre → `verifierDroit` sans session → **401** → `undefined` → **503 « Registre central injoignable ou non configuré. »** alors que le registre est joignable et la clé interne bonne : **aucune clé créable depuis l'UI** (`nouvelle-cle-form.tsx:39`). Fail-closed, message générique (pas de fuite), mais le message est **factuellement faux** (indisponibilité affichée pour un refus d'auth). Documenté non corrigé : `m7q9-report.md:95`. | Même fix que A1 (contrat S2S registre), + journaliser côté client la différence `401 registre` vs `timeout` pour éviter le diagnostic faux. |
| B2 | P3 | `route.ts:32` | **`await request.json()` hors `try/catch`** : corps non-JSON → exception → **500** Next hors convention `{ error }` (AGENTS.md), alors que le 400 « Corps JSON invalide » est implémenté côté registre (`cles-api/route.ts:73-81`) et que le pattern `try/catch` existe déjà dans ce même dossier. | `try { … } catch → 400 {"error":"Corps JSON invalide"}` (patron `cles-api/route.ts:73-81`). |
| B3 | P3 | `route.ts:38-44` ; `validation.ts:423` | **Filtre `scopeValide` dupliqué** (copié-collé du registre) et **hors schéma zod** : `scopes: z.array(z.string()).min(1)` sans enum ni déduplication ni borne — l'invariant « liste fermée » repose sur la mémoire des deux implémenteurs ; doublons acceptés. Déjà signalé : `az2a-report.md:122-141`. | Helper unique `filtrerScopesInvalides` partagé (registre + proxy) ou `z.array(z.enum(SCOPES_API_PUBLIQUE_DISPONIBLES))`. |
| B4 | P3 | `route.ts:26-55` | **Aucun rate-limit/limiteur** sur la création de clés (ni `estLimite`, patron `brevo/reserver-envoi`) : un admin compromis (ou un script en boucle) peut créer un volume illimité de clés + de secrets affichés. Impact contenu : session admin requise + quota non applicatif ici. | Brancher `limiteur` (clé par utilisateur) sur le POST. |
| B5 | INFO | `route.ts:54` | Le **201 renvoie `secret` en clair** au navigateur — usage unique assumé et nécessaire (affichage une seule fois ; seul `secretHash` est stocké, `cles-api/route.ts:105-114`). Pas de `clientId` ni `REGISTRE_URL` dans la réponse. | — |

**Route B : 0 P1 / 1 P2 / 3 P3 / 1 INFO.**

---

## Route C — `PATCH /api/parametres-api/cles/[id]`

`src/app/api/parametres-api/cles/[id]/route.ts` (22 lignes, handler PATCH L5-22)

### Points solides

- `verifierDroit(request, "clesApi", "suppression")` en tête (`route.ts:9-10`) + double filet proxy/RBAC (`rbac-middleware.ts:38` correspond au préfixe).
- **D13** : `revoquerMaCleApi` → `false` sur registre absent/injoignable/timeout/erreur → **503 `{ error: "Révocation impossible (registre injoignable ou clé introuvable)." }`** (`route.ts:14-19`) — message générique, aucun détail fuité ; timeout 5 s + `try/catch` (`cles-api-registre.ts:71-81`).
- Réponse de succès **204 vide** (`route.ts:21`) : aucune donnée relaie.
- Le `clientId` envoyé au registre est fixé depuis l'env (`cles-api-registre.ts:75`) et **re-filtré en base côté registre** (`cles-api/[id]/route.ts:46-50` `and(eq(id), eq(clientId))`) → un conteneur ne peut révoquer que ses propres clés (contrairement au SAV auto-déclaré).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| C1 | P3 | `route.ts:12-13` ; `cles-api-registre.ts:72` | **`id` non validé ni encodé** : lu directement depuis `params` sans schéma zod (pas `z.string().uuid()`, pas `encodeURIComponent`) puis interpolé dans `fetch(\`${urlRegistre}/api/cles-api/${id}\`)` **avec l'en-tête privilégié `x-cle-interne`** → injection de chemin/requête dans l'URL interne (`../`, `?`, `#` normalisés par `URL`) : un admin peut faire émettre au conteneur une requête **PATCH vers n'importe quel chemin sous `REGISTRE_URL`** avec la clé interne. Impact contenu : base URL fixe (env, pas de SSRF externe), corps fixé `{"clientId":…}`, routes registre concernées elles-mêmes gardées par clé interne + `clientId` filtré. Déjà signalé : `RIAT-report.md:96`. | `z.string().uuid()` → 400 sinon + `encodeURIComponent(id)`. |
| C2 | P3 | `route.ts:14-19` ; `cles-api-registre.ts:78` | **aplatissement de tous les statuts non-2xx en 503** : `return reponse.ok` écrase 404 « Clé introuvable », 401 (réfus S2S) et 500 en « registre injoignable » — diagnostic faussé (révocation d'urgence annoncée comme panne registre), corps d'erreur registre ignoré, aucun log. Déjà signalé : `RIAT-report.md:97`. | Retour discriminé (`ok`/`introuvable`/`indisponible`) ; 404 → 404, 401/403 → 502/403, log serveur. |
| C3 | P3 | `route.ts:9` vs `rbac-middleware.ts:82-84` | **Droit divergent route ↔ filet** : la route exige `clesApi:suppression` alors que `droitPourMethode("PATCH")` mappe → `ecriture`. Sans conséquence aujourd'hui (MATRICE `clesApi` réserve les 3 droits à `administrateur`, `autorisation.ts:209-211`) mais écart latent si la matrice se différencie : le filet laisserait passer un rôle qui a `ecriture` sans `suppression`. Déjà signalé : `22s8-report.md:113`. | Règles ordonnées `{ motif, methodes, table, droit }` prioritaires sur `droitPourMethode`, ou droit déclaré par la route (manifeste partagé). |
| C4 | INFO | `route.ts:5-22` | Auth, timeout, absence de fuite et 204 conformes ; `PATCH` seule méthode exposée (405 Next sur `DELETE`/`PUT`). | — |

**Route C : 0 P1 / 0 P2 / 3 P3 / 1 INFO.**

---

## Constats transversaux (toutes routes)

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| T1 | P3 | `cles-api-registre.ts:40` ; consommateur `src/app/parametres-api/page.tsx` | **Aucune validation de forme des réponses registre** (`as T`), y compris `creerMaCleApi` (objet sans `secret` → 201 incohérent) — même racine que A2, déjà tracée P2 par RIAT pour la page (`RIAT-report.md:93`). D13 « repli propre » non garanti sur forme invalide. | Schémas zod sur les 3 retours, `undefined` sur invalide + log. |
| T2 | INFO | `cles-api-registre.ts:15,34,50,60,72` | **SSRF : hôte de destination non contrôlable** — `REGISTRE_URL` lue uniquement en env serveur, chemins en dur (`/api/cles-api`), seule l'entrée `id` est dynamique (→ C1). Aucune URL ni secret exposé au navigateur (`route.ts:7-10`). | — |
| T3 | INFO | `cles-api-registre.ts:14-24,50,63,75` ; `cles-api/route.ts:52` ; `cles-api/[id]/route.ts:48` | **`clientId` vérifié à chaque maillon** (fixé env côté client, filtré en base côté registre) — **contrairement au SAV auto-déclaré** (modèle A1/A2) : aucun risque de lecture/écriture trans-locataire sur ce périmètre. | — |
| T4 | INFO | arbre Étape 0 | **Méthodes** : GET, POST, PATCH uniquement ; aucune DELETE/PUT ; toutes les erreurs de validation sont JSON `{ error }` (400/401/403/503) sauf B2 (500). | — |
| T5 | INFO | `proxy.ts:8-63,81-88,96-99` ; `rbac-middleware.ts:38` | Double authentification (session proxy + `verifierDroit` dans la route) + filet RBAC central — redondance conforme au design ; `/api/cles-api` (registre) est public dans le proxy mais **`/api/parametres-api/*` ne l'est pas**. | — |

---

## Bilan global (chiffres exacts)

- **Routes du périmètre** : 2 fichiers `route.ts` · **3 handlers** (GET, POST, PATCH) · **0 route exclue** (0 lock actif ne couvre `src/app/api/parametres-api/**` ; seul lock voisin `lock-audit-3ouu-cles-api-route` vise `src/app/api/cles-api/route.ts` et est **libéré**).
- **Constats** : **0 P1 · 2 P2 · 8 P3 · 6 INFO** = **16 constats**.
  - **P2 (2)** : A1, B1 — même racine unique : contrat S2S registre cassé (`verifierDroit` sans session côté registre) → 401 → 503 systématique, fail-closed, fonctionnalités création/liste/révocation de clés inutilisables depuis l'UI ; déjà documenté non corrigé (`m7q9-report.md:95-98`).
  - **P3 (8)** : A2 (réponse registre non validée), B2 (`request.json()` hors try/catch → 500), B3 (`scopeValide` dupliqué hors zod), B4 (pas de rate-limit création), C1 (`id` non validé → injection de chemin avec `x-cle-interne`), C2 (aplatissement 503), C3 (droit route ≠ droit filet PATCH), T1 (casts `as T` sans schéma).
  - **INFO (6)** : A3, B5, C4, T2 (SSRF maîtrisé), T3 (clientId vérifié — conforme vs SAV), T4 (méthodes/erreurs), T5 (double auth).
- **D13** : absence/injoignabilité du registre = repli 503 `{error}` générique avec timeout 5 s sur les 3 handlers (**conforme**, aucun stack/URL interne/jeton fuité) ; **mais** le chemin nominal est cassé (P2 A1/B1) et la forme des réponses n'est pas validée (A2/T1).
- **Secrets** : seul `x-cle-interne` transite, serveur→serveur, vers `REGISTRE_URL` seule ; `CLIENT_ID`/`REGISTRE_URL` jamais exposés ; `secret` de clé renvoyé une seule fois en 201 (usage assumé).
