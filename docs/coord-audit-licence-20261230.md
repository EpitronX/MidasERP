# Audit P1 lecture seule — Routes `src/app/api/licence/**` (2026-12-30)

- **Périmètre assigné** : les routes API sous `src/app/api/licence/**`, avec vérification du statut du correctif T-028 (« Auth + signature jeton API publique », correction « sous GO COORD1 ») et des **autres routes de la famille** si existantes.
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, **aucun lock posé ni libéré**, aucun commit, aucune commande npm, aucune question à l'utilisateur. **Seul fichier créé : `docs/coord-audit-licence-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).
- **Modèle** : `docs/coord-audit-cles-api-20261230.md` (P1/P2/P3/INFO, `fichier:ligne`, constat + recommandation, chiffres exacts en fin).
- **Non-duplication** : T-028 (audit 7 de `coord-20261230-004111-3ouu-report.md`, 1 P1 / 2 P2 / 4 P3), l'audit post-fix do0t (vague 22, `coord-coord-20261229-233403-do0t-report.md:535-551`, 3 P1 / 4 P2 / 3 P3 / 3 Info) et 2 audits annexes (2983 du 02:16, 2783 du 17:15, `phase1-coord-log.md:243`) ont déjà couvert la cible : je **confirme à date** chaque constat avec sa source au lieu de le refaire, et je ne produis qu'**un constat nouveau** (E6).

---

## Étape 0 — Arbre exact des routes et contrôle des locks

### Arbre (glob `src/app/api/licence/**` → **1 fichier**, 1 handler ; glob `src/**/licence/**` → même résultat)

```
src/app/api/licence/
└── verifier/
    └── route.ts    GET L11-44    44 lignes    0 fichier de test
```

- **1 seul handler** : `GET /api/licence/verifier`. Aucun `POST`/`PUT`/`PATCH`/`DELETE` (→ 405 natif Next, hors format `{ error }`, cf. E7). **0 `route.test.ts`** dans la famille.
- **Aucune autre route de la famille n'existe** : le répertoire `src/app/api/` contient bien `licence\` mais il ne contient que `verifier/` ; aucun second chemin `licence` nulle part dans `src/`. Les 5 autres routes blanchies `CHEMINS_PUBLICS` (`brevo/reserver-envoi`, `cles-api`, `stripe/webhook`, `webhooks/*`, `store`) sont des familles distinctes **déjà auditées** (T-029, cles-api, 4035/3ouu, k3m9, store) — hors périmètre, non ré-auditées ici.
- **État git** : working tree **propre** sur le périmètre (`git status --porcelain -- src/app/api/licence/` → vide) ; `git log -- <chemin>` = **2 commits seulement** : `8a0e336` (« endpoint de vérification de licence et grille tarifaire ») et `d65008c` (« automatise l'activation du portfolio vitrine ») — **aucun commit de correctif T-028** (preuve centrale de l'étape 1).

### Contrôle des locks (population volatile — 2 scans)

