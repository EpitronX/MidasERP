# Rapport coordinateur enfant — coord-20261229-235429-jRke

## 1. Identification, bootstrap et contrôles initiaux

- **ID de slot** : `coord-20261229-235429-jRke` (vérifié libre avant claim : aucun `docs/heartbeat-coord-20261229-235429-jRke.md`, aucune ligne registre).
- **Horodatage début** : `2026-12-29 23:54:29` (+01:00) — **Clôture** : `2026-12-30 00:00:19` (+01:00).
- **Statut final** : `terminé` (heartbeat `libre`/`terminé` — voir heartbeat fichier, registry `terminé`, lock libéré).
- **Branche** : `phase-2-conception-design` (vérifiée par `git rev-parse --abbrev-ref HEAD` au début et en fin de passage ; jamais `main`, jamais force push, **aucun commit**).
- **RAM (`wmic OS get FreePhysicalMemory /Value`)** : `FreePhysicalMemory=2086004` KB (~1,99 Go).
  - Seuil `1 300 000 – 2 500 000` KB → **mode séquentiel sans nouveau thread**.
  - Travaillé **seul dans cette session** : aucun sous-agent enfant, aucun Ollama local invoqué ; `ollama stop qwen2.5-coder:14b-instruct-q3_K_M` non requis (réservé au seuil `< 1 300 000`).
- **Bootstrap appliqué (`docs/coord-bootstrap.md`)** :
  - Heartbeat créé : `docs/heartbeat-coord-20261229-235429-jRke.md` (`statut` actif puis `terminé`).
  - Rapport ACK initial puis complet : `docs/coord-coord-20261229-235429-jRke-report.md` (ce fichier, canonique).
  - Ligne dans `docs/coord-registry.md` ajoutée (`23:55:10`), passée à `terminé` à la clôture.
  - Ligne `type=CONNECT` ajoutée dans `docs/coord-log.md` à `2026-12-29 23:55:10`.
  - Lock dédié d'audit lecture seule créé : `docs/lock-audit-licence-verifier.md` → libéré à la clôture (`statut: libéré`).
  - **ACK COORD1** : **absent** dans `docs/coord-log.md` à la clôture. Conformément à la consigne et au bootstrap : **pas de blocage**, poursuite immédiate.
- **Interdictions confirmées et respectées** :
  - Aucune question à l'utilisateur, aucun outil `question`, aucun canal utilisateur (remontée uniquement par fichiers de coordination vers COORD1).
  - **Aucune modification de code métier** (audit strictement lecture seule ; `git diff -- src/` vide). Aucune migration, aucune suppression de fichier hors périmètre.
  - Zones interdites **non auditées, non modifiées** : `contacts`, `documents`, `prospection`, `support`, `webhooks`, `vitrine`. Pour l'analyse licence uniquement, seules les lignes du prédicat `extraire` passé à `creerVerificateurRegistre` ont été extraites par grep ciblé dans `src/lib/ged-activation.ts:13-15` et `src/lib/vitrine-portfolio.ts:9` (aucune lecture métier de GED/vitrine, aucune modification). `docs/coord-tasks.md` (maintenu par COORD1 et hors liste d'écriture autorisée) et `docs/etat-courant.md` n'ont **pas** été modifiés.

---

## 2. État de la file de tâches et choix de l'audit

- Lecture de `docs/master-directives.md`, `docs/handoff-coordinateurs.md`, `docs/coord-tasks.md`, `docs/etat-courant.md` (ordre du bootstrap).
- **Aucune tâche `A_FAIRE`** dans `docs/coord-tasks.md` (lignes 15-24) :
  - `FAIT` : T-001, T-002, T-003, T-006, T-008, T-009.
  - `BLOQUE` : T-004 (contacts/documents — zones interdites), T-005 (webhooks/prospection/support/vitrine lot30 — zones interdites et lock protégé).
  - `EN_COURS` : T-007 (`src/lib/auth.ts`, owner `coord-20261229-120800-b4e1`) et T-010 (`src/app/api/store/panier/commander/route.ts`, owner `coord-20261229-143000-xyz1`) — **toutes deux orphelines de fait** (propriétaires inactifs depuis > 9 h, slots clos par le présent nettoyage, voir § 6). Elles ne sont pas `A_FAIRE` et leur statut dans `coord-tasks.md` relève de COORD1.
- Conformément au bootstrap (§ 27) et à la mission parente : **audit P1 lecture seule sur une seule cible assignée : `/api/licence/verifier` (`src/app/api/licence/verifier/route.ts`)**, hors zones interdites. Aucun lock actif préexistant sur cette cible (vérifié sur tous les `docs/lock-*.md`).

---

## 3. Synthèse des audits déjà réalisés (état connu et cross-checks)

### 3.1 Slots explicitement mentionnés avant ce passage
- **`coord-20261229-231500-n3p7`** (terminé, `libre`) — `src/app/api/store/modules/[slug]/executer/route.ts` : **2 P1** :
  1. `clientId` du corps non lié au conteneur appelant (isolation inter-clients si secret partagé).
  2. Comparaison non timing-safe `secret !== process.env.REGISTRE_SECRET` (`executer/route.ts:33`).
  - Source : `docs/coord-coord-20261229-231500-n3p7-report.md`. (Attention : ce rapport citait `/api/licence/verifier` comme pattern `clientId === CLIENT_ID` — **inexact**, voir § 4.2.)
- **`coord-20261229-233815-a7b2`** (terminé) — `src/lib/autorisation.ts` : **aucun P1** (`MATRICE` deny-by-default, `verifierDroit` 401/403 conformes), points mineurs seulement. Lock `docs/lock-audit-autorisation-ts.md` libéré.
  - Source : `docs/coord-coord-20261229-233815-a7b2-report.md`.

### 3.2 Autres audits pertinents et correctifs déjà appliqués (pour ne pas compter deux fois les P1 résolus)
- **Correctifs Phase 3 déjà commités** (`docs/phase-3-plan-developpement.md:12-33`) :
  - `activer` et `executer` store : ajout du garde `REGISTRE_SECRET` (commits `c6f43f5` et `a235678`) et try/catch JSON (`3a2c783`, `94129a4`). Les P1 « POST public sans aucun garde » d'`activer` ne sont donc plus l'état actuel, même si subsistent `!==` non timing-safe et l'absence de câblage client du secret (§ 4 et § 5).
  - `cles-api/*`, `store/modules/[slug]`, `chatter/mentions/*` : `verifierDroit` ajoutés (`a0f0a4b`, `a3b81b3`, `36e646d`, `16bd76b`, `0f2f8d4`).
- **`coord-20261229-234147-v3m9`** (terminé, `libre`) — **audit antérieur de la même route `/api/licence/verifier`** (`docs/coord-coord-20261229-234147-v3m9-report.md`) : 2 P1 (absence d'auth/secret ; `clientId` non UUID) et 3 P2 (pas de gestion d'erreur DB, `REGISTRE_SECRET` absent de `env.ts`, 404 non discriminant). Le présent audit est indépendant : il confirme les faits matériels, reclasse le `clientId` non UUID en P2 (ni injection SQL ni bypass, voir § 4) et apporte des constats **nouveaux** (options/`palier` servis malgré `statut`/`dateFin` expirés ou annulés ; chaîne de déploiement `REGISTRE_SECRET` non câblée côté appelant/compose/provisionnement ; `limit(1)` non déterministe ; format 404 hors convention).
- **`coord-20261229-233403-do0t`** (libre) — `src/app/api/store/commandes/route.ts` et `[id]/route.ts` : **5 P1, 6 P2, 4 P3** (IDOR cross-client GET/POST/PATCH/DELETE, rupture modèle S2S `verifierDroit` session vs commentaire, `request.json()` non gardé en PATCH classé P1 par do0t). Rapport `docs/coord-coord-20261229-233403-do0t-report.md`.
- **`coord-20261229-213952-JiQe`** (libre) — `src/lib/texte-riche.ts` (0 P1) et `src/lib/api-publique-scopes.ts` (0 P1, 2 P2).
- **Slots concurrents ENCORE ACTIFS pendant ce passage (non clos par nous)** :
  - `coord-20261229-234500-x9k2` : enchaîne des vagues d'audits lecture seule (registry passé de 7 à 11 puis **23 audits vagues 1-6** pendant notre passage), écrit dans `docs/coord--report.md` (contient notamment `src/lib/rls.ts` avec allégations de fail-open P1 et `src/lib/ecriture-auditee.ts` / `src/lib/limiteur.ts` — non re-vérifiés par nous, à arbitrer par COORD1).
  - `coord-20261229-233800-h5v2` : a livré l'audit `autorisation.ts` (signalant un P1 C6.1 « `SESSION_SECRET`/`API_PUBLIQUE_CLE_PUBLIQUE` absent → 500 au lieu de 401 », en divergence avec a7b2 qui concluait 0 P1) et **poursuit en direct** sur `src/lib/auth.ts` (heartbeat mis à jour à `23:53:21`).
  - `coord-20261229-235032-RIAT` : n'avait **pas** échoué au bootstrap — il livrait simplement ses audits en continu (`registre-cache.ts` 0 P1/2 P2/3 P3 ; `modules-client.ts` **1 P1 bloquant** : appel `executer` sans header `x-registre-secret` → 401 systématique ; audit #4 `cles-api-registre.ts` livré à `23:56:50`). Épargné du nettoyage.

