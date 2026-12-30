# Audit P1 — Routes API famille `modules-actifs` (2026-12-30)

- **Agent** : subagent reconnaissance (lecture seule) — 0 fichier code modifié, 0 commande npm, 0 commit. Seul `docs/coord-audit-modules-actifs-20261230.md` créé.
- **Branche** : `phase-2-conception-design`.
- **Périmètre audité** : `src/app/api/modules-actifs/[slug]/executer/route.ts` (43 lignes, POST — **seule route du périmètre**), lu intégralement ; contexte lecture seule : `src/lib/modules-client.ts` (191 lignes, lib fixée T-031/035), `src/lib/modules-client.test.ts` (392 lignes, 21 tests), `src/lib/validation.ts` (`validerCorps` L739-751, `executionModuleClientSchema` L577), `src/lib/rbac-middleware.ts` (113 lignes), `src/proxy.ts` (106 lignes).
- **Chiffres globaux** : **1 route audité — 0 P1 nouveau / 2 P2 / 4 P3 / 8 INFO** (+ 2 P1 connus non corrigés, redondés ici, cf. INFO-1/2) — **fix T-031/035 non régressé côté route : CONFIRMÉ**.

---

## (a) Étape 0 — Arbre exact + état des locks

### Arbre du périmètre (shell `Get-ChildItem -Recurse`, passage final)

```
src/app/api/modules-actifs/
└── [slug]/
    └── executer/
        └── route.ts   (43 lignes, POST uniquement)
```

**1 seul fichier route** (les `glob` `**/*` et `**/route.ts` concordent : aucun `route.ts` supplémentaire, aucun GET/liste, aucun `route.test.ts` sous le périmètre).

### Re-scan des locks `docs/lock-*.md` (3 passages — purge/concurrence en direct)

| Passage | Outil | Fichiers |
|---|---|---|
| 1 (initial) | `glob docs/lock-*.md` | **13** |
| 2 | shell `Get-ChildItem` | **16** (+`env-postfix`, `validation-postfix`, `t047-compose-413`) |
| final | shell re-scan | **20** (+`3ouu-mouvements`, `hdz4-mes-abonnements`, `hdz4-sav-quota`, `t048f-webhooks-universign`) |

**Statuts au scan final** : **12 `libéré`** (`23vr-init-diffusion`, `3ouu-cotisations`, `3ouu-materiel`, `3ouu-questionnaires`, `c411-barre-navigation`, `c411-schema-webhooks`, `c411-seed-demo`, `env-postfix`, `hdz4-dons` — *passé de `locké` à `libéré` pendant la session*, `hdz4-mes-abonnements`, `hdz4-sav-quota`, `validation-postfix`) — **8 `locké`** (`3ouu-mouvements`, `t026-clean-locks-exemption`, `t042-diffusion`, `t047-compose-413`, `t048c-panier-commander-r3x9`, `t048f-universign-webhook`, `t048f-webhooks-universign-route`, `t048f-webhooks-universign`).