- **Scan initial : 81 fichiers `docs/lock-*.md`** ; **re-scan final : 81 fichiers** (même population, aucun lock ajouté/retiré pendant l'audit).
- **11 locks actifs** (statut ≠ libéré) au re-scan final : `3ouu-moi-documents-route` (→ `src/app/api/moi/documents/route.ts`), `4b17-modules-capacites`, `23vr-instrumentation-client`, `c411-modules-sandbox`, `c411-diffusion`, `c411-traduction`, `c411-chatter-stockage`, `efje-modeles-questionnaires`, **`t024-limiteur-multi-instance`** (`src/lib/limiteur.ts`), **`t025-migration-doublon-0022`** (`drizzle/0022_*.sql`), **`t035-modules-client`** (`src/lib/modules-client.ts`, lu en contexte pour A2, non modifié — même cas que `t024` dans le modèle cles-api).
- **Grep du périmètre dans TOUS les locks** (pattern `licence`) → **1 seul fichier** : `docs/lock-audit-licence-verifier-postfix.md` — **libéré** (L7 : « libéré le 2026-12-30 16:29 — audit P1 livré »). Le lock d'origine `lock-t028-licence-verifier.md` **n'existe plus** (nettoyé). **Aucun des 11 locks actifs ne couvre un fichier sous `src/app/api/licence/**`** (leurs cibles sont listées ci-dessus).
- **Résultat : 0 route exclue, 1/1 route (1/1 handler) auditable.**

---

## Étape 1 — Statut du correctif T-028 (non redoublé)

**Fix NON appliqué — en une ligne : le constat P1-1 de T-028 (« route d'abonnement sans aucune authentification ») est confirmé tel quel à date**, preuves : `route.ts:1-4` (aucun import d'auth : `NextRequest/NextResponse`, `drizzle-orm`, `@/db`, `@/db/schema` uniquement), `route.ts:12-19` (seul contrôle = présence du paramètre), `grep (console|consignerAudit|limiteur|estLimite|try|catch|x-cle-interne|verifierDroit|uuid) sur src/app/api/licence/**` → **0 occurrence**, `git log` = `8a0e336` + `d65008c` uniquement, `infra/` → **0 occurrence** de `licence` (rien au Traefik). Le correctif reste en attente d'arbitrage/meilleur GO COORD1, comme le documentent `synthese-p1-2026-12-30.md:22,54` (P1-C03) et `coord-tasks.md:43` (« correction code sous GO COORD1 »).

---

## Grille d'analyse — route retenue : `GET /api/licence/verifier`

`src/app/api/licence/verifier/route.ts` (44 lignes) · liste blanchie proxy (`proxy.ts:16`) · appelée S2S par le conteneur client via `registre-cache.ts:90-96`.

**Points solides (non retenus comme constat)** : 400 `{error}` conforme sur paramètre absent (`route.ts:14-19`) ; requêtes Drizzle **paramétrées** (2 `eq()`, aucun SQL concaténé, aucune injection) ; **404 compté sur lignes** (`route.ts:27-29`) ; réponse 200 à **projection minimale** (`{statut, palier, dateFin, options}` — ni `secretHash`, ni PII, aucun champ de la table `clients`) ; **0 `console.*` / 0 secret journalisé** ; **D13 côté appelant solide** : timeout `AbortSignal.timeout(3000)` (`registre-cache.ts:92`), https-only (`:84`), validation zod du corps (`:112`), repli cache/env + grâce bornée + fail-closed (`:131-192`), `console.warn` de repli (`:179`) — c'est la réponse 500 du serveur qui casse la sémantique (V1).

### 1. Auth / D13

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| **A1** | **P1** | `route.ts:11-43` + `proxy.ts:16,55-57,73-75` | **Fix T-028 absent : route sans aucune authentification, fail-open total** (confirmé à date, non redoublé — source T-028 P1-1 + do0t P1-1) : ni session, ni `verifierDroit`, ni clé interne, ni signature, ni en-tête d'identité ; le proxy sort avant tout contrôle (`proxy.ts:73-75`) en s'appuyant sur la promesse `proxy.ts:55-57` « clientId vérifié dans la route elle-même » — **non tenue** (`route.ts:14-19` ne vérifie que la présence). N'importe qui connaissant/devinant un UUID interroge statut, palier, date de fin et options d'un tiers. | **Arbitrage GO COORD1** : `x-cle-interne` (`cle-interne.ts:9-31`, timing-safe mais union figée à `"CLES_API_CLE_INTERNE"` L11 → élargir) **ou** `x-registre-secret` timing-safe au modèle `store/modules/[slug]/activer/route.ts:16-24` (mais `!==` non constant temps, préférer `timingSafeEqual`) ; scope `licence:read` = A4. |
| **A2** | **P1** | `registre-cache.ts:90-93` (fetch **sans en-tête**) vs `route.ts:11-43` + `env.ts:67`, `.env.example:87`, grep compose/provisionner → **0** | **Correctif non atomique = rupture silencieuse des licences légitimes** (confirmé — source do0t P1-2) : si la route est protégée sans câbler l'appelant, `registre-cache.ts:98-100` classe tout `!reponse.ok` (401/503) en `{type:"refus"}` → `false` → **repli D13 qui avale la perte** (`VITRINE_PORTFOLIO_ACTIVE`/`MODULE_GED_ACTIF` désactivés sans erreur visible). `REGISTRE_SECRET` est déclarée (`env.ts:67`, `.env.example:87`) et déjà utilisée par `modules-client.ts:140-159` (patrón `X-REGISTRE-SECRET` + `X-CLIENT-ID`, **prêt à répliquer**) mais **absente de tous `docker-compose*.yml` et de `scripts/provisionner-client.sh`** (grep → 0 ; seul `CLES_API_CLE_INTERNE` y figure, `docker-compose.prod.yml:34`, `provisionner-client.sh:38,75`). | **Séquence GO atomique** : (1) injecter le secret (compose + provisionner + appelsant), (2) envoyer l'en-tête dans `registre-cache.ts:90-96` au motif de `modules-client.ts:156-159`, (3) **ensuite** exiger le secret dans la route (503 si absent, 401 sinon) ; **clé par client** recommandée ; jamais l'inverse. |
| **A3** | **P1** | `route.ts:38-43` vs `vitrine-portfolio.ts:9` + `ged-activation.ts:13-16` | **Révocation (statut/dateFin) calculée mais jamais appliquée par les consommateurs** (confirmé — source do0t P1-3) : la route renvoie `statut` et `dateFin` (`route.ts:39-41`), mais les 2 seuls extracteurs (`creerVerificateurRegistre` → `vitrine-portfolio.ts:8-11` sur `options`, `ged-activation.ts:13-16` sur `palier`) **les ignorent** ; les lignes `options_abonnement.actif` restent `true` après résiliation (`route.ts:35` ne filtre que l'activation technique) → un abonnement annulé/expiré **continue de débloquer** portfolio et GED jusqu'à intervention manuelle. | Filtrer côté route : ne renvoyer palier/options que si `statut ∈ {actif, essai}` et `dateFin` future, ou ajouter le contrôle d'extracteur (`statut`/`dateFin`) dans les 2 consommateurs — **à arbitrer avec A2** (sinon le repli masque l'effet). |
| A4 | P3 | `route.ts` (absence) vs `api-publique-scopes.ts:7-14` | **Le mécanisme annoncé par T-028 n'existe pas** (confirmé — T-028 P3-4) : la liste fermée ne contient que 6 scopes `table:droit`, aucun `licence:*` → « signature jeton API publique (scope licence:read) » (`coord-tasks.md:43`) est **inimplémentable en l'état**. | Trancher avec A1 : nouveau scope additif (liste fermée + `scopeValide`) **ou** secret S2S dédié. |
| A5 | INFO | `rbac-middleware.ts:17-46` (0 entrée `licence` — grep) + `proxy.ts:73-75,96-99` | **`/api/licence/verifier` est absent de `PREFIXES_RBAC`** et le filet centralisé ne peut jamais l'atteindre (early-return du proxy sur `CHEMINS_PUBLICS`). Constat de transparence : il n'existe **aucune** couche redondante — la seule barrière attendue est celle d'A1 (aujourd'hui inexistante). | Documenter la famille exemptée dans `rbac-middleware.ts` (liste `CHEMINS_PUBLICS` ↔ `PREFIXES_RBAC`), comme recommandé pour `cles-api` (T5 du modèle). |