---

## 4. Audit P1 lecture seule détaillé — `/api/licence/verifier`

### 4.0 Périmètre et dépendances lues (strictement lecture seule, rien modifié)
- **Cible** : `src/app/api/licence/verifier/route.ts` (44 lignes, seul fichier sous `src/app/api/licence/`). Exporte uniquement `GET` (ligne 11).
- **Dépendances directes / contexte strictement nécessaire lues** :
  - `src/proxy.ts` (proxy applicatif Next 16 : `CHEMINS_PUBLICS`, `proxy`, `config.matcher`) ;
  - `src/db/index.ts` (proxy paresseux `db` et `getDb`), `src/db/schema.ts` (`palierEnum`, `statutAbonnementEnum`, `abonnements`, `optionsAbonnement`), `drizzle/0000_neat_darkstar.sql` (FK `client_id`) ;
  - `src/lib/registre-cache.ts` (appelant côté conteneur client de `/api/licence/verifier`), `src/lib/env.ts` (`schemaEnv`, `urlHttp`), `src/lib/validation.ts` (`validerCorps`, `executionModuleClientSchema`), `src/lib/cle-interne.ts` (pattern de garde à secret timing-safe) ;
  - Prédicats `extraire` des deux consommateurs de `creerVerificateurRegistre` (`src/lib/ged-activation.ts:13-15`, `src/lib/vitrine-portfolio.ts:9`) et références d'écriture `abonnements`/`optionsAbonnement` (greps exhaustifs `src/`) ;
  - Comparateurs S2S : `src/app/api/brevo/reserver-envoi/route.ts` (clé interne timing-safe), `src/app/api/store/modules/[slug]/activer/route.ts` et `.../executer/route.ts` (`REGISTRE_SECRET`) ;
  - Configuration/déploiement/doc : `.env.example`, `docker-compose.prod.yml`, `scripts/provisionner-client.sh`, `README.md` (D12–D25, options), `docs/architecture-registre-client.md`, `docs/phase-3-architecture-decision.md`, `docs/phase-3-plan-developpement.md`.
- Greps de preuve (périmètre `src/` complet, hors `node_modules`) :
  - `optionsAbonnement` n'apparaît que dans `src/db/schema.ts:156` (définition) et `src/app/api/licence/verifier/route.ts:4,32-35` (lecture). **Aucune insertion ni mise à jour de `options_abonnement` dans tout `src/`** (donc `actif` n'est jamais passé à `false` par le code).
  - **Aucun `update(abonnements)` ni `insert(abonnements)` dans `src/`**. `abonnements.dateFin` (`src/db/schema.ts:137`) n'est lue que pour être renvoyée brute par `route.ts:41`. Le webhook Stripe (`src/app/api/stripe/webhook/route.ts:71,121`) ne met à jour que `abonnementsModules` (`src/db/schema.ts:410-416`), **pas** `abonnements` ni `optionsAbonnement`.

### 4.1 Authentification (qui peut appeler, secret/en-tête, timing-safe)

- **Qui peut appeler aujourd'hui : tout le monde, anonymement.**
  - `src/app/api/licence/verifier/route.ts:11-19` : le seul contrôle est `if (!clientId)` (présence non vide de la query `clientId`).
  - `src/proxy.ts:16` place `"/api/licence/verifier"` dans `CHEMINS_PUBLICS` et `src/proxy.ts:73-75` exécute `if (CHEMINS_PUBLICS.some((chemin) => pathname.startsWith(chemin))) return NextResponse.next();`.
  - Conséquence : le contrôle de session (`src/proxy.ts:81-91`) **et** le filet RBAC centralisé (`src/proxy.ts:96-99`) sont **intégralement court-circuités** pour cette URL. Le `matcher` (`src/proxy.ts:104-106`) laisse passer l'URL jusqu'au proxy, qui la relaie donc sans session.
  - Commentaire trompeur dans `src/proxy.ts:55-57` : il cite « `clientId vérifié dans la route elle-même`, même principe que `/api/licence/verifier` » — vrai en partie pour `/api/cles-api` (qui a `refuserSiCleInterneInvalide`), **faux pour `/api/licence/verifier`** qui ne vérifie ni `clientId` ni secret.
- **Secret / en-tête** : **aucun**. La route ne lit aucun en-tête (`request.headers` jamais utilisé), aucun cookie, aucun jeton Bearer, aucune signature. Contrairement aux voisines :
  - `activer/route.ts:16-26` et `executer/route.ts:26-35` exigent `x-registre-secret` vs `REGISTRE_SECRET` ;
  - `brevo/reserver-envoi/route.ts:17-34` exige `x-cle-interne` vs `BREVO_QUOTA_CLE_INTERNE` (lui-même exempté de session dans `src/proxy.ts:19`, **avec** garde propre — modèle juste pour une exemption proxy).
- **Comparaison timing-safe** : sans objet sur cette route puisqu'il n'y a **aucune comparaison de secret**. (Sur les routes sœurs `activer:24` et `executer:33`, la comparaison existante est `!==`, non timing-safe — P1-2 de n3p7.)
- **`verifierDroit`** : absent. Pour une route S2S sans session, c'est cohérent avec la décision COORD1 Option B (`docs/phase-3-architecture-decision.md:15-22` : ne pas ajouter `verifierDroit` sur les routes conteneur↔registre pour ne pas casser les flux S2S, mais poser un secret partagé). **Le substitut secret est ici manquant.**

### 4.2 Garde `clientId === CLIENT_ID` / isolation conteneurs clients ↔ registre central (D13)

- **Aucun garde `clientId === CLIENT_ID` dans la route** : `process.env.CLIENT_ID` n'apparaît nulle part dans `src/app/api/licence/verifier/route.ts` (ni dans tout le dossier `src/app/api/licence/`).
- **Rectification d'une référence erronée propagée entre coordinateurs** : les rapports `n3p7` (l.23) et `a7b2` (l.35), ainsi que le commentaire de `src/proxy.ts:56`, présentent `/api/licence/verifier` comme appliquant un garde `clientId === CLIENT_ID`. **C'est faux dans le code actuel.** Le garde `jeton.clientId !== process.env.CLIENT_ID` existe dans la vérification de jetons API publique côté conteneur client, **pas** dans cette route registre.
- **Analyse de ce qui est applicable où** :
  - Sur un **conteneur client**, `CLIENT_ID` identifie ce conteneur (`src/lib/registre-cache.ts:24` lit `process.env.CLIENT_ID` et le passe en query ligne 29). L'appelant logiciel local demande donc son propre ID, mais un utilisateur/procédé arbitraire sur le réseau peut mettre n'importe quel `clientId` dans la requête HTTP.
  - Sur le **registre central**, `process.env.CLIENT_ID` **n'est pas une variable de ce déploiement** (c'est une variable par conteneur client, cf. `docker-compose.prod.yml:33` et `scripts/provisionner-client.sh:37`). Un garde naïf `clientId === process.env.CLIENT_ID` placé tel quel sur le registre central comparerait à `undefined` et refuserait **100 %** des appels légitimes.
  - Pour lier réellement l'appelant à `clientId` sur le registre central, il faut **authentifier l'appelant avec une identité liée au client** : soit une clé par client (stockée/hachée côté registre, vérifiée avec `timingSafeEqual` puis `clientId` déduit de la clé plutôt que cru sur parole), soit un jeton signé (Ed25519/HMAC) contenant `clientId` et vérifié localement. Un **secret global unique** (« même valeur partout », `.env.example:86`) ne protège que contre les inconnus : tout conteneur client qui connaît ce secret global peut quand même demander `?clientId=<uuid d'un autre client>` (mouvement latéral inter-conteneurs).

