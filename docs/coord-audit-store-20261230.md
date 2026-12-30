# Audit P1 lecture seule — Famille `src/app/api/store/**` (2026-12-30)

- **Périmètre assigné** : l'arbre complet `src/app/api/store/**` (17 fichiers `route.ts`).
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question posée à l'utilisateur. **Seul fichier créé : `docs/coord-audit-store-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current` ; HEAD `adb8809` ; `git status --porcelain` = 43 entrées appartenant à d'autres agents, intouchées).

---

## Étape 0 — Arbre exact des routes et contrôle des locks

### Arbre (glob `src/app/api/store/**/*` → 24 fichiers, 17 routes + 7 tests)

```
src/app/api/store/
├── route.ts                                      GET                          (A)
├── guideline/route.ts                            GET                          (B)
├── modules/route.ts                              GET + POST                   (C)
├── modules/mes-abonnements/route.ts              GET                          (D)
├── modules/[slug]/route.ts                       GET                          (E)
├── modules/[slug]/signalements/route.ts          POST                         (F)
├── modules/[slug]/signalements/[signalementId]/  PATCH                        (G)
├── modules/[slug]/revue/route.ts                 PATCH                        (H)
├── modules/[slug]/commandes/route.ts             GET + POST                   (I)
├── modules/[slug]/activer/route.ts               POST                         (J)
├── modules/[slug]/executer/route.ts              POST                         (K)
├── panier/commander/route.ts                     POST                         (L)
├── commandes/route.ts                            GET + POST                   (M)
├── commandes/[id]/route.ts                       GET + PATCH + DELETE         (N)
├── commandes/[id]/lignes/route.ts                GET                          (O)
├── commandes/[id]/paiement/route.ts              POST                         (P)
└── commandes/[id]/rembourser/route.ts            POST                         (Q)
(+ 7 fichiers route.test.ts : commandes, commandes/[id], commandes/[id]/lignes,
   modules/[slug], modules/[slug]/revue, modules/[slug]/activer,
   modules/[slug]/signalements/[signalementId])
```

**17 routes / 17 fichiers, 0 exclu (voir ci-dessous).**

### Contrôle des locks — résultat : **AUCUN lock actif, 0 route exclue**

Trois fichiers `docs/lock-*.md` mentionnent la famille store ; **tous en statut libéré** :

| Lock | Périmètre EXACT (texte du lock) | Statut réel |
|---|---|---|
| `docs/lock-audit-store-modules-commandes.md` | **Une seule route** : `src/app/api/store/modules/[slug]/commandes/route.ts` (GET + POST) — owner `coord-20261229-233403-do0t` | **libéré** — « libéré le 2026-12-30 15:37 — audit P1 livré » (L7) |
| `docs/lock-t010-audit-store-panier-commander.md` | `src/app/api/store/panier/commander/route.ts` uniquement (T-010) | **libéré** — 2026-12-30T13:05:22Z (L7-8) |
| `docs/lock-audit-store-activer-executer-postfix.md` | `modules/[slug]/activer/route.ts` + `modules/[slug]/executer/route.ts` (post-fix) | **libéré** — « libéré le 16:02 — audit P1 livré » (L9) |

