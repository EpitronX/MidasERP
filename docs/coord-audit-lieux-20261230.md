# Audit P1 lecture seule — routes `src/app/api/lieux/**` (2026-12-30)

- **Périmètre** : les **2 fichiers** de `src/app/api/lieux/**` (arbre exact, Étape 0) — collection `GET/POST` + unitaire `PATCH/DELETE`.
- **Branche** : `phase-2-conception-design` — conforme (`git branch --show-current` → `phase-2-conception-design`).
- **Changement** : **aucun** (0 ligne modifié sous `src/`, `drizzle/`, `scripts/`, aucun lint/test/tsc/build/base lancé, aucun commit). Seul ce rapport a été créé (`docs/coord-audit-lieux-20261230.md`).
- **Gate / lock (Étape 0)** : **cible libre, 0 route exclue, STOP non déclenché** — détail ci-dessous.
- **Modèle de rapport** : `docs/coord-audit-modules-20261230.md` (sévérités P1/P2/P3/INFO, constats `fichier:ligne`).
- **Convention de sévérité** (alignée modèle) : **P1** = contournement d'un invariant métier ou fonctionnalité critique morte ; **P2** = faille réelle à impact limité (contrôle absent mais dégradation bornée) ; **P3** = robustesse/convention (500, projection, pagination, uuid, tests) ; **INFO** = conforme ou sans objet. Les divergences de gré avec les audits antérieurs de la même famille (e9ad, k9t4, do0t) sont listées en fin de rapport.

---

## Étape 0 — arbre exact, locks, antériorité

### Arbre exact des routes

Vérifié par `glob src/app/api/lieux/**` (2 entrées, **aucun** `.test.ts`, aucun autre handler, aucun `route.ts` supplémentaire) :

| # | Fichier | Lignes | Handlers |
|---|---|---|---|
| 1 | `src/app/api/lieux/route.ts` | 28 | `GET` (l.8), `POST` (l.16) |
| 2 | `src/app/api/lieux/[id]/route.ts` | 38 | `PATCH` (l.8), `DELETE` (l.32) |

**Total : 2 routes, 4 handlers (2 GET/POST, 1 PATCH, 1 DELETE), 66 lignes, 0 test colocalisé.**

### Vérification des locks (`docs/lock-*.md`, tous fichiers trackés + untracked)

- **67** fichiers `docs/lock-*.md` sur disque (`Get-ChildItem docs -Filter "lock-*.md"` → 67) ; **45** trackés (`git ls-files docs`), **22** untracked `??` relevés par `git status --porcelain` — **les 67 lus sur disque et analysés** (première ligne `statut` de chaque fichier, encodage UTF-8).
- **Snapshot à l'instant de l'audit : 9 locks actifs** (`statut` ≠ libéré) — `lock-audit-23vr-sentry-config`, `lock-audit-4b17-diffusion-calcul`, `lock-audit-efje-feature-flags`, `lock-audit-r3x9-audit-lib`, `lock-audit-r3x9-communaute-auth`, `lock-t025-migration-doublon-0022`, `lock-t035-modules-client`, `lock-t036-brevo-quota`, `lock-t037-erreurs` — et **58 libérés**. ⚠️ Les locks évoluent en direct pendant la fenêtre d'audit (ex. `4b17-diffusion-calcul` et `t037-erreurs` figuraient libérés au premier scan et sont repassés `locké` au second) : le comptage ci-dessus est un instantané, à re-scaner par le prochain agent.
- **Grep périmètre sur les 67 locks** (motif `lieux`) :
  - `lock-audit-e9ad-lieux-id-route.md:5` → **`Statut : libéré`** (libéré 16:26:10, audit livré `docs/coord-20261230-014917-e9ad-audit-lieux-id.md`) — **le lock signalé dans la consigne est bien LIBÉRÉ** ;
  - `lock-audit-k9t4-lieux-id.md:4` → **`Statut : LIBÉRÉ`** (audit livré `docs/coord-k9t4-audit-lieux-id.md`) ;
  - `lock-audit-m3d7-public-lieux-route.md:7` → `statut: libéré` (cible = `src/app/api/public/lieux/route.ts`, **autre fichier**, hors périmètre ici) ;
  - aucun des **9 locks actifs** ne cite `src/app/api/lieux/**`, `lieuSchema`, ni la table `lieux` (contrôlés un par un).
