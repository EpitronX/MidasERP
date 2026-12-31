# Audit P1 lecture seule — Périmètre « push + health (+ releves-bancaires) » : `src/app/api/push/**` + `src/app/api/health/**` + `src/app/api/releves-bancaires/**` (2026-12-30)

- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question utilisateur. **Seul fichier créé : `docs/coord-audit-push-health-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current` ; `git status --porcelain` sur les 3 familles + `src/lib/push.ts` + `src/lib/sante.ts` → vide).
- **Modèle** : `docs/coord-audit-docs-20261230.md` (sévérités P1/P2/P3/INFO, `fichier:ligne`, constat + preuve, recommandation, chiffres exacts en fin).
- **Légende** : **P1** = exploitable sans condition rare · **P2** = faille réelle sous conditions précises · **P3** = robustesse/convention/sécurité défensive · **INFO** = conforme ou comportement assumé.

---

## Étape 0 — Arbre exact, locks, antériorité

### Arbre exact du périmètre (globs `src/app/api/push/**`, `src/app/api/health/**`, `src/app/api/releves-bancaires/**`)

Arbre exact retenu (**6 fichiers `route.ts`, 308 lignes, 8 handlers**) — les 3 sous-périmètres sont **tous présents** :

```
src/app/api/
├── push/
│   ├── abonnement/
│   │   └── route.ts             94 l.   POST (L17-68) + DELETE (L70-94)   2 handlers
│   ├── preferences/
│   │   └── route.ts             53 l.   GET (L14-29) + PUT (L31-53)       2 handlers
│   └── cle-publique/
│       └── route.ts              9 l.   GET (L6-9)                        1 handler
├── health/
│   └── route.ts                 18 l.   GET (L10-18)                      1 handler
└── releves-bancaires/
    ├── import/
    │   └── route.ts             78 l.   POST (L14-78)                     1 handler
    └── lignes/[id]/
        └── route.ts             56 l.   PATCH (L12-56)                    1 handler
```

- **Lock `efje-rapprochement-bancaire` → LIBÉRÉ** (fichier `docs/lock-audit-efje-rapprochement-bancaire.md` **absent** du scan final ; libération tracée `docs/coord-status.md:64` « remplacé par `efje-questionnaire-stats` ») → **sous-périmètre `releves-bancaires` INCLUS** (condition remplie).
- **Tests** : `src/app/api/{push,health,releves-bancaires}/**/*.test.ts` → **0** ; `src/**/route.test.ts` → 13 fichiers, **aucun** sur le périmètre. Les **libs** sont testées : `src/lib/sante.test.ts` (3 tests), `src/lib/releve-bancaire-import.test.ts` (6 tests), `src/lib/limiteur.test.ts` (jamais branché ici).
- **`docs/coord-audit-push-health-20261230.md`** : **absent** au lancement (`Test-Path` → `False`, re-vérifié avant rédaction → `False`) → **STOP non déclenché**, rapport créable, **seul fichier créé**.

### Contrôle des locks — scan FINAL (volatils)