### 4.3 Validation du corps (`validerCorps` zod) et gestion du JSON invalide

- **Méthode `GET`** (`route.ts:11`) : `request.json()` n'est **jamais appelé**. Un corps JSON invalide ou vide envoyé sur ce GET est simplement ignoré par Next/route → **pas de 500 lié à `request.json()`** (bon point, contrairement à `brevo/reserver-envoi/route.ts:36` qui appelle `await request.json()` sans `try/catch`).
- **`validerCorps`** (`src/lib/validation.ts:692-704`) : non importé et non appelé dans `route.ts`. `validerCorps` n'est pas une obligation sur un corps de GET inexistant, **mais** le paramètre d'entrée `clientId` de la query n'est pas validé non plus :
  - `route.ts:12-14` : simple extraction `searchParams.get("clientId")` et test de vérité `!clientId`. `?clientId=abc` ou `?clientId=1'` passent ce test.
  - Or la colonne cible est `uuid` (`src/db/schema.ts:130-132`) et un schéma zod UUID pour `clientId` existe déjà dans le projet : `executionModuleClientSchema` (`src/lib/validation.ts:530-534`, ligne 531 `clientId: z.string().uuid("clientId requis")`).
  - `validerCorps` accepte `donnees: unknown` (`validation.ts:694`) : il est directement réutilisable pour valider `{ clientId }` extrait de la query et renvoyer `400 { error }` uniforme.
- **SQL injection** : non constatée. Les requêtes utilisent les opérateurs Drizzle paramétrés `eq` et `and` (`route.ts:24,35`) ; `postgres.js` transmet en paramètres liés. Une valeur non-UUID provoque une **erreur de cast Postgres `22P02`** (`invalid input syntax for type uuid`), pas de l'injection SQL.

### 4.4 Codes HTTP et messages d'erreur (fuite d'infos env / statut / secret / stack ?)

| Cas | Lignes | Code | Corps renvoyé | Évaluation |
|---|---|---|---|---|
| `clientId` absent ou `""` | `route.ts:14-19` | **400** | `{ error: "clientId manquant" }` | Conforme au format AGENTS.md `{ error: string }`, générique, aucune fuite. |
| Aucune ligne `abonnements` pour `clientId` | `route.ts:27-29` | **404** | `{ statut: "introuvable" }` | **Hors convention `{ error: string }`** ; crée un **oracle d'existence 200/404** exploitable anonymement tant que l'auth est absente (masqué côté client `registre-cache.ts:32` qui replie sur tout `!reponse.ok`, et prévu comme repli dans `docs/architecture-registre-client.md:26`). |
| Abonnement trouvé | `route.ts:38-43` | **200** | `{ statut, palier, dateFin, options }` | Renvoie métadonnées contractuelles (`palier`, `statut`, `dateFin`, options souscrites) à tout appelant. `statut`/`dateFin` renvoyés mais **ignorés** par les consommateurs. |
| `clientId` non-UUID / panne PostgreSQL | `route.ts:21-36` (non protégé) | **500** (non maîtrisé) | Page/JSON d'erreur Next.js | Aucun `try/catch`. **En production** Next.js (`next start` standalone) masque le message et la stack d'une erreur non catchée : pas de fuite d'env/secret/stack dans le corps 500. **En développement** (`next dev`), l'overlay/réponse d'erreur expose la stack et le message SQL (`22P02`, requête, parfois chaîne de connexion dans les traces driver). |
| `DATABASE_URL` absente | `route.ts:21` → `src/db/index.ts:15-18` | **500** (non maîtrisé) | Erreur Next.js | `getDb()` lève `new Error("DATABASE_URL n'est pas défini")` via le proxy paresseux (`src/db/index.ts:35-39`). Pas de 503 propre contrairement au pattern `activer:16-21` / `cle-interne.ts:14-19`. |

- Aucune réponse explicite de la route ne renvoie de valeur `process.env`, de secret ou de stack. Le seul risque de stack/message SQL est un **environnement non production** ou une configuration de télémétrie d'erreurs (D12 : la télémétrie doit rester anonyme, `README.md:70-71` — à surveiller si un reporter Sentry/GlitchTip capture `request.url` contenant `clientId`, car `clientId` figure en query string et serait alors collecté comme URL d'erreur : point P3 de vigilance télémétrie D12).

### 4.5 Dégradation silencieuse et comportement si variables d'environnement absentes

- **Côté registre central (cette route)** :
  - Ne lit aucune variable d'environnement directement ; dépend uniquement de `DATABASE_URL` via `@/db` (`src/db/index.ts:15`).
  - `DATABASE_URL` absente ou invalide / base injoignable → exception non attrapée → **500** au lieu d'un statut de service indisponible maîtrisé (503 générique). Comportement non « silencieux propre », mais non bloquant pour le client grâce au repli D13 côté appelant.
  - Si l'on ajoute `REGISTRE_SECRET` comme garde : la règle du codebase (`src/lib/cle-interne.ts:8,14-19`, `activer/route.ts:16-21`) est **fail-closed** : variable absente → **503** `{ error: "Erreur de configuration serveur" }` (jamais accès ouvert, jamais 401 ambigu avec un mauvais mot de passe).
- **Côté conteneur client appelant (`src/lib/registre-cache.ts`) — conformité D13 partielle** :
  - `REGISTRE_URL` ou `CLIENT_ID` absents (`registre-cache.ts:23-25`) → `return undefined` sans lever d'erreur → repli sur `dernierResultat ?? process.env[repliEnvVar] === "true"` (l.53). Conforme à D13 (`README.md:72-73`) et à `docs/architecture-registre-client.md:5-7`.
  - Timeout `AbortSignal.timeout(3000)` (l.30), cache mémoire 5 min (l.13, 42), `!reponse.ok` → `undefined` (l.32), `try/catch` avalant réseau et JSON invalide (l.27, 35-37) : **jamais d'exception bloquante remontée au visiteur**.
  - Limites (déjà relevées en partie par RIAT sur `registre-cache.ts`) : aucun `cache: "no-store"` ni `redirect: "error"` dans le `fetch` (l.28-31), pas de borne de fraîcheur maximale sur `dernierResultat` lors des pannes répétées (l.53), aucun journal d'alerte en cas de 401/403 (une panne d'authentification passerait inaperçue), et `repliEnvVar` peut maintenir une option à `true` localement.

### 4.6 Cohérence avec AGENTS.md et README.md (D12–D25)

- **AGENTS.md** :
  - `verifierDroit` sur chaque route API : non respecté littéralement, mais l'exemption S2S est actée par COORD1 (`docs/phase-3-architecture-decision.md:15-22`, Option B) **à condition** de poser le secret `x-registre-secret` — manquant ici. L'exemption `src/proxy.ts:16` est donc prématurée tant que le garde propre n'existe pas.
  - Erreurs JSON `{ error: string }` : 400 OK, **404 non conforme** (`{ statut: "introuvable" }`).
  - Validation zod `validerCorps` → 400 : absente pour `clientId` (UUID non contrôlé) alors qu'un schéma UUID est réutilisable.
  - Isolation par infrastructure (« ne jamais ajouter de filtre `client_id` applicatif aux tables métier ») : concerne les tables **métier** (`schema-metier.ts`) des conteneurs clients. Ici on est sur les tables **registre** (`abonnements`, `optionsAbonnement` dans `src/db/schema.ts`) qui sont **partagées entre tous les clients** : filtrer par `clientId` y est normal et nécessaire, mais ne suffit pas sans authentifier l'appelant. L'isolation par conteneur/base (D24/D25) ne protège en rien la base centrale du registre.
  - Migrations additives uniquement, `npm run db:generate` : à respecter pour tout correctif de schéma (contrainte unique éventuelle), sous GO COORD1.