- **Recouvrements dimensionnels non bloquants** : `lock-audit-hdz4-couverture-rbac` (couverture `PREFIXES_RBAC` vs routes `src/app/api/**`, **libéré**, audit déjà livré) → je confirme la couverture de `/api/lieux` en ligne sans refaire l'analyse systémique ; `lock-t035-modules-client` (actif) porte sur `src/lib/modules-client.ts` — hors périmètre, non lu.
- **Résultat : 2 routes retenues, 0 route exclue pour lock. STOP non déclenché.**

### Antériorité (périmètre déjà audité, à ne pas redoubler bêtement)

| Route | Audits antérieurs (chiffres) | État des constats |
|---|---|---|
| `api/lieux/[id]` | `docs/coord-20261230-014917-e9ad-audit-lieux-id.md` → **0 P1 / 2 P2 / 5 P3** ; `docs/coord-k9t4-audit-lieux-id.md` → **0 P1 / 2 P2 / 5 P3** (déclaré « doublon e9ad » dans `coord-coord-20261230-025258-k9t4-report.md:331`) ; `constats-securite-routes-22-2026-12-28.md:7` (synthèse de lot) | Confirmés (B2, B3, B4, B5, B6) + 2 divergences de gré (tableau fin) |
| `api/lieux` (collection) | `coord--report.md:759-762` (n° 52, « risque FAIBLE » : json, pagination, erreurs DB) ; `coord-coord-20261229-233403-do0t-report.md:125` → **0 P1 / 0 P2 / 4 P3 / 9 Info** ; `constats-securite-routes-10-2026-12-28.md:4` | Confirmés (A2, A3, A4, C2) |
| Lib partagée | `ecriture-auditee.ts` (catch FK sans savepoint) déjà signalé `coord--report.md:487`, `r9en-report.md:336`, `9310-report.md:66` (id uuid) | Confirmés sur le comportement observable de ces routes (B2, B4) |

### Imports consultés pour preuve

`src/lib/autorisation.ts` (MATRICE `lieux` l.35-39, `verifierDroit` l.286-302), `src/lib/rbac-middleware.ts` (`PREFIXES_RBAC` l.32, `droitPourMethode` l.77-90), `src/proxy.ts` (`CHEMINS_PUBLICS` l.8-63, session l.81-91, filet l.96-99), `src/lib/validation.ts` (`dateSchema` l.7-9, `champVersion` l.15-17, `lieuSchema` l.68-74 dont `capacite` l.72, `validerCorps` l.739-751), `src/lib/api.ts` (`supprimerParId` l.17-41), `src/lib/ecriture-auditee.ts` (`creerAvecAudit` l.34-52, `modifierAvecAudit` l.70-117, `reponseConflitVersion` l.119-128, `supprimerAvecAudit` l.138-167), `src/db/schema-metier.ts` (table `lieux` l.62-71, FK `evenements.lieuId` l.131), `src/lib/rls.ts` (non applicable, cf. B1), appelants UI `src/app/lieux/nouveau/page.tsx` (l.17), `src/app/lieux/[id]/lieu-form.tsx` (l.22, l.58), `src/app/lieux/page.tsx` (l.8), `src/components/bouton-suppression.tsx` (l.26-39), tests `src/lib/validation.test.ts` (l.4, l.39).

---

## Route 1 — `GET` / `POST /api/lieux` (`src/app/api/lieux/route.ts`, 28 lignes)

