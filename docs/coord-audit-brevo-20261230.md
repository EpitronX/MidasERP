# Audit P1 lecture seule — `src/app/api/brevo/**` + webhook restant `src/app/api/webhooks/dispatch` (2026-12-30)

- **Périmètre** : (a) arbre exact `src/app/api/brevo/**` = **1 fichier** (`reserver-envoi/route.ts`, 165 l., T-029) ; (b) `src/app/api/webhooks/dispatch/route.ts` (21 l.) — les 3 autres routes webhook (`universign`, `abonnements`, `abonnements/[id]`) sont **déjà auditées** (cf. Étape 0) → **aucune route webhook « restante non couverte »** ; `dispatch` retenu comme cible assignée.
- **Branche** : `phase-2-conception-design` — conforme (`git branch --show-current`).
- **Changement** : **aucun** (0 ligne modifié sous `src/`, `drizzle/`, `scripts/`, aucun lint/test/tsc/build lancé, aucun commit). Seul ce rapport est créé (`docs/coord-audit-brevo-20261230.md`).
- **Gate / lock (Étape 0, 3 passages)** : **cibles libres, 0 route exclue, STOP non déclenché** — détail ci-dessous.
- **Modèle de rapport** : `docs/coord-audit-auth-20261230.md` (sévérités P1/P2/P3/INFO, `fichier:ligne`, synthèse chiffrée en fin).
- **Convention de sévérité** : **P1** = invariant de sécurité non tenu sur le point d'entrée ; **P2** = faille réelle à impact limité ; **P3** = robustesse/convention/observabilité ; **INFO** = conforme ou sans objet.

---

## Étape 0 — arbre exact, locks (3 passages), antériorité

### Arbre exact des routes

| # | Fichier | Lignes | Handlers | Tests colocalisés |
|---|---|---|---|---|
| 1 | `src/app/api/brevo/reserver-envoi/route.ts` | 165 | `POST` (l.74) | 0 |
| 2 | `src/app/api/webhooks/dispatch/route.ts` | 21 | `POST` (l.8) | 0 |

**Total : 2 routes, 2 handlers (2 POST), 186 lignes, 0 test colocalisé.** `src/app/api/brevo/**` ne contient **que** `reserver-envoi` (glob : 1 entrée) ; `src/app/api/webhooks/**` contient `universign`, `dispatch`, `abonnements`, `abonnements/[id]` (4 entrées).

### Vérification des locks (`docs/lock-*.md`, 3 passages — environnement concurrent)

- **Passage 1** : **79** fichiers ; **passage 2** (fin d'audit) : **82** fichiers (créations en direct) ; **passage 3 (final, après rédaction)** : **83** fichiers (`lock-audit-3ouu-documents-route`, `lock-audit-23vr-creer-editeur` créés en cours de session, hors périmètre). Statut relu dans chaque fichier (grep insensible à la casse).
- **~11 locks actifs** au passage 2 (`statut` ≠ libéré) : `t024-limiteur-multi-instance`, `t025-migration-doublon-0022`, `t035-modules-client`, `23vr-instrumentation-client`, `efje-modeles-questionnaires`, `c411-traduction`, `c411-diffusion`, `c411-modules-sandbox`, `c411-chatter-stockage`, `4b17-modules-capacites`, `3ouu-moi-documents-route`.
- **Grep périmètre sur TOUS les locks** (motifs `reserver-envoi`, `webhooks/dispatch`, `api/brevo`) : **4 fichiers** seulement, **tous `libéré`** :
  - `lock-t029-brevo-reserver.md:6` → `Statut: libéré` (QA GO, fixes `6cba7bb` + absorption `5c5e90d`) → **la cible T-029 n'est plus EN_COURS : route INCLUSE** (la consigne conditionnait l'exclusion à un lock actif — constaté `libéré` aux **3 passages**) ;
  - `lock-audit-brevo-reserver-envoi-postfix.md:7` → `libéré — audit P1 livré` ;
  - `lock-audit-k3m9-webhooks-dispatch.md:6` → `libéré (audit livré 2026-12-30T16:20:58Z)` ;
  - `lock-audit-hdz4-webhooks-abonnements-id.md:4` → `libéré` (dispatch cité en contexte/« comparaison uniquement »).