- **README.md (D12–D25 et sections licence)** :
  - **D13** (`README.md:72-73` : vérification de licence non bloquante, le client tolère l'absence de réponse) : **respectée côté conteneur** par `registre-cache.ts` (et par l'absence de crash du client sur 404/timeout). Attention à ne pas confondre « tolérer l'absence de réponse » avec « renoncer à authentifier la requête » : on peut exiger un secret en S2S tout en gardant le repli non bloquant côté client.
  - **D24/D25 / isolation** (`README.md:80-85` : « Chaque client est isolé : aucun risque de fuite de données entre clients au niveau applicatif, l'isolation vient de l'infrastructure ») : cette promesse est **contredite au niveau du registre central** pour les métadonnées d'abonnement (`statut`, `palier`, `dateFin`, `options` lisibles cross-client sans authentification via `/api/licence/verifier`).
  - **D18/D19/D21/D22** (`README.md:75-79` : paliers Essentiel/Pro/Custom et facturation mensuelle/annuelle) et **option payante `portfolio_vitrine` 10 €/mois** (`README.md:200-217`) : la vérification automatique des droits payants (`README.md:208-212`) est **incomplète** : `dateFin` et `statut` ne conditionnent ni la réponse des options ni leur consommation (P1-2).
  - **« Reste à faire » `README.md:103-106`** : « Vérification de licence tolérante côté client déployé (l'endpoint central existe, D13 ; le comportement de repli en cas d'indisponibilité, et **l'articulation exacte entre le registre central et chaque instance déployée, restent à clarifier avant de coder ce point**) ». Le code (`registre-cache.ts`, `licence/verifier`) a été écrit **sans que cette articulation de sécurité ait été tranchée** — ce qui explique exactement les constats P1-1/P1-3 ci-dessous et la décision d'architecture Option B encore en cours d'extension (`docs/phase-3-architecture-decision.md`).
  - **D12** (`README.md:70-71`, télémétrie anonyme sans données client) : `clientId` en query string (`route.ts:12`, `registre-cache.ts:29`) risque d'être capturé dans l'URL des erreurs remontées à GlitchTip/Sentry en cas de 500 (P2-2 non maîtrisé) → préférer un `clientId` hors URL (en-tête ou corps pour un POST S2S) ou filtrer la query dans la télémétrie (P3 vigilance).

---

### 4.7 Tableau synthétique des constats de CE passage (`/api/licence/verifier`)

| Réf | Sévérité | Fichier(s) : ligne(s) | Résumé |
|---|---|---|---|
| **P1-1** | **P1** (sécurité, actif, exploitable anonymement) | `src/app/api/licence/verifier/route.ts:11-25,27-29` ; `src/proxy.ts:16,73-75` ; `.env.example:84` | Endpoint public sans aucun secret/session/jeton : lecture des métadonnées d'abonnement de n'importe quel client + oracle 200/404. `clientId` non lié à l'identité appelant. |
| **P1-2** | **P1** (licence / logique métier, actif) | `src/app/api/licence/verifier/route.ts:27-43` (L31-36 options, L38-43 réponse) ; `src/db/schema.ts:32-37,130-137,165` ; `src/lib/ged-activation.ts:13-15` ; `src/lib/vitrine-portfolio.ts:9` | Expiration (`dateFin`) et statuts `expire`/`annule` sans effet sur les droits payants : options actives toujours renvoyées et `palier`/`options` consommés sans lire `statut`/`dateFin`. |
| **P1-3** | **P1** (prérequis bloquant de non-régression du correctif P1-1 — risque de rupture S2S silencieuse) | `src/lib/registre-cache.ts:28-32,53` ; `docker-compose.prod.yml:32-34` ; `scripts/provisionner-client.sh:36-38,73-75` ; `src/lib/env.ts:21,27,33-42` ; `.env.example:85-87` | La chaîne `REGISTRE_SECRET` n'est pas câblée : appelant sans header, variable absente des compose et du script de provisionnement et de `schemaEnv`, `http://` accepté pour `REGISTRE_URL`, valeur placeholder non vide dans `.env.example`. Ajouter seul le garde sur la route provoque un échec D13 silencieux des licences/options légitimes. |
| **P2-1** | **P2** | `src/app/api/licence/verifier/route.ts:12-14,21-24` ; `src/db/schema.ts:130` (réf. `src/lib/validation.ts:531,692-704`) | `clientId` non validé UUID (`validerCorps`/zod absent) → erreur de cast Postgres `22P02` → 500 au lieu de 400. Pas d'injection SQL (Drizzle paramétré). (v3m9 l'avait classé P1-2 — reclassement motivé ci-dessous.) |
| **P2-2** | **P2** | `src/app/api/licence/verifier/route.ts:21-36` ; `src/db/index.ts:15-18` | Aucun `try/catch` DB ni gestion propre des variables/config manquantes : `DATABASE_URL` absente ou DB en échec → 500 non maîtrisé (stack visible en dev, URL avec `clientId` potentiellement capturée en télémétrie). |
| **P2-3** | **P2** | `src/app/api/licence/verifier/route.ts:28` (vs `:16`) | 404 au format non standard `{ statut: "introuvable" }` au lieu de `{ error: string }`, non discriminant (client inconnu = abonnement absent) et oracle externe tant que P1-1 est ouvert. |
| **P2-4** | **P2** | `src/app/api/licence/verifier/route.ts:21-25` ; `src/db/schema.ts:128-145` (vs `:168`) ; `drizzle/0000_neat_darkstar.sql:227` | `abonnements.client_id` non unique et requête `.limit(1)` sans `orderBy` : en cas de plusieurs lignes d'abonnement pour un client, ligne retournée arbitraire (palier/statut non déterministes). |
| **P3-1** | **P3** (info) | `src/proxy.ts:16,73` | Exemption par `startsWith` : un futur sous-chemin `/api/licence/verifier/...` serait aussi exempté de session. Aucune sous-route aujourd'hui. |
| **P3-2** | **P3** (doc / télémétrie) | `docs/architecture-registre-client.md:14` vs `.env.example:83` ; `route.ts:12` | Exemple `CLIENT_ID` = `"client-42"` (non UUID) dans la doc d'architecture, contraire à la colonne `uuid` ; `clientId` en query string exposé aux logs/APM. |

#### Détail des P1 : scénario d'exploitation / risque et correctif proposé (NON appliqué — GO COORD1 requis)