| # | Sévérité | Fichier:ligne | Constat | Impact | Recommandation |
|---|---|---|---|---|---|
| A1 | **INFO** | `route.ts:9-10` (GET), `:17-18` (POST) ; `autorisation.ts:35-39,286-302` ; `rbac-middleware.ts:32` ; `proxy.ts:8-63,81-91,96-99` | **Auth/RBAC conforme en 3 niveaux** : `verifierDroit(request,"lieux","lecture"\|"ecriture")` en tête de chaque verbe → 401 `{error:"Non authentifié"}` / 403 `{error:"Non autorisé"}` ; MATRICE `lieux` = administrateur [L/E/S], gestionnaire [L/E], mc [lecture] → **écritures bien réservées admin/gestionnaire** (`mc`, `artiste`, `pilotage`, `editeur` → 403, deny-by-default `estAutorise` l.277-279 `?? false`) ; `/api/lieux` **absent de `CHEMINS_PUBLICS`** (session exigée) et **présent dans `PREFIXES_RBAC`** (`rbac-middleware.ts:32` → table `lieux`, GET→`lecture`, POST→`ecriture`, l.77-90) → filet central redondant actif. | Aucun. | Rien à corriger sur l'auth. |
| A2 | **P3** | `route.ts:12` (`db.select().from(lieux)` sans `limit`/`offset`/`orderBy`) ; comparaison `api/contacts/route.ts` (`.limit(500)`) ; modèle M2 = P3 | **GET non paginé et sans tri déterministe** : toutes les lignes, toutes les colonnes, ordre indéfini. Table aujourd'hui petite (quelques dizaines de lignes) ; défaut identique sur `api/artistes/route.ts:13-17` (motif systémique). | Payload non borné si la table grossit ; pagination impossible à stabiliser. | `.limit(500)` + tri déterministe (`nom`, `id`), ou query `?limite=&offset=`. |
| A3 | **P3** | `route.ts:20` (`await request.json()` hors `try`) ; `validation.ts:739-751` | **Corps JSON non protégé sur POST** : corps absent/malformé → `SyntaxError` avant `validerCorps` → **500 Next non-JSON** au lieu du **400 `{error}`** exigé par AGENTS.md. L'appelant UI affiche alors un message générique (`nouveau/page.tsx:27-29` ne lit même pas `corps.error`). **Gré modèle M9/M37 = P3** (cf. divergences : e9ad/k9t4 ont gradué le même point P2). | Convention `{error}` non tenue sur chemin trivial ; aucun contournement (route authentifiée). | `const corps = await request.json().catch(() => null);` → `validerCorps(schema, corps)` → 400 sur `null` (patron recommandé `k9t4-audit-panier-commander.md:18`). |
| A4 | **P3** | `route.ts:12` (GET) et `:25` (`creerAvecAudit` → `ecriture-auditee.ts:40-52`), **0 `try`/`catch` dans les 28 lignes** | **Erreurs DB non capturées** : toute exception Postgres (connexion, contrainte, `22003` de C2) sort en **500 Next non-JSON** au lieu d'une réponse `{error}` conforme (motif systémique du repo, modèle M4). | Contrat `{error}` non tenu ; message UI générique. | `try/catch` → 500 `{error:"Erreur serveur"}` (helper partagé). |
| A5 | **INFO** | `route.ts:8-14` (0 appelant UI : grep `fetch("/api/lieux` → seulement POST `nouveau/page.tsx:17`, PATCH/DELETE `lieu-form.tsx:22,58`) ; `src/app/lieux/page.tsx:8` lit la DB **directement** (`db.select().from(lieux)`) | **GET orphelin côté UI** : la liste de l'interface ne passe pas par l'API ; seul un consommateur externe avec cookie `session` pourrait l'appeler. | Surface API non exercée (dette : la liste serveur et l'API peuvent diverger). | Statuer : brancher la page liste sur l'API, ou documenter le GET comme service externe. |
| A6 | **INFO** | `route.ts:25` → `schema-metier.ts:62-71` (**aucune contrainte `unique`** sur `nom`) ; `lieuSchema:69` (nom requis mais non unique) ; `lieux/page.tsx` sans dédoublonnage | **Doublons de lieux possibles** : rien ne refuse deux « Le Zénith » (pas d'unicité DB ni de contrôle applicatif). Aucun risque de sécurité ; cohérent avec une liste de lieux modifiables à la main. | Lignes jumelles dans la liste, liens d'édition distincts. | Si gênant métier : `UNIQUE(nom)` en migration additive + 409 (hors périmètre de cet audit). |
| A7 | **INFO** | `route.ts:20-23` (zod `safeParse`), `:25` (`creerAvecAudit`), `:27` (201) | **Points conformes** : `validerCorps(lieuSchema,…)` → **400 `{error}` FR** (messages zod joints, `validation.ts:744-748`) ; **zod strip** = aucun `id`/`createdAt`/`version` injectable depuis le corps (pas de mass assignment) ; `nom` 1-200, `adresse` ≤500, `ville` ≤200, `contact` ≤200 bornés ; **création aud transactionnelle** (`creerAvecAudit` : insert + `consignerAudit` dans la même transaction, `ecriture-auditee.ts:40-51`) ; 201 avec la ligne créée (colonnes non sensibles : `nom/adresse/ville/capacite/contact/createdAt/version`). | Aucun. | Rien à corriger. |
| A8 | **INFO** | `route.ts` (aucune date en entrée) ; `validation.ts:7-9` (`dateSchema` `AAAA-MM-JJ`) ; `schema-metier.ts:69` (`createdAt` `defaultNow()`) | **`dateSchema` sans objet sur la route** : aucun champ date dans `lieuSchema`, aucune query string, `createdAt` produit serveur → la règle `AAAA-MM-JJ` n'est pas applicable (aucun écart de convention). | Aucun. | Ne pas forcer artificiellement un schéma de date. |
| A9 | **INFO** | `route.ts` (0 `console.log`, requêtes Drizzle 100 % paramétrées) ; `limiteur.ts` non branché ici | **Pas de fuite ni d'injection** : aucune donnée journalisée en clair, aucune chaîne SQL concaténée ; absence de rate-limit **cohérente** (routes session, `limiteur.ts` réservé à `auth/login`, `communaute/auth`, `brevo/reserver-envoi`) ; CSRF atténué (cookie `session` SameSite=Lax 12 h + `X-Frame-Options: DENY`). | Aucun. | Rien à corriger. |

---

## Route 2 — `PATCH` / `DELETE /api/lieux/[id]` (`src/app/api/lieux/[id]/route.ts`, 38 lignes)

| # | Sévérité | Fichier:ligne | Constat | Impact | Recommandation |
|---|---|---|---|---|---|
| B1 | **INFO** | `route.ts:9-10` (PATCH), `:37` → `api.ts:23-24` (DELETE) ; `autorisation.ts:35-39` ; `rbac-middleware.ts:32` ; `ecriture-auditee.ts:85,87,91-98,119-128` ; `lieu-form.tsx:29` | **Points conformes** : `verifierDroit(…,"lieux","ecriture")` **en tête** du PATCH (avant `params`/JSON/DB) ; DELETE → `supprimerParId` vérifie `suppression` dans le helper (admin seul), pas de vérification de rôle ad hoc ; **écritures 404 si inexistant** (`modifierAvecAudit` l.85 → `route.ts:22-24` 404 `{error:"Introuvable"}` ; `supprimerAvecAudit` l.147 → `api.ts:29-30` 404) ; **verrou optimiste `version` présent et actif** (`champVersion` l.14 + extraction l.19 + prédicat `eq(version, versionAttendue)` et `version+1` `ecriture-auditee.ts:91-98` → **409** `reponseConflitVersion` `route.ts:25-27`) ; **audit transactionnel** modification/suppression (`ecriture-auditee.ts:107-113,158-163`) ; **l'UI envoie bien `version`** (`lieu-form.tsx:29`) ; PATCH sûr côté écrasement (zod strip + clés absentes non transmises → aucun `NULL` forcé sur champs omis) ; RLS non applicable de façon **cohérente** (`lieux` sans `responsableId`, `schema-metier.ts:62-71` → absence de `conditionAcces` pas une omission, identique à la collection). | Aucun. | Rien à corriger sur l'auth, le 404 ni le verrou optimiste. |
| B2 | **P2** | `route.ts:37` → `api.ts:26` → `ecriture-auditee.ts:144-156` (`catch` FK **à l'intérieur** du `db.transaction` ouvert l.144, sans SAVEPOINT) ; déclencheur : `schema-metier.ts:131` (`evenements.lieuId` référence `lieux.id`, sans `onDelete`) | **Le 409 FK est probablement jamais atteint sur ce DELETE** : en PostgreSQL, une erreur FK aborte la transaction ; le `catch` renvoie `conflit_fk` mais le `COMMIT` final échoue (`25P02`) → l'exception remonte → **500 au lieu du 409 contractuel** (`api.ts:31-37`). Déclencheur concret : `DELETE /api/lieux/{id}` sur un lieu utilisé par un événement. C'est exactement le contrôle « FK (événements liés) → 409 au lieu de 500 » de la consigne : **le code vise le 409, l'exécution livrera vraisemblablement un 500** (non rejoué : lecture seule, pas de base). Conséquence UI : `bouton-suppression.tsx:28-39` n'aura pas le 409 → message générique « Impossible de supprimer » au lieu du texte métier. **Confirmé e9ad L1-P2-2 et k9t4 #2.** | Contrat 409 rompu (500 opaque) ; audit de suppression jamais écrit ; fail-closed côté données. | `SAVEPOINT` (transaction drizzle imbriquée) autour du `DELETE` ou détection FK après rollback — **racine dans `ecriture-auditee.ts` (~23 routes appelantes) → GO COORD1 requis** ; test d'exécution avant GO. |
| B3 | **P3** | `route.ts:14` (`await request.json()` hors `try`) | **Corps JSON non protégé sur PATCH** : corps absent/malformé → **500** au lieu du **400 `{error}`** (identique A3 ; même constat `lieu-form.tsx:34-35` lit `corps?.error` et retombe sur un texte vague). **Gré modèle M9/M46 = P3** (e9ad/k9t4 ont gradué P2, cf. divergences). | Convention `{error}` non tenue ; aucun contournement. | `request.json().catch(() => null)` → 400. |
| B4 | **P3** | `route.ts:12` (PATCH) et `:36` (DELETE) → `ecriture-auditee.ts:83,145` (`eq(table.id, id)`) | **`id` jamais validé en uuid** : `/api/lieux/abc` déclenche l'erreur PG **`22P02`** hors try → **500 non-JSON** au lieu de 400/404. Aucun `idSchema` uuid dans `validation.ts` (grep → 0) ; seul `contacts/[id]/anonymiser/route.ts:10` et `documents/route.ts:23` valident un uuid dans le parc. Fail-closed. **Confirmé e9ad L1-P3-1, k9t4 #3, 9310-report.md:66.** | Convention non tenue ; 500 sur appel anodin. | Valider `id` en UUID en tête des 2 handlers ; idéalement helper unique pour les ~25 routes `[id]`. |
| B5 | **P3** | `route.ts:26` → `ecriture-auditee.ts:119-128` (`actuel` = ligne « avant » complète) ; `schema-metier.ts:62-71` | **La 409 renvoie la ligne entière** (`nom`, `adresse`, `ville`, `capacite`, `contact`, `createdAt`, `version`) : `contact` peut contenir **nom + téléphone d'un tiers**. Divulgation limitée à un appelant déjà autorisé en `lieux:ecriture` (donc bornée), mais projection inutile. **Confirmé e9ad L1-P3-4, k9t4 #6.** | Sur-donnée/PII dans la réponse de conflit. | Restreindre `actuel` aux champs nécessaires à la résolution (`version`, `nom`). |
| B6 | **P3** | `route.ts` (absence d'`export async function GET`) ; `lieux/[id]/page.tsx` (lecture DB côté serveur) | **Surface REST incomplète** : `PATCH`/`DELETE` sans `GET` unitaire → un appelant ayant perdu la `version` n'a aucun moyen serveur de relire l'état (il reçoit la 409 avec `actuel`, compensation partielle). Pas de bug utilisateur aujourd'hui (la page d'édition lit la base en server component). **Confirmé e9ad L1-P3-5, k9t4 #7.** | Incohérence de surface API. | Documenter l'intention (« route d'écriture seule ») ou ajouter `GET` avec `verifierDroit(…,"lecture")`. |

---

## Constats transverses (famille `src/app/api/lieux/**`)

| # | Sévérité | Fichier:ligne | Constat | Impact | Recommandation |
|---|---|---|---|---|---|
| C1 | **P2** | `glob src/app/api/lieux/**/*.test.ts` → **0** ; `grep "lieux" src/**/*.test.ts` → **1 fichier** seulement (`validation.test.ts:4,39`, cas `lieuSchema` sans `nom`) ; `rbac-middleware.test.ts` (0 cas `/api/lieux`) ; `autorisation.test.ts` (0 cas MATRICE `lieux`) ; 14 `route.test.ts` existent ailleurs (pattern `cles-api/[id]/route.test.ts`) | **Zéro test de route sur la famille** : les 4 handlers (401/403, 404, 409 version, 400 zod, 409 FK, 204) ne sont régressés nulle part ; seul le schéma `lieuSchema` a un cas de refus dans `validation.test.ts:39`. **Gré modèle T2 = P2** (cf. divergences : e9ad/k9t4 avaient gradué P3). | Régression possible sur 4 codes fragiles, sans signal (notamment le verrou `version` et le 404). | 1 `route.test.ts` par route (pattern existant) : 401 sans session / 403 `mc` en POST / 404 / 409 version / 400 zod ; ajouter un cas `/api/lieux` dans `rbac-middleware.test.ts`. |
| C2 | **P3** | `validation.ts:72` (`capacite: z.number().int().positive()` **sans `.max`**) + `schema-metier.ts:67` (`integer("capacite")` = int4) ; consommateurs `nouveau/page.tsx:23` et `lieu-form.tsx:28` (`Number(capacite)` sans plafond) | **`capacite` non bornée à droite** : un entier `> 2 147 483 647` passe zod puis sort du `integer` PG → erreur **`22003`** → **500** sur POST **et** PATCH. **Confirmé e9ad L1-P3-2, k9t4 #4, do0t (« capacité hors int4 → 500 »).** | 500 non-JSON sur saisie extrême (aucune perte de données). | `.max(2_147_483_647)` (ou plafond métier réaliste) dans `lieuSchema`. |
| C3 | **INFO** | Handlers : `GET`+`POST` (collection), `PATCH`+`DELETE` (unitaire) ; **0 `PUT`**, 0 autre export ; `rbac-middleware.ts:77-90` mappe aussi `PUT`→`ecriture` | **Méthodes saines** : tout verbe hors handlers → **405 automatique** par Next ; la surface est minimale et cohérente (POST création, PATCH modification versionnée, DELETE suppression admin). | Aucun. | Rien à corriger. |
| C4 | **INFO** | `route.ts` (0 requête SQL brute) ; `proxy.ts:96-99` + `rbac-middleware.ts:32` ; `api.ts:23-24` | **Auth à 3 niveaux sur 4/4 handlers** (route + filet central `/api/lieux`→`lieux` + proxy session) ; requêtes Drizzle **100 % paramétrées** (aucune injection) ; DELETE protégé par le helper (aucune suppression « nue ») ; erreurs JSON FR sauf les 500 listés (A3, A4, B3, B4, C2). | Aucun. | Rien à corriger sur l'autorisation. |
| C5 | **INFO** | `schema-metier.ts:62-71` (pas de `responsableId`) ; `rls.ts` (tables scopées uniquement) ; `route.ts:12` (pas de filtre) | **Absence de filtre RLS cohérente, pas une omission** : `lieux` n'est pas une table scopée → lecture/écriture par `id` seul est cohérent avec la collection ; l'isolation réelle est le modèle « 1 conteneur + 1 Postgres par client » (AGENTS.md), pas un filtre `client_id` applicatif. | Aucune fuite inter-clients possible par conception. | Rien à corriger. |
| C6 | **INFO** | Étape 0 (67 locks, 9 actifs, greps) ; tableau d'antériorité ; `e9ad`/`k9t4` (2 audits sur `[id]`), `do0t`/`coord--#52` (collection) | **Aucun lock actif ne couvre `src/app/api/lieux/**`** (0 exclusion, 0 STOP) ; **3 audits antérieurs** couvrent déjà la famille (dont un doublon assumé e9ad/k9t4) ; collisions possibles sur les **libs partagées** (`validation.ts`, `ecriture-auditee.ts`, `api.ts`, `rbac-middleware.ts`). | Aucun conflit de périmètre actuel. | Séquencer tout correctif transverse (B2, C2, helper uuid) avec les locks actifs (R1/R4) ; réutiliser les constats antérieurs. |

---

## Divergences de sévérité avec les audits antérieurs (pour arbitrage COORD1)

| Constat | Ici | Avant | Écart / justification |
|---|---|---|---|
| `request.json()` non protégé (A3, B3) | **P3** | e9ad `L1-P2-1` et k9t4 `#1` = **P2** ; do0t = **P3** | Conformité au **modèle assigné** (`coord-audit-modules` M9/M37/M46 = P3 : convention d'erreur, route authentifiée, aucun contournement) ; les 2 audits lieux avaient gradué P2 — **arbitrage COORD1** |
| Zéro test de route (C1) | **P2** | e9ad `L1-P3-3` et k9t4 `#5` = **P3** | Conformité au modèle T2 (« zéro test sur la famille » = P2) — 4 codes fragiles non régressés alors que 14 `route.test.ts` existent |
| 409 FK non atteint (B2) | **P2** | e9ad/k9t4 = **P2** ; `coord--report.md:487` (lib) | Confirmé ; GO COORD1 requis (lib partagée ~23 routes) |
| `capacite` hors int4 (C2) | **P3** | e9ad/k9t4/do0t = **P3** | Confirmé |
| `id` non uuid (B4) | **P3** | e9ad/k9t4 = **P3** ; `9310-report.md:66` = **P2** (helper systémique) | Confirmé ici en P3 (bornage famille), helper unique recommandé |
| GET non paginé (A2) | **P3** | do0t = **P3** ; modèle M2 = P3 | Confirmé |

---

## Synthèse

- **0 P1 / 2 P2 / 8 P3 / 11 INFO** — total **21 constats**
  (Route 1 `GET/POST` : 0/0/3/6 · Route 2 `PATCH/DELETE` : 0/1/4/1 · transverse : 0/1/1/4).
- **0 P1** : les 4 handlers sont protégés par `verifierDroit` en tête (ou via `supprimerParId`), la MATRICE `lieux` est deny-by-default et réserve écritures/suppression à admin+gestionnaire, le préfixe `/api/lieux` est dans `PREFIXES_RBAC` et hors `CHEMINS_PUBLICS`, les écritures retournent 404 si inexistant, le verrou optimiste `version` est actif (404/409/200), la validation zod `validerCorps` couvre POST et PATCH (400 `{error}` FR), aucun champ date (règle `AAAA-MM-JJ` sans objet), aucune fuite ni injection.
- **2 P2** :
  - **B2** — le **409 FK** attendu sur `DELETE /api/lieux/{id}` (lieu référencé par `evenements.lieuId`) est **probablement non atteint** : `catch` FK sans SAVEPOINT dans la transaction → **500** ; racine dans `ecriture-auditee.ts` partagé (~23 routes) → **GO COORD1 + test d'exécution requis** ;
  - **C1** — **0 test de route** sur les 4 handlers (seul `lieuSchema` a un cas dans `validation.test.ts:39`) alors que 14 `route.test.ts` servent de pattern ailleurs.
- **8 P3** regroupés en 4 chantiers : protection du corps JSON (A3, B3), gestion des erreurs/500 (A4 + `capacite` C2 + `id` uuid B4), exposition/projection (A2 pagination, B5 `actuel`, B6 GET unitaire).
- **Chiffres Étape 0** : **2 fichiers / 2 routes / 4 handlers / 66 lignes / 0 test colocalisé** ; **67 locks** lus (45 trackés + 22 `??`), **9 actifs / 58 libérés**, **locks lieux tous libérés** (`e9ad-lieux-id-route` libéré 16:26, `k9t4-lieux-id` LIBÉRÉ, `m3d7-public-lieux-route` libéré) → **0 route exclue, STOP non déclenché** ; **3 audits antérieurs** sur la famille (e9ad 0/2/5, k9t4 0/2/5, do0t 0/0/4/9 + synthèses `coord--#52`, `constats-securite-routes-10/22`).