- **Aucun lock actif ne couvre les 2 cibles** → **0 route exclue, STOP non déclenché.** `t024` (`src/lib/limiteur.ts`) lu **en contexte seulement** : aucune reco de ce rapport ne touche ce fichier (chantier T-024 locké).
- Autres webhooks vérifiés « couverts » (donc hors périmètre) : `webhooks/abonnements` (lock `3ouu-webhooks-abonnements-route` libéré, audit livré), `webhooks/abonnements/[id]` (lock `hdz4` libéré orphelin **mais audit livré** : rapport hdz4 §3 « 0 P1 / 3 P2 / 6 P3 / 5 INFO »), `webhooks/universign` (audité, cf. consigne), `stripe/webhook` (locks `3ouu-stripe-webhook` et `4035-stripe-webhook` libérés).

### Antériorité (à ne pas redoubler)

| Source | Ce qu'elle couvre | État |
|---|---|---|
| **T-029** (`coord-tasks.md:44`) | Liaison clientId HMAC `x-signature-client` + rate-limit sur `reserver-envoi` | **FAIT**, commit `6cba7bb` (lint/test/tsc/build verts) |
| **do0t vague 22** (`coord-coord-20261229-233403-do0t-report.md:537,544-551`) | Audit post-fix T-029 : **1 P1 / 3 P2 / 4 P3 / 3 Info** (fail-open secret absent, XFF, 500/503, tests) | Audit FAIT — **confirmé non corrigé** (B1-B8) |
| **r3x9** (`coord-coord-20261230-014651-r3x9-report.md:165`) | P1-1 : `BREVO_QUOTA_SECRET_CLIENT` absente du schéma `env.ts` → fail-open | Confirmé (B1/B3) |
| **2783 QA T-029** (`coord-coord-20261230-154130-2783-report.md:48`) | `BREVO_QUOTA_SECRET_CLIENT` absente de `.env.example` | Confirmé (B1) |
| **do0t Audit 8** (même rapport, section antérieure) | `reserver-envoi` avant `6cba7bb` : 2 P1 / 3 P2 / 4 P3 | Corrigé par T-029 + `5c5e90d` (non régressé, IB1) |
| **r9en** (`coord-coord-20261230-020354-r9en-report.md:679-703`) | Audit `dispatch` + `webhooks.ts` : **0 P1 / 3 P2 / 4 P3** | Audit FAIT |
| **k3m9** (`coord-20261230-125747-k3m9-report.md:136-159`) | Audit repli `dispatch` : **P1 SSRF + 2 P2 + 6 P3** (F1-F9) | Audit FAIT — **confirmé non corrigé** (D1-D9) |
| **k9t4** (`coord-coord-20261230-025258-k9t4-report.md:110-117`) | `webhooks.ts` : claim non atomique (2), secret sans entropie (9), etc. | Confirmé (D2/D3) |
| **Synthèse 12-28** (`audit-synthese-2026-12-28.md:14`, `constats-securite-routes-2026-12-28.md:10`) | Les 2 routes « conformes » (1 ligne chacune) | Dépassé (détails ci-dessous) |

---

## Route 1 — `src/app/api/brevo/reserver-envoi/route.ts` (165 l., POST seul)

### Vérification de non-régression (fix T-029 + `5c5e90d` + T-036)

| Fix attendu | Présent ? | Preuve |
|---|---|---|
| Rate-limit avant tout (T-029) | **OUI** | `:76-86` — clé `brevo:reserver-envoi:<source>`, `estLimite` → 429 avant lecture de la clé et du corps |
| Clé interne `timingSafeEqual` + garde longueur (T-029) | **OUI** | `:99-113` — tampons, égalité de longueur puis `timingSafeEqual` ; 401 générique « Non autorisé » |
| HMAC clientId `x-signature-client` (T-029, `6cba7bb`) | **OUI** | `:53-72` (`createHmac("sha256", secret).update(clientId)`, contrôle de longueur + `timingSafeEqual`) ; appel `:137-141` |
| Garde placeholder/clé courte (`5c5e90d`) | **OUI** | `:29-49` `cleInterneUtilisable` : trim, ≥ 32 car., anti-placeholder (`changez-moi`…) → 500 `:88-97` |
| `request.json()` canonné (try/catch → 400) (`5c5e90d`) | **OUI** | `:118-127` — 400 `{ error: "Corps de requête invalide : JSON attendu." }` + `enregistrerEchec` |
| Défense UUID v4 stricte (T-036, fix `1b70898`) | **OUI** | `brevo-quota.ts:16-37` `UUID_V4_STRICT` + `estClientIdValide` ; garde d'entrée `:74-76` (fail-closed, `unknown`, aucun throw) |