**P1-1 — Absence d'authentification S2S (endpoint public de métadonnées de licence)**
- **Scénario** : un acteur externe non authentifié envoie `GET https://registre.midaserp.com/api/licence/verifier?clientId=<uuid>` (domaine public documenté `.env.example:84`). Il obtient `200 { statut, palier, dateFin, options }` pour tout client dont l'UUID est connu (fuite via logs, emails, jetons, captures) ou `404` pour un inconnu, sans aucune limitation de débit applicative visible dans la route ni dans `src/proxy.ts`. Il en déduit l'existence de clients, leur niveau d'offre (`pro`/`custom`), leur échéance de contrat (`dateFin`), leur état de résiliation et leurs options souscrites. Concurrence et phishing ciblé sur échéance de renouvellement sont des scénarios réalistes.
- **Correctif proposé (non appliqué)** :
  - À court terme (aligné sur Option B `docs/phase-3-architecture-decision.md:15-22`) : exiger `x-registre-secret` comparé à `process.env.REGISTRE_SECRET` en **temps constant** (`timingSafeEqual` après comparaison de longueur, pattern `src/lib/cle-interne.ts:21-28` ou `brevo/reserver-envoi/route.ts:30-34`) **en toute première instruction de `GET`** :
    - si `REGISTRE_SECRET` non configuré → `503 { error: "Erreur de configuration serveur" }` (fail-closed, pattern `activer/route.ts:16-21` ; `cle-interne.ts` est le modèle le plus propre) ;
    - si en-tête absent ou différent → `401 { error: "Non autorisé" }` ;
    - ne jamais retourner 403 ici pour cacher l'existence : le 401 précède la DB, donc l'oracle 200/404 disparaît pour les non-authentifiés.
  - **À arbitrer par COORD1 (recommandation forte)** : préférer une **clé/secret par conteneur client** (ou un jeton signé lié à `clientId`) à un secret global partagé. Avec une clé par client, le registre identifie le `clientId` à partir de la clé authentifiée (et refuse tout `?clientId=` différent par 403), ce qui élimine le mouvement latéral entre conteneurs clients compromis et rend le contrôle `clientId === CLIENT_ID` réellement significatif.
  - Mettre à jour le commentaire `src/proxy.ts:55-57` et retirer l'exemption générique au profit d'une correspondance exacte si d'autres routes `/api/licence/*` apparaissent.

**P1-2 — Statut d'abonnement (`expire`, `annule`) et `dateFin` sans effet sur les droits payants**
- **Scénario** : le contrat d'un client arrive à `dateFin` ou un opérateur passe `abonnements.statut` à `annule`/`expire` dans le registre. La route continue d'exécuter `optionsAbonnement.actif = true` (`route.ts:35`) et renvoie `200` avec `options: ["portfolio_vitrine"]` (`route.ts:42`) et `palier` inchangé (`route.ts:40`). Côté conteneur, `src/lib/vitrine-portfolio.ts:9` teste uniquement `options.includes("portfolio_vitrine")` et `src/lib/ged-activation.ts:13-15` uniquement `PALIERS_GED.has(palier)` : **l'option payante à 10 €/mois et la GED Pro/Custom restent activées indéfiniment**. De plus, rien dans `src/` ne désactive automatiquement `optionsAbonnement.actif` ni ne rétrograde `palier` à l'annulation/expiration (greps exhaustifs : zéro `update(abonnements)`/`insert(abonnements)` et zéro écriture `optionsAbonnement` dans `src/`). Le fait que `registre-cache.ts:53` replie aussi sur `dernierResultat` (non borné en âge) ou sur `repliEnvVar === "true"` aggrave ce maintien indu de droits.
- **Correctif proposé (non appliqué)** :
  - Trancher la règle métier avec COORD1 (notamment le cas `essai` : un essai en cours doit-il donner les droits du palier ? recommandation : `statut` ∈ `{"actif", "essai"}` selon produit, **et** `dateFin` nulle ou `dateFin > new Date()`).
  - Côté `route.ts` : si l'abonnement n'est pas éligible, renvoyer une réponse 200 explicite non bloquante (conforme D13) du type `{ statut: abonnement.statut, palier: "decouverte", dateFin: abonnement.dateFin, options: [] }` (ou filtrer `options` dans la requête avec cette condition) afin que les consommateurs existants (`extraire`) désactivent immédiatement les droits sans même devoir changer leur schéma — solution rétrocompatible la plus sûre. À noter : si le registre est injoignable ensuite, le repli cache/`repliEnvVar` reste celui de D13 (à borner séparément côté `registre-cache.ts` si COORD1 le souhaite).
  - Ajouter des tests unitaires colocalisés (fonction pure de décision `estAbonnementEligible(statut, dateFin, maintenant)` dans `src/lib/` testée avec Vitest, conformément à la convention AGENTS.md, plutôt qu'un test d'intégration DB).

**P1-3 — Chaîne `REGISTRE_SECRET` non câblée : un correctif P1-1 isolé casserait silencieusement la licence**
- **Scénario / risque** : un développeur applique uniquement le garde `x-registre-secret` dans `licence/verifier/route.ts` et commit. Résultat immédiat en production :
  1. `src/lib/registre-cache.ts:28-31` n'envoie **aucun en-tête** `x-registre-secret` → la route renvoie `401`.
  2. Même si l'appelant était modifié, `REGISTRE_SECRET` n'est injecté **nulle part** dans les conteneurs (`docker-compose.prod.yml:32-34` ne contient que `REGISTRE_URL`, `CLIENT_ID`, `CLES_API_CLE_INTERNE` ; `scripts/provisionner-client.sh:36-38,73-75` ne le transmet pas) et n'est documenté côté registre dans aucun `docker-compose*.yml` (`infra/` inclus, grep vide). Si le registre central n'a pas `REGISTRE_SECRET`, le garde fail-closed renvoie `503` ; si les conteneurs ne l'ont pas, ils ne peuvent pas envoyer le bon secret.
  3. D13 masque l'incident : `registre-cache.ts:32` convertit le 401/503 en `undefined` et `registre-cache.ts:53` renvoie l'ancien `dernierResultat` (ou `repliEnvVar`) **sans erreur visible ni log**. Les nouveaux abonnés ne voient jamais leurs options payantes s'activer et les résiliés gardent l'ancien cache.
  - C'est le **même défaut de rupture déjà constaté en P1 par RIAT sur `src/lib/modules-client.ts:65-72` vis-à-vis de `executer`** : `executer` exige le header depuis `a235678`, mais l'appelant ne l'envoie pas et la variable n'est pas provisionnée. Il ne faut pas reproduire ce défaut sur `licence/verifier`.
  - Risques connexes sur l'environnement : `schemaEnv` (`src/lib/env.ts:27` `z.looseObject`) ne valide pas `REGISTRE_SECRET` (absent de l'objet, donc ignoré sans erreur même mal formé) ; `REGISTRE_URL` accepte `http://` (`src/lib/env.ts:21` regex `/^https?:\/\//`, l.35) → un header secret pourrait transiter en clair ; `.env.example:87` propose une valeur non vide `REGISTRE_SECRET=votre_secret_partagé_conteneur_registre` qui, copiée telle quelle dans un `.env`, est truthy et publiquement connue (les gardes `if (!process.env.REGISTRE_SECRET)` ne la détectent pas).
- **Correctif proposé (non appliqué, chantier atomique coordonné par COORD1)** — à livrer **ensemble** (GO COORD1 explicite requis pour toucher plusieurs fichiers, dérogation à la règle « 1 fichier/commit » justifiée par le couplage S2S) :
  1. `src/lib/registre-cache.ts` : ajouter l'en-tête `x-registre-secret` lu depuis `process.env.REGISTRE_SECRET` (avec `cache: "no-store"` et `redirect: "error"`), et journaliser côté serveur (sans valeur de secret) les refus 401/403 pour repérer une mauvaise configuration. Évaluer en complément un repli limité dans le temps.
  2. `docker-compose.prod.yml` (vers ligne 32-34) et `scripts/provisionner-client.sh` (vers lignes 36-38 et 73-75) : injecter/transmettre `REGISTRE_SECRET`. Côté registre central (`infra/` compose de déploiement) : déclarer `REGISTRE_SECRET` (ou la table de clés par client si architecture par client retenue). Documenter dans `.env.example` sans valeur factice truthy (`REGISTRE_SECRET=`) et exiger un secret fort (≥ 32 caractères aléatoires).
  3. `src/lib/env.ts` : ajouter `REGISTRE_SECRET: texte` dans `schemaEnv` (section registre ligne 33-42) ; restreindre `REGISTRE_URL` à `https://` hors `NODE_ENV === "development"`/`"test"`.
  4. `src/app/api/licence/verifier/route.ts` : garde timing-safe (503 config absente / 401 secret invalide) placé avant la DB, puis validation `clientId` zod.
  5. QA complète avant commit (`npm run lint` → `npm test` → `npx tsc --noEmit` → `npm run build`) par l'agent exécutant, avec tests unitaires du garde et du repli (stubs `vi.stubEnv` selon convention AGENTS.md).

#### Détail des P2 : risque et correctif proposé (NON appliqué)