### 2. Validation (zod / dates / corps / id UUID)

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| **V1** | **P2** | `route.ts:21-36` (2 `await db.select()` sans `try/catch`) vs `registre-cache.ts:98-100` | **Aucune protection des requêtes DB : 500 non JSON, et le consommateur D13 confond « panne » et « refus »** (confirmé — T-028 P2-1) : toute exception Postgres sort du handler → 500 générique (hors convention `{ error }`) → `!reponse.ok` → `{type:"refus"}` → `false` immédiat, **sans** backoff ni grâce (`registre-cache.ts:163-168`) : exactement l'inverse de D13. | `try/catch` → **503 `{ error }`** (distinct du 404 « introuvable » = refus) pour que le classement `refus/indisponible` de `registre-cache.ts:98-100` soit correct. |
| V2 | P3 | `route.ts:12-19` vs `schema.ts:130` (`clientId: uuid`) | **`clientId` validé pour la seule présence, pas au format UUID** (confirmé — T-028 P3-1) : une chaîne malformée part dans `eq(abonnements.clientId, …)` (`route.ts:24`) → Postgres `invalid input syntax for type uuid` → **500** (chemin de V1) au lieu d'un 400. Aucune injection (Drizzle paramètre). | `z.string().uuid()` (`validation.ts` a déjà le motif) → 400 `{error}` avant la requête. |
| — | N/A | `route.ts` | `request.json()` **sans objet** (GET sans corps) → point « corps canonné » non applicable ; **aucun champ date en entrée** → `dateSchema`/`AAAA-MM-JJ` non applicable (`dateFin` est un timestamp produit côté serveur) ; aucun paramètre `[id]` → contrôle UUID de chemin non applicable. | — |