**Verdict : 6/6 correctifs présents, non régressés** (dernier commit touchant la route : `5c5e90d`, après `6cba7bb` ; `webhooks/dispatch` et `webhooks.ts` : **0 commit depuis la création `28ceca7`** — les correctifs récents sont donc tous côté Brevo).

### Constats

#### Confirmations — constats antérieurs TOUJOURS NON CORRIGÉS (non redoublés, référencés)

| # | Sévérité | Fichier:ligne | Constat (référence) | Recommandation |
|---|---|---|---|---|
| B1 | **P1** | `route.ts:57-62` (`return true` si secret absent) + `route.ts:137-141` ; `src/lib/env.ts:58-151` (0 occurrence), `.env.example` (0 occurrence), `docker-compose.yml` (0 occurrence `BREVO`) | **Fix T-029 correct mais INACTIF (fail-open permanent)** : `BREVO_QUOTA_SECRET_CLIENT` est absente du schéma `env.ts`, de `.env.example` et du compose → `verifierSignature` renvoie **toujours `true`** → n'importe quel détenteur de `x-cle-interne` réserve le quota de **n'importe quel clientId** (vol de quota inter-clients). De plus **aucun appelant du dépôt n'émet `x-signature-client`** (grep : 0 occurrence hors la route elle-même). *Déjà signalé do0t vague 22 #1 (P1), r3x9 P1-1, 2783 QA, k9t4 Q2 — **jamais corrigé**.* | **GO COORD1 atomique** : déclarer la variable (`env.ts` type `secret` + `.env.example` + provisionner côté client), séquence « secret d'abord, refus 401 ensuite », trancher secret partagé vs par client (B4), et faire émettre la signature par l'appelant. |
| B2 | **P2** | `route.ts:76-80` | **Source du rate-limit = `x-forwarded-for` prise tel quelle** (1ʳᵉ valeur) → forgeable par tout appelant : clé de limiteur falsifiable (fuite d'un IP légitime ou « inconnu » partagé). *do0t vague 22 P2 (« rate-limit contournable par X-Forwarded-For forge »), racine identique à NB4/r9en sur `auth/login`.* | `ipCliente()` de `src/app/api/auth/login/route.ts:22-29` (proxy de confiance) ou clé serveur-à-serveur ; **traiter dans T-024** (locké) pour le volet persistant. |
| B3 | **P2** | `route.ts:57` (`process.env.BREVO_QUOTA_SECRET_CLIENT` en direct) vs `src/lib/env.ts:58-151` | **Secret HMAC lu hors du schéma `env.ts`** : ni type `secret` (≥ 16 + anti-placeholder `env.ts:38-49`), ni validation au démarrage, ni entrée documentée → variable invisible des checks d'env et de `.env.example` (cause racine de B1). *r3x9 P1-1, do0t P2.* | Ajouter `BREVO_QUOTA_SECRET_CLIENT: secret` à `schemaEnv` (avec B1) ; conserver la lecture paresseuse si voulu mais depuis un accès validé. |
| B4 | **P2** | `route.ts:13-19` (commentaire), `:57` (secret unique) | **Modèle « secret partagé tous clients vs secret par client » non tranché** : un secret unique signé par tous les conteneurs ne prouve que l'appartenance au groupe, pas au clientId déclaré — la valeur sécuritaire du HMAC (B1) dépend de cette décision GO. *do0t vague 22 P2.* | GO COORD1 : secret par client (clé dérivée/registry) recommandé ; un seul secret global ne couvre que le périmètre « conteneurs connus ». |

#### Constats NOUVEAUX (jamais énoncés sur cette route)

| # | Sévérité | Fichier:ligne | Constat | Impact | Recommandation |
|---|---|---|---|---|---|
| B9 | **P3** | `route.ts:143-164` + `brevo-quota.ts:152-159` | **Aucune idempotence** : chaque `POST` autorisé incrémente `brevo_usage_client` et `brevo_usage_compte` (+1, pas de clé d'opération, pas de dédup) — un appelant qui **rejoue après timeout** (429 réseau alors que la réservation a été commitée) **consomme 2 crédits** pour 1 envoi réel ; symétriquement, aucune annulation si l'appelant n'envoie finalement pas. | Perte de quota non récupérable en cas de retry ; compteur surestimé (impact commercial, pas d'accès). | Clé d'idempotence (`x-request-id` signé) ou incrémentation unique par `(client, jour, empreinte requête)` ; documenter le contrat « 1 appel = 1 crédit, pas de retry » côté appelant. |
| B10 | **P3** | `route.ts` (0 occurrence `console`/`logger`/`consignerAudit` sur 165 l.) | **Aucun journal des refus** : 401 (clé/signature), 400, 429 (débit **et** quota) ne sont tracés nulle part côté serveur (la seule mémoire est la Map du limiteur, perdue au redémarrage — `limiteur.ts`, **T-024 locké**). Après un vol de clé ou un épuisement de quota, aucune preuve exploitable. *Même constat que NA2 du rapport auth (« observabilité = P3 ») — jamais énoncé ici.* | Ligne d'audit sur 401/429 (sans journaliser les valeurs de clé) ou table d'événements ; au minimum un `console.warn` structuré. |
| B11 | **P3** | `route.ts:143` (`await reserverEnvoiBrevo(...)` sans `try`) | **Exceptions non capturées → 500 digest non-JSON** au lieu du contrat `{ error }` sur panne DB/transaction (`brevo-quota.ts:83-162` peut throw). L'appelant (conteneur client) reçoit un HTML/500 au lieu d'un JSON interprétable → repli D13 ambigu côté client. *Motif systémique NB8 auth / F5 dispatch, **jamais appliqué à cette route** (do0t listait « 500 vs 503 » pour la config seulement).* | `try/catch` → 500 `{ error: "Erreur serveur" }` (helper partagé). |

#### INFO (conformes / sans objet)

| # | Fichier:ligne | Constat |
|---|---|---|
| IB1 | `route.ts:76-141` ; commits `6cba7bb`, `5c5e90d` | **Non-régression T-029 + `5c5e90d` : 6/6 fixes présents** (tableau ci-dessus) — rate-limit, timing-safe clé+HMAC, garde placeholder, JSON canonné, UUID strict T-036. |
| IB2 | `route.ts:99-113,137-141` | **Anti-oracle complet** : 401 « Non autorisé » **identique** pour clé absente, clé fausse et signature fausse ; aucune distinction d'existence de clientId (le 429 `non_configure` renvoie la même décision que « pas d'abonnement », `brevo-quota.ts:70-76,110`). |
| IB3 | `route.ts:88-97,145-162` | **Aucune fuite d'erreur/secret** : la config absente rend « Configuration serveur incomplète » **sans nommer la variable** ; les messages de quota sont métier (FR) ; Drizzle 100 % paramétré ; aucun `console.log`. |
| IB4 | `route.ts:20-22,129-132` | **Validation zod conforme** : `corpsSchema` (UUID v4) via `validerCorps` → 400 `{ error }` FR ; `id` non applicable (aucune ressource), dates non applicables (jour ISO calculé côté serveur `brevo-quota.ts:81`, jamais lu dans le corps). |
| IB5 | `proxy.ts:19` + `rbac-middleware.ts:17-46` | **Exemption cohérente** : `CHEMINS_PUBLICS` documentée (« appel serveur à serveur, authentifiée par clé partagée ») ; aucun préfixe `/api/brevo` dans `PREFIXES_RBAC` — **cohérent** car aucun exposé de table métier ; `verifierDroit` non pertinent (aucune table, pas de session). *Filet central absent = déjà tracé r9en P1-3 (routes SANS RBAC central), défense = secret seul.* |
| IB6 | `route.ts:74` (POST seul exporté) | **405 framework** sur GET/PUT/DELETE (comportement Next, non exécuté ici) ; aucun corps lu avant auth clé → pas de bufferisation pour les non-autorisés. |