- **P2-1 — `clientId` non UUID → 500 `22P02` au lieu de 400**
  - **Pourquoi P2 et non P1 ici** : les paramètres sont liés par Drizzle/`postgres.js` (`route.ts:24`), donc **aucune injection SQL** ; un `clientId` invalide produit uniquement un échec de requête (500) sans modification de données ni contournement d'autorisation. L'impact principal est un 500 non maîtrisé (et du bruit d'erreurs/APM) — typiquement P2 robustesse/validation, même barème que les constats « `request.json()` non gardé → 500 » classés P2 ailleurs. **Comme v3m9 l'a classé P1-2, il figure dans la liste cumulée ci-dessous avec mention de l'écart de sévérité pour arbitrage COORD1.**
  - **Correctif proposé** : `const validation = validerCorps(z.object({ clientId: z.string().uuid("clientId invalide") }), { clientId })` → si `!validation.succes` retourner `NextResponse.json({ error: validation.erreur }, { status: 400 })`, avant tout accès `db` (et après le garde d'authentification).
- **P2-2 — Absence de `try/catch` DB et de gestion propre de configuration serveur**
  - **Risque** : indisponibilité PostgreSQL ou `DATABASE_URL` absente (`src/db/index.ts:17`) → exception brute → 500. En dev exposition de stack/requête ; en prod bruit d'erreurs non qualifié et capture potentielle de l'URL `?clientId=...` par le reporter d'erreurs (vigilance D12).
  - **Correctif proposé** : envelopper les lectures DB dans un `try/catch` renvoyant `503 { error: "Service temporairement indisponible" }` (ou 500 générique `{ error }`) sans détail interne, en journalisant côté serveur uniquement l'événement technique. Vérifier le filtrage de la query `clientId` par le reporter Sentry/GlitchTip (D12).
- **P2-3 — Format 404 non conforme et oracle**
  - **Risque** : `{ statut: "introuvable" }` enfreint `{ error: string }` (AGENTS.md) ; 404 distingue l'absence de ligne `abonnements` (oracle déjà couvert par P1-1 côté exposition publique). Côté client `registre-cache.ts:32` accepte tout non-2xx (repli prévu aussi pour 403/404 dans `docs/architecture-registre-client.md:26-27`).
  - **Correctif proposé** : une fois le garde d'authentification en place, harmoniser en `{ error: "Abonnement introuvable" }` avec statut 404 (aucun impact sur `registre-cache.ts` qui replie sur `!reponse.ok`), ou documenter explicitement ce corps dans `docs/architecture-registre-client.md` et README.
- **P2-4 — `.limit(1)` sans `orderBy` sur table non unique**
  - **Risque** : si deux lignes `abonnements` existent pour un même `client_id` (gestion manuelle en SQL puisque le code n'insère pas dans cette table), Postgres peut renvoyer indifféremment l'ancien ou le nouvel abonnement selon le plan d'exécution → activation d'un palier erroné, intermittente d'un conteneur à l'autre.
  - **Correctif proposé** : ajouter un tri déterministe (`orderBy(desc(abonnements.dateDebut))`, après import de `desc`) pour sélectionner l'abonnement le plus récent, et à plus long terme (sous GO COORD1, migration **additive** générée par `npm run db:generate` après déduplication des données existantes) imposer l'invariant métier choisi (ex. unicité partielle sur l'abonnement courant). Ne jamais supprimer de données pour dédupliquer sans GO explicite.

### 4.8 Points conformes (à préserver)
- Lecture seule côté DB (`SELECT` uniquement, `GET` idempotent, aucun effet de bord en base).
- Requêtes Drizzle paramétrées (`eq`, `and` — `route.ts:24,35`) : pas d'injection SQL.
- Projection minimale sur `optionsAbonnement` (`route.ts:32` : seule colonne `option` sélectionnée, pas `prixMensuel` ni `id`) et réponse limitée à 4 champs non contenant de secrets (`route.ts:39-42` : ni `plafondTicketsSavNegocie` ni `cycleFacturation` ne sont renvoyés).
- `request.json()` non appelé → pas de vulnérabilité JSON malformé sur cette route GET.
- Repli non bloquant côté client `registre-cache.ts` (timeout 3 s, cache 5 min, `catch`, valeurs de repli) : conforme à D13 et au README (`README.md:208-217`).

### 4.9 Comparaison avec l'audit antérieur `v3m9` (évite les doublons et tranche les écarts)
- **Confirmés à l'identique** : P1 absence d'authentification (`v3m9` P1-1 = notre **P1-1**) ; P2 gestion d'erreur DB absente (`v3m9` P2-1 = notre **P2-2**) ; `REGISTRE_SECRET` absent de `schemaEnv` (`v3m9` P2-2 — intégré dans notre **P1-3** qui couvre toute la chaîne de déploiement) ; 404 non discriminant (`v3m9` P2-3 = notre **P2-3**).
- **Écart de sévérité assumé et documenté** : `v3m9` P1-2 (`clientId` non UUID) est classé ici **P2-1** (pas de bypass, pas d'injection, impact = 500). Pour la consolidation COORD1, le point reste ouvert tant que le correctif zod n'est pas appliqué.
- **Apports nouveaux du présent audit (absents du rapport v3m9)** :
  1. **P1-2** : `statut`/`dateFin` ignorés par la route et les consommateurs, absence totale de cycle de vie `abonnements`/`optionsAbonnement` en code → droits payants maintenus après résiliation/expiration.
  2. **P1-3** : démonstration fichier:ligne que l'ajout du garde `x-registre-secret` sans chantier accompagné casse silencieusement les appels D13 (appelant `registre-cache.ts` sans header, variable absente de `docker-compose.prod.yml` et `provisionner-client.sh`, `http://` permis, placeholder truthy `.env.example`), avec recommandation d'architecture **clé par client** contre le mouvement latéral.
  3. **P2-4** : non-déterminisme `limit(1)` sans `orderBy` et absence de contrainte unique sur `abonnements.client_id`.
  4. **P3** : `startsWith` dans `src/proxy.ts`, exemple `CLIENT_ID` non UUID dans `architecture-registre-client.md:14`, rectification du mythe « `licence/verifier` fait `clientId === CLIENT_ID` ».

---

## 5. Liste des constats P1 cumulés en attente de GO COORD1

> Aucun correctif de code n'a été appliqué ici. Cette liste consolide les P1 signalés et non confirmés résolus dans les sources lues, hors correctifs déjà commités (`docs/phase-3-plan-developpement.md:12-33`). COORD1 arbitre les sévérités divergentes et émet les GO fichier par fichier (ou chantier atomique S2S validé).

### 5.1 P1 de ce passage — `/api/licence/verifier` (attente GO COORD1)
1. **P1-1 Auth absente sur `/api/licence/verifier`** — `src/app/api/licence/verifier/route.ts:11-25,27-29` + exemption `src/proxy.ts:16,73-75`. *(Même constat que v3m9 P1-1 — ne pas compter deux fois.)* Correctif proposé : garde `x-registre-secret` timing-safe fail-closed (idéalement clé par client) couplé obligatoirement à P1-3.
2. **P1-2 Droits payants maintenus malgré `statut` `expire`/`annule` ou `dateFin` dépassée** — `src/app/api/licence/verifier/route.ts:27-43`, `src/lib/ged-activation.ts:13-15`, `src/lib/vitrine-portfolio.ts:9` (nouveau). Correctif proposé : filtre d'éligibilité dans la route renvoyant `options: []` / palier non payant si inéligible + fonction pure testée.
3. **P1-3 Câblage `REGISTRE_SECRET` manquant sur la chaîne conteneur→registre** (prérequis bloquant du correctif P1-1 ; recoupe aussi le P1 RIAT sur `modules-client.ts`) — `src/lib/registre-cache.ts:28-31`, `docker-compose.prod.yml:32-34`, `scripts/provisionner-client.sh:36-38,73-75`, `src/lib/env.ts:33-42`. Correctif proposé : chantier atomique coordonné appelant + compose + provisionnement + `schemaEnv` + `.env.example` + garde route.

### 5.2 P1 antérieurs hors zones interdites toujours ouverts ou partiellement résolus (en attente de GO / finition)
4. **`clientId` non UUID sur `/api/licence/verifier`** (`src/app/api/licence/verifier/route.ts:12-14`) — classé P1-2 par **v3m9**, reclassé P2-1 ici. En attente de GO pour le correctif zod → 400 (à faire en même temps que P1-1 pour ne toucher la route qu'une fois).
5. **Store `executer` (`src/app/api/store/modules/[slug]/executer/route.ts`)** — rapport **n3p7** :
   - garde `REGISTRE_SECRET` **ajoutée depuis** (commit `a235678`), donc le P1 « route sans aucune auth » n'est plus l'état actuel ;
   - **restent ouverts** : (a) `clientId` du corps non lié au conteneur appelant (isolation inter-clients si secret global), (b) comparaison `!==` non timing-safe (`executer/route.ts:33`, même défaut sur `activer/route.ts:24`), et (c) **P1 rupture flux légitime** constaté par **RIAT** : `src/lib/modules-client.ts:65-72` n'envoie pas `x-registre-secret` → 401 systématique sur l'exécution de modules souscrits (recoupe le fondement de notre P1-3).
6. **`src/app/api/store/commandes/route.ts` et `[id]/route.ts`** — rapport **do0t** (5 P1 signalés, à faire arbitrer par COORD1 notamment la sévérité du JSON 500) :
   - IDOR cross-client sur GET (`route.ts:25,39,57-66,90-98`), POST (`sousDomaine` du corps non lié à l'appelant), PATCH (`[id]/route.ts:75,91-109`), DELETE (`[id]/route.ts:114-120` via `supprimerParId`) ;
   - modèle d'authentification S2S cassé (`verifierDroit` exigeant cookie session alors que le commentaire annonce du S2S sans session — `route.ts:14-20,46`) ;
   - `request.json()` non gardé en PATCH (`[id]/route.ts:82-85` — classé P1 par do0t, généralement P2).
7. **Risques P1 issus des tâches T-001/T-002 et constats d'état courant (consignés, GO requis)** :
   - `src/app/api/auth/logout/route.ts` (T-001 `FAIT` côté audit, **correctif non fait**) : pas d'invalidation serveur de session visible, suppression du cookie seulement (`docs/coord-tasks.md:15`).
   - `src/lib/jeton-api-publique.ts` (T-002 `FAIT` côté audit, **correctif non fait**) : pas de révocation/`jti`, `dureeMs` non bornée (`docs/coord-tasks.md:16`).
   - `src/app/api/store/panier/commander/route.ts` (T-010 `EN_COURS` orphelin, audit jamais exécuté par xyz1) : constats antérieurs signalés dans `docs/etat-courant.md:48` (« public sans anti-abus/idempotency ; URLs retour basées sur `Host` ») — à requalifier par un audit frais sous GO COORD1.
   - `src/app/api/billets/[id]/route.ts` : IDOR intra-conteneur signalé dans `docs/etat-courant.md:188` (à vérifier si un correctif a été commité depuis — non vérifié ici, hors cible du passage).

### 5.3 P1 allégués par des slots concurrents actifs (non revérifiés par nous — arbitrage COORD1 requis)
8. **`src/lib/rls.ts` et `src/lib/ecriture-auditee.ts`** — signalés « P1 (moyens) » par `x9k2` dans `docs/coord--report.md` (sections 4 et 5 : `clauseResponsable` fail-open sur rôles non listés/session null/`NULL` propriétaire, TOCTOU ; `supprimerAvecAudit` sans RLS/version et sans SAVEPOINT). Lecture non effectuée par nous (périmètre `rls.ts` non lu), à confirmer par relecture ciblée sous mission COORD1 avant tout GO de patch.
9. **Secret de session/API absente → 500 au lieu de 401 (`C6.1`)** — signalé P1 par `h5v2` sur `src/lib/auth.ts` (`secret()`) / `src/lib/jeton-api-publique.ts:34-40` (`docs/coord-coord-20261229-233800-h5v2-report.md:41-45`), **contredit en sévérité** par `a7b2` (« aucun P1 sur `autorisation.ts` »). De plus `h5v2` est **en train d'auditer `src/lib/auth.ts`** en parallèle : ne pas lancer de patch concurrent.
10. **Zones interdites** (`contacts`, `documents`, `prospection`, `support`, `webhooks`, `vitrine`) : volontairement **exclues** de notre liste de travail ; leurs constats et décisions appartiennent à COORD1/coord3/lot30 (cf. `docs/etat-courant.md` et `docs/master-directives.md`).

---

## 6. Nettoyage des slots orphelins et état des locks / tâches

### 6.1 Constat crucial : concurrence réelle de plusieurs boucles en direct
Pendant ce passage, la surveillance des horodatages de modification (`LastWriteTime`) a montré que **plusieurs slots sont activement en train de tourner dans le même dépôt** :
- `x9k2` : heartbeat/registry réécrits à `23:52:28` (mission passée à 7 puis 11 puis 23 audits), écrit dans `docs/coord--report.md` à `23:52:28` ;
- `h5v2` : heartbeat réécrit à `23:53:21` (`statut: actif`, mission `src/lib/auth.ts`) ;
- `RIAT` : initialement suspecté d'être le slot orphelin d'une tentative échouée (heartbeat `actif` à `23:50:32`), mais son rapport et son heartbeat ont été mis à jour **pendant notre lecture** (`23:52:09` audit `registre-cache.ts`, puis audits #2, #3 et #4 jusqu'à `23:56:50`, lignes registry mises à jour par lui-même) ;
- `coord--` : ligne registry ajoutée à `23:52:28`, rapport `docs/coord-coord--report.md` créé à `23:53:42` → **non touché par nous** ; il s'est clos lui-même en `terminé` dans le registre (ligne visible à `23:57:14`).

**Conclusion sur les 2 tentatives échouées du parent (limite d'usage modèle)** : elles ont échoué **avant tout appel d'outil de claim** et n'ont laissé **aucun** fichier heartbeat, registry ou lock propre identifiable à leur nom. Les artefacts récents qui auraient pu leur être attribués à tort (`RIAT`, `coord--`, `x9k2`, `h5v2`) appartiennent à des sessions distinctes actives : ils ont été **délibérément épargnés** pour ne pas interrompre leur travail ni corrompre leurs rapports.

### 6.2 Orphelins réellement abandonnés nettoyés par ce slot (`coord-20261229-235429-jRke`)
Critère appliqué : `statut` encore `actif`/`en attente` alors que le dernier battement date de **plusieurs heures** (mtime fichiers confirmés inchangés depuis 19:24–20:24, soit > 3 h 30 à > 18 h avant notre passage), sans lock actif de travail en cours ou lock laissé par un propriétaire terminé.

**Heartbeats clos (6 fichiers)** — tous passés en `statut: terminé` ou `libre` avec mention du nettoyage par `jRke` :
1. `docs/heartbeat-coord-20261229-192825-3f21.md` (`libre`) : bloqué en attente ACK depuis 20:05, aucune mission, aucun lock.
2. `docs/heartbeat-coord-20261229-194423-K7mQ.md` (`libre`) : `en attente` depuis 19:44, son propre rapport dit « aucune mission lancée », aucun lock.
3. `docs/heartbeat-coord-20261229-060227-d43b.md` (`terminé`) : `actif`/`en attente` depuis `05:02:40Z` (~19 h), jamais démarré, aucun lock.
4. `docs/heartbeat-coord-20261229-120800-abcd.md` (`terminé`) : T-008 terminée et lock libéré dès 12:08 dans son propre rapport, mais heartbeat laissé `actif`.
5. `docs/heartbeat-coord-20261229-120800-b4e1.md` (`terminé`) : inactif depuis `12:30Z` (> 11 h), rapport sans aucune avancée T-007 (seule T-006 y figure, déjà `FAIT`), détenait un lock orphelin.
6. `docs/heartbeat-coord-20261229-143000-xyz1.md` (`terminé`) : bootstrap ACK seul à 14:30, jamais de prise de T-010 (`mission: en attente`), aucun lock créé.

**Registre `docs/coord-registry.md` nettoyé/réparé (3 lignes historiques)** :
- `coord-20261229-192825-3f21` → `libre` (orphelin clos).
- `coord-20261229-193930-d37b` → `libre` : ligne `actif` en registre **sans aucun fichier `heartbeat` ni rapport** associé, aucun lock (fantôme pur).
- `coord-20261229-194423-K7mQ` → ligne **malformée** (`| ID | actif | en attente | rapport | lock - |`, colonnes décalées, statut en colonne Horodatage) réparée en 5 colonnes conformes à l'en-tête (`Horodatage = 2026-12-29 19:44:23`, `Statut = libre`).

**Locks orphelins / sur tâche terminée libérés (3 fichiers)** — marqués `statut: libéré` (conservés pour l'historique, jamais supprimés, conformément à bootstrap l.40) :
1. `docs/lock-T007-audit-auth-ts.md` : `verrouillé` au nom de `b4e1` (inactif > 11 h) alors que l'audit T-007 `auth.ts` a déjà été livré par `k4m2` (`lock-t007-auth.ts.md` libéré, rapport cité en preuve dans `coord-tasks.md` T-007). Libéré avec motif explicite.
2. `docs/lock-audit-rbac-middleware.md` : `locké` depuis 13:09 par `q7z2`, alors que le heartbeat de `q7z2` est `libre` depuis 13:09 avec mission terminée (« 2 audits lecture seule P1 FAIT ») — oubli de libération. Libéré avec motif.
3. `docs/lock-t009-fix-auth-login.md` : `Statut: verrouillé` au nom de l'agent COORD1 alors que **T-009 est `FAIT`** dans `docs/coord-tasks.md` — violation directe de la règle bootstrap « Ne laisse aucun lock actif sur une tâche terminée ». Libéré avec motif et référence à T-009 FAIT.

### 6.3 Locks / slots volontairement NON modifiés
- `docs/lock-lot30-prospection-support-webhooks-vitrine-recherche.md` : conservé `en cours` car explicitement protégé par `docs/master-directives.md:39`, `docs/handoff-coordinateurs.md:21` et `docs/etat-courant.md:18` (« ne pas toucher sans reprise de lock »), et dans des zones interdites (T-005 `BLOQUE` « stale, éviter sans libération »). Signalé à COORD1 comme toujours stale depuis le 2026-12-28, mais sa libération appartient à COORD1.
- Tous les autres `docs/lock-*.md` : vérifiés déjà `libéré` (dont `lock-audit-autorisation-ts.md` dont la modification non commitée d'a7b2 a été laissée intacte).
- Heartbeats non présents au registre laissés hors nettoyage car déjà clos (`k4m2` terminé, `a1b2` libre, `0Uw3` termine, `k3m9` libre, `k7q2` libre, `JiQe` libre, `n3p7` libre, `do0t` libre, `v3m9` terminé, `a7b2` terminé) ou actifs en direct (`x9k2`, `h5v2`, `RIAT`).

### 6.4 État des tâches (`docs/coord-tasks.md` non modifié — fichier réservé à COORD1)
- Aucune tâche `A_FAIRE` : aucune tâche prise.
- **Anomalies résiduelles à corriger par COORD1 dans `coord-tasks.md`** (hors droit d'écriture de ce slot) :
  - **T-010** (`docs/coord-tasks.md:24`) est encore `EN_COURS` au nom de `coord-20261229-143000-xyz1` avec `lock: -`, alors que `xyz1` n'a jamais travaillé dessus et que son slot orphelin vient d'être fermé. **Recommandation** : repasser T-010 en `A_FAIRE` (owner vide) pour qu'un slot futur puisse la prendre sous lock.
  - **T-007** (`docs/coord-tasks.md:21`) est encore `EN_COURS` au nom de `b4e1` (slot fermé, lock libéré par nous), alors que l'action « Consolider risque rôle figé/révocation (audit fait, décision GO requise avant code) » a son audit fait et cité en preuve (`k4m2`) et que le libellé de la ligne indique « audit fait ». **Recommandation** : passer T-007 en `FAIT` (audit livré, décision de code suivie séparément sous GO COORD1) ou `A_FAIRE` avec owner libre si une consolidation de rapport reste attendue.
  - Note : le verrouillage de fichiers locaux reste possible via `docs/lock-*.md` pour des tâches `EN_COURS` dans `coord-tasks.md` ; T-007 n'ayant plus de lock actif, COORD1 doit éviter qu'un nouvel agent la prenne pour écrire du code sur `src/lib/auth.ts` pendant que `h5v2` l'audite en ce moment.

---

## 7. Questions / arbitrages pour COORD1 (consignés par fichier uniquement)

1. **Architecture secret conteneur↔registre (P1-1 + P1-3)** : confirmez-vous l'extension d'Option B à `/api/licence/verifier` (`x-registre-secret` timing-safe, 503 si env absent, 401 sinon) ? Recommandation de ce slot : **clé par conteneur client** plutôt que secret global unique, afin de bloquer le mouvement latéral entre clients et de lier `clientId` à l'appelant authentifié. Dans les deux cas, GO pour un **chantier atomique multi-fichiers** (route + `registre-cache.ts` + `docker-compose.prod.yml` + `scripts/provisionner-client.sh` + `schemaEnv` + `.env.example`), et pourquoi pas en profiter pour corriger le même manque d'en-tête déjà P1 sur `src/lib/modules-client.ts` (RIAT) et le `!==` non timing-safe d'`activer`/`executer`.
2. **Règle d'éligibilité licence (P1-2)** : confirmez-vous que `statut` (`annule`/`expire`) ou `dateFin` dépassée doit vider `options` et retirer les paliers payants (et quel traitement pour `essai` et pour le cache de repli `dernierResultat` non borné en durée dans `registre-cache.ts`) ?
3. **File de tâches** : GO pour mettre à jour `docs/coord-tasks.md` (T-010 → `A_FAIRE`, T-007 → `FAIT` ou `A_FAIRE`) par un agent autorisé sur ce fichier, et arbitrer la libération éventuelle du lock lot30 stale (laissé intact par sécurité) ?
4. **Arbitrage sévérités divergentes** : `clientId` non UUID de `licence/verifier` (P1 v3m9 / P2 ici), `request.json()` non gardé (P1 do0t / P2 habituel), `SESSION_SECRET` absent → 500 (P1 h5v2 / 0 P1 a7b2), `rls.ts` P1 allégués par `x9k2` (non revérifiés) ?
5. **Conflit d'usage de `docs/coord--report.md`** : ce fichier est utilisé comme rapport de vague par `coord-20261229-234500-x9k2` (encore actif) tout en étant demandé comme rapport de synthèse générique par certains prompts. Notre rapport canonique durable est `docs/coord-coord-20261229-235429-jRke-report.md`. Dans `docs/coord--report.md`, notre rapport complet est placé en tête et **le contenu de `x9k2` est préservé en dessous** ; si `x9k2` réécrit ce fichier lors de sa prochaine vague, le présent fichier de slot reste la source de vérité. COORD1 pourrait imposer un rapport par slot (`docs/coord-<id>-report.md`) et réserver `coord--report.md` à un rôle unique pour éviter les écrasements mutuels.

---

## 8. Clôture et état final

- **Code métier** : aucune lecture de fichiers interdits en profondeur, **aucune modification de `src/`, `drizzle/`, `scripts/` ou de configuration de déploiement**, aucune migration, **aucun commit**, aucun push. Branche finale : `phase-2-conception-design`.
- **Lock de ce passage** : `docs/lock-audit-licence-verifier.md` libéré (`statut: libéré` + motif de clôture).
- **Heartbeat de ce passage** : `docs/heartbeat-coord-20261229-235429-jRke.md` → `statut: terminé` avec `dernier update`.
- **Registre** : ligne `coord-20261229-235429-jRke` dans `docs/coord-registry.md` → `statut: terminé` avec dernière vue renseignée et lien vers ce rapport.
- **Aucun lock actif** laissé par ce slot sur une tâche terminée.