Écarts à signaler à COORD1 par rapport à l'hypothèse de l'assignation :
1. **Le lock `do0t` n'est pas actif** (statut `libéré`, audit livré le 30/12 15:37) ;
2. **son périmètre exact est `store/modules/[slug]/commandes` UNIQUEMENT** — il ne couvre ni `store/modules/[slug]/revue` ni `store/commandes` (ces deux-là ne sont citées dans ce lock qu'en « contexte de référence », L8) ;
3. recherche complémentaire : grep `revue|store/commandes|statut.*actif` sur tous les `docs/lock-*.md` → **aucun lock, même libéré, ne verrouille `revue` ni `store/commandes`** ; les locks `lock-audit-v0hf-store-route` et `lock-audit-store-commandes-route` cités dans d'anciens rapports **n'existent plus** (nettoyage T-026).

**Résultat : 0 route exclue, aucun conflit, périmètre intégralement auditable (17/17).**

---

## Méthode

- **Fichiers lus (intégralité des 17 routes)** + en contexte : `src/proxy.ts` (L8-63, L70-106), `src/lib/rbac-middleware.ts` (`PREFIXES_RBAC` L17-46), `src/lib/autorisation.ts` (`MATRICE` L85-89/182-206, `verifierDroit` L286-302, `obtenirSession` L281-284), `src/lib/auth.ts` (Session L29-31) + `src/app/api/auth/login/route.ts` (L75 : `userId = utilisateurs.id`), `src/lib/validation.ts` (schémas store L451-581, `validerCorps` L739-751), `src/lib/ecriture-auditee.ts`, `src/lib/api.ts` (`supprimerParId` L17-41), `src/db/schema.ts` (L58-65, L179-192, L271-292, L304-419, L444-449), `src/lib/modules-sandbox.ts` (L68-69), `src/app/api/modules/[id]/revue/route.ts` (voie jumelle), `src/app/store/panier/page.tsx`, `src/app/store/charte/page.tsx` + `src/lib/texte-riche.ts`, les 7 `route.test.ts` du périmètre.
- **Grille** : 1) auth/RBAC (+ zones publiques), 2) validation corps (zod/`validerCorps`, dates `AAAA-MM-JJ`), 3) paiement/commande (idempotence, montant serveur, double soumission, stock/réservation), 4) exposition (fuite d'info, méthodes HTTP, erreurs JSON `{ error }`).
- **Légende** : **P1** = exploitable sans condition rare (isolation/accès) · **P2** = faille réelle sous conditions précises · **P3** = robustesse/convention·sécurité défensive · **INFO** = documentation/comportement assumé.
- **Déduplication** : la famille a déjà fait l'objet de nombreux audits (cf. § Bilan) ; les constats déjà publiés sont **recomptés ici** (le présent rapport doit être auto-suffisant) avec renvoi vers le rapport d'origine.

### Constats transverses à lire avant les routes

Deux constats structurels conditionnent **toutes** les routes :

- **T1 (P2)** — `src/proxy.ts:47` : `"/api/store"` est entier dans `CHEMINS_PUBLICS` → le proxy sort à la L73-75 **avant** la vérification de session (L81-91) et **avant** le filet RBAC centralisé (L96-99). Conséquence : sur les 17 routes, **seul** le `verifierDroit` appelé en tête protège — et **5 handlers n'en appellent aucun** (B, C-GET, C-POST, D, F ⇒ entièrement anonymes, ce qui est voulu pour le catalogue mais pas pour D). Déjà signalé : `coord-coord-20261230-015111-2qh2` / `...-14651-r3x9`.
- **T2 (P2)** — `src/lib/rbac-middleware.ts:17-46` : `PREFIXES_RBAC` ne contient **aucun préfixe `/api/store`** (`{ prefix: "/api/modules" }` L34 ne matche pas `/api/store/...` via `correspond()` L73) → pas de redondance « route + middleware » sur toute la famille, contrairement au design annoncé (L4-8). Déjà signalé : `coord-coord-20261230-014900-w4n7` (T021-P2-1).
- **T3 (P3)** — grep `limiteur|limiter\(|rate` dans `src/app/api/store/**` → **0 occurrence** : aucun des 4 endpoints d'écriture publics (C, F, L + D en lecture) n'est protégé par `limiteur` (pattern pourtant maîtrisé : `auth/login/route.ts:10`).
- **T4 (INFO)** — dates `AAAA-MM-JJ` : **sans objet** sur ce périmètre — aucune route ne prend ni ne renvoie de champ date texte (colonnes `timestamp`/`defaultNow()` uniquement, `schema.ts` L314-316, L381-382, L415-416) ; aucun `dateSchema` utilisé.
- **T5 (INFO)** — couverture tests : **7 fichiers `route.test.ts` sur 17 routes (41 %), 45 tests**. Sans aucun test : A, B, C, D, F, I, K, L, P, Q. Les tests existants mockent `verifierDroit`/`obtenirSession`/`db` (ex. `lignes/route.test.ts:18-26`) : ils ne peuvent pas détecter les incohérences d'espace d'identifiants (constat O1).
- **T6 (INFO)** — points solides transverses : les 3 routes S2S du périmètre (`executer`, `activer`) appliquent le modèle correct — `REGISTRE_SECRET` **fail-closed** si absent (`executer:26-31`, `activer:16-21`) + `X-CLIENT-ID` lié au déploiement + double contrôle anti-IDOR ; la sandbox WASM est bornée (1 MiB, 2 s, sans réseau — `modules-sandbox.ts:68-69`) ; le rendu public de la charte échappe le HTML (`texte-riche.ts:7-17`, `store/charte/page.tsx:21`).

---

## Route A — `GET /api/store`

`src/app/api/store/route.ts` (29 lignes).

- **Solide** : `verifierDroit(request, "modules", "lecture")` en tête (L12-13) ; MATRICE `modules` = **administrateur seul** (`autorisation.ts:182-184`) ; projection minimale 6 champs (L16-23) ; filtre `statut = "approuve"` (L25) ; erreurs JSON.

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A1 | INFO | `route.ts:15-26` vs `modules/route.ts:10-21` | **Doublon exact** de `GET /api/store/modules` (même `select`, même filtre `approuve`, même `orderBy(valideLe)`), troisième copie avec `store/page.tsx:10-20` ; grep de consommateurs → **0** (`/api/store` nu : aucune occurrence hors `proxy.ts:47`) — code mort. Déjà audité (`coord-20261230-015111-2qh2` / T-011 v0hf). | Supprimer la route ou la déléguer à une fonction de catalogue unique. |
| A2 | INFO | `route.ts:10` (« Pas de pagination pour l'instant ») | Liste non bornée — sans objet ici (catalogue ~dizaines de lignes) mais écart au cahier des charges T-011 (pagination). | Pagination si le catalogue grandit. |
| A3 | INFO | glob `route.test.ts` | Aucun test sur cette route. | — |

**Route A : 0 P1 / 0 P2 / 0 P3 / 3 INFO.**

---

## Route B — `GET /api/store/guideline`

`src/app/api/store/guideline/route.ts` (20 lignes) · consommateur : `store/proposer/page.tsx:31`.

- **Solide** : publique **voulue** (commentaire L6-7, cohérent `CHEMINS_PUBLICS`) ; 4 colonnes seulement (`schema.ts:444-449`) — aucune donnée interne ; 404 JSON propre (L16) ; le consommateur échappe le contenu au rendu (`texte-riche.ts`).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B1 | INFO | `route.ts:8` | Endpoint 100 % public sans session (par conception) : lecture seule, coût DB négligeable, aucun champ sensible (`id, version, contenu, misAJourLe`). | — |
| B2 | INFO | `route.ts:9-13` | `select()` complet sans projection — ici 4 colonnes seulement, pas d'information à masquer. | — |
| B3 | INFO | glob | Aucun test de route (la logique tient en 12 lignes). | — |

**Route B : 0 P1 / 0 P2 / 0 P3 / 3 INFO.**

---

## Route C — `GET + POST /api/store/modules` (catalogue public + soumission anonyme)

`src/app/api/store/modules/route.ts` (97 lignes) · consommateurs : `store/proposer/page.tsx:45` (POST), catalogue.

- **Solide** : GET publique = filtre `statut = "approuve"` strict (L20), projection 6 champs (L11-18) ; POST : zod strict (`soumissionModuleSchema`, `validation.ts:451-484` — slug regex, longueurs bornées, `capacitesDemandees` sur **liste fermée** `CAPACITES_DISPONIBLES`), contrôle de la charte **courante** (L37-48), statut imposé `"soumis"` — jamais publication directe (L81), unicité du slug testée (L50-57), 409 JSON.

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| C1 | **P2** | `route.ts:30-96` | **Endpoint d'écriture public sans aucun rate-limit ni anti-abus** (grep `limiteur` → 0 dans tout le périmètre, T3) : tout anonyme peut insérer `auteursModules` + `modules` + `modulesVersions` (3 inserts, L64-94) sans coût — spam de soumissions, inondation de la file de modération, croissance illimitée de la DB, aucun captcha/IP/quotas. | Brancher `limiteur` (clé par IP) + éventuellement CAPTCHA ; au minimum un quota quotidien par IP/e-mail. |
| C2 | P3 | `route.ts:50-57` puis `:72-85` | **Course slug (TOCTOU)** : vérification `select` puis `insert` hors transaction, alors que `modules.slug` est `unique` (`schema.ts:308`) → deux POST concurrents identiques = erreur Postgres non attrapée → **500 non-JSON** (le 409 prévu L56 n'est pas garanti). | Attraper la violation d'unicité → 409 `{error}` (helper `estViolationUnicite*` déjà exporté par `lib/api.ts:6-9`). |
| C3 | P3 | `route.ts:72-94` | **Deux inserts non transactionnels** : si `modulesVersions` échoue (L87), le module reste orphelin sans version — incohérent avec la promesse d'atomicité affichée ailleurs dans la famille. | Envelopper dans `db.transaction`. |
| C4 | P3 | `route.ts:31` | `await request.json()` **non gardé** → corps malformé = `SyntaxError` non intercepté → 500 HTML (pas de `{ error }`). Même motif dans 7 autres routes du périmètre (cf. L5, M4, N1, P3, F2, G3, H6). | try/catch JSON (pattern déjà appliqué dans `activer:42-47`, `executer:52-63`, `modules/[slug]/commandes:106-111`). |
| C5 | P3 | `route.ts:72-94` | **Aucune journalisation d'audit** à la soumission (pas de `creerAvecAudit`) alors que l'UAT attend une entrée `audit_log` pour soumission/revue (`coord-20261230-004816-k7f2`, scénario 9). | `creerAvecAudit(request, modules, "modules", …)`. |
| C6 | INFO | `route.ts:96` | `.returning()` complet → 201 renvoie **toutes** les colonnes (`auteurId`, `statut`, `versionGuidelineAcceptee`…) à un appelant anonyme — ce sont ses propres données, pas une fuite. | Projection minimale si souci de surface. |
| C7 | INFO | `route.ts:80` + `validation.ts:463` | **Prix libre à la soumission** : `prixMensuelCentimes` est accepté dès le dépôt (`statut: "soumis"`) → alimente directement le P1 de la route L (panier sans filtre `statut`). | Voir L1 : filtrer `statut = "approuve"` côté panier suffit à clore la chaîne. |

**Route C : 0 P1 / 1 P2 / 4 P3 / 2 INFO.**

---

## Route D — `GET /api/store/modules/mes-abonnements`

`src/app/api/store/modules/mes-abonnements/route.ts` (36 lignes) · consommateur : `src/lib/modules-client.ts:69` (conteneur client → registre, D13).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| D1 | **P1** | `route.ts:11-35` | **Aucune authentification d'aucune sorte** : ni `verifierDroit`, ni `REGISTRE_SECRET`, ni signature — alors que `/api/store` est public au proxy (`proxy.ts:47`) et que `clientId` est un simple paramètre de query (L12). Tout appelant qui connaît (ou devine) l'UUID d'un client lit la **liste exacte des modules souscrits et actifs** de ce client (L18-33) et dispose d'un **oracle d'existence** (400 sans `clientId` vs 200/[] avec). Asymétrie frontale avec les routes sœurs `activer`/`executer` qui exigent `REGISTRE_SECRET` (`activer:16-26`). Impact : mouvement latéral inter-clients (cartographie des abonnements payants d'un tiers), UUID exposeable via les réponses console (`commandes` GET renvoie `clientId`). **Déjà classé P1** : `coord-coord-20261230-020354-r9en` (P1-1), `...-233403-do0t`, `...-010210-cvc4` (F11), `constats-securite-routes-3-2026-12-28.md` — **correctif déjà arbitré en chantier atomique, toujours non appliqué**. | Exiger `x-registre-secret` (timing-safe) + `X-CLIENT-ID` lié au corps, exactement comme `activer`/`executer` ; chantier atomique route + `modules-client.ts` + compose + provisioning (déjà décrit dans le rapport do0t). |
| D2 | INFO | glob | Aucun test de route sur un endpoint S2S critique. | Ajouter les tests 503/401/403/200 (modèle `activer/route.test.ts`). |

**Route D : 1 P1 / 0 P2 / 0 P3 / 1 INFO.**

---

## Route E — `GET /api/store/modules/[slug]`

`src/app/api/store/modules/[slug]/route.ts` (29 lignes).

- **Solide** : `verifierDroit(request, "modules", "lecture")` en tête (L11-14) → **administrateur seul** (MATRICE L182-184) ; 404 JSON (L25) ; 4 tests (401/403/200/404).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| E1 | INFO | `route.ts:18-22` | `select()` **sans projection** : renvoie la ligne complète (`auteurId`, `versionGuidelineAcceptee`, `soumisLe`, `valideLe`…) — exposition restreinte aux administrateurs, donc acceptable, mais surface plus large que nécessaire. | Projection minimale (les 6 champs catalogue + champs de modération utiles). |
| E2 | INFO | `route.ts:18-22` | Aucun filtre `statut` : un module `soumis`/`rejete`/`suspendu` est lisible — **cohérent** avec l'usage modérateur (l'UI admin a besoin de voir les non-approuvés). | — |
| E3 | INFO | `route.test.ts:112` | Le test intitulé « module est approuve » n'impose en réalité aucune condition de statut dans la route : le libellé décrit les données mockées, pas un invariant. | Renommer le test ou ajouter le filtrage si E1 est corrigé. |

**Route E : 0 P1 / 0 P2 / 0 P3 / 3 INFO.**

---

## Route F — `POST /api/store/modules/[slug]/signalements` (signalement anonyme)

`src/app/api/store/modules/[slug]/signalements/route.ts` (41 lignes) · consommateur : `store/[slug]/signaler/page.tsx:23`.

- **Solide** : publique voulue (commentaire L7-8) ; zod `signalementModuleSchema` (`validation.ts:527-537` — motif 1-200 car., description ≤ 2000, e-mail optionnel formaté) ; FK `moduleId` not-null (`schema.ts:355-357`) ; statut par défaut `"ouvert"` (L361) ; erreurs JSON 404/400.

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| F1 | **P2** | `route.ts:9-41` | **Écriture publique sans rate-limit** (T3) : insert direct L30-38, pas de captcha, pas de plafond par IP ni par module → spam de signalements (inondation de la file de modération, croissance DB, e-mails de signalement injectables en masse), et `emailSignalant` utilisable comme canal de harcèlement (remplissage de la table affichée aux gestionnaires). | `limiteur` par IP (10/min) + plafond quotidien par module. |
| F2 | P3 | `route.ts:24` | `await request.json()` non gardé → 500 non-JSON sur corps malformé (motif transverse, cf. C4). | try/catch JSON. |
| F3 | P3 | `route.ts:15-27` | **Lookup du module AVANT la validation du corps** : tout appel, même invalide, déclenche une requête DB ; le 404 (L21) précède le 400 → l'appelant non authentifié dispose d'un **oracle d'existence de slug** (404 vs 400) et peut scanner le catalogue. | Valider le corps d'abord, puis résoudre le slug (ordre inversé). |
| F4 | INFO | `route.ts:40` | 201 = ligne complète (`.returning()`, inclut `id`, `traitePar`) — donnée non sensible renvoyée à son auteur. | — |

**Route F : 0 P1 / 1 P2 / 2 P3 / 2 INFO.**

---

## Route G — `PATCH /api/store/modules/[slug]/signalements/[signalementId]`

`src/app/api/store/modules/[slug]/signalements/[signalementId]/route.ts` (53 lignes).

- **Solide** : `verifierDroit(request, "modulesSignalements", "ecriture")` **première instruction** (L14-15) → admin/gestionnaire (`autorisation.ts:187-192`) ; zod `traitementSignalementSchema` = enum fermé `["en_cours","resolu","rejete"]` (`validation.ts:539-541`, aligné sur l'enum SQL `schema.ts:280-285`) ; 404 JSON (L33-35) ; `traitePar`/`traiteLe` renseignés (L46-47) ; 6 tests.

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| G1 | P3 | `route.ts:17` | `signalementId` **non validé UUID** : `eq(modulesSignalements.id, "abc")` → erreur Postgres `invalid input syntax for type uuid` non interceptée → **500 non-JSON** ; le 404 prévu (L33-35) n'est jamais atteint pour un format invalide. | `z.string().uuid()` sur le paramètre (comme `commandes/[id]` le fait implicitement via les tests, ou `commandeModuleManuelleSchema`). |
| G2 | P3 | `route.ts:12,17` | Le paramètre `slug` est **ignoré** : un signalement rattaché à n'importe quel module est traitable via n'importe quel slug dans l'URL — incohérence de contrat (sans impact de sécurité, périmètre admin). | Vérifier la liaison `signalement.moduleId = module(slug)` ou retirer le segment. |
| G3 | P3 | `route.ts:21` | `await request.json()` non gardé → 500 non-JSON (transverse C4). | try/catch JSON. |
| G4 | P3 | `route.ts:42-50` | **Aucune journalisation d'audit** sur le traitement d'un signalement (`db.update` direct, pas de `modifierAvecAudit` ni `consignerAudit`) — `traitePar/traiteLe` renseignent l'auteur mais pas l'historique avant/après, alors que la famille `commandes` utilise `creerAvecAudit`. | `db.transaction` + `consignerAudit`. |
| G5 | INFO | `route.ts:37-40` | `obtenirSession` + contrôle 401 **redondant** : `verifierDroit` (L14) a déjà exigé la session — code défensif mort (et cohérent avec le test L171 qui le couvre). | — |

**Route G : 0 P1 / 0 P2 / 4 P3 / 1 INFO.**

---

## Route H — `PATCH /api/store/modules/[slug]/revue` (modération)

`src/app/api/store/modules/[slug]/revue/route.ts` (50 lignes) · voie jumelle **plus complète** : `src/app/api/modules/[id]/revue/route.ts` (74 l.).

- **Solide** : `verifierDroit(request, "modules", "ecriture")` en tête (L16-19) → **administrateur seul** ; zod `revueModuleSchema` enum `["approuve","rejete"]` (`validation.ts:486-497`) ; 404 double garde (L35-37, L45-47) ; 6 tests.

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| H1 | **P2** | `route.ts:39-43` vs `validation.ts:486-497` | **Champs validés puis silencieusement ignorés** : `revueModuleSchema` accepte `commentaireRevue` et `capacitesApprouvees`, mais la route ne fait que `.set({ statut })` (L41). Conséquence fonctionnelle : contrairement à la voie jumelle (`/api/modules/[id]/revue:49-58` qui met à jour `modulesVersions` : `commentaireRevue`, `capacitesApprouvees` filtrées par `capacitesDemandees`, `revuPar`, `revuLe`), **la version reste `en_revue` et les capacités approuvées restent `[]`** → un module « approuvé » par cette voie est refusé à l'exécution (`executer:122-127` « Aucun binaire WASM approuvé ») et tourne sans aucune capacité. L'administrateur croit valider des capacités qui ne sont jamais persistées. | Aligner sur la voie jumelle (deux mises à jour transactionnelles) **ou supprimer cette route au profit de `/api/modules/[id]/revue`** (voir H2). |
| H2 | **P2** | `route.ts` entier vs `/api/modules/[id]/revue` | **Doublon divergent sans consommateur** : même schéma, même droit (`modules:ecriture`), mais la voie store est **plus faible** (ni `modulesVersions`, ni `valideLe`, ni audit) — grep de consommateurs UI sur `/api/store/modules/*/revue` → **0 occurrence** (l'admin utilise la voie `/api/modules/[id]/revue`). Deux voies de modération concurrentes = risque qu'un futur appelant (API externe, refactor UI) utilise la voie faible et produise des modules incohérents. | Supprimer la voie store ou la déléguer à une fonction partagée unique de revue. |
| H3 | P3 | `route.ts:41` vs `schema.ts:316` | **`valideLe` jamais renseigné** (la voie jumelle le fait : `modules/[id]/revue:64`) → les approbations de cette route ont `valideLe = NULL` ; les catalogues trient `desc(modules.valideLe)` (`store/page.tsx:20`, `store/route.ts:26`, `store/modules/route.ts:21`) et Postgres classe `NULLS FIRST` en DESC → incohérence de tri entre les deux voies de revue. | `valideLe: statut === "approuve" ? maintenant : null`. |
| H4 | P3 | `route.ts:39-43` | **Aucun audit** sur un acte de modération (update direct, pas de `modifierAvecAudit`/`consignerAudit`) — la voie jumelle non plus d'ailleurs : l'UAT attend une trace (`k7f2` scénario 9). | `db.transaction` + `consignerAudit` (avant/après). |
| H5 | P3 | `route.ts:29-43` | **Pas de précondition** : ni contrôle du statut de départ (un `suspendu`/`approuve` peut basculer librement), ni contrôle d'existence d'une version `en_revue` (la voie jumelle refuse explicitement : `modules/[id]/revue:34-39`) → approbation d'un module dont aucune version n'a été soumise. | Reprendre les gardes de la voie jumelle. |
| H6 | P3 | `route.ts:23` | `await request.json()` non gardé → 500 non-JSON (transverse C4). | try/catch JSON. |
| H7 | INFO | `route.ts:49` | `.returning()` complet → la réponse expose toutes les colonnes `modules` — administrateur seul, non sensible. | — |

**Route H : 0 P1 / 2 P2 / 4 P3 / 1 INFO.**

---

## Route I — `GET + POST /api/store/modules/[slug]/commandes` (console)

`src/app/api/store/modules/[slug]/commandes/route.ts` (196 lignes) · **périmètre exact du lock `do0t` (libéré)** — déjà audité, rapport `coord-coord-20261229-235429-jRke/y9ra` (lock `audit-store-modules-commandes` libéré le 30/12 15:37).

- **Solide** : **double** `verifierDroit` sur les deux handlers (`commandes` + `lignesCommandeModules`, L25-32 et L95-102 ; MATRICE L85-89, L202-206) ; POST : contrôle **statut `approuve` + tarif non nul** (L142-147 — la règle que le panier ne fait pas, cf. L1), client existant (L149-156), **déduplication d'abonnement actif** (L158-174), montant **repris du prix serveur** (L185), `creerAvecAudit` (L179-187), UUID validé en zod (L115-118) ; GET : `clientId` optionnel validé UUID (L36-47).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| I1 | **P2** | `route.ts:158-174` puis `:179-193` | **TOCTOU sur la déduplication** : la garde `abonnementsModules.actif` est lue *hors* de toute transaction couvrant la création (`creerAvecAudit` ouvre sa propre transaction, `ecriture-auditee.ts:40-52`, sans re-vérifier) → deux POST successifs (double-clic, retry réseau) ou concurrents pour le même `(clientId, moduleId)` passent tous les deux et créent **deux commandes `en_attente`**. Déjà classé **P1** par `y9ra` (`coord-coord-20261230-004853`, P1-1) ; requalifié ici **P2** : cette voie ne crée ni session Stripe ni abonnement (l'abonnement naît du webhook, `stripe/webhook:58-76`, avec `onConflictDoUpdate` sur `(clientId,moduleId)` qui déduplicote la ligne) — impact = doublons de commandes et risque de double encaissement si une session Stripe y est ensuite associée. | Envelopper garde + inserts dans une transaction unique, ou contrainte `UNIQUE(clientId, moduleId, statut='en_attente')` partiellement indexée. |
| I2 | P3 | `route.ts:112-118` | **Zod dupliquée en dur** au lieu de `commandeModuleManuelleSchema` (`validation.ts:563-565`) — le commentaire L112-114 avoue éviter l'export « dont la disponibilité varie selon l'état du fichier » : deux sources de vérité pour le même contrat (déjà noté `az2a`). | Corriger l'export puis réutiliser le schéma partagé. |
| I3 | P3 | `route.ts:189-193` | Insert de la ligne **hors transaction** alors que le commentaire promet « ensemble ou pas du tout » (L176-178) : si l'insert échoue, commande orpheline sans ligne (déjà noté `y9ra` P2-1). | Transaction unique commande + ligne. |
| I4 | INFO | `route.ts:58-61` | GET **sans filtre `clientId`** → toutes les commandes de tous les clients pour ce module — usage console assumé (admin/gestionnaire/pilotage ont lecture globale, MATRICE L85-89). | — |
| I5 | INFO | glob | **0 test** sur cette route d'écriture financière (les 7 fichiers de tests ne la couvrent pas). | Tests 401/403/400/404/409/201 (modèle `commandes/route.test.ts`). |

**Route I : 0 P1 / 1 P2 / 2 P3 / 2 INFO.**

---

## Route J — `POST /api/store/modules/[slug]/activer` (S2S, module gratuit)

`src/app/api/store/modules/[slug]/activer/route.ts` (137 lignes) · **périmètre du lock `activer-executer-postfix` (libéré — audit post-fix livré)**.

- **Solide** (post-fix) : `REGISTRE_SECRET` **fail-closed** si absent → 503 (L16-21), comparaison en tête (L23-26) ; `X-CLIENT-ID` obligatoire (L34-40) **et** lié au déploiement résolu par sous-domaine (L85-90) ; défense en profondeur sur le `clientId` du corps brut (L98-107) ; zod `activationModuleGratuitSchema` (`validation.ts:567-572`) ; JSON gardé (L42-47) ; **upsert atomique** `onConflictDoUpdate` (L123-134) ; montant figé à 0 côté serveur (L128) ; refus des modules payants (L62-67) ; 12 tests (meilleure couverture du périmètre).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| J1 | P3 | `route.ts:24` | Comparaison du secret **non constant-time** (`secret !== process.env.REGISTRE_SECRET`) — timing attack théorique sur un secret long ; la norme du dépôt pour les clés partagées est `timingSafeEqual` (comparateur cité dans `brevo/reserver-envoi`). | `crypto.timingSafeEqual` sur les haches des deux chaînes. |
| J2 | P3 | `route.ts:54-67` | **Aucun contrôle `statut = "approuve"`** : seul `prixMensuelCentimes === null` est testé (L62) → un module gratuit `soumis`/`rejete`/`suspendu` peut être activé (création d'une ligne `abonnements_modules` active). **Impact borné** : `executer` exige `statut = "approuve"` (`executer:83`) et `mes-abonnements` filtre aussi (L31) — d'où P3 et non P2 (contrairement à la voie payante L1, où l'encaissement a lieu). | Ajouter `eq(modules.statut, "approuve")` à la requête (alignement avec `modules/[slug]/commandes:142`). |

**Route J : 0 P1 / 0 P2 / 2 P3 / 0 INFO.**

---

## Route K — `POST /api/store/modules/[slug]/executer` (S2S, exécution WASM)

`src/app/api/store/modules/[slug]/executer/route.ts` (189 lignes) · **périmètre du lock `activer-executer-postfix` (libéré)** · consommateur : `modules-client.ts:109`.

- **Solide** : `REGISTRE_SECRET` fail-closed (L26-35) ; `X-CLIENT-ID` + contrôle corps ↔ en-tête (L41-47, L68-70) + contrôle déploiement ↔ appelant (L160-162) ; **statut `approuve` exigé** (L83-88) ; **abonnement actif exigé** (L90-106) ; version `approuve` **et** `wasmChemin` non nul exigés (L108-134) ; chemin du binaire contraint à l'upload (`modules/[id]/wasm/route.ts:71` = `path.join(DOSSIER_WASM, nomFichier)`) ; sandbox bornée 1 MiB / 2 s / sans réseau (`modules-sandbox.ts:68-69`) ; zod `executionModuleClientSchema`.

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| K1 | **P2** | `route.ts:165` (+ `schema.ts:343`) | **`wasmHacheSha256` jamais revérifié à l'exécution** : grep `wasmHacheSha256` → 2 occurrences seulement (définition du schéma + écriture à l'upload, `modules/[id]/wasm:71`) ; `readFile(version.wasmChemin)` (L165) n'effectue **aucune comparaison de hache** → un remplacement silencieux du fichier après approbation (volume `wasm_modules_data`, accès hôte/ops) est indétectable alors que la colonne existe précisément pour ça (commentaire `schema.ts:342`). Déjà signalé par `y9ra`. | Calculer SHA-256 du buffer lu et comparer à `wasmHacheSha256` → 409/500 sinon. |
| K2 | P3 | `route.ts:33` | Secret comparé non constant-time (même constat J1). | `timingSafeEqual`. |
| K3 | P3 | `route.ts:166-171` | `catch` global sans log : toute erreur (DB, `readFile` ENOENT, erreur JS) est avalée en 500 générique « Erreur lors de l'exécution du module » — diagnostic support impossible (distinction « fichier manquant » / « DB down » / « bug »). | `console.error` avant la réponse (le status 500 reste identique). |
| K4 | P3 | `route.ts:22-188` | **Aucun rate-limit** sur l'exécution de WASM : un conteneur légitime (secret détenu) peut enchaîner les appels ; la sandbox borne chaque appel (2 s) mais pas le débit global → saturation CPU du registre. | `limiteur` clé = clientId. |
| K5 | INFO | `validation.ts:577-581` | `entree: z.unknown()` non bornée en taille : un corps JSON géant est parsé avant la sandbox (mémoire du worker Node) — la sandbox ne protège que l'exécution. | `z.unknown()` + limite de taille de corps. |

**Route K : 0 P1 / 1 P2 / 3 P3 / 1 INFO.**

---

## Route L — `POST /api/store/panier/commander` (paiement Stripe, public)

`src/app/api/store/panier/commander/route.ts` (116 lignes) · consommateur : `store/panier/page.tsx:31` · **T-010 déjà audité** (`coord-coord-20261230-135708-9swh` : 2 P1/3 P2/6 P3 ; aussi `77u4`, `k3m9`, `l79q`).

- **Solide** : **montant strictement serveur** — total recalculé depuis la DB (L52-55), prix unitaire figé à la ligne (L73), aucun montant accepté du client ; transaction commande + lignes (L60-78) ; `stripeConfigure()` fail-closed 503 (L16-18) ; zod `commandeModuleSchema` (L20-23, `validation.ts:543-549`) ; 409 « panier indisponible » (L45-50) ; échec Stripe → commande marquée `echouee` (L103-106) ; protection UI anti-double-clic (`panier/page.tsx:74` `disabled={enCours}`) ; publicité assumée et documentée (commentaire L12-14).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| L1 | **P1** | `route.ts:44-50` | **Bypass du filtre d'approbation** : `modulesApprouves` ne teste que `prixMensuelCentimes !== null`, **jamais `statut = "approuve"`** — alors que le catalogue public applique bien `eq(statut,"approuve")` (`store/modules/route.ts:20`). Or un module déposé **porte un prix dès la soumission** (`store/modules/route.ts:80`, `validation.ts:463`) avec statut `"soumis"` : chaîne exploitée par un anonyme → (1) POST `/api/store/modules` en récupérant l'`id` renvoyé en 201 (C6), (2) ajout au panier, (3) POST ici → **session Stripe `subscription` créée pour un module non revu**, puis abonnement créé au webhook sans revérification de statut. Déjà classé **P1** par `77u4` (P1) et confirmé par le contre-audit `k3m9` (« seul `prixMensuelCentimes !== null` est testé, jamais `modules.statut` »). | `lignes.filter((l) => l.prixMensuelCentimes !== null)` → remplacer par un `where` SQL `AND statut = 'approuve'` + comparer les tailles (déjà le mécanisme L45). |
| L2 | **P2** | `route.ts:60-78` | **Public sans rate-limit ni idempotence** (T3) : chaque POST insère une `commandes_modules` + ses lignes avant même l'appel Stripe — spam/anonyme = croissance DB et sessions Stripe fantômes ; **double soumission** (retry réseau, 2 onglets — la protection est uniquement le bouton `disabled`) = 2 commandes + 2 sessions Stripe pour le même panier. | `limiteur` par IP + clé d'idempotence (hash du panier + sous-domaine, réutiliser la commande `en_attente` existante avec `stripeSessionId` null). |
| L3 | **P2** | `route.ts` (imports L2-5) | **Pas de contrôle d'abonnement déjà actif** : contrairement à `modules/[slug]/commandes:158-174`, cette voie n'importe même pas `abonnementsModules` → un client déjà abonné à un module peut le remettre au panier → **double abonnement Stripe pour le même (client, module)** (l'unique SQL `abonnements_modules` `schema.ts:418` fera échouer l'insert du webhook, mais l'abonnement Stripe récurent, lui, continuera d'être facturé). | Rejeter (409) les `moduleIds` déjà en abonnement actif pour le `clientId` résolu. |
| L4 | P3 | `route.ts:80,96-97` | **`success_url`/`cancel_url` construits depuis l'en-tête `Host` client** (`https://${request.headers.get("host")}`) sans allowlist d'origine (grep `APP_URL|ALLOWED_HOST|allowlist` → 0 dans `src/`) : un `Host` forgé déplace la redirection post-paiement vers un domaine attaquant (phishing après entrée de coordonnées bancaires). Déjà classé P1 par `l79q` sur une route voisine ; ici l'URL n'est renvoyée qu'à l'appelant qui contrôle déjà son propre flux → **P2/P3** selon l'angle, retenu P3 (l'attaquant doit être à la fois l'acheteur et l'ayant-droit du Host). | Construire l'origine depuis une env `STORE_URL`/`APP_URL` validée à l'amorçage. |
| L5 | P3 | `route.ts:20` | `await request.json()` non gardé → 500 non-JSON sur corps malformé (transverse C4). | try/catch JSON. |
| L6 | P3 | `route.ts:99-108` | `throw erreur` en cas d'échec Stripe → Next renvoie un **500 non-JSON** (page d'erreur opaque) alors que toute la famille répond `{ error }` ; seul avantage : la commande est bien basculée `echouee` (L103-106). | `catch` → `NextResponse.json({ error: "Paiement indisponible" }, { status: 502 })`. |
| L7 | INFO | `route.ts:31-33` | 404 « Sous-domaine inconnu » = oracle d'énumération de sous-domaines (donne le `clientId` d'un tiers, puisqu'il est renvoyé par `commandes` GET) — mais le flux est public par conception ; un UUID n'est pas devinable seul. | Réponse générique « sous-domaine inconnu » déjà correcte ; coupler à un rate-limit (L2). |
| L8 | INFO | glob | **0 test de route** sur la voie d'argent principale (audit T-010 uniquement). | Tests unitaires : 503 sans Stripe, 400 zod, 404 sous-domaine, 409 panier, 200 URL. |

**Route L : 1 P1 / 2 P2 / 4 P3 / 2 INFO.**

---

## Route M — `GET + POST /api/store/commandes` (console / « S2S »)

`src/app/api/store/commandes/route.ts` (109 lignes) · **déjà audité par `do0t`** (`coord-coord-20261229-233403-do0t-report.md` : 5 P1 / 6 P2 / 4 P3 sur `commandes` + `[id]`).

- **Solide** : `verifierDroit` sur les deux handlers (L20-23 « lecture », L46-49 « ecriture ») ; zod `commandeModuleSchema` (L51-54) ; montant recalculé côté serveur (L81-84) ; contrôle d'existence des modules (L77-79) ; `creerAvecAudit` pour la commande (L90-98) ; 400/404 JSON.

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| M1 | **P2** | `route.ts:14-18` vs `:20,46` | **Modèle S2S rompu** : le commentaire annonce « appel serveur à serveur depuis le conteneur d'un client … sans session », mais les deux handlers exigent `verifierDroit` (session obligatoire, `autorisation.ts:291-295`) → **aucun conteneur ne peut appeler cette route** (401 sans cookie) ; à l'inverse, tout utilisateur console avec `commandes:lecture` (admin, gestionnaire **et pilotage**, MATRICE `autorisation.ts:85-89`) lit les commandes de **n'importe quel client** via `clientId` libre en query (L25-39) — lecture cross-client sans lien appelant/clientId. Déjà classé **P1 (IDOR cross-client)** par `do0t`. Requalifié ici **P2** : les rôles porteurs sont des rôles console à visée globale assumée (pilotage = lecture seule), la faille réelle est la **rupture du contrat** (commentaire vs comportement) qui interdit l'usage S2S annoncé. | Arbitrer le modèle : soit en-tête S2S (`REGISTRE_SECRET` + `X-CLIENT-ID` filtre systématique), soit corriger le commentaire et documenter l'usage console. |
| M2 | **P2** | `route.ts:69-84` | POST **sans contrôle `statut = "approuve"` ni tarif non nul** : `lignes` est seulement comparé en longueur (L77-79) → commande créée pour un module `rejete`/`soumis`, ou `montantTotalCentimes = 0` pour un module gratuit (L81-84 `?? 0`) — divergence avec la règle stricte de `modules/[slug]/commandes:142-147`. | Ajouter le filtre `statut='approuve' AND prix IS NOT NULL` +409. |
| M3 | **P2** | `route.ts:100-106` | **Insert des lignes hors transaction** alors que le commentaire promet « ensemble ou pas du tout » (L86-89) : `creerAvecAudit` commit à L90-98, l'insert des lignes suit → commande orpheline possible (déjà noté `y9ra` P2-1, consommable via `PATCH [id]` et le webhook). | Transaction unique. |
| M4 | P3 | `route.ts:51` | `await request.json()` non gardé → 500 non-JSON (transverse C4) — `do0t` avait classé le même motif **P1** sur le PATCH de `[id]`. | try/catch JSON. |
| M5 | P3 | `route.ts:45-108` | **Aucune idempotence** : deux POST identiques → deux commandes `en_attente` (pas de clé d'idempotence, pas d'unicité partielle en base). | Clé d'idempotence ou contrainte partielle. |
| M6 | INFO | grep consommateurs | **Aucun consommateur UI** (0 `fetch("/api/store/commandes…")` dans `src/app`) : famille exposée mais non consommée par le front (l'écran commandes de la console n'existe pas encore — cf. UAT U-003). | Confirmer l'usage API externe ou retirer. |

**Route M : 0 P1 / 3 P2 / 2 P3 / 1 INFO.**

---

## Route N — `GET + PATCH + DELETE /api/store/commandes/[id]`

`src/app/api/store/commandes/[id]/route.ts` (121 lignes) · **périmètre du rapport `do0t`** (5 P1 famille).

- **Solide** : `verifierDroit` sur les 3 handlers (L24-27, L75-78, `supprimerParId` L23) ; zod enum statut **aligné sur l'enum SQL** (L16-18 vs `schema.ts:287-292`) ; GET filtre `id + clientId` (L47-48) et 404 sans distinction (L52-57 — pas d'oracle) ; DELETE via `supprimerParId` → audit + 409 FK (`api.ts:17-41`).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| N1 | **P2** | `route.ts:82-88` | **PATCH : `await request.json()` non gardé** (L84) → corps malformé = 500 non-JSON ; motif que `do0t` avait classé **P1** dans son rapport famille (« request.json() non gardé en PATCH »). Requalifié **P2** ici : violation de convention + erreur opaque, pas de contournement de contrôle. | try/catch JSON (pattern `modules/[slug]/commandes:106-111`). |
| N2 | **P2** | `route.ts:16-18,103-109` | **Transition de statut libre et sans trace** : n'importe quel `commandes:ecriture` peut passer la commande à **`payee` sans preuve de paiement** (contrairement au webhook Stripe qui est la source de vérité et utilise une transition atomique `ne(statut,"payee")`), **sans `payeeLe`**, **sans création d'abonnement**, et **sans audit** (commentaire L103-104 avoue l'absence de verrouillage optimiste, mais pas l'absence de `consignerAudit`) ; rétrogradation `payee → en_attente` possible. Troisième voie concurrente avec `paiement` (P) et le webhook — les trois font des choses différentes. Déjà tracé par `do0t`/`y9ra`. | Helper unique de transition « payee » (statut + `payeeLe` + abonnement + audit) partagé avec le webhook ; interdire les transitions rétrogrades sans motif. |
| N3 | P3 | `route.ts:31-49` | GET exige `clientId` **en query mais ne le lie pas à la session** : lecture cross-client pour tout rôle `commandes:lecture` (dont `pilotage`) — cohérent avec la console globale, **incohérent** avec `lignes`/`rembourser`/`paiement` qui comparent à `session.userId` (cf. O1/P2/Q2 : trois modèles d'identité dans la même famille). | Unifier le modèle d'identité (constat transverse ci-dessous). |
| N4 | P3 | `route.ts:114-121` | DELETE = **suppression physique d'une commande financière** : l'audit est conservé (`supprimerAvecAudit`) mais l'historique comptable disparaît (pas de suppression douce / statut `annulee`). Restreint aux rôles `suppression` = admin seul (MATRICE L86) — impact de gouvernance. | Remplacer par un statut `annulee` si la conformité comptable l'exige. |
| N5 | INFO | glob | 4 tests, **GET uniquement** — aucun test PATCH/DELETE (les deux écritures les plus sensibles de la route). | Ajouter 401/403/400/404/201-204 sur PATCH/DELETE. |

**Route N : 0 P1 / 2 P2 / 2 P3 / 1 INFO.**

---

## Route O — `GET /api/store/commandes/[id]/lignes`

`src/app/api/store/commandes/[id]/lignes/route.ts` (58 lignes) · T-013 **FAIT** (audit + 5 tests, commit `57528a4`).

- **Solide** : `verifierDroit(commandes, lecture)` en tête (L16-19) ; 404 identique pour « absent » et « d'autrui » (L40-45 — pas de fuite d'information) ; projection minimale (L48-53) ; 5 tests.

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| O1 | **P2** | `route.ts:33-37` vs `auth.ts:29-31`, `login/route.ts:75`, `schema.ts:369-371` | **Contrôle d'appartenance inopérant** : `eq(commandesModules.clientId, session.userId)` compare l'id d'une ligne **`clients`** (registre central) avec l'id d'une ligne **`utilisateurs`** (session, `schema-metier`) — **espaces d'identifiants disjoints** ⇒ 404 permanent pour tout appelant (route morte en pratique). Fail-closed (pas de fuite) mais c'est un bug, pas une garantie : les tests ne le détectent pas car ils mockent `obtenirSession` avec le même UUID de test des deux côtés (`route.test.ts:121-153`). Même défaut sur `rembourser:44` et `paiement:51`. Déjà identifié par `3ouu` (P2-1) et `y9ra` (P1-2). | **Arbitrage COORD1 sur le modèle d'identité** (déjà posé en Q6 du rapport `9swh`) : (A) console seule → retirer le contrôle d'appartenance et s'appuyer sur `verifierDroit` + audit ; (B) sessions tenants (mécanisme inexistant) ; (C) désactiver les routes. |
| O2 | P3 | `route.ts:23-26` | `obtenirSession` + 401 redondant avec `verifierDroit` (L16) — code mort (mais couvert par un test). | — |
| O3 | INFO | `route.ts:31-34` vs `commandes/[id]:31` | Incohérence de contrat dans la même famille : `lignes` s'appuie sur la session, `[id]` sur `clientId` en query (cf. N3). | Résoudre avec O1. |