---

## Route 2 — `src/app/api/webhooks/dispatch/route.ts` (21 l., POST seul)

### Contrôle d'entrée (constaté)

Ordre : `WEBHOOKS_DISPATCH_SECRET` absente → **503** `Dispatch non configure` (D13 propre, `:10-12`) → header manquant/secret faux → **401** `Secret invalide` (`:14-17`, via `secretDispatchValide` `webhooks.ts:45-50` : longueur puis `timingSafeEqual`) → traitement (`:19-20`). **Aucun corps lu** (zéro injection), réponse `{traitees,reussies,echouees,abandonnees}` sans fuite.

### Constats

#### Confirmations — constats antérieurs TOUJOURS NON CORRIGÉS (0 commit sur `dispatch` et `webhooks.ts` depuis `28ceca7`)

| # | Sévérité | Fichier:ligne | Constat (référence) | Recommandation |
|---|---|---|---|---|
| D1 | **P1** | `src/lib/webhooks.ts:134` (`fetch(abonnement.url)`) — exécuté par `route.ts:19` | **SSRF** : la seule validation de l'URL est `z.string().trim().url()` (`validation.ts:28`) — pas de `https:`, pas d'allowlist, aucun blocage loopback/privé/metadata `169.254.169.254`, `redirect` suivi par défaut ; l'URL vient d'une table alimentée par les clients. *k3m9 F1 (corroboration k9t4 constat 1) — **jamais corrigé**.* | `https:` imposé + `redirect: "error"` + filtrage DNS (création **et** livraison) ; **en tête de file des correctifs** (GO requis, touche `webhooks.ts`). |
| D2 | **P2** | `route.ts:9,14-17` ; `src/lib/env.ts:72` (`WEBHOOKS_DISPATCH_SECRET: texte`) | **401 sans rate-limit + secret sans plancher d'entropie** : la route n'importe ni `estLimite`/`enregistrerEchec` (contrairement à Brevo `:76-86`), et le validateur `secret` (≥ 16 + anti-placeholder, `env.ts:38-49`) **n'est pas appliqué** à cette variable (`texte`), en plus de la lecture `process.env` directe qui contourne tout schéma. Tentative ~µs, 0 DB → force brute très rapide sur une route publique. *k3m9 F2 (requalifié), k9t4 constat 9.* | `estLimite("webhooks:dispatch:<ip>")` sur les 401 + `secret` (≥ 32 hex) dans `env.ts` + validateur anti-placeholder. |
| D3 | **P2** | `webhooks.ts:88-98` (select sans `FOR UPDATE SKIP LOCKED`), `:147-173` (UPDATE **après** le fetch) ; `schema-webhooks.ts:26-30` (enum sans `en_cours`) ; `route.ts:19` + `dispatcher-webhooks.ts:4` (cron **chaque minute**) | **Aucun claim atomique** : 2 workers (cron + route) peuvent traiter le même lot en parallèle (lot = 50 × 10 s = **500 s > 60 s**) → **POST dupliqués** vers les clients, aucun identifiant signé dans l'enveloppe → dédup impossible côté consommateur. *k9t4 constat 2, k3m9 F3 ; at-least-once assumé partiellement (`docs/webhooks-idempotence.md:31-32`) mais le double envoi ici est un bug, pas la sémantique documentée.* | État `en_cours` + `SKIP LOCKED`/advisory lock avec re-bascule TTL ; retirer `WEBHOOKS_DISPATCH_SECRET` du cron (`docker-compose.yml:134`). |