### 3. Idempotence / écritures

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| **W1** | **P2** | `route.ts:21-25` (`limit(1)`) vs `schema.ts:128-145` (aucun `unique()` sur `clientId`) | **Sélection non déterministe** (confirmé — do0t P2) : `abonnements` n'a **ni unique ni index sur `client_id`** → en cas de doublon (écriture manuelle, migration), `limit(1)` peut servir un palier/statut différent d'une requête à l'autre, avec impact direct sur les activateurs (A3). | `unique().on(clientId)` en migration **additive** (table registre) + tri déterministe, ou agrégat explicite. |
| — | N/A | `route.ts` | Route **100 % lecture** : aucune écriture, aucun audit transactionnel attendu ; 404 bien **compté sur lignes** (`route.ts:27-29`) ; idempotence HTTP naturelle (GET pur). | — |

### 4. Exposition (fuite d'info, rate-limit, méthodes, tests)

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| **E1** | **P2** | `route.ts:12-19` + `proxy.ts:16` ; grep `estLimite\|limiteur` sur `src/app/api/licence/**` → **0** | **Route publique DB sans aucune limitation de débit** (confirmé — T-028 P2-2) : énumération/sondage de `clientId` libre (réponses 400/404/200 différenciées, zéro coût), alors que le voisin S2S `brevo/reserver-envoi/route.ts:5,81` **utilise désormais `estLimite`** — l'écart est devenu flagrant. Le `clientId` circule en query string (`registre-cache.ts:91`) donc journaux/proxies. | Brancher `estLimite`/`enregistrerEchec` (clé `clientId`+IP) **après libération de T-024** (locké, `src/lib/limiteur.ts`), ou coupler à l'auth A1 (qui rend le sondage inutile). |
| E2 | P3 | `route.ts:28` vs `route.ts:15-18` | **404 hors convention `{ error }` + oracle d'existence** (confirmé — T-028 P3-3) : `{ statut: "introuvable" }` au lieu de `{ error }` ; la différence 400/404/200 sert d'oracle sur l'existence d'un `clientId` (2783 a qualifié la même voie de « P1 zéro-auth + oracle »). | Format `{ error: "Abonnement introuvable" }` + neutralisation de l'oracle via A1 (401 unique). |
| E3 | P3 | grep `licence\|abonnements` dans `src/**/*.test.ts` → **0 test** de la route | **Aucun test** (confirmé — T-028 P3-2) : ni le contrôle d'auth (A1), ni le repli 404/503 (V1), ni le contrat D13 ne sont couverts ; le fix à venir passerait invisible en CI. | Tests unitaires avec `db` mocké (motif des routes sœurs) : 400/404/200/503 + non-régression du contrat d'auth une fois A1 tranché. |
| E4 | P3 | `route.ts:38-43` | **Pas d'en-tête `Cache-Control: no-store`** (confirmé — do0t P3) sur une réponse d'état contractuel servie sans auth, susceptible d'être mise en cache par un intermédiaire (d'autant que le `clientId` est en query). | `no-store` sur les 3 réponses (400/404/200). |
| E5 | P3 | `registre-cache.ts:91` | **`clientId` transmis en query string** (confirmé — do0t P3) : identité de locataire dans les journaux de tous les proxies/serveurs intermédiaires, ce qui alimente directement l'oracle E1. | Envoyer le `clientId` en en-tête (`X-CLIENT-ID`, motif `modules-client.ts:158`) — naturellement couplé à A2. |
| **E6** | **P3** | `route.ts` (44 l.) : 0 `console.*`, 0 `consignerAudit`, aucun accès journalisé | **Constat NOUVEAU (non relevé par les audits antérieurs) : zéro observabilité sur un endpoint non authentifié** — ni les tentatives d'énumération, ni les erreurs DB ne laissent de trace (les `catch` n'existent pas, V1 ; aucun log d'accès), donc une campagne de sondage de `clientId` est invisible en production et le diagnostic d'une panne DB se résume à un 500 sans contexte. | Log structuré **sans secret** (méthode, statut, `clientId` hashé/tronqué, durée) sur refus/erreur — idem `consignerAudit` si une table de traces existe côté registre. |
| E7 | INFO | `route.ts` (seul `GET` exporté) | Méthodes non gérées → **405 natif Next** (page générique, hors format `{ error }`). Comportement standard du dépôt (même constat T8 du modèle cles-api). | Accepté ; 405 JSON explicite si souhaité. |
| E8 | INFO | `route.ts:38-43` | **Aucune fuite de secret/stack/URL interne** : 200 = 4 champs métier (état contractuel, pas de PII), 400/404 = JSON statique, 500 = page générique Next (pas de stack en production), aucune URL ni variable d'environnement exposée. | — |
| E9 | INFO | `registre-cache.ts:76-129,152-194` | **D13 côté appelant respecté sur tous les autres axes** : timeout 3 s, https-only, zod avant exploitation, repli cache/env, grâce bornée 5 min puis fail-closed, aucun crash — seule lacune = le classement 500→`refus` (V1) et l'absence d'en-tête (A2). | — |