**Route O : 0 P1 / 1 P2 / 1 P3 / 1 INFO.**

---

## Route P — `POST /api/store/commandes/[id]/paiement` (« confirmation manuelle »)

`src/app/api/store/commandes/[id]/paiement/route.ts` (74 lignes) · **audité par `3ouu` et `9swh`** (repli).

- **Solide** : `verifierDroit(commandes, ecriture)` en tête (L15-18) ; garde « déjà payée » 409 (L58-60) ; réponse projetée minimale (L66-71) ; aucun appelant UI identifié (grep → seule la route).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| P1 | **P2** | `route.ts:62-64` | **Constat de paiement sans vérification** : passe la commande à `payee` + `payeeLe` **sans contrôle `stripeSessionId`, sans vérification Stripe, sans signature de webhook** — alors que le design fait du webhook la seule source de vérité (`panier/commander:8-14`, `stripe/webhook:183-186` pour les cotisations) et que le webhook crée en plus les `abonnementsModules` (cette route non). Comptabilité fausse + commande « remboursable » sans encaissement. Déjà classé **P1** par `3ouu` (P1-1) ; requalifié **P2** ici : la route est **neutralisée en l'état** par P2 (403 pour tous), d'où « fail-closed, mais un correctif d'O1/P2 la rendrait immédiatement dangereuse ». | Ne corriger O1/P2/P3 **qu'accompagné** d'une vraie vérification (Stripe session ou webhook) — sinon supprimer la route (aucun appelant). |
| P2 | **P2** | `route.ts:51-56` | **Contrôle d'appartenance inopérant** (mêmes preuves que O1 : `commande.clientId !== session.userId`, espaces disjoints) → **403 systématique** : la « confirmation manuelle » annoncée par le commentaire (L8-9) est une impasse. | Voir O1 (arbitrage modèle d'identité). |
| P3 | P3 | `route.ts:27-30` | **Validation morte + JSON non gardé** : le corps est validé avec `commandeModuleSchema` (`sousDomaine` + `moduleIds` **requis**, `validation.ts:543-549`) mais **aucun champ n'est utilisé ensuite** ; et `await request.json()` non gardé → 500 sur JSON malformé (déjà noté `y9ra` Info-3). | Schéma dédié `{}` ou retirer la route ; try/catch JSON. |
| P4 | P3 | `route.ts:62-71` | **Aucun audit** sur un passage à `payee` (`db.update` direct, pas de `consignerAudit`) — donnée financière sans trace d'auteur/avant-après (déjà noté `3ouu`). | Transaction + `consignerAudit`. |
| P5 | INFO | glob | 0 test sur la route. | — |