#### Constats NOUVEAUX

| # | Sévérité | Fichier:ligne | Constat | Impact | Recommandation |
|---|---|---|---|---|---|
| D10 | **P3** | `route.ts` (0 occurrence `console`/`logger` sur 21 l.) | **Aucun journal du dispatch HTTP** : ni les 503/401 (tentatives de bruteforce du secret), ni le déclenchement, ni les compteurs ne sont journalisés côté route (le script cron, lui, `console.log` `dispatcher-webhooks.ts:8`). | Une brute-force du secret ne laisse aucune trace serveur exploitable. | `console.warn` structuré sur 401/503 (sans la valeur du secret) + compteur d'échecs. |
| D11 | **P3** | `route.ts` (21 l.) ; grep `x-webhooks-dispatch-secret` = `.env.example:44`, `webhooks-idempotence.md:19`, la route **seule** | **Route sans aucun appelant dans le dépôt** : le cron Docker appelle le **script** `src/scripts/dispatcher-webhooks.ts` (accès DB direct, pas de secret), et aucun script/service du repo n'émet l'en-tête — la surface publique (exemptée session `proxy.ts:27`) n'a donc **aucun usage actuel** documenté qu'un « cron externe » hypothétique. | Surface d'attaque gratuite (2e vecteur vers D1/D2/D3) pour zéro fonction mesurée. | Supprimer la route **ou** documenter/verrouiller l'appelant (allowlist IP) ; dans tous les cas, retirer l'injection inutile du secret dans le cron (`docker-compose.yml:134`, cf. D7). |