- **Scan initial : 8 fichiers `docs/lock-*.md` → 20 → 26 → 31 au re-scan final** (population ayant **crû de 8 à 31 pendant l'audit** : locks `lib-csv`, `openreplay-postfix`, `t041`, `t042`, `t045`, `t046a/b`, `t048a/b/c/d/e/f`, `c411-api-docs`, `c411-db-schema`… sont apparus entre-temps ; mouvement massif de nettoyage simultané : ~80 locks supprimés, ~30 créés).
- **Locks `statut ≠ libéré/annulés` au re-scan final** : `lock-audit-3ouu-parametres-financiers-route`, `lock-audit-lib-csv`, `lock-audit-openreplay-postfix`, `lock-t025-migration-doublon-0022`, `lock-t038` (store/panier/commander), `lock-t039` (questionnaires qid), `lock-t040` (modules/[id]/executer), `lock-t041` (previsionnel-tresorerie), `lock-t042-diffusion`, `lock-t043` (universign), `lock-t044` (translations), `lock-t045-rembourser`, `lock-t046a-bouton-deconnexion`, `lock-t046b-banniere-consentement`, `lock-t048a-licence-verifier`, `lock-t048b-*`, `lock-t048d-commandes-paiement`, `lock-t048e-api-publique-ratelimit`, `lock-t048f-*`, `c411-*` restants, `3ouu-questionnaires-route`, `v0hf-chatter-mentions-lu`… **Libéré pendant l'audit (preuve de mouvement)** : **`lock-audit-c411-pages-gardes` = `libéré` à 19:05:00** (audit pages livré) ; aussi `3ouu-billets-route`, `t035-modules-client`, `t048c-panier-commander` (ANNULÉ-CONFLIT).
- **Grep du périmètre (`api/push|api/health|releves-bancaires|src/lib/push|src/lib/sante|push\.ts|sante\.ts`) dans TOUS les locks à chaque scan (8 → 20 → 26 → 31) → 0 occurrence** (les seuls `push` littéraux = « aucun commit/push ») → **0 route exclue pour lock**.
- **Lock à portée partielle — exclusion puis levée** : `docs/lock-audit-c411-pages-gardes.md` était `locké` au scan initial (« gardes des Server Components `src/app/**/page.tsx` ») → la page UI `/releves-bancaires` était visée par l'exclusion (T8) ; **il est `libéré` au re-scan final** → l'exclusion UI n'est **plus motivée par un lock**, elle tient au **brief lui-même (routes API uniquement)** (cf. T8). Le lock **ne couvre pas `src/app/api/**`** → **0 route API exclue**. **1 lock actif à signaler pour recouvrement** : `docs/lock-audit-lib-csv.md` (`src/lib/csv.ts`, `statut : locké`) — pertinent pour E5 (le parseur CSV maison est concurrent d'une lib dédiée lockée) : **correctif E5 à arbitrer avec le lock**.
- **Résultat : 6 fichiers retenus, 0 fichier exclu pour lock (routes API), aspect UI hors brief (lock `c411-pages-gardes` libéré pendant l'audit, cf. T8), STOP non déclenché.**

### Antériorité (à ne pas redoubler) — état « encore ouvert ? »

| Cible | Audits antérieurs | État sur le code actuel (revérifié par lecture) |
|---|---|---|
| `api/push/abonnement` (+ preferences, cle-publique) | **r9en** `coord-coord-20261230-020354-r9en-report.md:554-569` (**P1-1** session-only sans `verifierDroit`, **P1-3** JSON non gardé, **P1-4** bornes, **P1-5** TOCTOU, **P1-7** 0 test ; **P1-2 IDOR = corrigé `613f02f`**) ; **7k2m** audit 27 (`:272-276` : **P1-1 SSRF**) ; **m7wq** vague 9 (`:292-307` : **0 P1 / 3 P2 / 7 P3 / 4 INFO** : SSRF, `notifier` sans try/catch, clés VAPID) ; **coord--report.md:857-899** (risque MODÉRÉ/FAIBLE) ; **hdz4** `:142` (« `/api/push/*` = dérogation volontaire type `/api/moi/*`, conforme ») | **Tous encore ouverts** (revérifiés A2/B2-B7/T2-T6) : `endpoint` toujours `z.string().url()` sans restriction (`route.ts:10`), JSON non gardé (`:23,78` + `preferences:37`), bornes absentes, TOCTOU select/insert, 0 test. IDOR bien **corrigé** (`:37-55,84-91` = non-régression, B1) |
| `api/health` | **c411** `coord-20261230-160431-c411-report.md:23-30` (**S1** sonde DB anonyme sans rate-limit ni singleflight ; **S4** pas de `Cache-Control: no-store`) ; **S11** matching proxy par préfixe | **S1 et S4 encore ouverts** (revérifiés D2/D3) : 0 import `limiteur` dans la route, 0 `Cache-Control` dans tout le repo sauf `documents/[id]/fichier:70`. Réponse reste minimale (D1) |
| `api/releves-bancaires/*` | **m7wq** vague 12 (`:411-449` : **1 P1 / 7 P2 / 7 P3 / 8 INFO** — le **P1 est la page UI**, hors ici) ; **efje** `coord-coord-20261230-144137-efje-report.md:193,197` (**F1** page sans garde = hors périmètre ; **F2** `datePaiement` écrasée/sans restauration) ; **routes-zod-manquantes.md:18** ; constats `PREFIXES_RBAC` ×4 rapports | **Tous les P2/P3 routes encore ouverts** (revérifiés E2-E5, F2-F6) : taille testée après `formData`, 0 plafond de lignes, `parserDate` forme seule, CSV naïf, `datePaiement` inconditionnelle, 2ᵉ requête hors transaction, préfixe RBAC toujours absent |
| `src/lib/push.ts` (contexte intégration) | m7wq vague 9 (ci-dessus) ; **coord--report.md:545** (« `setVapidDetails` peut lever hors try/catch ») | **Ouverts** (T2-T5) : `sAssurerVapidConfigure()` sans try (`push.ts:19-31`), `await notifier` sans try dans 5 appelants, `sendNotification` sans timeout/TTL, `.catch` 404/410 seul sans log |

---

## Synthèse des 4 questions du brief

| Question | Réponse | Références |
|---|---|---|
| **1. Auth/RBAC** | **`/api/health` : publicité assumée et MINIMALE** — dans `CHEMINS_PUBLICS` (`proxy.ts:13`, commentaire Docker/supervision), **absent de `PREFIXES_RBAC`** (cohérent : aucune table, `rbac-middleware.ts:17-46`), réponse JSON **statique par structure** (`{statut, verifications:{base}}`, 0 donnée), erreurs avalées (`sante.ts:36-38`). **`/api/push/**` : session-only assumée** (`obtenirSession` en tête des 4 handlers, `abonnement:18,71` ; `preferences:15,32`), **scoping `session.userId` strict sur toutes les écritures** (POST/DELETE/PUT), tables `abonnementsPush`/`preferencesNotifications` **absentes de la MATRICE** → `verifierDroit` inapplicable sans ajout explicite ; cohérent avec le pattern `/api/moi/*` (hdz4:142), **mais** la 1re lecture du code (`cle-publique:4-5`) affirme « authentifié ou non » alors que le proxy impose la session → commentaire faux (A2). **`/api/releves-bancaires/**` : 2/2 handlers avec `verifierDroit(…,"ecriture")` en tête** (`import:15`, `lignes/[id]:16`), table **dans la MATRICE** (`autorisation.ts:257-261` : admin/gestionnaire + pilotage lecture) ; **mais `PREFIXES_RBAC` ne couvre toujours pas `/api/releves-bancaires`** (F4, filet redondant inopérant, ×4 rapports). **GET bornés : 2/2** (preferences = 1 ligne par PK `preferences:20-23` ; health = réponse fixe) ; aucun GET liste dans le périmètre. | — |
| **2. Intégrations** | **VAPID absent → dégradation propre CONFORME** : `sAssurerVapidConfigure()` retourne `false` si 1 des 3 vars manque (`push.ts:26`) → `notifier`/`notifierMention` sortent silencieusement (`:48,112`) ; `cle-publique` renvoie `null` et **le client gère** (`preferences-notifications.tsx:52-55` « notifications pas configurées »). **MAIS VAPID malformée (pas absente) → faille** : `VAPID_PUBLIC_KEY/PRIVATE_KEY` validées en simple `texte` (`env.ts:106-107`) → `setVapidDetails` **lève** (`push.ts:28`) sans try → **500 sur les actions métier appelant `notifier`** — invariant « ne jamais faire échouer une action métier » (`push.ts:13-14`) violé (T2). **Timeout** : health borné **2000 ms** (`sante.ts:13,35`) ✓ ; `sendNotification` **sans timeout** (T4). **Quota d'envois** : **aucun** — 0 plafond d'abonnements par utilisateur (B6), 0 borne sur le fan-out `Promise.all` (`push.ts:72,123`), 0 `limiteur` sur les 8 handlers (T10). **Subscription URL** : validée `z.string().url()` **uniquement** (`abonnement:10`) → `http://`, loopback, RFC1918, métadonnées acceptés, puis **POST serveur vers cette URL** (`push.ts:79-90`) = **SSRF authentifié** (B2, ouvert depuis 7k2m/m7wq) ; **zéro vérification d'hôte à l'envoi**. | — |
| **3. Validation** | **zod** : **5/6** — abonnement (`abonnement:9-15`), DELETE endpoint (`:77`), preferences (`preferences:9-12`), rapprochement (`validation.ts:204-224`, refine « exactement un lien »), **import = 0** (FormData manuel, `routes-zod-manquantes.md:18`) ; health = aucun corps. **`request.json()` canonné : 0/4** (`abonnement:23,78`, `preferences:37`, `lignes/[id]:22` → `SyntaxError` → **500 non-JSON** au lieu du 400 `{error}` d'AGENTS.md) ; `formData()` non gardé (`import:19`). **`id` UUID : 0/1** (`lignes/[id]:20,38` → `22P02` → 500) ; FK `cotisationId`/`donId` validées UUID mais **existence jamais vérifiée** (`:32,52` → `23503` → 500). **GET bornés : 2/2.** | — |
| **4. Exposure** | **Aucune fuite** : health = 0 version, 0 config, 0 secret, 0 message SQL (réponse `{statut:"ok"\|"degrade", verifications:{base}}`, `sante.ts:40-43`), erreurs avalées sans détail (`:36-38`) ; `cle-publique` = **clé publique uniquement** (la privée n'est lue que `push.ts:23` côté serveur, 0 occurrence dans `src/app/api/push/**`) ; 0 `console.*`/token/stack dans les 6 routes ; 0 PII renvoyée (preferences = 2 booléens ; rapprochement = ligne métier déjà exposée aux 2 rôles autorisés) ; requêtes Drizzle **100 % paramétrées**. **Méthodes** : GET (health, preferences, cle-publique), POST, PUT, PATCH, DELETE → autres → 405 Next. **Méthodes dangereuses non listées** : 0 export `dynamic` sauf health `force-dynamic` (`health:8`). **0 test sur les 8 handlers** (13 `route.test.ts` ailleurs ; libs : `sante.test.ts` 3, `releve-bancaire-import.test.ts` 6) (T1). | — |

---

## Route A — `GET /api/push/cle-publique` (`src/app/api/push/cle-publique/route.ts`, 9 lignes)

### Points solides

- Route minimale : **aucun secret**, la clé VAPID **publique** est faite pour être servie (`:3-5`) ; 0 donnée sensible, 0 reflet de requête, 0 accès DB.
- Dégradation propre côté serveur **et** client : `process.env.VAPID_PUBLIC_KEY ?? null` (`:7`) → `{clePublique: null}` → UI affiche « notifications pas configurées » sans erreur (`preferences-notifications.tsx:52-55`).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A1 | INFO | `route.ts:6-8` ; `preferences-notifications.tsx:52-55` ; `push.ts:22-30` | **Clé publique seule, 0 secret** (la privée n'apparaît à aucun moment de la famille, grep `VAPID_PRIVATE` = 0 dans `src/app/api/**`) ; absence de var = `null` géré gracieusement côté client (dégradation propre D13). | — |
| A2 | **P3** | `route.ts:4-5` (« lisible par tout utilisateur authentifié ou **non** ») vs `proxy.ts:8-63,81-87` (`/api/push` **absent** de `CHEMINS_PUBLICS` → 401 sans session) | **Commentaire faux** : la route n'est **pas** publique, elle exige la session. Rien ne casse (seul appelant = `/notifications`, authentifié, `preferences-notifications.tsx:49`), mais le document annonce une publicité qui n'existe pas → confusion future (sortie `/api/push` des publics = régression silencieuse possible). **Déjà noté en INFO par m7wq:520** (« inaccessible sans session, sans risque ») → gré P3 pour le **commentaire**. | Corriger le commentaire (« session requise, clé non sensible ») **ou** déplacer `/api/push/cle-publique` dans `CHEMINS_PUBLICS` (arbitrage : la page est déjà authentifiée, inutile) |
| A3 | INFO | `route.ts:7` (`process.env` direct) vs `env.ts:106` (`VAPID_PUBLIC_KEY: texte`) | Lecture d'env brute contournant l'accesseur validé `env.ts` — **sans conséquence ici** (valideur = `texte` pur, aucun parsing → pas de NaN), mais écart de convention avec le modèle repo. | Si un format est un jour validé (base64url 43 c.), passer par `env.ts` d'un coup pour les 3 vars (`push.ts:22-24` inclus) |

**Route A : 0 P1 / 0 P2 / 1 P3 / 2 INFO.**

---

## Route B — `POST` / `DELETE /api/push/abonnement` (`src/app/api/push/abonnement/route.ts`, 94 lignes)

### Points solides

- **Session en tête des 2 handlers** (`:18-21`, `:71-74`) → 401 JSON ; **IDOR historique corrigé et vérifié** : DELETE scoping `endpoint AND utilisateurId = session.userId` (`:84-91`), POST détecte l'appartenance d'autrui → **403** (`:36-42`) et met à jour avec le double filtre (`:50-55`) — non-régression sur `613f02f` (etat-courant.md:73).
- **zod `validerCorps`** sur les 2 entrées (`:23-26`, `:76-82`) → 400 `{error}` FR ; **`endpoint` unique en DB** (`schema-metier.ts:829`) ; écritures strictement sur la ligne de l'utilisateur courant ; Drizzle 100 % paramétré.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B1 | INFO | `route.ts:18-21,37-55,84-91` ; `autorisation.ts:281-302` ; `hdz4-report.md:142` | **Self-service assumé** (session-only, ressources par nature « moi », tables hors MATRICE → `verifierDroit` inapplicable sans nouvelle ligne MATRICE), **scoping strict**, IDOR corrigé, double filet proxy (`proxy.ts:81-99`) présent. | Consigner l'exception `/api/push/*` dans la MATRICE/règles d'archi (question r9en **Q132-135 toujours sans réponse**) |
| B2 | **P2** *(antériorité 7k2m P1-1, m7wq P2-1, coord--:859 — confirmé ouvert)* | `route.ts:10` (`endpoint: z.string().url()` : **aucun** `https:`, aucun hôte, aucun `.max()`) → stocké tel quel (`:60-65`) → **`push.ts:79-90` POSTe la charge JSON vers cette URL** (web-push ne filtre rien) | **SSRF authentifié** : tout utilisateur (même `artiste`/`mc`) peut enregistrer `http://127.0.0.1:…`, `http://169.254.169.254/…`, `http://10.x.x.x/…` comme endpoint → au prochain événement métier (mention chatter = déclencheur gratuit, `chatter:115-125`), le **serveur** POSTe vers la cible interne. Aveugle (réponses avalées, T5) mais side-effects + scan de ports. Gré **P2** (3 audits concordants sur P2 ; 7k2m = P1) — atténuant : authentifié, pas de restitution de réponse. | `z.url({protocol:/^https?$/})` + `.max(500)` à l'écriture **et** re-vérification à l'envoi (rejet IP privée/loopback/link-local/metadata, `redirect:"error"`) — **aligner sur le fix du SSRF webhooks (k9t4 P1, GO en cours)** |
| B3 | **P3** *(antériorité r9en P1-3, modèle B3)* | `route.ts:23` et `:78` (`await request.json()` hors `try`) | **JSON malformé/absent → `SyntaxError` → 500 framework non-JSON** au lieu du 400 `{error}` exigé par AGENTS.md (2 occurrences sur cette route). | `const corps = await request.json().catch(() => null);` → 400 si `null` (patron `cles-api/route.ts`) |
| B4 | **P3** *(antériorité r9en P1-4)* | `route.ts:10-14` (`endpoint` sans max, `p256dh`/`auth` = `.min(1)` **sans regex base64url ni longueur**) vs `schema-metier.ts:829-831` (colonnes `text` illimitées) | **Validation sans bornes** : stockage de chaînes arbitraires (gonflement DB), aucune rejet précoce de clés manifestement invalides → abonnements « zombies » jamais purgés (le nettoyage ne couvre que 404/410, `push.ts:94-98`). | `.max(2048)` endpoint, regex `^[A-Za-z0-9_-]+$` + longueurs usuelles sur les clés (168/32 c. base64url) |
| B5 | **P3** *(antériorité r9en P1-5)* | `route.ts:30-34` (select) → `:60-65` (insert), **aucune transaction ni `onConflict`**, contrainte `UNIQUE(endpoint)` (`schema-metier.ts:829`) | **TOCTOU select→insert** : deux POST concurrents même endpoint → violation d'unicité non interceptée → **500** (au lieu du 403/201 gérés). | `onConflictDoUpdate` ciblé ou `try/catch` → 409/403 |
| B6 | **P3** *(antériorité coord--:859, m7wq P3)* | `route.ts:60-65` (insert sans décompte) ; grep `limiteur` = login/brevo/communaute seulement | **Aucun plafond d'abonnements par utilisateur ni rate-limit** : un compte authentifié peut insérer un nombre illimité d'endpoints → lignes mortes en DB **et** fan-out serveur non borné au prochain `notifier` (`Promise.all` sans borne, `push.ts:72`). | Plafond applicatif (ex. 10/appareils par user, 409) + `limiteur` sur le POST |
| B7 | **P3** *(antériorité r9en P1-7)* | glob `src/app/api/push/**/*.test.ts` → **0** | **0 test de route** : une régression retirant le 403 d'appartenance (`:37-42`), le scoping DELETE (`:88-90`) ou le 400 zod passerait sans échec (seule la lib sante/parseur est testée). | `route.test.ts` modèle `cles-api` : 401, 403 endpoint d'autrui (non-régression IDOR), 400 JSON invalide, 201 upsert, DELETE scopé |
| B8 | INFO | `route.ts:36-42` (403 + message) | **Oracle d'existence d'endpoint** : un appelant peut tester si un endpoint est déjà enregistré par quelqu'un (endpoints = URL à capacité, non devinables) → divulgation marginale, sans donnée métier. | Optionnel : 200/201 identique dans les 2 branches (supprimer le message distinct) |

**Route B : 0 P1 / 1 P2 / 5 P3 / 2 INFO.**

---

## Route C — `GET` / `PUT /api/push/preferences` (`src/app/api/push/preferences/route.ts`, 53 lignes)

### Points solides

- Session en tête des 2 handlers (`:15-18`, `:32-35`) ; **lecture/écriture strictement `session.userId`** (`:23`, `:46`) ; **zod strict** (`:9-12` : 2 booléens requis) → 400 ; **upsert `onConflictDoUpdate` ciblé sur la PK utilisateur** (`:47-50`) → pas de TOCTOU, pas de mass assignment (strip zod).
- **GET unitaire borné** (1 ligne par PK, `:20-23`) avec **défauts documentés D5** (`:25-28`) ; réponse = **2 booléens**, 0 PII, 0 donnée d'autrui.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| C1 | INFO | `route.ts:15-18,20-28,32-35,44-50` | Self-service assumé + scoping strict + zod + upsert ciblé + défauts documentés : **route la plus saine du périmètre**. | — |
| C2 | **P3** *(antériorité r9en P1-3)* | `route.ts:37` (`await request.json()` hors `try`) | Corps malformé → **500 non-JSON** au lieu de 400 (idem B3). | Même fix que B3 |
| C3 | **P3** | glob `src/app/api/push/preferences/*.test.ts` → 0 | **0 test** : non-régression « défaut true si pas de ligne » et « PUT n'écrit que ses 2 colonnes » non couverte. | 1 `route.test.ts` : 401, 400, GET défaut, PUT round-trip |

**Route C : 0 P1 / 0 P2 / 2 P3 / 1 INFO.**

---

## Route D — `GET /api/health` (`src/app/api/health/route.ts`, 18 lignes)

### Points solides

- **Publicité assumée et minimale** : dans `CHEMINS_PUBLICS` avec commentaire d'usage (`proxy.ts:12-13`), **absent de `PREFIXES_RBAC`** = cohérent (aucune table adossée), `export const dynamic = "force-dynamic"` (`:8`) pour éviter tout cache de rendu.
- **Zéro exposition** : réponse = `{statut:"ok"|"degrade", verifications:{base:"ok"|"indisponible"}}` (`sante.ts:40-43`) — **ni version, ni config, ni message d'erreur SQL, ni stack** : le `catch` aval et remplace par un état (`sante.ts:36-38`), conformément au commentaire `health:7`.
- **Timeout borné 2000 ms** (`sante.ts:13,21,35`) → la sonde ne peut pas bloquer indéfiniment ; 503 sur dégradation = contrat supervision respecté (`docs/alerting-runbook.md:40`).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| D1 | INFO | `route.ts:5-17` ; `proxy.ts:13` ; `rbac-middleware.ts:17-46` ; `sante.ts:36-43` | **Publicité assumée, confirmée MINIMALE** : 0 donnée, 0 oracle (réponse identique quelle que soit l'erreur DB), 0 fuite, absent du filet RBAC = cohérent, hors session = voulu (Docker healthcheck + monitoring externe, `infra/`, `monitoring/alerting-rules.yml:12`). | — |
| D2 | **P2** *(antériorité c411 S1, confirmé)* | `route.ts:10-13` (1 `db.execute(select 1)` par appel) ; `health/route.ts` = **0 import `limiteur`** (grep `limiteur` = login/brevo/communaute uniquement) ; `proxy.ts:73` (sortie publique avant tout contrôle) | **Sonde DB anonyme sans rate-limit ni singleflight** : n'importe qui peut enchaîner des appels → autant de `db.execute` concurrents → **saturation du pool postgres.js → 503 généralisés** sur toute l'instance (y compris les routes métier). Pas de fenêtre de cache : 2 sondes = 2 requêtes. **Confirmé c411 S1, jamais corrigé.** | `limiteur.ts` (ex. 60/min/IP) + **singleflight** (résultat partagé par fenêtre 10 s) ; ne PAS restreindre au localhost (appels externes documentés) |
| D3 | **P3** *(antériorité c411 S4, confirmé)* | `route.ts:15-17` (aucun en-tête) ; grep `Cache-Control` repo = **1 occurrence** (`documents/[id]/fichier:70`) | **Pas de `Cache-Control: no-store`** : un proxy/cache intermédiaire peut servir un **200 stale** → alerte `HealthCheckHorsLigne` retardée/faux négatif (contrat `force-dynamic` non garanti par Next sur ce point). | `headers: {"Cache-Control": "no-store"}` dans la réponse (et 503 idem) |
| D4 | **P3** *(antériorité coord--report.md:614)* | `sante.ts:15-27` (`Promise.race` **sans `AbortSignal`** : le timeout rejette mais la promesse DB continue) ; `:36-38` (catch silencieux, 0 log) | **Le timeout n'arrête pas la sonde** : après verdict `degrade`, le `select 1` reste en vol → pression pool résiduelle en cascade avec D2 ; et **tout incident DB est avalé sans trace** (impossible d'expliquer un 503 a posteriori). | Passer un `AbortSignal` à la sonde (ou `Promise.race` avec cancel) + `console.warn`/journal du motif une fois (jamais le détail SQL en réponse) |

**Route D : 0 P1 / 1 P2 / 2 P3 / 1 INFO.**

---

## Route E — `POST /api/releves-bancaires/import` (`src/app/api/releves-bancaires/import/route.ts`, 78 lignes)

### Points solides

- **`verifierDroit(request,"relevesBancaires","ecriture")` en 1re instruction** (`:15-16`) → 401/403 JSON, **table dans la MATRICE** (`autorisation.ts:257-261` : admin/gestionnaire seulement) ; double filet proxy présent.
- **Taille bornée 5 Mo** (`:7`, `:24-29`), **format déduit de l'extension côté serveur** (`:31`), **parsé en mémoire, 0 écriture disque** (ni traversal, ni `public/uploads`), **erreurs du parseur strictement statiques** (`releve-bancaire-import.ts:74-82` — aucun libellé bancaire en fuite dans l'erreur), **0 ligne → 400** (`:44-49`), **insert dans une transaction** avec `importeParId` tracé (`:51-75`, `schema-metier.ts:376`), Drizzle paramétré.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| E1 | INFO | `route.ts:15-16,24-29,31,44-49,51-75` ; `autorisation.ts:257-261` | RBAC en tête + MATRICE stricte + taille bornée + transaction + trace importateur + 0 disque : **contrôles d'entrée corrects** (le reste = E2-E6). | — |
| E2 | **P2** *(antériorité m7wq P2-1, c411 CH2/SB5 — confirmé)* | `route.ts:19` (`await request.formData()` **matérialise tout le corps**) → **`:24`** (contrôle `fichier.size` **après coup**) ; 0 contrôle `Content-Length` | **Limite de taille testée APRÈS lecture en mémoire** : un appelant autorisé en écriture envoie 1 Go → OOM/pression mémoire **avant** le 400 (le garde-fou ne protège ni la mémoire ni le temps de parsing). | Border `content-length` en tête du handler (400 si > 5 Mo + marge) avant `formData()` |
| E3 | **P2** *(antériorité m7wq P2-2 — confirmé)* | `route.ts:44-75` (aucun plafond de lignes) ; `releve-bancaire-import.ts:59` (split intégral) | **Aucun plafond de lignes** : 5 Mo de CSV ≈ **centaines de milliers de lignes** insérées en 1 `values(array)` géant, réponse **201 renvoyant toutes les lignes** (`:77`) → mémoire/temps de requête et payload sans borne (DoS légitime + coût DB). | `.max(10000)` lignes (400 au-delà) + pagination ou réponse résumée (`{import, nombreLignes}`) |
| E4 | **P2** *(antériorité m7wq P2-7, az2a 22007 — confirmé)* | `releve-bancaire-import.ts:42-52` (`parserDate` = **test de forme seul** : `31/02/2026` → `2026-02-31`, `99/99/9999` → `2026-99-99`) → `route.ts:51-75` (insert hors `try`) | **Date calendaire invalide → erreur PG `22007` → 500 non-JSON** et **rejet complet de l'import** pour une faute d'une ligne (banques réelles exportent parfois des dates exotiques) ; convention `dateSchema` (`validation.ts:7-9`) non respectée côté parseur. | Valider le calendrier dans `parserDate` (ou `Date.parse` + contrôle round-trip) → ligne ignorée, pas 500 ; + `try/catch` transaction → 400 |
| E5 | **P2** *(antériorité m7wq P2-6 — confirmé ; correctif à arbitrer avec lock `lib-csv` actif)* | `releve-bancaire-import.ts:54-56,87` (`split(delimiteur)` **sans RFC 4180**) vs `src/lib/csv.ts` (lib dédiée, **`docs/lock-audit-lib-csv.md` = locké**) | **Parseur CSV naïf** : un champ guillemets contenant le délimiteur ( `"Smith; John" `) **décale les colonnes** → montant lu dans la mauvaise colonne → **imputation financière erronée silencieuse** (aucune erreur, aucun rejet) sur des données de trésorerie. | Réutiliser `src/lib/csv.ts` (après libération du lock) ou parser RFC 4180 + **test de non-régression** avec délimiteur dans les guillemets |
| E6 | **P3** *(antériorité m7wq P3, routes-zod-manquantes.md:18)* | `route.ts:19` (`formData()` hors `try` → multipart malformé = 500), **0 schéma zod** sur le formulaire, `:55` (`nomFichier` stocké sans `.max()` ni filtrage caractères de contrôle), `:69` (`String(ligne.montant)` → artefacts `1e+21`) | **Validation non canonisée** : pas de schéma FormData (convention AGENTS non applicable telle quelle), corps malformé → 500 vs 400, nom de fichier client illimité (XSS atténué : rendu React échappe — INFO), montants en stringissage JS. | `.catch(() => null)` sur `formData()` + schéma de contrôle des champs formulaire (`fichier.name` max 255, rejet octets de contrôle) + `montant` validé fini/borné avant insert |
| E7 | **P3** | glob `src/app/api/releves-bancaires/**/*.test.ts` → **0** (seul le parseur : 6 tests, `releve-bancaire-import.test.ts`) | **0 test de route** : 401/403 par rôle, 400 (0 fichier, > 5 Mo, 0 ligne), 201 et surtout les non-régressions E4/E5 ne sont pas verrouillées côté route. | `route.test.ts` (rôle `mc` 403, fichier absent 400, > 5 Mo 400, parseur ko 400, 201) |

**Route E : 0 P1 / 4 P2 / 2 P3 / 1 INFO.**

---

## Route F — `PATCH /api/releves-bancaires/lignes/[id]` (`src/app/api/releves-bancaires/lignes/[id]/route.ts`, 56 lignes)

### Points solides

- **`verifierDroit(…,"ecriture")` en tête, avant params/JSON/DB** (`:16-17`) ; **404 compté** sur update vide (`.returning()` → `:41-43`) ; **zod avec `refine` « exactement un lien »** (`validation.ts:204-224` : cotisation XOR don XOR référence, aucun lien hors `rapproche`) ; 100 % Drizzle paramétré ; **trace du rapprocheur** (`rapprocheParId/rapprocheLe`, `:35-36`).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| F1 | INFO | `route.ts:16-17,22-25,41-43,35-36` ; `validation.ts:204-224` ; `autorisation.ts:257-261` | RBAC en tête + MATRICE + zod `refine` strict + 404 compté + traçage `rapprocheParId/Le` : **structure saine**. | — |
| F2 | **P2** *(antériorité efje F2, m7wq P2-4 — confirmé)* | `route.ts:48-52` : `set({ datePaiement: mis_a_jour.dateOperation })` **inconditionnel** alors que le commentaire `:45-47` affirme « si elle ne l'est **pas déjà** » ; `:31-37` (dés-rapprochement remet `statut/cotisationId/donId/rapproche*` à `null` mais **jamais `datePaiement`**) | **Double distorsion comptable** : (1) un rapprochement **écrase** la date de paiement déjà saisie d'une cotisation, (2) un **dés-rapprochement ne restaure jamais** la date → cotisation marquée payée à tort de façon **permanent**. **Commentaire = faux par rapport au code.** Confirmé efje F2 + m7wq P2-4, jamais corrigé. | Garde `where(isNull(datePaiement))` (ou refus 409 si déjà payée) **et** restauration/annulation du `datePaiement` au passage en `a_rapprocher` (exiger la date d'origine, colonne dédiée si besoin) |
| F3 | **P2** *(antériorité m7wq P2-3 — confirmé)* | `route.ts:28-39` (update ligne, hors transaction) puis `:48-53` (**2ᵉ requête `db.update(cotisations)` hors transaction**) ; aucun test `statut` actuel de la ligne ni `datePaiement` de la cotisation ; FK `cotisationId` → `cotisations.id` (`schema-metier.ts:391`) jamais testée à l'écriture | **Opération non atomique + liens non validés** : échec de la 2ᵉ requête → ligne rapprochée **mais cotisation non marquée payée** (état incohérent) ; `cotisationId`/`donId` existants en UUID mais **inexistants en DB → `23503` → 500** (au lieu de 400/404) ; re-rapprochement d'une ligne déjà rapprochée = écrasement libre sans garde. | `db.transaction` (ligne + cotisation), vérification d'existence des liens (`select id …` → 400 « cotisation introuvable »), garde de statut |
| F4 | **P2** *(antériorité m7wq P2-5 + 4 rapports `PREFIXES_RBAC` — confirmé)* | `rbac-middleware.ts:17-46` : **aucun `/api/releves-bancaires`** alors que la table `relevesBancaires` est dans la MATRICE (`autorisation.ts:257-261`) et que le commentaire `rbac-middleware.ts:4-8` promet « contrôle route **et** middleware… redondant par construction » | **Filet redondant inopérant sur la famille** : si une future route oublie `verifierDroit`, seule la session du proxy la retient (un `artiste` authentifié passerait). Aucune faute actuelle (2/2 routes contrôlées) mais la promesse du commentaire est fausse ici. | Ajouter `{ prefix: "/api/releves-bancaires", table: "relevesBancaires" }` + test de non-régression `PREFIXES_RBAC × MATRICE` (GO transverse, cf. familles identiques) |
| F5 | **P3** *(antériorité m7wq = P2 ; gré du modèle = P3, cf. divergences)* | `route.ts:20,38` (`params.id` brute dans `eq(…, id)` sans `z.string().uuid()`) ; `:32,52` (UUID validés mais FK non testées) | **`id` non validé → `22P02` → 500 non-JSON** sur `/api/releves-bancaires/lignes/abc` (fail-closed, 0 donnée exposée) ; idem FK invalide (`23503`, cf. F3). | Valider `id` en UUID en tête (helper transverse ~40 routes `[id]`, GO v0hf Q-B) |
| F6 | **P3** *(antériorité r9en P1-3 / modèle B3)* | `route.ts:22` (`await request.json()` hors `try`) | Corps malformé → **500 non-JSON** au lieu de 400 `{error}`. | `.catch(() => null)` → 400 |
| F7 | **P3** | glob `src/app/api/releves-bancaires/**/*.test.ts` → 0 | **0 test de route** : non-régressions F2 (garde `datePaiement`), F3 (transaction), 404, `refine` « exactement un lien » non verrouillées. | `route.test.ts` : 403 `mc`, 400 (2 liens, lien hors `rapproche`), 404, 200 + non-régression F2/F3 |
| F8 | **P3** | `route.ts:28-53` (2 updates) ; grep famille `consignerAudit`/`modifierAvecAudit` = **0** dans la famille ; trace limitée aux colonnes de la ligne (`:35-36`) | **Rapprochement non journalisé en audit** : acte financier (passage à « payé » d'une cotisation) sans entrée `audit_log` transactionnelle — la trace repose sur 2 colonnes écrasables de la ligne (pas d'avant/après, pas de contexte requête), à contre-courant du helper `ecriture-auditee.ts` utilisé par 15+ routes. | `consignerAudit` dans la transaction F3 (GO transverse audit) ; à défaut, documenter l'exclusion assumée |

**Route F : 0 P1 / 3 P2 / 4 P3 / 1 INFO.**

---

## Constats transversaux (intégration web-push + famille)

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| T1 | **P2** *(gré du modèle T3 ; k9t4/r9en = P3)* | glob `src/app/api/{push,health,releves-bancaires}/**/*.test.ts` → **0** ; `src/**/route.test.ts` = 13 fichiers, **0** sur le périmètre ; libs : `sante.test.ts` (3), `releve-bancaire-import.test.ts` (6) | **0 test sur les 8 handlers** : une régression retirant `verifierDroit` (`import:15`, `lignes:16`), le 403 d'appartenance push, le scoping DELETE, le 404 ou le 503 health passerait `lint → test → build` sans échec. Seules les 2 libs pures sont couvertes. | 1 `route.test.ts` par route (modèle `cles-api/route.test.ts`) : 401/403 par rôle (dont `mc`/`artiste` 403 sur releves), 400, 404, 200/201/503, non-régressions B2/F2 |
| T2 | **P2** *(antériorité m7wq P2-3, coord--:545 — confirmé)* | `push.ts:19-31` (`sAssurerVapidConfigure` **sans try** : `webpush.setVapidDetails(:28)` **lève** si clés malformées) vs `env.ts:106-107` (`VAPID_*` validées en `texte` pur, **aucun format**) ; appelé par `notifier:48` / `notifierMention:112` **sans try** dans les appelants : `api/billets/route.ts:36`, `api/evenements/route.ts:44`, `api/echeances/route.ts:36`, `billetterie-anti-surreservation.ts:133,208`, `api/chatter/route.ts:115-125` | **Violation de l'invariant documenté « ne jamais faire échouer une action métier » (`push.ts:13-14`)** : une simple env `VAPID_PUBLIC_KEY=abc` (valide `texte`, invalide ECDSA) → `setVapidDetails` throw **au premier envoi** → **500 sur création de billet, événement, échéance et message chatter** (souvent *après* commit métier). Dégradation propre attendue = skip silencieux. | Valider le format des clés dans `env.ts` (base64url 65/32 octets) **et** envelopper `sAssurerVapidConfigure` en `try → return false` (dégradation silencieuse, conforme AGENTS) |
| T3 | **P2** *(antériorité m7wq P2-2, question 23 sans réponse — confirmé)* | `await notifier(...)` **sans try/catch** : `api/billets/route.ts:36`, `api/evenements/route.ts:44`, `api/echeances/route.ts:36`, `billetterie-anti-surreservation.ts:133,208`, `api/chatter/route.ts:115-125` (`Promise.all` de `notifierMention`) ; `push.ts:72` (`Promise.all` — 1 rejet non 404/410 = rejet global) ; `:95-97` (le `db.delete` du catch peut lui-même rejeter) | **Un échec push (réseau, 500 push service, erreur DB du nettoyage) remonte dans la route métier → 500 après commit** : l'utilisateur perd son billet/message perçu alors que l'opération a réussi (et 2ᵉ tentative = doublon). Aucun `try` autour des 6 sites. | `try/catch` local ou `Promise.allSettled` + log : `notifier` ne doit **jamais** rejeter (contrat écrit dans `push.ts` + test) |
| T4 | **P3** *(antériorité m7wq P3, coord--:545)* | `push.ts:79-90` : `sendNotification` **sans options** (0 `TTL`, 0 `urgency`) ni `timeout`/`AbortSignal` ; `:72,123` : `Promise.all` **sans borne de concurrence** | **Envoi non borné** : endpoint lent/jamais joignable (B2) = requête métier bloquée jusqu'au timeout OS (secondes à minutes, T3 amplifie) ; TTL par défaut = notification jetée si appareil hors-ligne ; fan-out en parallèle illimité (ex. 10k abonnements = 10k requêtes simultanées). | `sendNotification(…, {TTL: 3600})` + timeout (AbortSignal) + concurrence bornée (ex. 50 en parallèle) |
| T5 | **P3** *(antériorité coord--:545)* | `push.ts:91-99` : `.catch` ne traite que `statusCode 404/410` ; **toute autre erreur (401 VAPID, 403, 429, 500, timeout) est avalée sans aucun log** | **Zéro observabilité push** : une rotation de clé ou un rejet VAPID silence complètement les notifications pendant des semaines (aucun signe ni alerte), impossible à diagnostiquer. | Journaliser `erreur.statusCode` (sans la charge) + compteur/ métrique ; alerter sur taux d'échec |
| T6 | **P3** *(antériorité r9en P1-1/Q132, m7wq P3)* | Tables `abonnementsPush`/`preferencesNotifications` (`schema-metier.ts:824-844`) **absentes de la MATRICE** (`autorisation.ts` grep = 0) et de `PREFIXES_RBAC` (`rbac-middleware.ts:17-46`) → `estAutorise` = **false partout** (deny-by-default) mais **jamais appelé** ici (session seule) | **Exception `/api/push/*` non consignée** : le modèle deny-by-default est contourné par construction (choix légitime type `/api/moi/*`, corroboration hdz4:142), mais aucune règle documentée ne l'officialise → un futur audit/livrable peut le « corriger » à tort (bloquerait tout le push) ou, inversement, étendre le pattern sans examen. | Consigner l'exception (MATRICE avec règle explicite self-service **ou** note d'archi + test), répondre aux Q132-135 de r9en |
| T7 | INFO | Étape 0 + re-scan final (×4) | **Locks** : **31 fichiers `docs/lock-*.md`** au re-scan final (8 → 20 → 26 → **31**, volatils + nettoyage massif concurrent) ; **grep périmètre (`api/push\|api/health\|releves-bancaires\|src/lib/push\|src/lib/sante\|push\.ts\|sante\.ts`) à chaque scan → 0 occurrence** → **0 route exclue**. Lock `efje-rapprochement-bancaire` **libéré** (absent) → `releves-bancaires` inclus (condition du brief remplie). Lock `c411-pages-gardes` **libéré pendant l'audit à 19:05** (mouvement prouvé). **`docs/coord-audit-push-health-20261230.md` absent** au lancement et avant rédaction → STOP non déclenché. **1 lock actif à signaler** : `lock-audit-lib-csv` (`src/lib/csv.ts`, locké) = recouvrement potentiel avec E5. | Arbitrer E5 avec le lock `lib-csv` avant toute correction CSV |
| T8 | INFO | Étape 0 (exclusion) + `m7wq:419,446` + `efje:193` | **Aspect UI hors périmètre du brief** : la **page `/releves-bancaires`** (Server Component **sans contrôle de rôle** — **P1 connu ouvert** : `artiste`/`mc`/`editeur` voient dates, libellés (PII), montants de toutes les lignes) n'est **pas une route API** → hors brief, et le lock `c411-pages-gardes` qui la couvrait a été **libéré pendant l'audit (19:05)** → **plus aucun lock ne la protège pour un futur audit UI**. Non audité ni compté ici. | **P1 UI toujours ouvert** : assigner explicitement `src/app/releves-bancaires/page.tsx` (lock à reprendre, pattern `parametres-financiers/page.tsx:15-20`) — ne pas le faire dans une tâche route (R1/R4) |
| T9 | INFO | `proxy.ts:73` (`startsWith`) vs `rbac-middleware.ts:73-75` (`correspond()` avec frontière `/`) | **Matching public par préfixe** : `/api/healthfoo` (et `/api/healthX`) serait exempté de session → 404 public (constat c411 S11). **Aucune route concernée aujourd'hui** (seul `/api/health` existe), aucun oracle : 404 identique à toute route inexistante. | Aligner `CHEMINS_PUBLICS` sur `correspond()` (frontière `/`) — déjà recommandé c411 R1 |
| T10 | INFO | grep `limiteur` = `auth/login`, `brevo/reserver-envoi`, `communaute/auth/connexion` uniquement ; méthodes exportées des 6 routes = GET/POST/PUT/PATCH/DELETE (autres → 405 Next) ; grep `console.`/secret/stack dans le périmètre = **0** ; Drizzle 100 % paramétré | **Contrats sains** : 0 rate-limit sur le périmètre = **habitude repo** (pas une régression locale — noté sans gravité, cf. D2 pour le seul cas où la ressource est partagée), 0 fuite de config/secret/stack/PII, 0 `console.*`, requêtes préparées uniquement, `{error}` FR sur toutes les validations. | — |

---

## Divergences de sévérité avec les audits antérieurs (pour arbitrage COORD1)

| Constat | Ici | Avant | Écart / justification |
|---|---|---|---|
| SSRF endpoint push (B2) | **P2** | 7k2m = **P1** ; m7wq/coord-- = P2 | Gré **majorité 3/4 = P2** : authentifié obligatoire + réponse non restituée (aveugle) ; si COORD1 valide le cadre « tout rôle authentifié = surface large », re-monter en P1 (cohérent avec webhooks SSRF = P1 k9t4) |
| `/api/push/*` sans `verifierDroit` (T6/B1) | **INFO** (assumé) | r9en = **P1-1** ; hdz4 = « conforme » ; m7wq = P3 | Gré **hdz4 + la structure** (scoping `userId` strict = pattern `/api/moi/*`, tables hors MATRICE → appel impossible sans nouvelle règle) ; divergence **à trancher formellement** (Q132-135 r9en toujours ouvertes) |
| `request.json()` non canonné (B3, C2, F6) + `formData()` (E6) | **P3** ×4 | r9en = P1-3 ; m7wq = P3 ; modèle = P3 | Gré **modèle** (route authentifiée, 500 fail-closed sans donnée) |
| `id` non UUID + FK non vérifiées (F5, E4) | **P3** | m7wq = P2 (E4 gardé P2 : saisie bancaire plausible → rejet **complet** de l'import, pas seulement 500) | Gré modèle pour l'UUID ; **E4 maintenu P2** car conséquence = perte fonctionnelle sur fichier valide |
| Taille testée après `formData` (E2) | **P2** | m7wq = P2 ; c411 CH2 = P2 | Aligné |
| 0 test de route (T1) | **P2** | r9en/k9t4 = P3 | Gré **modèle T3 = P2** |
| `datePaiement` (F2) | **P2** | efje F2 (non coté) ; m7wq P2-4 | Aligné ; **commentaire faux** ajouté ici (`route.ts:45-47`) |

---

## Bilan global (chiffres exacts)

- **Périmètre retenu** : **6 fichiers `route.ts`**, **308 lignes** (94 + 53 + 9 + 18 + 78 + 56), **8 handlers** (GET ×3, POST ×2, PUT ×1, PATCH ×1, DELETE ×1) ; **0 route exclue pour lock** ; **aspect UI hors brief** (page `/releves-bancaires` = P1 connu, lock `c411-pages-gardes` libéré pendant l'audit, cf. T8) ; périmètre primaire **3/3 sous-périmètres présents**, sous-périmètre secondaire `releves-bancaires` **inclus** (lock `efje-rapprochement-bancaire` libéré).
- **Locks** : **31 fichiers `docs/lock-*.md`** scannés (8 → 20 → 26 → **31** pendant l'audit, volatils + nettoyage concurrent) ; **grep périmètre à chaque scan → 0 occurrence** → **aucune route exclue** ; lock `efje-rapprochement-bancaire` libéré (→ `releves-bancaires` inclus), lock `c411-pages-gardes` **libéré pendant l'audit** (→ exclusion UI levée, cf. T7/T8) ; **1 recouvrement à arbitrer** (`lock-audit-lib-csv` vs constat E5).
- **`docs/coord-audit-push-health-20261230.md`** : **absent** au lancement et au re-scan final → création autorisée, **seul fichier créé**.
- **Antériorité** : **6 sources** (r9en push 6 constats dont IDOR corrigé ; 7k2m SSRF P1 ; m7wq push 14 + releves 24 constats ; c411 health S1/S4/S11 ; efje F1/F2 ; coord--:545,857-901) — **tous leurs P1/P2 encore ouverts** (revérifiés par lecture du code), + validations conservées : IDOR push corrigé (`613f02f`), health 0 fuite, releves RBAC en tête, défauts D5.
- **Constats du présent audit : 43 au total → 0 P1 · 12 P2 · 19 P3 · 12 INFO.**
  - **P1 (0)** : aucun — tous les contrôleurs d'entrée sont en place (session/`verifierDroit` en tête sur 8/8 handlers, zod sur 5/6 corps, health sans donnée), les failles restantes exigent une condition précise (authentifié + endpoint malveillant, env VAPID malformée, fichier bancaire exotique, concurrence, rôle `ecriture`).
  - **P2 (12)** : **B2** (SSRF endpoint push, 7k2m/m7wq) ; **D2** (sonde health anonyme sans rate-limit/singleflight → pool saturable, c411 S1) ; **E2** (taille testée après `formData()` → OOM, m7wq) ; **E3** (0 plafond de lignes import, m7wq) ; **E4** (`parserDate` forme seule → `22007` → rejet complet, m7wq/az2a) ; **E5** (CSV non RFC4180 → montants décalés silencieusement, m7wq) ; **F2** (`datePaiement` écrasée/jamais restaurée + commentaire faux, efje/m7wq) ; **F3** (2ᵉ requête hors transaction + FK non vérifiées + re-rapprochement libre, m7wq) ; **F4** (`PREFIXES_RBAC` sans `/api/releves-bancaires`, ×4 rapports) ; **T1** (0 test sur les 8 handlers, gré modèle) ; **T2** (`setVapidDetails` throw → 500 métier, m7wq/coord--) ; **T3** (`notifier` sans try dans 5 appelants → 500 après commit, m7wq).
  - **P3 (19)** : `request.json()`/`formData()` non canonnés ×4 (B3, C2, F6, E6) ; bornes validation push absentes (B4) ; TOCTOU select/insert abonnement (B5) ; 0 plafond abonnements (B6) ; 0 test push ×2 (B7, C3) ; health sans `no-store` (D3) ; timeout health sans AbortSignal + catch silencieux (D4) ; `id`/FK non validés (F5) ; 0 test releves ×2 (E7, F7) ; rapprochement sans audit (F8) ; `sendNotification` sans TTL/timeout/fan-out borné (T4) ; `.catch` 404/410 sans log (T5) ; exception `/api/push/*` non consignée (T6) → **4+2+2+2+1+1+1+2+1+1+1+1 = 19**.
  - **INFO (12)** : A1, A3 (clé publique seule + env brut sans conséquence) ; B1, B8 (self-service scopé + oracle endpoint marginale) ; C1 ; D1 ; E1 ; F1 ; T7 (locks/rapport), T8 (exclusion UI, P1 page toujours ouvert), T9 (startsWith `/api/health`), T10 (contrats sains) = **2+2+1+1+1+1+4 = 12**.
  - **Contrôle** : Route A 0/0/1/2 (=3) + Route B 0/1/5/2 (=8) + Route C 0/0/2/1 (=3) + Route D 0/1/2/1 (=4) + Route E 0/4/2/1 (=7) + Route F 0/3/4/1 (=8) + transversaux 0/3/3/4 (=10) = **0 P1 / 12 P2 / 19 P3 / 12 INFO = 43 constats** (somme : 3+8+3+4+7+8+10 = **43** ; colonnes : 12+19+12 = **43**).
- **Réponse au brief** : **Auth/RBAC** — health **public assumé et confirmé minimal** (0 donnée, 0 oracle, cohérent `CHEMINS_PUBLICS`/hors `PREFIXES_RBAC`), push **session-only + scoping strict = exception non consignée** (T6), releves **2/2 `verifierDroit` + MATRICE** mais **préfixe RBAC absent** (F4), page UI exclue = **P1 connu ouvert** (T8) ; **Intégrations** — VAPID **absent → dégradation propre ✓** (2 niveaux), VAPID **malformée → 500 métier ✗** (T2), **timeout health 2 s ✓ / push sans timeout ✗** (T4), **quota d'envois = aucun** (B6/T4), **subscription URL = SSRF authentifié** (B2) ; **Validation** — zod **5/6**, `request.json()` **canonné 0/4**, `formData()` **0/1**, `id` UUID **0/1**, FK existentes **0/2**, **GET bornés 2/2** ; **Exposure** — **0 version/config/secret/stack/PII/console**, méthodes standards, **0 test sur les 8 handlers** (13 ailleurs ; 9 tests sur les 2 libs pures), 0 rate-limit (habitude repo, sauf D2).
- **GO requis avant tout code** : B2 (SSRF endpoint — aligner sur le fix webhooks), T2+T3 (contrat « notifier ne lève jamais » + env VAPID, 7 fichiers appelants), D2+D3 (rate-limit/singleflight + `no-store` health), E2-E5 (import : Content-Length, plafond lignes, dates, CSV — **E5 arbitrée avec lock `lib-csv`**), F2+F3 (transaction + garde `datePaiement`), F4 (préfixe RBAC + test `PREFIXES × MATRICE`), T1 (lot de `route.test.ts`), T6 (statut formel de `/api/push/*`).
- **Aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question utilisateur.**
