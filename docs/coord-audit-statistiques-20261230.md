# Audit P1 lecture seule — Périmètre « statistiques » : `src/app/api/lieux/**` + `src/app/api/questionnaires/[id]/statistiques` (2026-12-30)

- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question utilisateur. **Seul fichier créé : `docs/coord-audit-statistiques-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).
- **Modèle** : `docs/coord-audit-paiements-20261230.md` (sévérités P1/P2/P3/INFO, `fichier:ligne`, constat + preuve, recommandation, chiffres exacts en fin).
- **Légende** : **P1** = exploitable sans condition rare · **P2** = faille réelle sous conditions précises · **P3** = robustesse/convention/sécurité défensive · **INFO** = conforme ou comportement assumé.

---

## Étape 0 — Arbre exact, locks, choix de périmètre

### Arbre du périmètre primaire et replis (globs)

| Cible | Résultat glob | Décision |
|---|---|---|
| `src/app/api/statistiques/**` | **0 fichier** (inexistant) | Périmètre primaire absent |
| `src/app/api/emails/**` | **0 fichier** (inexistant) | Repli n°1 indisponible |
| `src/app/api/lieux/**` | **2 fichiers** `route.ts` | **Retenu** (repli n°2, cf. lock ci-dessous) |
| `src/app/api/questionnaires/[id]/statistiques/**` | **1 fichier** `route.ts` (50 l.) | **Retenu en complément** : seule route de l'API littéralement nommée « statistiques », et cible directe du contexte assigné (rôle `pilotage` = « KPI + stats questionnaires ») |

Arbre exact retenu (**3 fichiers `route.ts`, 5 handlers, 116 lignes**) :

```
src/app/api/
├── lieux/
│   ├── route.ts              28 l.   GET  (L8-14)  + POST (L16-28)      2 handlers
│   └── [id]/
│       └── route.ts          38 l.   PATCH (L8-30) + DELETE (L32-38)    2 handlers
└── questionnaires/
    └── [id]/
        └── statistiques/
            └── route.ts      50 l.   GET (L15-50)                        1 handler
```

Aucun `.test.ts` colocalisé dans ces 3 chemins (glob `**/route.test.ts` sur `lieux/**` → 0 ; sur `questionnaires/**` → 2, qui ne couvrent **pas** `statistiques`).

### Contrôle des locks — scan LIVE (trackés + untracked `??`)

- **Scan final : 81 fichiers `docs/lock-*.md`** (`Get-ChildItem docs -Filter "lock-*.md"`, 3 scans au cours de l'audit : 68 → 73 → 81 : **locks volatils en direct**).
- **10 locks actifs** (`statut` ≠ libéré) au scan final : `lock-audit-23vr-instrumentation-client` (`src/instrumentation-client.ts`), `lock-audit-3ouu-moi-documents-route`, `lock-audit-4b17-modules-capacites`, `lock-audit-c411-chatter-stockage`, `lock-audit-c411-diffusion`, `lock-audit-c411-modules-sandbox`, `lock-audit-c411-traduction`, `lock-audit-efje-modeles-questionnaires` (`src/lib/modeles-questionnaires.ts`), `lock-t025-migration-doublon-0022`, `lock-t035-modules-client` (`src/lib/modules-client.ts`) — **71 libérés**.
- **Grep du périmètre dans TOUS les locks** (motifs `lieux`, `statistiques`, `questionnaire-stats`, `src/app/lieux`) :
  - `lock-audit-e9ad-lieux-id-route.md:5` → **`Statut : libéré`** (libéré 16:26:10, audit livré) — **le lock signalé dans la consigne ne couvre PAS le périmètre à l'instant du scan** → repli `lieux` **autorisé** ;
  - `lock-audit-k9t4-lieux-id.md:4` → **`Statut : LIBÉRÉ`** ;
  - `lock-audit-m3d7-public-lieux-route.md:7` → `libéré` (cible = `src/app/api/public/lieux/route.ts`, autre fichier) ;
  - `lock-audit-4b17-questionnaire-stats.md:7` → `libéré` (cible = `src/lib/questionnaire-stats.ts`, lu ici en contexte non modifié) ;
  - `lock-audit-hdz4-questionnaires-id.md:6` → `libéré` (cible = `questionnaires/[id]/route.ts`) ;
  - `lock-audit-efje-modeles-questionnaires.md:7` → **`locke`** mais cible = `src/lib/modeles-questionnaires.ts` — **fichier non lu, non importé par le périmètre** (la route stats importe `questionnaire-stats`, pas `modeles-questionnaires`) → non bloquant ;
  - aucun des **10 locks actifs** ne cite `src/app/api/lieux/**`, `src/app/api/questionnaires/[id]/statistiques/**`, `lieuSchema` ni la table `lieux`.
- **Recouvrements dimensionnels non bloquants** : `lock-audit-hdz4-couverture-rbac` (couverture `PREFIXES_RBAC` vs toutes routes api) = **libéré** → je confirme la couverture des 2 préfixes concernés sans refaire l'analyse systémique ; locks libs `ecriture-auditee.ts` / `validation.ts` / `api.ts` / `autorisation.ts` tous **libérés** au scan.
- **Résultat : 3 fichiers retenus, 0 fichier exclu pour lock, STOP non déclenché.**

### Antériorité (à ne pas redoubler bêtement)

| Cible | Audits antérieurs | État |
|---|---|---|
| `api/lieux/**` | `docs/coord-audit-lieux-20261230.md` → **0 P1 / 2 P2 / 8 P3 / 11 INFO** ; `coord-20261230-014917-e9ad-audit-lieux-id.md` → 0/2/5 ; `coord-k9t4-audit-lieux-id.md` → 0/2/5 ; `coord-coord-20261229-233403-do0t-report.md:125` (collection) → 0/0/4/9 | Constats **confirmés ligne à ligne** sur le code actuel (aucun correctif appliqué entre-temps) |
| `api/questionnaires/[id]/statistiques` | `docs/coord-audit-questionnaires-20261230.md` (Route D + T4 + T8) ; `coord-coord-20261230-160429-4b17-report.md:122` (**P1-1**) ; `coord-coord-20261229-233403-do0t-report.md:272` (**P1**) | Confirmé ; **divergences de gré** listées en fin |
| UI lieux (hors routes, mais même famille) | `coord-20261230-160415-eaa3-report.md` : `lieux/page.tsx` (L-P2-1) + `lieux/[id]/page.tsx` (**V-P1-1**) — **jamais corrigé** | Confirmé → constat transverse **T1** |

### Imports consultés pour preuve

`src/lib/autorisation.ts` (MATRICE `lieux` L35-39, `questionnaires` L135-141, `verifierDroit` L286-302, `estAutorise` L277-279), `src/lib/rbac-middleware.ts` (`PREFIXES_RBAC` L17-46 dont `lieux` L32 et `questionnaires` L39, `droitPourMethode` L77-90), `src/proxy.ts` (`CHEMINS_PUBLICS` L8-63, session L81-91, filet RBAC L96-99), `src/lib/validation.ts` (`dateSchema` L7-9, `lieuSchema` L68-74 dont `capacite` L72, `questionQuestionnaireSchema` L298-312 dont `email` L306, `validerCorps` L739-751), `src/lib/api.ts` (`supprimerParId` L17-41), `src/lib/ecriture-auditee.ts` (`creerAvecAudit` L34-52, `modifierAvecAudit` L70-117, `reponseConflitVersion` L119-128, `supprimerAvecAudit` L138-167), `src/lib/questionnaire-stats.ts` (91 l. dont `TYPES_TEXTE` L37, branche texte L49-55), `src/db/schema-metier.ts` (table `lieux` L62-71, FK `evenements.lieuId` L131, `repondantNom/Email` L554-555), UI : `src/app/lieux/page.tsx` (36 l.), `src/app/lieux/[id]/page.tsx` (28 l.), `src/app/lieux/[id]/lieu-form.tsx` (61 l.), `src/app/lieux/nouveau/page.tsx` (61 l.), `src/app/questionnaires/[id]/statistiques/page.tsx` (32 l.), `statistiques-questionnaire.tsx` (85 l.), tests `src/lib/questionnaire-stats.test.ts` (5 tests), `src/lib/validation.test.ts` L38-39.

---

## Synthèse des 4 questions du brief

| Question | Réponse | Références |
|---|---|---|
| **1. Auth/RBAC** | **5/5 handlers** contrôlés : `verifierDroit` en tête sur GET/POST lieux (`route.ts:9-10,17-18`), PATCH (`[id]/route.ts:9-10`) et GET stats (`statistiques/route.ts:19-20`) ; DELETE via `supprimerParId` → `api.ts:23-24` vérifie `suppression` (**sans `verifierDroit` en tête dans la route** → **P3 convention**, cf. B7). **Écritures interdites à `pilotage` partout** : MATRICE `lieux` (L35-39) n'accorde **aucun droit** à `pilotage` (ni lecture ni écriture → deny-by-default `estAutorise` L277-279 `?? false`), MATRICE `questionnaires` (L135-141) = `pilotage: ["lecture"]` « uniquement ce droit dans tout l'ERP » → POST/PATCH/DELETE stats impossibles (route GET seule → 405 Next + filet central). **`PREFIXES_RBAC` : présent** pour les 2 familles (`rbac-middleware.ts:32` `/api/lieux`, `:39` `/api/questionnaires`), mapping méthode→droit **identique** aux droits appelés dans les routes (L77-90) ; double filet `proxy.ts:81-99` (session exigée : ni `lieux` ni `questionnaires` dans `CHEMINS_PUBLICS`). | — |
| **2. Fuite de données agrégées** | **1 faille P2 réelle** : `GET /statistiques` renvoie les **réponses individuelles brutes** pour les types `texte_court`/`texte_long`/`email`/`date` (`questionnaire-stats.ts:37,49-55` → `statistiques/route.ts:46-49`), donc les **e-mails et dates individuelles des répondants**, à `pilotage` **et `mc` (MATRICE `questionnaires` L138,40) — **sans aucun filtrage par rôle** (la route ne lit jamais la session, aucun `estAutorise` complémentaire), alors que son propre commentaire promet l'inverse (`statistiques/route.ts:12-14`) et que `mc` est exclu des données personnelles ailleurs (ex. `contacts` absent de sa MATRICE). Les colonnes `repondantNom`/`repondantEmail` ne transitent **pas** (sélect restreint `{ id }` L31) — le droit `pilotage` « KPI agrégés » est donc rompu **uniquement par la branche texte**. Côté lieux : la liste GET expose `contact` (nom + tel d'un tiers) à `mc` qui a `lieux:lecture` par conception (INFO), et **l'UI expose la fiche complète à tout rôle authentifié** (T1, P1, déjà signalé eaa3). | — |
| **3. Validation (zod, dates, JSON, bornes)** | zod `validerCorps` **2/2** entrées POST/PATCH (`route.ts:20`, `[id]/route.ts:14`) → 400 `{error}` FR ; **dates `AAAA-MM-JJ` : N/A** (aucun champ date dans `lieuSchema` ; `createdAt` `defaultNow()` ; la route stats n'a **aucun paramètre** — grep `dateSchema` dans le périmètre → 0) ; **`request.json()` protégé 0/2** → **500 au lieu de 400** (A3, B3) ; **requêtes bornées : 0/2 GET** (A2, C4) — ni `LIMIT`, ni plage de dates, ni pagination. | — |
| **4. Exposition (méthodes, coût, erreurs)** | Méthodes : GET, POST, PATCH, DELETE uniquement (405 Next ailleurs) ; **1 scan non borné** sur chaque GET (A2 lieux, C4 stats) ; **erreurs : 7 chemins 500 non-JSON** (A3, A4, B3, B4, C2, C5, T3) ; **aucun secret, aucune redirection `Host`, 0 `console.*` renvoyé, requêtes Drizzle 100 % paramétrées** ; **zéro rate-limit** sur les écritures lieux (INFO : cohérent avec le reste du repo, `limiteur.ts` réservé à auth/brevo/communaute). | — |

---

## Route A — `GET` / `POST /api/lieux` (`src/app/api/lieux/route.ts`, 28 lignes)

### Points solides

- `verifierDroit(request, "lieux", …)` en **première instruction** des 2 handlers (`:9-10` lecture, `:17-18` ecriture) → 401/403 JSON (`autorisation.ts:294,298`), + double filet proxy/RBAC (`proxy.ts:81-99`, `rbac-middleware.ts:32,77-90`).
- **`pilotage` refusé en écriture ET en lecture** sur cette famille (MATRICE `lieux` L35-39 sans entrée `pilotage`) → le déni d'écriture du rôle est structurellement garanti, sans aucun code ad hoc dans la route.
- Aucun paramètre de requête lu sur le GET (aucune injection, aucun tri/filtre pilotable), requêtes Drizzle paramétrées.
- POST : `validerCorps(lieuSchema, …)` → **400 `{error}`** (`route.ts:20-23`) ; zod **strip** = aucun `id`/`createdAt`/`version` injectable (pas de mass assignment) ; `nom` 1-200, `adresse` ≤500, `ville` ≤200, `contact` ≤200 bornés ; **création aud transactionnelle** (`creerAvecAudit`, `ecriture-auditee.ts:40-51`) ; 201 avec la ligne créée.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A1 | INFO | `route.ts:9-10,17-18` ; `autorisation.ts:35-39,277-302` ; `rbac-middleware.ts:32` ; `proxy.ts:8-63,81-99` | Auth/RBAC **conforme en 3 niveaux** sur les 2 handlers ; `mc` = lecture seule, `artiste`/`editeur`/`pilotage`/`editeur` deny-by-default ; `lieux` **absent de `CHEMINS_PUBLICS`** et **présent dans `PREFIXES_RBAC`** → écritures réservées `administrateur`/`gestionnaire` (cohérent avec `droitPourMethode` POST→`ecriture`). | — |
| A2 | **P3** | `route.ts:12` (`db.select().from(lieux)` sans `limit`/`offset`/`orderBy`) | **GET non paginé, non trié** : toutes les lignes, **toutes les colonnes** (dont `contact` = nom + téléphone d'un tiers, `schema-metier.ts:68`), ordre indéfini. Table petite aujourd'hui (quelques dizaines de lignes) mais scan non borné ; **0 appelant UI** (grep `fetch("/api/lieux` → seulement le POST `nouveau/page.tsx:17`) : surface exposée inutilement. | `.limit(500)` + tri déterministe (`nom`, `id`), ou retirer le GET si aucun consommateur externe ; projection minimale `{id,nom,ville,capacite}`. |
| A3 | **P3** | `route.ts:20` (`await request.json()` hors `try`) | **Corps JSON non protégé sur POST** : corps absent/malformé → `SyntaxError` → **500 Next non-JSON** au lieu du **400 `{error}`** exigé par AGENTS.md (conventions erreurs JSON). Motif identique B1 du rapport modèle. | `const corps = await request.json().catch(() => null);` → 400 si `null` (patron `cles-api/route.ts:73-81`). |
| A4 | **P3** | `route.ts:12,25` (0 `try`/`catch` dans les 28 lignes) | **Erreurs DB non capturées** : exception Postgres (connexion, contrainte, `22003` de C2) → **500 non-JSON** au lieu d'un `{error}` (motif systémique du repo). | `try/catch` → 500 `{error:"Erreur serveur"}` (helper partagé). |
| A5 | INFO | `route.ts:8-14` ; `src/app/lieux/page.tsx:8` (lit la DB **directement**) | **GET orphelin côté UI** : la liste de l'interface ne passe pas par l'API ; seul un appelant externe avec cookie `session` peut consommer ce GET. | Statuer : brancher la page liste sur l'API, ou documenter le GET comme service externe. |
| A6 | INFO | `route.ts:25` → `schema-metier.ts:62-71` (**aucune `UNIQUE` sur `nom`**) ; `lieuSchema:69` | **Doublons de lieux possibles** (deux « Le Zénith » acceptés) : aucun risque de sécurité, cohérent avec une liste éditable à la main. | Si gênant métier : `UNIQUE(nom)` en migration additive + 409 (hors périmètre). |
| A7 | INFO | `route.ts:20-27` | Points conformes : zod→400 FR (`validation.ts:744-748`), strip, audit transactionnel, 201, requêtes paramétrées, **aucun champ date** (`dateSchema` sans objet, règle `AAAA-MM-JJ` respectée par absence), **pas de rate-limit** mais cohérent (`limiteur.ts` réservé à `auth/login`, `communaute/auth`, `brevo/reserver-envoi` — ici routes session + cookie SameSite=Lax + `X-Frame-Options: DENY`). | — |

**Route A : 0 P1 / 0 P2 / 3 P3 / 4 INFO.**

---

## Route B — `PATCH` / `DELETE /api/lieux/[id]` (`src/app/api/lieux/[id]/route.ts`, 38 lignes)

### Points solides

- `verifierDroit(…, "lieux", "ecriture")` en tête du PATCH (`:9-10`) **avant** `params`/JSON/DB ; DELETE → `supprimerParId` vérifie `suppression` dans le helper (`api.ts:23-24`) : `pilotage`, `mc`, `artiste`, `editeur` → **403**, `gestionnaire` (pas de `suppression` dans la MATRICE) → **403**, cohérent avec le filet central (DELETE→`suppression`).
- **Verrouillage optimiste actif** : `champVersion` exigé (`[id]/route.ts:14`, `validation.ts:15-17`) + `modifierAvecAudit` → **404** si ligne absente (`ecriture-auditee.ts:85`), **409 + état actuel** si version périmée (`:87-89`, re-`SELECT` de contrôle en cas de course `:100-105`) ; l'UI envoie bien `version` (`lieu-form.tsx:29`).
- Écriture + audit **atomiques** (transaction `ecriture-auditee.ts:79-116`), liste blanche de colonnes (zod strip + clés absentes non transmises → **aucun `NULL` forcé** sur champs omis, contrairement au PATCH paiements) ; DELETE audité (valeurs « avant ») et **409 FK contractuel** si des événements rattachent le lieu (`api.ts:31-37`, FK `evenements.lieuId` `schema-metier.ts:131`).
- RLS non applicable de façon **cohérente** : table `lieux` sans `responsableId` → absence de `conditionAcces` pas une omission.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B1 | INFO | `route.ts:9-10` (PATCH) ; `:37` → `api.ts:23-24` (DELETE) | Auth/RBAC, 404/409 distincts et JSON, verrou optimiste, audit transactionnel, pilotage/mc en 403 sur les deux verbes : **conforme**. | — |
| B2 | **P2** | `[id]/route.ts:37` → `api.ts:26` → `ecriture-auditee.ts:144-156` (catch FK **à l'intérieur** du `db.transaction` ouvert L144, sans SAVEPOINT) ; déclencheur `schema-metier.ts:131` | **Le 409 FK est probablement jamais atteint sur ce DELETE** : en PostgreSQL une erreur FK aborte la transaction ; le `catch` renvoie `conflit_fk` mais le `COMMIT` final échoue (`25P02`) → l'exception remonte → **500 au lieu du 409 contractuel** (`api.ts:31-37`). Déclencheur concret : `DELETE /api/lieux/{id}` sur un lieu référencé par un événement. **Confirmé e9ad L1-P2-2, k9t4 #2, coord-audit-lieux B2** (non corrigé). | `SAVEPOINT` (transaction drizzle imbriquée) ou détection FK après rollback — **racine dans `ecriture-auditee.ts` (~23 routes appelantes) → GO COORD1 requis** + test d'exécution. |
| B3 | **P3** | `[id]/route.ts:14` (`await request.json()` hors `try`) | **Corps JSON non protégé sur PATCH** → 500 au lieu de 400 (idem A3). | Même fix que A3. |
| B4 | **P3** | `[id]/route.ts:12,36` → `ecriture-auditee.ts:83,145` (`eq(table.id, id)`) | **`id` jamais validé en uuid** : `/api/lieux/abc` → erreur PG **`22P02`** hors try → **500 non-JSON** (PATCH **et** DELETE ; fail-closed, aucune donnée exposée). Aucun `idSchema` uuid dans `validation.ts` (grep → 0). **Confirmé e9ad L1-P3-1, k9t4 #3.** | Valider `id` en UUID en tête des 2 handlers ; idéalement helper unique pour les ~25 routes `[id]`. |
| B5 | **P3** | `[id]/route.ts:26` → `ecriture-auditee.ts:119-128` (`actuel` = ligne « avant » complète) | **La 409 renvoie la ligne entière** (`nom`, `adresse`, `ville`, `capacite`, **`contact`**, `createdAt`, `version`) : PII d'un tiers dans la réponse, mais divulgation bornée à un appelant déjà autorisé en `lieux:ecriture`. **Confirmé e9ad L1-P3-4, k9t4 #6.** | Restreindre `actuel` aux champs de résolution (`version`, `nom`). |
| B6 | **P3** | `[id]/route.ts` (aucun `export async function GET`) | **Surface REST incomplète** : PATCH/DELETE sans GET unitaire → pas de relecture serveur de l'état (l'UI lit la base en RSC, pas de bug utilisateur aujourd'hui). **Confirmé e9ad L1-P3-5, k9t4 #7.** | Documenter l'intention (« route d'écriture seule ») ou ajouter `GET` avec `verifierDroit(…,"lecture")`. |
| B7 | **P3** | `[id]/route.ts:32-38` vs AGENTS.md (« chaque route commence par `verifierDroit` en tête ») | **DELETE sans `verifierDroit` en tête** : contrôle délégué à `supprimerParId` (`api.ts:23`) — **aucune faille** (helper + filet central `rbac-middleware.ts:85-86` DELETE→`suppression` redondants, `pilotage` 403), mais violation de la convention d'écriture (même motif que T9 de l'audit questionnaires). *Divergence* : l'audit `coord-audit-lieux` a gradué ce point INFO. | Ajouter le triplet `verifierDroit(…,"suppression")` avant l'appel (ou un commentaire renvoyant à `api.ts:23`) + test `DELETE 403 pilotage`. |

**Route B : 0 P1 / 1 P2 / 5 P3 / 1 INFO.**

---

## Route C — `GET /api/questionnaires/[id]/statistiques` (`src/app/api/questionnaires/[id]/statistiques/route.ts`, 50 lignes)

### Points solides

- `verifierDroit(request, "questionnaires", "lecture")` en tête (`:19-20`) → **`pilotage` accède aux stats en lecture, jamais en écriture** (route **GET seule** → POST/PATCH/DELETE = 405 Next ; et même sans cela, filet central `/api/questionnaires` → `droitPourMethode` POST/PATCH→`ecriture` → **403** pour `pilotage`, deny-by-default sur la MATRICE `questionnaires` L135-141).
- **Sélect minimale sur les identités** : `select({ id })` sur `reponses_questionnaire` (`:31`) → `repondantNom`/`repondantEmail` (`schema-metier.ts:554-555`) **ne transitent pas** ; `nombreReponses` = simple comptage.
- Requêtes **paramétrées** (`eq`, `inArray`), `inArray` **protégé contre la liste vide** (`:36-42`), agrégation **pure et testée** (`questionnaire-stats.test.ts`, 5 tests), 0 paramètre de requête → aucune injection ni pilotage de filtre.
- Aucun `request.json()` (GET) → pas de chemin 500 « JSON malformé » ; réponse JSON `{ nombreReponses, statistiques }` stable.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| C1 | **P2** | `statistiques/route.ts:12-14` (commentaire « jamais les coordonnées individuelles ») vs `:46-49` + `src/lib/questionnaire-stats.ts:37` (`TYPES_TEXTE` = `texte_court`, `texte_long`, **`email`**, **`date`**) et `:49-55` (branche texte → `reponses: string[]` **brutes**) ; types créables : `validation.ts:299-307` (enum contient `email`) ; droits lecteurs : `autorisation.ts:135-141` (`mc` **et** `pilotage` = `lecture`) ; **aucun filtrage par rôle** dans la route (jamais `obtenirSession`/`estAutorise`) | **Fuite de données individuelles là où un agrégat suffit** : une question de type `email` (ou `date`, ou texte libre) fait renvoyer à `mc` **et** `pilotage` la **liste brute des réponses individuelles** — e-mails, dates, commentaires nominatifs — dans une « statistique ». Le commentaire du fichier promet l'inverse ; `mc` est exclu des données personnelles ailleurs (MATRICE `contacts` sans `mc`) ; `pilotage` est défini « KPI + stats agrégées ». Pas de pagination sur la liste. **Confirmé T4 (audit questionnaires, P2), do0t #2 (P1), 4b17 P1-1 (P1) — gré divergent, cf. fin de rapport.** | Exclure `email`/`date` du renvoi brut (dénombrer seulement, ou masquer `j***@***`), **ou** restreindre la branche texte aux rôles `administrateur`/`gestionnaire` (test `estAutorise` après `verifierDroit`) ; au minimum aligner le commentaire L12-14 sur le comportement réel. |
| C2 | **P3** | `statistiques/route.ts:27,33,41` (`eq(…, id)` / `inArray` avec `params.id` brute) | **`id` non validé UUID** → erreur PG `22P02` hors try → **500 non-JSON** sur un appel anodin (3 occurrences dans la même route). Fail-closed. *Même motif que C2 de l'audit questionnaires.* | Valider `params.id` en UUID en tête (400/404 JSON) ; helper unique pour toutes les routes `[id]`. |
| C3 | **P3** | `statistiques/route.ts:22-49` (aucun SELECT sur la table `questionnaires`) | **Pas de contrôle d'existence** : un `id` de questionnaire inexistant renvoie **200 `{ nombreReponses: 0, statistiques: [] }`** au lieu d'un 404 (incohérent avec `questionnaires/[id]/route.ts:22-24` qui renvoie bien 404). Pas d'énumération utile (réponse vide dans les deux cas) mais contrat inégal. | 404 JSON si le questionnaire est absent (1 SELECT `.limit(1)` avant les requêtes filles). |
| C4 | **P3** | `statistiques/route.ts:30-33` (select de **toutes** les ids de réponses juste pour `.length`) et `:36-42` (select **complet** de `reponsesValeurs` sans `LIMIT`) ; `questionnaire-stats.ts:1-3` (« volumes faibles » **sans garantie**) | **Requêtes non bornées / coût mémoire** : le comptage charge tous les ids en mémoire au lieu d'un `COUNT()`, et toutes les valeurs de réponses sans plafond → un questionnaire très répondu (dizaines/milliers de lignes) gonfle payload et RAM à chaque appel ; **aucune plage de dates bornée** (les stats portent sur l'intégralité des réponses, pas de `?de=&a=`). **Confirmé T8 + D2 (audit questionnaires).** | `count()` SQL pour `nombreReponses` ; `.limit()` sur `reponsesValeurs` ; option `?de=AAAA-MM-JJ&a=AAAA-MM-JJ` (via `dateSchema`) si un découpage temporel est utile au KPI. |
| C5 | **P3** | `statistiques/route.ts` (0 `try`/`catch`, grep `try {` → 0) | **Erreurs DB non capturées** → 500 HTML non-JSON (idem A4) ; aucune validation de forme sur `params` (idem C2). | `try/catch` → 500 `{error}` (helper partagé). |
| C6 | INFO | `statistiques/route.ts:19-20,46-49` ; `statistiques-questionnaire.tsx:30-41` (unique appelant, gère `!reponse.ok` → message d'accès) | RBAC + déni d'écriture **conformes** (cf. tableau synthèse n°1) ; sélect `{id}` limite la PII d'identité ; agrégation pure testée ; 405/403 en barrière double sur toute tentative d'écriture `pilotage` ; 0 rate-limit sur ce GET (lecture session, non critique). | — |
| C7 | INFO | `statistiques/route.ts` (aucune date en entrée) ; `validation.ts:7-9` | **Règle `AAAA-MM-JJ` sans objet** : aucun paramètre de date, aucun champ date dans la réponse (`soumisLe` n'est pas exposé). Ne pas forcer artificiellement `dateSchema` — sauf si C4 introduce `?de=&a=` (alors obligatoire). | — |

**Route C : 0 P1 / 1 P2 / 4 P3 / 2 INFO.**

---

## Constats transversaux (famille retenue + UI de la même famille)

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| T1 | **P1** | `src/app/lieux/page.tsx:7-18` (aucune lecture de session, aucun `estAutorise`) et `src/app/lieux/[id]/page.tsx:9-25` (`db.select().from(lieux).where(eq(lieux.id,id))` L16 puis `<LieuForm lieu={lieu}>` L25 → **objet complet sérialisé dans le flight RSC**, dont `contact`/`adresse`) vs `autorisation.ts:35-39` (`mc` lecture, **`pilotage`/`artiste`/`editeur` absents**) et `proxy.ts:81-91` (ne contrôle que la **présence** d'une session, jamais le rôle, hors `/api/`) | **Bypass du déni de lecture `lieux` côté UI** : n'importe quel utilisateur authentifié — y compris `artiste`, `editeur`, `pilotage` (deny-by-default sur la table) — ouvre `/lieux` et `/lieux/{uuid}` **par URL directe** et lit la liste ainsi que la **fiche complète avec les coordonnées d'un tiers** (`contact` = nom + téléphone). Seul garde-fou : la navigation masque le lien (`barre-navigation.tsx:12`, `table:"lieux"` → `estAutorise`), l'accès direct n'est pas protégé. **Déjà signalé par eaa3** (`V-P1-1` sur la fiche, `L-P2-1` sur la liste — rapport `coord-20261230-160415-eaa3-report.md:132,111`, en attente d'ACK) : **confirmé, non corrigé**. Même motif que le P1 T1 du rapport modèle (paiements). | Garde serveur en tête des 2 pages : `const session = await obtenirSession(); if (!session \|\| !estAutorise(session.role,"lieux","lecture")) redirect("/login");` + projection `{id,nom,ville,capacite,version}` ; **arbitrage COORD1** (2 fichiers `page.tsx`, 1 agent par fichier, correctif déjà posé en question eaa3 Q5). |
| T2 | **P2** | glob `src/app/api/lieux/**/route.test.ts` → **0** ; glob `.../questionnaires/**/route.test.ts` → 2 mais aucun sur `statistiques` ; `grep "lieux" src/**/*.test.ts` → 1 fichier (`validation.test.ts:38-39`, cas de refus seul) ; `rbac-middleware.test.ts` → **0 cas `/api/lieux`** ; 14 `route.test.ts` existent ailleurs (pattern `cles-api/[id]/route.test.ts`) | **Zéro test sur les 5 handlers retenus** : une régression retirant `verifierDroit` (`route.ts:9/17`, `[id]/route.ts:9`, `statistiques/route.ts:19`), la garde 404, le verrou `version` ou le 409 FK passerait lint/typecheck/build sans échec. **Gré modèle T2 = P2** (l'audit lieux antérieur avait gradué P3, l'audit questionnaires avait gradué « 7 handlers non testés » en INFO — divergences listées fin de rapport). | 1 `route.test.ts` par route (pattern existant) : 401/403 par rôle (dont `pilotage` 403 en écriture), 400 (corps invalide), 404, 409 version, 201/204 ; cas `statistiques` : 403 `pilotage` sur une écriture tentée + **masquage des e-mails** (régression C1). |
| T3 | **P3** | `validation.ts:72` (`capacite: z.number().int().positive()` **sans `.max`**) + `schema-metier.ts:67` (`integer` = int4) ; appelants `nouveau/page.tsx:23`, `lieu-form.tsx:28` (`Number(capacite)` sans plafond) | **`capacite` non bornée à droite** : un entier `> 2 147 483 647` passe zod puis sort du int4 PG → **`22003` → 500** sur POST **et** PATCH. **Confirmé e9ad L1-P3-2, k9t4 #4, do0t.** | `.max(2_147_483_647)` (ou plafond métier) dans `lieuSchema` + mappage 400. |
| T4 | INFO | Étape 0 (81 locks, 10 actifs, greps) ; tableau d'antériorité | **Aucun lock actif ne couvre le périmètre** (0 exclusion, 0 STOP) ; **4 audits antérieurs** sur lieux (dont un doublon assumé e9ad/k9t4) + **1 audit complet** sur questionnaires (couvrant la route stats) + **1 audit UI** (eaa3) ; collisions possibles sur les **libs partagées** (`validation.ts`, `ecriture-auditee.ts`, `api.ts`) si correctifs. | Séquencer tout correctif (B2 racine lib, T1 UI, C1) avec les locks actifs (R1/R4) ; réutiliser les constats antérieurs. |
| T5 | INFO | `rbac-middleware.ts:32,39,77-90,108` ; `proxy.ts:96-99` | **Double filet RBAC cohérent** sur les 5 handlers : préfixes présents, `correspond()` couvre les 2 familles, mapping méthode→droit **identique** aux droits appelés dans les routes (GET→`lecture`, POST/PATCH→`ecriture`, DELETE→`suppression` — aucune divergence route ↔ filet), rôle inconnu → 403 (`:108`). | — |
| T6 | INFO | Arbre Étape 0 ; greps `console`, `Host`, `redirect(` dans le périmètre | **Méthodes et contrats sains** : GET/POST/PATCH/DELETE uniquement (405 Next ailleurs) ; toutes les erreurs de validation JSON sauf les 500 listés (A3, A4, B3, B4, C2, C5, T3) ; **aucune fuite d'en-tête `Host`/redirection**, aucun secret ni `console.error` renvoyé au client, requêtes Drizzle **100 % paramétrées** ; aucun endpoint public (lieux et statistiques hors `CHEMINS_PUBLICS`). | — |

---

## Divergences de sévérité avec les audits antérieurs (pour arbitrage COORD1)

| Constat | Ici | Avant | Écart / justification |
|---|---|---|---|
| `request.json()` non protégé (A3, B3) | **P3** | e9ad `L1-P2-1` / k9t4 `#1` = **P2** ; do0t = P3 | Conformité au **modèle assigné** (`coord-audit-paiements` B1 = P3 : convention d'erreur, route authentifiée, aucun contournement) |
| Zéro test de route (T2) | **P2** | e9ad/k9t4 = P3 ; audit questionnaires `G1` = INFO (« 13 tests existent ») | Modèle T2 du rapport paiements = P2 ; ici **5/5 handlers** de la famille retenue sont non testés (les 13 tests questionnaires ne couvrent pas `statistiques`) |
| DELETE sans `verifierDroit` en tête (B7) | **P3** | audit lieux = INFO ; audit questionnaires `T9` = P3 | Convention AGENTS.md violée même si le helper vérifie le droit ; aligné sur T9 |
| Réponses individuelles dans les stats (C1) | **P2** | 4b17 `P1-1` = **P1** ; do0t #2 = **P1** ; audit questionnaires `T4` = **P2** | Condition : un questionnaire doit contenir une question `email`/`date`/texte libre (configuration courante mais non universelle) → **P2** au sens du brief ; **arbitrage COORD1** si la règle « jamais de PII dans les stats » est un invariant dur |
| 409 FK non atteint (B2) | **P2** | e9ad/k9t4/audit lieux = **P2** | Confirmé ; GO COORD1 requis (lib partagée ~23 routes) |

---

## Bilan global (chiffres exacts)

- **Périmètre retenu** : **3 fichiers `route.ts`**, **116 lignes**, **5 handlers** (GET, POST, PATCH, DELETE, GET) ; périmètre primaire `src/app/api/statistiques/**` = **0 fichier**, repli `src/app/api/emails/**` = **0 fichier** ; **0 fichier exclu pour lock, STOP non déclenché**.
- **Locks** : **81 fichiers `docs/lock-*.md`** scannés (68 → 73 → 81 pendant l'audit, volatils), **10 actifs** / 71 libérés ; **locks lieux tous libérés** (`e9ad-lieux-id-route` libéré 16:26:10, `k9t4-lieux-id` LIBÉRÉ, `m3d7-public-lieux-route` libéré) ; locks `questionnaire-stats` et `hdz4-questionnaires-id` libérés ; seul `efje-modeles-questionnaires` actif = **autre fichier, non lu** → **0 lock actif sur le périmètre**.
- **Antériorité** : **5 rapports** existent sur la famille (lieux : `coord-audit-lieux` 0/2/8/11, e9ad 0/2/5, k9t4 0/2/5, do0t 0/0/4/9 ; questionnaires : 1 P1/4 P2/12 P3/8 INFO couvrant la route stats ; UI : eaa3) — tous les constats P1/P2 antérieurs **sont encore ouverts** sur le code actuel (revérifiés ligne à ligne).
- **Constats du présent audit : 27 au total → 1 P1 · 3 P2 · 13 P3 · 10 INFO.**
  - **P1 (1)** : T1 — les 2 pages RSC `/lieux*` ne font **aucun contrôle de rôle** alors que `pilotage`/`artiste`/`editeur` sont deny-by-default sur `lieux` : liste et fiche complète (dont `contact` = coordonnées d'un tiers, sérialisé dans le flight) lisibles par URL directe (déjà signalé eaa3, non corrigé).
  - **P2 (3)** : C1 (les réponses **individuelles brutes** — e-mails, dates, textes — sont renvoyées à `mc`/`pilotage` par la route « statistiques » malgré son commentaire d'anonymat, **sans filtrage par rôle**), B2 (409 FK du DELETE probablement non atteint → 500, racine `ecriture-auditee.ts` partagée ~23 routes → GO COORD1), T2 (0 test sur les 5 handlers retenus).
  - **P3 (13)** : A2 + C4 (GET non bornés / scan sans `LIMIT` ni plage de dates, 2), A3 + B3 (`request.json()` non protégé → 500, 2), A4 + C5 (erreurs DB non capturées → 500, 2), B4 + C2 (`id` non validé UUID → `22P02` → 500, 2), B5 (409 renvoyant la ligne complète dont `contact`), B6 (GET unitaire absent), B7 (DELETE sans `verifierDroit` en tête — convention), C3 (pas de 404 sur questionnaire inexistant), T3 (`capacite` hors int4 → 500).
  - **INFO (10)** : A1, A5, A6, A7 (4), B1 (1), C6, C7 (2), T4, T5, T6 (3).
  - **Contrôle** : Route A 0/0/3/4 (=7) + Route B 0/1/5/1 (=7) + Route C 0/1/4/2 (=7) + transversaux 1/1/1/3 (=6) = **1 P1 / 3 P2 / 13 P3 / 10 INFO = 27 constats**.
- **Réponse au contexte assigné (`pilotage` lecture seule)** : le déni d'écriture `pilotage` **tient sur les 5 handlers** (MATRICE + helper + filet central + 405 sur la route GET seule — aucune écriture possible, 0 code ad hoc) ; en revanche le droit « lecture seule des stats » est **rompu côté contenu** par C1 (PII individuelle dans la réponse) et le déni de lecture `lieux` est **rompu côté UI** par T1 (P1).
- **Validation** : zod **2/2** entrées à corps · `dateSchema` **0** (N/A) · `request.json()` protégé **0/2** · GET bornés **0/2**.
- **Aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question utilisateur.**