**Route P : 0 P1 / 2 P2 / 2 P3 / 1 INFO.**

---

## Route Q — `POST /api/store/commandes/[id]/rembourser`

`src/app/api/store/commandes/[id]/rembourser/route.ts` (69 lignes) · **audité par `3ouu`** (audit 2).

- **Solide** : `verifierDroit(commandes, ecriture)` en tête (L14-17) ; garde statut `payee` obligatoire 409 (L51-56) ; réponse projetée minimale (L62-66) ; aucun appelant UI (grep).

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| Q1 | **P2** | `route.ts:58-66` | **« Remboursement » = simple changement de statut** : grep `refunds?` dans `src/` → **0 occurrence** — aucun `stripe.refunds.create`, aucune annulation de l'abonnement Stripe récurrent (`stripeSubscriptionId` présent, `schema.ts:380`), aucune désactivation d'abonnementsModules, aucune révocation d'accès (`executer:97`, `mes-abonnements:30` ne testent que `actif = true`) → la base dit « remboursée » alors que **le client garde l'accès payant et continue d'être facturé** (litige + comptabilité faussée dans les deux sens). Déjà classé **P1** par `3ouu` (P1-2) ; requalifié **P2** : neutralisé en l'état par Q2 (403 pour tous). | Même arbitrage que P1 : corriger Q2 **avec** l'enchaînement réel (refund Stripe + `actif:false` + audit), ou supprimer la route. |
| Q2 | **P2** | `route.ts:44-49` | **Contrôle d'appartenance inopérant** (preuves identiques à O1) → **403 systématique**, route inutilisable. | Voir O1. |
| Q3 | P3 | `route.ts:58-66` | **Aucun audit** sur un passage à `remboursee` (update direct, pas de `consignerAudit`) — ni trace d'auteur ni avant/après sur une donnée financière (déjà noté `3ouu`). | Transaction + `consignerAudit`. |
| Q4 | INFO | glob | 0 test sur la route. | — |