- **Grep `modules-actifs` sur les 20 locks : AUCUN résultat** → aucun lock, actif ou non, ne mentionne le périmètre. Les 8 locks actifs couvrent : mouvements, clean-locks (T-026), diffusion, compose-413, panier-commander, universign/webhooks ×3.
- **`lock-t035-modules-client.md` : ABSENT du disque** (purge ; trace ` D docs/lock-t035-modules-client.md` dans `git status`, fix commité `9758b89` « T-035 validation zod anti-poisonnement modules-client (P1) » en tête de `git log -- src/lib/modules-client.ts`). Couverture annoncée par COORD1 libérée → **confirmée**.
- **`lock-audit-hdz4-mes-abonnements.md`** (apparu pendant la session) = **libéré**, cible `GET /api/store/modules/mes-abonnements` (côté registre) → **hors périmètre** `modules-actifs/**` et non bloquant.
- **`docs/coord-audit-modules-actifs-20261230.md` : ABSENT avant session** (glob `docs/coord-audit-*.md` = **55** fichiers à l'entrée de session, **0** correspondance ; 58 après création du présent rapport + apparitions concurrentes) → pas de STOP, GO audit.

**Conclusion Étape 0** : **aucun lock ACTIF ne couvre `src/app/api/modules-actifs/**`** → audit conduit.

### Redondance avec les audits existants (grep `modules-actifs` dans `docs/`)

La route a **déjà été auditée 3 fois en P1 dédié** + 2 constats de sécurité — ce rapport fait la **dédup explicite** et se concentre sur le **non-régression du fix T-031/035** et les écarts non corrigés :

| Source | Couverture | Réf. |
|---|---|---|
| Audit dédié dkfe (2 P1 / 3 P2 / 3 P3, lock libéré) | route entière | `coord-coord-20261230-015524-dkfe-report.md:107-215` |
| Audit dédié r9en (P1-1 session-only, P1-3 filet, R2-R7) | route entière | `coord-coord-20261230-020354-r9en-report.md:571-586` |
| Audit P1 #12 lcln (P2-2 préfixes absents, P2-3 JSON 500) | route + proxy | `coord-20261230-024941-lcln-report.md:174-177` |
| Constat sécurité lot 17 (« session requise seulement, zod partiel ») | route | `constats-securite-routes-17-2026-12-28.md:4` |
| Constat lot 37 (« déjà audité (lot 17) ») | route | `constats-securite-routes-37-2026-12-29.md:62,109,152` |
| Doublon de schéma `executionSchema` | route L7-10 vs `validation.ts:577` | `coord-coord-20261230-133014-az2a-report.md:246` |
| INFO session seule (« design délibéré, à confirmer ») | route | `coord-coord-20261230-140008-m7wq-report.md:520` |
| P3 « pilotage/artiste peuvent exécuter » | route | `coord-coord-20261230-153132-hdz4-report.md:142` |
| Lib T-031/035 (audit m3r9, P3-3 slug UI non encodé) | lib + appelants | `coord-coord-20261230-024925-m3r9-report.md:94-138` |
| Questions ouvertes Q213/Q294 (modèle d'autorisation attendu) | route | `conflits.md:224,305` |

**Décision** : aucun redoublement des constats historiques (ils sont référencés INFO/P1-connus ci-dessous) ; apport neuf = **vérification post-fix `9758b89`** (état du code réel vs recommandations des audits).

---

## (b) Constats — `src/app/api/modules-actifs/[slug]/executer/route.ts` (POST L16-43)

### 1. Auth / RBAC

- **`obtenirSession` en tête, refus 401 tel quel** : `route.ts:3,20-23` — `session` absente → `401 {error:"Non authentifié"}` **avant** parsing du corps (L27) et avant appel registre (L32). ✅ (session-only, cf. INFO-1)
- **`verifierDroit` ABSENT** : aucun import ni appel dans le fichier (imports L1-5 : `NextRequest/NextResponse`, `z`, `obtenirSession`, `validerCorps`, `executerModuleDistant`). **Écart à la convention AGENTS** (« chaque route commence par `const refus = verifierDroit(...)` ») — **P1 connu, redondé** (INFO-1).
- **Route NON publique** : `/api/modules-actifs` **absent de `CHEMINS_PUBLICS`** (`proxy.ts:8-63`) → le proxy exige bien la session HMAC (`proxy.ts:81-91`) avant d'atteindre la route. ✅ Double cohérent (route + proxy).
- **Filet RBAC central INACTIF** : `PREFIXES_RBAC` (`rbac-middleware.ts:17-46`) ne contient **pas** `/api/modules-actifs` ; le préfixe `/api/modules` (`:34`) ne matche pas grâce à `correspond()` qui exige frontière `/` (`:73-75`) → `regles.length === 0` → `return null` (`:98`) → **aucun contrôle rôle/table/droit central**. Tout rôle connecté (`artiste`, `pilotage`, `editeur` inclus) peut déclencher une exécution — **P1 connu, redondé** (INFO-2).
- **Cohérence `CHEMINS_PUBLICS`** : ✅ aucun ajout à prévoir côté public ; l'écart est du côté `PREFIXES_RBAC` (décision métier Q213/Q294 toujours **ouverte** dans `conflits.md:224,305`).

### 2. D13 — appel registre (`executerModuleDistant`, `modules-client.ts:133-191`)

- **Timeout** : `AbortSignal.timeout(5000)` `modules-client.ts:162` ✅ (et `:108` pour la liste).
- **Fallback sûr, jamais de throw** : tous les chemins retournent un objet `ResultatExecutionModuleClient` — `non_configure` (`:141-143`, REGISTRE_URL/CLIENT_ID/**REGISTRE_SECRET** manquant), `url_non_https` (`:147-149`), `erreur_inconnue` (`:168-174`, `:180-185`), `registre_injoignable` (`:188-190`) ; `reponse.json().catch(() => null)` (`:166`) — **aucune exception propagée à la route** (D13 non bloquant) ✅.
- **Fix T-035 C1 (https) actif** : `estUrlRegistreSecurisee` `:80-86` avant tout fetch `:147` → ni `clientId` ni `X-REGISTRE-SECRET` en clair ✅.
- **Fix T-035 C2 (bornure) actif** : `corpsErreurSchema` `:74-76` = `error: z.string().min(1).max(1000)` → une erreur > 1000 car. devient `erreur_inconnue`, jamais propagée ✅.
- **Non-régression T-031 côté réponse du registre : CONFIRMÉE** — corps de succès validé par `corpsExecutionSchema = z.strictObject({sortie: z.json()})` (`:66`) via `safeParse` (`:179-185`) **avant** `disponible:true` ; corps d'erreur validé (`:169-174`) ; **la route ne reçoit donc que `sortie: unknown` validé ou `raison: string` ≤ 1000 car.** — aucune donnée non validée n'atteint `NextResponse` (`route.ts:38-42`). ✅
- **Secret rétabli** : en-tête `X-REGISTRE-SECRET: registreSecret` envoyé (`:159`) + `X-CLIENT-ID` (`:158`) → contrat serveur→serveur respecté (correctif du P1 « 401 systématique » de l'audit RIAT, `coord-coord-20261229-235032-RIAT-report.md:57`) ✅.
- **Pas de fuite d'URL/jeton** : la réponse cliente (`route.ts:39,42`) ne contient que `raison` (chaîne bornée) ou `sortie` — **jamais** `REGISTRE_URL`, `CLIENT_ID`, `REGISTRE_SECRET` ni message d'exception ✅ ; les `console.warn` (`:121-123`, `:181-183`) restent serveur-side ✅.
- **Réponse distante relayée en 503** : `route.ts:38-40` renvoie `resultat.raison` tel quel → texte libre du registre (≤ 1000 car.) exposé au client, codes d'erreur non fermés → **P3-2**.

### 3. Validation zod + `request.json()` + `id` UUID + GET borné + idempotence

- **Zod + `validerCorps` canonique** : `executionSchema` `route.ts:7-10` (`fonctionExportee: trim min(1) max(200)`, `entree: z.unknown().optional()`), `validerCorps(executionSchema, await request.json())` `route.ts:27-30` → 400 `{error}` — **structure conforme à la convention AGENTS** ✅ (mais `await request.json()` non canonné, cf. P2-1).
- **`id` UUID** : **N/A** — aucun identifiant de ressource dans le corps ni l'URL ; le paramètre est `slug` (`route.ts:25`), pas un UUID (cf. P3-1).
- **GET borné** : **N/A** — la famille n'exporte que `POST` (aucun GET/GET-by-id), donc pas de pagination/`limit` à borner (INFO-7).
- **Idempotence** : **absente** — un double POST (double clic, retry réseau) déclenche deux exécutions distantes de la sandbox ; aucun jeton d'idempotence ni verrou (INFO-8).
- **Slug** : lu brut `route.ts:25`, ni zod ni longueur — **mitigé** car la lib l'encodre via `encodeURIComponent(moduleSlug)` (`modules-client.ts:153`) avant concaténation d'URL → pas d'injection de chemin (P3-1, contrôle défensif absent côté route).
- **`entree` non bornée** : `z.unknown()` accepte n'importe quel JSON (taille, profondeur, clés) transmis tel quel au registre (`:161`) → **P2-2**.

### 4. Exposure / méthodes / tests

- **Données client** : ✅ aucune fuite — réponse = `{sortie}` (contenu produit par la sandbox du client lui-même) ou `{error}` ; pas de ligne DB lue côté route (tout est délégué au registre) ; pas de `client_id` ni de secret dans la réponse.
- **Méthodes HTTP** : seul `POST` exporté (`route.ts:16`) → Next.js renvoie 405 automatiquement pour GET/PUT/PATCH/DELETE ✅ ; pas de `export const dynamic`/`revalidate` à corriger.
- **0 test de route** : grep `modules-actifs` dans `src/**/*.test.ts` → **0 test d'appel HTTP** (seule occurrence : commentaire `modules-client.test.ts:131`) ; **aucun `route.test.ts`** sous `src/app/api/modules-actifs/` → **P3-3**. En revanche la **lib est couverte : 21 tests** (`modules-client.test.ts`, dont 12 sur `listerModulesSouscritsDistant` et 9 sur `executerModuleDistant`) couvrant explicitement T-031 (corps non-tableau L66, type erroné L83, clé inattendue L103, JSON illisible L182, `{sortie}` absent L276, clé ajoutée L293, erreur objet L329) et **T-035 C1/C2** (http refusé L204 et L359, borne 1000 L376, slug motif L132) — **le fix de `9758b89` est donc testé côté lib, non régressé** ✅.
- **Rate limiting** : **absent** sur cette route (exécution WASM par appel, déjà signalé r9en P1-5 et hdz4) → **P3-4**.
- **Schéma dupliqué** : `executionSchema` (`route.ts:7-10`) = jumeau de `executionModuleClientSchema` (`validation.ts:577`) — 2 définitions à maintenir (INFO-4).

---

## (c) Liste des constats (P1/P2/P3/INFO)

| # | Sévérité | Fichier:ligne | Constat | État / redondance |
|---|---|---|---|---|
| **P2-1** | **P2** | `route.ts:27` | `await request.json()` **non canonné** : un corps non-JSON (ou absent) lève `SyntaxError` non attrapé → **500** au lieu du 400 `{error}` attendu par la convention. `validerCorps` n'est jamais atteint. Correctif : wrapper en try/catch → 400 (le helper `lireCorpsJson` existe : `limiteur-api-publique.ts:277`, utilisé par `/api/public/*`). | **Déjà signalé** lcln P2-3 (`coord-20261230-024941-lcln-report.md:177`) — **non corrigé** |
| **P2-2** | **P2** | `route.ts:9` | `entree: z.unknown().optional()` **non bornée** : taille/profondeur/structure du payload arbitraires, transmises telles quelles au registre (`modules-client.ts:161`) — surcharge sandbox/DOS applicatif, aucun plafond côté route. | **Déjà signalé** r9en R3 (`coord-coord-20261230-020354-r9en-report.md:582`) — **non corrigé** |
| **P3-1** | P3 | `route.ts:25` | `slug` lu brut, non validé (zod, motif, longueur) côté route ; **mitigé** par `encodeURIComponent` dans la lib (`modules-client.ts:153`) — contrôle défensif absent. | Déjà signalé r9en R6 ; m3r9 P3-3 côté UI |
| **P3-2** | P3 | `route.ts:39` | `raison` du registre relaie en `503` : chaîne bornée à 1000 car. (fix C2 ✅) mais **texte libre distant** exposé au client, codes d'erreur non fermés (`erreur_inconnue`/`registre_injoignable`/`non_configure`/`url_non_https` mélangés à du texte métier distant). | Déjà recommandé r9en R5 — **non corrigé** |
| **P3-3** | P3 | `route.ts` (fichier entier) | **0 test de route** (0 `route.test.ts`, 0 test HTTP) : 401, 400 JSON invalide, 503 indisponible, non-fuite de `raison` non couverts — seuls les 21 tests de la lib existent. | Déjà recommandé r9en R7 — **non corrigé** |
| **P3-4** | P3 | `route.ts:16-36` | **Aucun rate limiting** sur une route déclenchant une exécution WASM par appel (DoS coûteux, coût registre) ; le filet central RBAC ne couvrant pas le préfixe, aucun plafond ni par rôle. | Déjà signalé r9en P1-5, hdz4 |
| **INFO-1** | INFO | `route.ts:3,20-23` | Pas de `verifierDroit` : session seule — **P1 connu non corrigé** (r9en P1-1, dkfe P1) ; intention écrite au commentaire `route.ts:12-16` (« ouvert à tout utilisateur connecté ») ; **question métier Q213/Q294 toujours ouverte** (`conflits.md:224,305`). | Redondé, décision attendue COORD1 |
| **INFO-2** | INFO | `rbac-middleware.ts:17-46,73-75,98` | Préfixe `/api/modules-actifs` absent de `PREFIXES_RBAC` → filet central inactif (le `/api/modules` ne matche pas) — **P1 connu non corrigé** (lcln P2-2, r9en P1-3) ; redondant avec INFO-1 tant que la Q213 est ouverte. | Redondé |
| **INFO-3** | INFO | `proxy.ts:8-63,81-91` | Cohérence publique ✅ : `/api/modules-actifs` **absent** de `CHEMINS_PUBLICS` → session HMAC exigée en amont ; route **non publique**. | Conforme |
| **INFO-4** | INFO | `route.ts:7-10` vs `validation.ts:577` | `executionSchema` duplique `executionModuleClientSchema` (2 schémas jumeaux à maintenir). | Déjà signalé az2a (`:246`) |
| **INFO-5** | INFO | `route.ts:16` | Seul `POST` exporté → 405 auto pour les autres méthodes ; pas d'export `GET` à borner. | Conforme |
| **INFO-6** | INFO | `modules-client.ts:66,74,147,153,159,179` + `modules-client.test.ts` | **Non-régression T-031/035 côté route : CONFIRMÉE** — réponse registre validée zod strict avant usage, garde https, secret S2S envoyé, erreur bornée 1000 car. ; 21 tests lib dont 7 dédiés au fix (`9758b89`) ; la route ne consomme que des données validées. ✅ | Apport neuf de cet audit |
| **INFO-7** | INFO | périmètre | GET borné / pagination : **N/A** (aucun GET dans la famille). | N/A |
| **INFO-8** | INFO | `route.ts:16-42` | Idempotence **non garantie** : double POST = double exécution distante ; aucun jeton/verrou (choix possible : borne par session côté UI). | Nouveau (mineur) |

---

## (d) Bilan

| | |
|---|---|
| Routes auditées | **1** (`[slug]/executer`, 43 lignes, POST) |
| **P1 nouveau** | **0** (les 2 P1 historiques = session-only + préfixe RBAC absent, **redondés INFO-1/2**, décision métier Q213/Q294 ouverte) |
| **P2** | **2** (P2-1 JSON 500 non canonné, P2-2 `entree` non bornée — **aucun des deux corrigé** malgré signalements antérieurs) |
| **P3** | **4** (slug non validé, `raison` relaie, 0 test de route, 0 rate limiting) |
| **INFO** | **8** (dont 1 conformité publique, 1 **non-régression fix confirmée**) |
| Locks | 20 scannés (8 `locké` / 12 `libéré`), **0 couvre le périmètre** ; `lock-t035` purgé (`9758b89` commité) ; rapport cible absent → GO |
| Fix T-031/035 | **Non régressé côté route** : validation stricte confirmée + 21 tests lib couvrant C1/C2/T-031 |
| Écarts de dette restant à trancher par COORD1 | Q213/Q294 (modèle d'autorisation : `verifierDroit` + préfixe RBAC **ou** exemption formelle documentée) ; P2-1/P2-2/P3-1..4 non corrigés |

*Audit strictement lecture seule : 0 fichier source modifié, 0 commit, 0 commande npm.*