#### Confirmations mineures (k3m9 F4-F9, toutes toujours d'actualité)

| # | Sévérité | Fichier:ligne | Constat |
|---|---|---|---|
| D4 | **P3** | `route.ts:19` + `webhooks.ts:87,142` | **Coût non borné** : ~101 requêtes SQL + 50 POST séquentiels × timeout 10 s = **jusqu'à ~500 s** par appel, sans budget durée ni `maxParAppel` exposé (défaut 50) — handler hors budget 30 s. |
| D5 | **P3** | `route.ts:19` (sans `try/catch`) | **Erreur DB → 500 digest non-JSON** (contraire au contrat `{ error }` de la convention). |
| D6 | **P3** | `proxy.ts:73` (`startsWith` sur tout le préfixe) | **Exemption par `startsWith`** : toute future route `/api/webhooks/dispatch/**` sera publique sans le savoir → entrée exacte/regex ancrée. |
| D7 | **P3** | `docker-compose.yml:134` ; `docs/lacunes-secrets.md:70-71` | **`WEBHOOKS_DISPATCH_SECRET` absente de la whitelist `provisionner-client.sh`** (lacune déjà documentée) **et injectée inutilement dans le conteneur `cron`** (qui n'appelle jamais la route). |
| D8 | **P3** | `docker-compose.yml:65-66` (port 3000 publié en dev) vs `docker-compose.prod.yml:14` | **Secret en clair possible en dev** : la comparaison accepte du HTTP ; prod neutralisé (Traefik TLS) — exiger `x-forwarded-proto: https` ou documenter. |
| D9 | **P3** | `webhooks.test.ts:60-66` (6 tests lib) ; glob `src/app/api/**/route.test.ts` → **0** pour `dispatch` | **0 test de route** : 503/401/200 non régressables en CI (contrairement aux routes `cles-api`, `store/commandes`, `questionnaires` qui ont leur `route.test.ts`). |

#### INFO (conformes / sans objet)

| # | Fichier:ligne | Constat |
|---|---|---|
| ID1 | `webhooks.ts:45-50` + `webhooks.test.ts:60-66` | **Comparaison de secret à temps constant** (longueur puis `timingSafeEqual`), **6 tests** couvrent le cas. |
| ID2 | `route.ts:10-12` | **D13 propre** : secret absent → 503 `{ error }` JSON, **sans nommer la variable**, sans crash au démarrage (dégradation silencieuse conforme AGENTS). |
| ID3 | `route.ts:8-21` | **Aucun corps lu** (aucune validation zod nécessaire — non applicable), **aucun `id`/date** à valider ; réponse = compteurs seulement, aucun secret/stacktrace/SQL. |
| ID4 | `proxy.ts:27` + `rbac-middleware.ts:17-46` | **Exemption cohérente** : `CHEMINS_PUBLICS` documentée ; `/api/webhooks/dispatch` **hors** `PREFIXES_RBAC` (seul `/api/webhooks/abonnements` y est, `:45`) — cohérent : aucune table métier exposée par cette route, `verifierDroit` non pertinent. |
| ID5 | `route.ts:8` (POST seul) | **405 framework** sur GET/PUT/DELETE ; CORS préflight échoue → pas d'appel navigateur. |
| ID6 | `docs/webhooks-idempotence.md:29-40` | **Sémantique at-least-once documentée** (recommandation d'idempotence côté consommateur, backoff 8 tentatives plafonné `webhooks.ts:11-14`, timeout 10 s `:142`) — les limites connues sont tracées et recommandées. |
| ID7 | `webhooks.ts:54-77` | **Mise en file non bloquante** : `declencherWebhook` ne peut pas faire échouer l'écriture métier appelante (try/catch + `console.error`), conformément à son contrat. |

---

## Divergences de gré avec les audits antérieurs (arbitrage COORD1)

| Constat | Ici | Avant | Justification |
|---|---|---|---|
| Absence de rate-limit sur les 401 du dispatch (D2) | **P2** | k3m9 l'a **requalifié P3→P2** ; r9en l'avait en P2 | Gré k3m9 conservé : route publique, tentative ~µs, 0 DB, secret `texte` sans plancher — impact réel de force brute |
| `webhooks.ts:134` SSRF (D1) | **P1** | k3m9 = P1 « hors périmètre strict mais exécuté par la route » ; k9t4 = P1 | La consigne m'assigne la route qui **exécute** l'appel → constat rattaché ici, non redoublé (corroboration k9t4/k3m9 citées) |
| Claim non atomique (D3) | **P2** | k9t4/k3m9 = P2 | Identique ; probabilité non vérifiable en lecture seule (hypothèse de chevauchement assumée) |
| Pas de journal des refus Brevo (B10) / du dispatch (D10) | **P3** | l79q = P2 sur la famille communaute | Barème « observabilité = P3 » du jour (cohérent avec NA2 du rapport auth) |
| 0 test de route (B8, D9) | **P3** (Brevo) / **P3** (dispatch) | do0t = P3 sur Brevo ; k3m9 F9 = P3 ; modèle auth NA1 = P2 | Gré antérieur conservé (do0t/k3m9) pour ne pas gonfler |

---

## Synthèse

- **2 P1 / 5 P2 / 15 P3 / 13 INFO** — total **35 constats**
  (Brevo : 1/3/7/6 = 17 · Dispatch : 1/2/8/7 = 18).
  Dont **nouveaux** : **5, tous P3** (B9 idempotence Brevo, B10 journal Brevo, B11 try/catch DB, D10 journal dispatch, D11 route sans appelant) · **confirmations non corrigées** : 2/5/10/0 = **17** (B1-B8 + D1-D9) · INFO : 13.
- **2 P1** : **B1** — le fix T-029 est en code mais **inactif** (`BREVO_QUOTA_SECRET_CLIENT` absente de `env.ts`/`.env.example`/compose → `return true` permanent) **et aucun appelant n'émet `x-signature-client`** → vol de quota inter-clients toujours possible (GO atomique requis, cf. B4) ; **D1** — **SSRF** `webhooks.ts:134` exécuté par le dispatch (https/allowlist/redirect, GO requis sur `webhooks.ts`).
- **5 P2** : Brevo — XFF forgeable dans la clé de limiteur (B2, couplé à **T-024 locké**), secret HMAC hors `env.ts` (B3), modèle secret partagé vs par client non tranché (B4) ; dispatch — 401 sans rate-limit + secret sans entropie (D2), claim non atomique → POST dupliqués (D3).
- **15 P3** regroupés en 5 chantiers : **journalisation** (B10, D10 — 0 log sur les 2 routes), **contrat d'erreur** (B11, D5 — 500 digest non-JSON), **tests de route** (B8, D9 — 0 `route.test.ts` sur 2 cibles), **robustesse débit/idempotence** (B5, B6, B9, D4), **hygiène config/proxy** (B7, D6, D7, D8, D11).
- **Non-régressions** : **T-029 = 6/6 OK** (`6cba7bb` + `5c5e90d` intacts) · **T-036 = présent** (`estClientIdValide` stricte + 15 tests lib) · **dispatch/webhooks.ts = 0 commit depuis `28ceca7`** → les constats antérieurs (r9en 0P1/3P2/4P3, k9t4, k3m9 F1-F9) sont **tous confirmés inchangés** (17 lignes de confirmation : B1-B8 + D1-D9).
- **Chiffres Étape 0** : **2 fichiers / 2 routes / 2 handlers POST / 186 lignes / 0 test colocalisé** (15 tests lib Brevo + 6 tests lib webhooks) ; locks scannés en **3 passages : 79, 82 puis 83 fichiers** (créations en direct), **~11 actifs** au passage 2, grep périmètre `reserver-envoi|webhooks/dispatch|api/brevo` = **4 fichiers tous libérés** (reconfirmés au passage 3 : T-029 **libéré** → route incluse, contrairement à la consigne conditionnelle ; postfix libéré ; k3m9 dispatch libéré ; hdz4 contexte libéré) → **0 route exclue, STOP non déclenché** ; **~9 sources d'antériorité** croisées (T-029, do0t v22 + Audit 8, r3x9, 2783, r9en, k9t4, k3m9, synthèse 12-28, webhooks-idempotence) ; 3 autres webhooks + stripe vérifiés **couverts** par des audits livrés (hdz4 §3 = 0 P1/3 P2/6 P3/5 INFO) → **aucune route webhook « restante non couverte »**.