---

## Interactions demandées

1. **T-028 (fix sous GO COORD1)** : **non appliqué** — voir étape 1 (1 ligne) + A1. Les 7 constats originaux (1 P1 / 2 P2 / 4 P3) sont **tous toujours ouverts** à date ; les recouvrements do0t (vague 22) et 2783 restent concordants. Aucun GO n'est demandé ici : audit strictement lecture seule.
2. **Famille « autres routes »** : **aucune** — `src/app/api/licence/**` = `verifier/route.ts` seul (arbre, étape 0). Rien d'autre à auditer dans le périmètre ; les routes voisines blanchies ont leurs audits dédiés (cf. étape 0).
3. **D13 (appel registre)** : traité en A2/V1/E9 — l'appelant est propre (timeout, https, zod, repli), c'est le **serveur** qui, en 500 non JSON, transforme une panne en refus de licence.

---

## Bilan global

| Sév. | Route (grille) | **Total** |
|------|----------------|-----------|
| **P1** | A1, A2, A3 | **3** |
| **P2** | V1, W1, E1 | **3** |
| **P3** | A4, V2, E2, E3, E4, E5, E6 | **7** |
| **INFO** | A5, E7, E8, E9 | **4** |
| **Total** | 17 | **17** |

**Chiffres exacts : 3 P1 / 3 P2 / 7 P3 / 4 INFO = 17 constats** (16 confirmés d'audits antérieurs avec source citée + 1 nouveau : E6).
Répartition : auth/D13 `3/0/1/1` (5) · validation `0/1/1/0` (2) · idempotence `0/1/0/0` (1) · exposition `0/1/5/3` (9).
Étape 0 : **81** fichiers lock (2 scans), **11** actifs, **0** couvrant le périmètre, **0** route exclue ; arbre = **1** fichier / **1** handler / **44** lignes / **0** test ; **0** fichier `src/` modifié, **1** fichier créé (ce rapport).

### Les 3 P1 (aucun GO demandé, audit lecture seule)

1. **A1 — fail-open total sur `route.ts:11-43`** : ni session, ni clé, ni signature, ni rate-limit, alors que `proxy.ts:55-57` lui délègue la vérification du `clientId`. Fix = arbitrage GO (clé interne élargie vs `x-registre-secret` timing-safe vs scope additif).
2. **A2 — correctif non atomique** : protéger la route sans injecter `REGISTRE_SECRET` (absente de compose/provisionner) **et** sans envoyer l'en-tête depuis `registre-cache.ts:90-93` coupe silencieusement toutes les licences légitimes (repli D13). Séquence obligatoire : secret → appelant → route.
3. **A3 — révocation inappliquée** : `statut`/`dateFin` renvoyés mais ignorés par les 2 extracteurs → abonnement annulé/expiré qui continue d'activer portfolio et GED.

### Interdictions respectées

- Aucun fichier hors `docs/coord-audit-licence-20261230.md` créé/édité ; aucun fichier `src/` modifié ; **aucun lock posé ni libéré** (les 81 `docs/lock-*.md` n'ont été que lus) ; aucun commit ; aucune commande npm (uniquement `git branch --show-current`, `git status`, `git log -- <chemin>`, lectures/greps/globs/PowerShell en lecture) ; **aucune question posée à l'utilisateur**.