**Route Q : 0 P1 / 2 P2 / 1 P3 / 1 INFO.**

---

## Constats transverses (hors route)

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| T1 | **P2** | `proxy.ts:47,73-75,96-99` | `/api/store` **entier** dans `CHEMINS_PUBLICS` → sortie avant session **et** avant le filet RBAC centralisé sur les 17 routes ; la sécurité repose alors uniquement sur `verifierDroit` appelé en tête — or **5 handlers n'en appellent aucun** (B, C-GET, C-POST, D, F). Le commentaire `proxy.ts:43-45` (« la modération reste authentifiée ») est exact mais ne couvre pas D. | Restreindre `CHEMINS_PUBLICS` aux sous-chemins réellement publics (`/api/store/modules`, `/api/store/guideline`, `/api/store/panier`, signalements) ; **ne pas** ajouter `{prefix:"/api/store", table:"modules"}` tel quel dans `PREFIXES_RBAC` (faux refus gestionnaire + blocage des POST publics — cf. recommandation `9swh`). |
| T2 | **P2** | `rbac-middleware.ts:17-46,73,97-98` | **Aucun préfixe `/api/store`** dans `PREFIXES_RBAC` → pas de redondance « route + middleware » sur toute la famille, contrairement au design déclaré (L4-8) ; les tables `commandes`, `modulesSignalements`, `abonnementsModules`, `lignesCommandeModules` n'ont d'ailleurs **aucun** préfixe non plus (déjà cartographié `w4n7` T021-P2-1). | Dériver chemin→table depuis la `MATRICE` (source unique) + test de non-régression, avec exclusion des sous-chemins publics. |
| T3 | P3 | `src/app/api/store/**` (grep `limiteur` → 0) | **Zéro rate-limit** sur 4 endpoints d'écriture publics (C, F, L, D) alors que `limiteur` est maîtrisé ailleurs (`auth/login:10`, `brevo/reserver-envoi:5`). Recoupe C1/F1/L2. | Appliquer `limiteur` par IP sur les routes publiques. |
| T4 | INFO | périmètre | Dates `AAAA-MM-JJ` : **sans objet** — aucun champ date texte en entrée ni en sortie (colonnes `timestamp`), aucun `dateSchema` utilisé dans la famille. | — |
| T5 | INFO | glob tests | 7 `route.test.ts` / 17 routes (41 %), **45 tests** ; 10 routes sans test : A, B, C, D, F, I, K, L, P, Q — dont 3 routes d'argent (L, P, Q) et 1 S2S (K). Les tests existants mockent les dépendances et ne peuvent pas voir les défauts d'espace d'identifiants (O1). | Prioriser L, I, K. |
| T6 | INFO | étape 0 | **Aucun lock actif** sur la famille (3 locks store existants, tous libérés ; les locks historiques `v0hf-store-route` et `store-commandes-route` ont été purgés par T-026) → **0 route exclue, 0 conflit**. | — |

