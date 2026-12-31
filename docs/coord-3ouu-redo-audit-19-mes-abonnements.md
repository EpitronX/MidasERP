# REDO Audit 19 — `src/app/api/store/modules/mes-abonnements/route.ts` (GET S2S)

- **id** : coord-20261230-004111-3ouu
- **date ISO** : 2026-12-30T20:34:51+01:00
- **cible** : `src/app/api/store/modules/mes-abonnements/route.ts` (36 lignes — `GET` unique, liste des modules souscrits d'un `clientId`, registre central)
- **type** : audit sécurité P1 **lecture seule** (redo — la section « Audit 19 » du rapport coord a été détruite ; cette section la **remplace**)
- **contraintes respectées** : aucun git, aucun npm, **aucune modification de code** ; écriture limitée à ce fichier + `docs/coord-log.md` ; aucune question posée.
- **lock** : re-scan `docs/lock-*.md` statut ≠ libéré avant rédaction (glob complet : **128 fichiers**, `grep statut` sur tous) → **aucun lock actif ne couvre la cible** :
  - **`docs/lock-audit-hdz4-mes-abonnements.md`** (périmètre exact = la cible) → **`statut : libéré`** (`:8`, libéré 2026-12-30T19:03:40+01:00, `:9`).
  - **`docs/lock-audit-modules-client-postfix.md`** (do0t — cible déclarée `src/lib/modules-client.ts` **+** `mes-abonnements/route.ts`, `:5`) → **`Statut : libéré`** (`:7`, « libéré le 16:02 »).
  - **`docs/lock-t035-modules-client.md`** → **`statut : libéré`** (`:9`) et périmètre **`src/lib/modules-client.ts` seul** (`:5`), fichier distinct de la cible.
  - **`docs/lock-t031-modules-client.md`** → libéré (nettoyage orphelin) ; **`docs/lock-audit-store-activer-executer-postfix.md`** (sœurs `activer`/`executer`) → libéré (`:9`) ; **`docs/lock-audit-licence-verifier-postfix.md`** → libéré (`:7`).
  - Locks ≠ libéré relevés au scan (statut `locké`/`locke`, périmètres hors cible) : `t050-universign-timeout`, `t049-commandes-payee`, `t048h-demandes-amelioration`, `t048g-openreplay`, `t048f-webhooks-universign-route`, `t048e-limiteur-api-publique`, `t048b-brevo-quota-cle-interne`, `t048a-auth-verifier-k3m9`, `t047-documents-stockage-p2`, `t045`, `t025-migration-doublon-0022`, `t024-limiteur-multi-instance`, `k3m9-webhooks-dispatch`, `4035-stripe-lib`, `efje-feature-flags`, `23vr-chatter`, `c411-{palette-commande,bouton-suppression,bouton-feedback,selecteur-langue}`, `hdz4-{chatter-mentions-lu,billets-entree,store-revue,store-signalements-id,modules-actifs-executer}`, `v0hf-budget-id`, `3ouu-{billets,adherents}-route`, `4b17-page-billets-liste` — grep `mes-abonnements` sur les 128 locks → **3 fichiers seulement**, tous non bloquants : `lock-audit-hdz4-mes-abonnements` (libéré), `lock-audit-modules-client-postfix` (libéré) et `lock-rapport-bus-horodatages-20261230.md` (table de synthèse qui lui-même liste le lock hdz4 comme `libéré`, `:79`) ; grep `proxy.ts`/`modules-client.ts` dans les locks → aucune occurrence active sur la cible.
  - **→ cible abordable, audit mené en lecture seule.** Aucun lock créé (périmètre déjà audité et livré ; reprise d'audit = lecture seule).

## Résumé

**1 P1 / 2 P2 / 4 P3.** Le P1 connu est **confirmé à l'identique** : la route S2S du registre est un `GET` **sans aucune authentification ni autorisation** — ni `verifierDroit`, ni session, ni `x-registre-secret`, ni `X-CLIENT-ID` — alors que `/api/store` est **exempté de session dans le proxy** (`CHEMINS_PUBLICS`, `proxy.ts:47`) ce qui neutralise à la fois la session et le filet RBAC centralisé, et que ses **sœurs `activer`/`executer` exigent `x-registre-secret` + `X-CLIENT-ID` + contrôle d'appartenance 403**. Conséquence : **lecture anonyme des modules souscrits de n'importe quel `clientId`**, plus un **oracle `400`/`200 []`/`200 […]`**, sans rate-limit. Écarts complémentaires : aucun `try/catch` (exception DB → 500 hors format `{ error }` imposé par AGENTS), **0 test de route**, `clientId` non validé (ni uuid, ni longueur), aucune trace d'audit, et comparaison de secret non `timing-safe` chez les sœurs (modèle à répliquer au correctif).

## P1 — Constats

### P1-1 — Route serveur-à-serveur du registre sans aucune auth : lecture cross-tenant des abonnements de tout `clientId` + oracle (confirmé, connu)

**Preuve 1 — aucun contrôle dans la route.** `route.ts:11-35` : le handler ne lit que `clientId` en query (`:12`), exige sa **présence** (`:14-16`) et interroge `abonnementsModules ⋈ modules` avec ce `clientId` **auto-déclaré** (`:28-32`) — **zéro** import d'`@/lib/autorisation`, d'`@/lib/auth`, de `@/lib/cle-interne` ou de `@/lib/limiteur` (imports du fichier : `next/server`, `drizzle-orm`, `@/db`, `@/db/schema`, `route.ts:1-4`). Aucune lecture de cookie, aucun en-tête, aucun jeton.

**Preuve 2 — les deux filets du proxy sont neutralisés.** `src/proxy.ts:46-47` inscrit `/store` **et** `/api/store` dans `CHEMINS_PUBLICS` → `if (CHEMINS_PUBLICS.some(...)) return NextResponse.next()` **immédiat** (`proxy.ts:73-75`) : la lecture du cookie `session` (`:81-82`), le refus 401 (`:84-87`) et le filet `verifierRbacCentralise` (`:96-99`) **ne sont jamais atteints** sur ce chemin. Le commentaire du proxy justifie l'exemption par « catalogue, fiche produit, soumission, signalement et paiement » (`:43-46`) — la route S2S d'abonnements **ne fait pas partie de cette liste de motifs**, elle profite du préfixe par effet de bord.

**Preuve 3 — asymétrie stricte avec les sœurs S2S du même dossier.** Dans le même périmètre `/api/store/modules` :
- `activer/route.ts:16-21` → **503 si `REGISTRE_SECRET` absent (fail-closed)**, `:23-26` → **401 si `x-registre-secret` invalide**, `:34-40` → **400 si `X-CLIENT-ID` absent**, `:85-90` → **403 si `deploiement.clientId !== clientIdAppelant`** (anti-IDOR cross-tenant), `:98-107` → 2ᵉ contrôle d'appartenance sur le corps ;
- `executer/route.ts:26-35` (503 + 401), `:41-47` (400 `X-CLIENT-ID`), `:68-70` (403 `donnees.clientId !== clientIdAppelant`), `:160-162` (2ᵉ 403 sur le déploiement en base).
- La **route voisine de même forme** `licence/verifier/route.ts:78-79` applique `refuserSiCleInterneInvalide` **en tout premier** (« aucun renseignement (ni existence de `clientId`) ne sort avant l'authentification », `:76-77`), puis un quota 429 (`:83-89`) et une validation `z.string().uuid()` (`:33,93-103`).
- **La cible n'a rien de tout cela.** Le commentaire de la cible (`:6-10`) promet « même principe que `/api/store/modules/[slug]/executer` et `/api/licence/verifier` (D13) » : **décalage commentaire/code qui prouve une lacune et non un choix de conception.**

**Preuve 4 — l'appelant légitime n'envoie rien non plus.** `src/lib/modules-client.ts:113-117` : le `fetch` vers `/api/store/modules/mes-abonnements?clientId=…` porte **uniquement** `signal: AbortSignal.timeout(5000)` — **aucun en-tête** (contrairement à `executerModuleDistant`, qui pose bien `X-REGISTRE-SECRET` et `X-CLIENT-ID`, `modules-client.ts:164-168`). D'où un **correctif structurellement multi-fichiers** (route + `modules-client.ts` + `env.ts`/`.env.example`/`docker-compose.prod.yml`/`scripts/provisionner-client.sh`) = chantier « atomique » déjà ouvert sous GO (`docs/conflits.md:65` #54, `docs/conflits.md:188` #177, tous deux `ouverte`).

**Impact.** Données exposées : `slug`, `nom`, `description`, `categorie` des modules **actifs et approuvés** du `clientId` visé (`route.ts:19-31`) — pas de PII, mais **état contractuel cross-tenant** (quels modules un tiers achète/active) sur le registre central, qui héberge **tous** les clients. Couplé à l'**oracle** : `400 {error}` si `clientId` absent (`:15`) vs `200 []` (inconnu ou sans abonnement) vs `200 [ … ]` → **confirmation d'abonnement sans authentification et sans limitation de débit**. Le `clientId` est en **query string** (donc journalisé dans les logs d'accès/proxy) et n'est soumis à **aucun format** (P3-2).

**Correctif (hors périmètre lecture seule)** : modèle `executer`/`licence/verifier` — garde `x-registre-secret` comparée en **temps constant** (`src/lib/cle-interne.ts:21-29`, `timingSafeEqual` + longueur, 503 fail-closed si variable absente) **et** `X-CLIENT-ID` relié au `clientId` consulté (403 d'appartenance), + `z.string().uuid()` sur le query, + quota (rattachable à T-022/T-024), le tout **atomiquement** avec l'appelant `modules-client.ts` (repli D13 déjà en place : `:119-138`).

## P2 — Constats

### P2-1 — Aucune limitation de débit sur un endpoint public énumérable (confirmé connu)
Grep `from "@/lib/limiteur"` sur `src/app/**/route.ts` → **5 importeurs seulement** : `auth/login:10`, `communaute/auth/connexion:11`, `documents:17`, `webhooks/universign:8`, `brevo/reserver-envoi:5` — **0 sur la cible** ; la cible n'importe pas non plus `limiteur-api-publique`. Or `proxy.ts:47` l'expose déjà **sans session** : un appelant anonyme peut balayer des `clientId` (UUID v4 non devinables, mais la borne est le **débit**, pas la devinette) et, surtout, **tester l'existence d'un identifiant volé** via l'oracle `400/200` du P1-1. À rattacher au chantier T-022/T-024 (`lock-t024-limiteur-multi-instance`, actif) ou à la garde du P1-1. Même constat que l'audit sur `licence/verifier`, qui, elle, a **déjà** son quota (`licence/verifier/route.ts:59-89`, 600/min → 429).

### P2-2 — Exceptions DB non capturées → 500 hors format `{ error }` (confirmé connu)
`route.ts:18-33` : **aucun `try/catch`** ; coupure de connexion, table indisponible ou paramètre malformé faisant échouer la requête sort en **500 Next générique (texte/HTML, pas `{ error: string }`)** alors qu'AGENTS.md impose « Erreurs JSON : `{ error: string }` ». Pas de fuite de stack en prod (Next masque le détail), mais le contrat consommateur est cassé : côté appelant, `modules-client.ts:119` teste `reponse.ok` → `raison: "erreur_inconnue"` → **panne serveur confondue avec « aucun module »** pour l'opérateur (l'utilisateur, lui, ne voit rien de cassé grâce au repli D13). Même motif que les audits 7/8/11/13/14/16/17/18.

## P3

1. **Aucun test de route.** Grep `mes-abonnements` dans `src/**/*.test.ts` → **0 occurrence** ; seuls les tests du **consommateur** existent (`src/lib/modules-client.test.ts:8-348` — 12 tests `listerModulesSouscritsDistant`, replis D13). Aucune régression possible à détecter lors de l'ajout futur du secret (le correctif P1-1 sera donc **non protégé par la suite de tests**), alors que les routes sœurs sont testées (`[slug]/activer/route.test.ts`, `[slug]/route.test.ts`, `licence/verifier/route.test.ts`).
2. **`clientId` non validé (ni format, ni longueur, ni type).** `route.ts:12-16` : toute chaîne non vide est acceptée telle quelle et injectée dans `eq(abonnementsModules.clientId, clientId)` — pas de `z.string().uuid()` ni de borne de longueur (le 400 ne porte que sur l'**absence**). Sans enjeu propre au-delà du P1-1 (Drizzle paramètre la valeur), mais inutilement généreux en requêtes et cohérent avec l'oracle `400/200` — la voisine `licence/verifier` valide elle en uuid (`:33,98-103`).
3. **Aucune trace d'audit sur une lecture cross-tenant.** `route.ts` : **0 import** de `src/lib/audit.ts` / `ecriture-auditee.ts` — une consultation des abonnements d'un tiers ne laisse aucune ligne dans `audit_log` (la convention ne journalise d'ailleurs que l'écriture, `src/lib/audit.ts:17-24`). Justifié tant que la route est S2S (le journal reviendrait sur l'appelant), mais **à prévoir dans le correctif P1-1** (quel `clientId`, à quelle fréquence).
4. **Comparaison de secret non `timingSafeEqual` chez les sœurs (contexte, non recompté sur la cible).** `activer/route.ts:24` et `executer/route.ts:33` comparent par `!==` (défaut JS, non constant-time) alors que le modèle maison `src/lib/cle-interne.ts:21-29` utilise `timingSafeEqual` après test de longueur. La cible n'a **aucun secret à comparer** aujourd'hui : constat de contexte, à corriger dans le même mouvement que le P1-1 pour ne pas transposer un comparateur faible.

## Points de contrôle passés sans constat

- **Injection** : requête Drizzle entièrement paramétrée (`eq`, `and`, `innerJoin`), aucun SQL concaténé, aucune interpolation de `clientId` dans une chaîne ; réponse = tableau JSON de 4 champs scalaires (pas de HTML, donc rien à échapper) ✔.
- **`request.json()`** : **N/A** — handler `GET` pur, aucun corps lu (405 automatique Next sur POST/PUT/DELETE) ✔.
- **Idempotence** : GET pur, **zéro écriture**, **zéro appel réseau sortant** → ré-exécution strictement sans effet ✔.
- **Scoping AGENTS (single-tenant)** : le registre central est multi-tenant par conception et la règle interdit tout filtre `client_id` applicatif sur les tables métier — le défaut n'est **pas** un filtre oublié mais **l'absence totale d'identité d'appelant** (P1-1) ✔.
- **MATRICE RBAC** : `abonnementsModules` **est** déclarée dans `autorisation.ts:195` — mais `verifierDroit` est inapplicable en l'état (aucune session sur une route S2S) et le filet `rbac-middleware` est neutralisé par `CHEMINS_PUBLICS` : la conformité dépend du contrôle d'identité du P1-1, pas d'une entrée de table à ajouter.
- **D13 (repli non bloquant)** : consommateur conforme — `AbortSignal.timeout(5000)` (`modules-client.ts:116`), `try/catch` intégral (`:113-138`), réponse validée par `listeModulesSouscritsSchema.safeParse` (schéma strict + bornes + regex slug, `:60-69`) avant exposition à l'UI, garde `https://` sur `REGISTRE_URL` (T-035, `:108-111`) : aucun chemin d'activation de page avec des données douteuses ✔.
- **400 formaté** : `{ error: "clientId manquant" }` conforme à la convention AGENTS ✔ ; **503 absent** (fail-closed sur secret) : **concerné par le P1-1** (il n'y a pas de secret à manquer).
- **Commentaires / noms** : en français, modèle S2S documenté en tête de fichier (`:6-10`) — mais **contredit par le code** (voir P1-1, preuve 3) ⇒ pas de constat de style, la divergence est portée au P1.
- **Variable optionnelle** : aucune env lue dans la cible → pas d'erreur levée sur variable absente (conforme AGENTS) ; à noter que l'absence de `REGISTRE_SECRET` **ne bloque rien** ici, précisément parce qu'il n'est jamais vérifié.

## Preuves (audit 19 — redo)

- `src/app/api/store/modules/mes-abonnements/route.ts:1-4` (imports : aucun contrôle), `:11-16` (`clientId` en query, 400 sur absence seule), `:18-33` (requête **sans `try/catch`**), `:19-31` (4 champs exposés + triple filtre `actif`/`approuve`), `:35` (réponse nue)
- `src/proxy.ts:8-63` (`CHEMINS_PUBLICS`), `:46-47` (`/store`, `/api/store`), `:73-75` (retour immédiat), `:81-99` (session + RBAC **jamais atteints** sur ce chemin)
- `src/app/api/store/modules/[slug]/activer/route.ts:16-40,85-107` et `[slug]/executer/route.ts:26-47,65-70,160-162` : `REGISTRE_SECRET` (fail-closed 503) + `x-registre-secret` 401 + `X-CLIENT-ID` 400 + 403 d'appartenance — **le modèle S2S attendu, absent de la cible**
- `src/app/api/licence/verifier/route.ts:33,76-89,93-103` : garde `refuserSiCleInterneInvalide` en tête + quota 429 + `uuid` — même famille, même exemption proxy, trois garde-fous présents ici et tous absents de la cible ; `src/lib/cle-interne.ts:9-30` (timing-safe + 503)
- `src/lib/modules-client.ts:60-69` (schéma strict de réception), `:101-139` (appelant **sans en-tête**, D13 complet) ; `src/lib/modules-client.test.ts:8-348` (seuls tests existants, côté consommateur)
- `src/lib/limiteur.ts` : importeurs `auth/login`, `communaute/auth/connexion`, `documents`, `webhooks/universign`, `brevo/reserver-envoi` — **0 sur la cible**
- `src/lib/autorisation.ts:195` (`abonnementsModules` en MATRICE, **jamais invoquée** ici)
- Grep `mes-abonnements` dans `src/**/*.test.ts` → **0 occurrence** (P3-1)
- Re-scan locks : `lock-audit-hdz4-mes-abonnements.md:8` = libéré ; `lock-audit-modules-client-postfix.md:7` = libéré ; `lock-t035-modules-client.md:5,9` = libéré, périmètre `modules-client.ts` seul ; 128 locks au glob, **3 fichiers** citant `mes-abonnements`, **aucun actif**
- Antériorité (constat non corrigé, concordant) : `docs/coord-audit-ff3b-autorisation.ts.md:32` (P1-2), `docs/synthese-p1-2026-12-30.md:34` (P1-A02 « corriger »), `docs/conflits.md:65` (#54, `ouverte`), `docs/conflits.md:188` (#177, `ouverte`), `docs/conflits.md:108` (#97), `docs/constats-securite-routes-3-2026-12-28.md:4`, `docs/constats-securite-routes-37-2026-12-29.md:73`, `docs/coord-coord-20261230-154130-2783-report.md` (arbitrage « P1 voie zéro-auth + oracle »)

## Divergence avec le briefing connu

| Attendu (P1 connu) | Constaté |
|---|---|
| P1 : **route S2S sans aucune auth** (lecture anonyme de tout `clientId` + oracle 400/200/`[]`) | **Confirmé à l'identique** (P1-1) : 0 contrôle dans la route (`:11-35`), `/api/store` en `CHEMINS_PUBLICS` (`proxy.ts:47,73-75`), sœurs `activer`/`executer` exigeant secret + `X-CLIENT-ID` + 403 d'appartenance, appelant `modules-client.ts:113-117` sans en-tête |
| nb P1 d'origine (coord-log : « 1 constat(s) P1 », 17:25:00) | **1 P1** — identique ✔ |
| P2 attendus (rate-limit absent, exceptions → 500 non formaté) | **2 P2** — identiques ✔ (P2-1 : 5 importeurs de `limiteur` dans le projet, 0 ici ; P2-2 : 0 `try/catch`) |
| P3 attendus (tests, validation `clientId`, audit, comparaison secrète sœurs) | **4 P3** — identiques ✔ |

**Aucune divergence** : le constat connu est répliqué à l'identique (1 P1 / 2 P2 / 4 P3), aucun P1 nouveau. Écart de contexte vs la version perdue : la voisine `licence/verifier` a **été durcie entre-temps** (`refuserSiCleInterneInvalide` + quota 429 + uuid, T-028) — elle servait de témoin « même modèle » dans l'original, elle sert désormais de **modèle complet à transposer** sur la cible. **Fichier non modifié** (lecture seule) ; seuls `docs/coord-3ouu-redo-audit-19-mes-abonnements.md` et `docs/coord-log.md` ont été écrits.