**Constats transverses : 0 P1 / 2 P2 / 1 P3 / 3 INFO.**

---

## Bilan global

| Sévérité | Nb |
|----------|----|
| **P1** | **2** |
| **P2** | **19** |
| **P3** | **33** |
| **INFO** | **30** |
| **Total** | **84** |

Répartition par route (P1/P2/P3/INFO) :

| Route | Fichier | P1 | P2 | P3 | INFO |
|---|---|---|---|---|---|
| A `GET /api/store` | `store/route.ts` | 0 | 0 | 0 | 3 |
| B `GET guideline` | `store/guideline/route.ts` | 0 | 0 | 0 | 3 |
| C `GET+POST modules` | `store/modules/route.ts` | 0 | 1 | 4 | 2 |
| D `GET mes-abonnements` | `store/modules/mes-abonnements/route.ts` | **1** | 0 | 0 | 1 |
| E `GET modules/[slug]` | `store/modules/[slug]/route.ts` | 0 | 0 | 0 | 3 |
| F `POST signalements` | `…/signalements/route.ts` | 0 | 1 | 2 | 2 |
| G `PATCH signalement/[id]` | `…/signalements/[id]/route.ts` | 0 | 0 | 4 | 1 |
| H `PATCH revue` | `…/revue/route.ts` | 0 | 2 | 4 | 1 |
| I `GET+POST …/commandes` | `…/commandes/route.ts` | 0 | 1 | 2 | 2 |
| J `POST activer` | `…/activer/route.ts` | 0 | 0 | 2 | 0 |
| K `POST executer` | `…/executer/route.ts` | 0 | 1 | 3 | 1 |
| L `POST panier/commander` | `store/panier/commander/route.ts` | **1** | 2 | 4 | 2 |
| M `GET+POST commandes` | `store/commandes/route.ts` | 0 | 3 | 2 | 1 |
| N `GET+PATCH+DELETE [id]` | `store/commandes/[id]/route.ts` | 0 | 2 | 2 | 1 |
| O `GET [id]/lignes` | `…/lignes/route.ts` | 0 | 1 | 1 | 1 |
| P `POST [id]/paiement` | `…/paiement/route.ts` | 0 | 2 | 2 | 1 |
| Q `POST [id]/rembourser` | `…/rembourser/route.ts` | 0 | 2 | 1 | 1 |
| Transverse T1-T6 | proxy/rbac/limiteur | 0 | 2 | 1 | 3 |
| **Total** | | **2** | **19** | **33** | **30** |

**2 P1 / 19 P2 / 33 P3 / 30 INFO — 17 routes sur 17 auditable, 0 exclue pour lock.**

### Les constats à corriger en priorité (aucun GO demandé, audit lecture seule)

1. **P1-L1 — bypass du filtre d'approbation dans le panier** (`panier/commander/route.ts:44-50`) : un module `soumis` tarifé peut être acheté via Stripe par un anonyme (chaîne : soumission publique C → id en 201 → panier → abonnement facturé). Fix : exiger `statut = "approuve"` dans le `where` SQL. **Déjà P1 chez `77u4`/`k3m9`, toujours non corrigé.**
2. **P1-D1 — `mes-abonnements` sans aucune authentification** (`mes-abonnements/route.ts:11-35`) : lecture anonyme des abonnements de tout client par `clientId`, asymétrique avec `activer`/`executer` (`REGISTRE_SECRET`). Fix : secret S2S timing-safe + `X-CLIENT-ID` (chantier atomique déjà décrit par `do0t`, **toujours non lancé**).
3. **P2 « modèle d'identité » à arbitrer en un lot** (O1 + P2 + Q2 + M1 + N3) : `session.userId` (`utilisateurs`) vs `commande.clientId` (`clients`) = trois routes inopérantes (lignes/paiement/rembourser) et un contrat S2S rompu sur `commandes`. **Sans arbitrage, corriger O1/P2/Q2 séparément rendrait `paiement` (P1) et `rembourser` (Q1) immédiatement utilisables et faux** — la correction doit être atomique.
4. **P2 transverse T1+T2** : restreindre `CHEMINS_PUBLICS` aux sous-chemins réellement publics et dériver `PREFIXES_RBAC` depuis la `MATRICE` (avec exclusions pour les POST publics) — condition de sécurité de toute route store future « oubliée ».

### Audits antérieurs dédupliqués (mêmes familles, rapports déjà en `docs/`)

`store/commandes` + `[id]` → `coord-coord-20261229-233403-do0t-report.md` (5 P1/6 P2/4 P3) · `panier/commander` → `coord-coord-20261230-135708-9swh-report.md` (T-010, 2 P1/3 P2/6 P3) + `…-005219-77u4`, `…-125747-k3m9` · `paiement` + `rembourser` → `coord-coord-20261230-004111-3ouu-report.md` · `modules/[slug]/commandes` → `coord-coord-20261230-004853-y9ra-report.md` · `store/route.ts` → `coord-20261230-015111-2qh2-report.md` (T-011) · `signalement/[id]`, `guideline`, `store/route` (replis) → `9swh-report.md` · `mes-abonnements` → `r9en`, `cvc4`, `do0t` · `PREFIXES_RBAC` → `w4n7` (T021-P2-1) · `activer`/`executer` (post-fix) → lock libéré, audit livré 16:02.

### Interdictions respectées

- Aucun fichier hors `docs/coord-audit-store-20261230.md` créé/édité ; aucun fichier `src/` modifié ; aucun lock posé ni libéré ; aucun commit ; aucune commande npm (uniquement lectures, greps, globs et `git branch/status/log` en lecture) ; **aucune question posée à l'utilisateur**.
