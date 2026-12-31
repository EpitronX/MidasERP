# Audit P1 lecture seule — Périmètre « docs + pages publiques » : `src/app/api/docs/**` + `src/app/api/pages-publiques/**` (2026-12-30)

- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question utilisateur. **Seul fichier créé : `docs/coord-audit-docs-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current` ; `git status --porcelain -- src/app/api/docs src/app/api/pages-publiques` → vide, routes non modifiées).
- **Modèle** : `docs/coord-audit-echeances-20261230.md` (sévérités P1/P2/P3/INFO, `fichier:ligne`, constat + preuve, recommandation, chiffres exacts en fin).
- **Légende** : **P1** = exploitable sans condition rare · **P2** = faille réelle sous conditions précises · **P3** = robustesse/convention/sécurité défensive · **INFO** = conforme ou comportement assumé.

---

## Étape 0 — Arbre exact, locks, antériorité

### Arbre du périmètre (globs `src/app/api/docs/**` et `src/app/api/pages-publiques/**`)

Arbre exact retenu (**5 fichiers `route.ts`, 310 lignes, 7 handlers**) — les 2 sous-périmètres sont **tous deux présents** :

```
src/app/api/
├── docs/
│   └── route.ts                 15 l.   GET (L6-15)                              1 handler
└── pages-publiques/
    ├── route.ts                 86 l.   GET (L29-38) + POST (L40-86)             2 handlers
    ├── [id]/
    │   ├── route.ts             68 l.   PATCH (L16-60) + DELETE (L62-68)         2 handlers
    │   └── renouveler/
    │       └── route.ts         79 l.   POST (L24-79)                            1 handler
    └── upload/
        └── route.ts             62 l.   POST (L27-62)                            1 handler
```

- **Tests** : glob `src/**/route.test.ts` → **13 fichiers, aucun** sur le périmètre ; `src/app/api/pages-publiques/**/*.test.ts` → **0** ; en revanche les **libs** sont testées : `src/lib/page-docs-api.test.ts` (2 tests, dont 1 XSS d'échappement d'attribut) et `src/lib/pages-publiques-quota.test.ts` (6 tests).
- `src/app/api/pages-publiques/**` **présent et non couvert** par un rapport `coord-audit-*-20261230.md` dédié (cf. antériorité : les audits existants sont des rapports de threads, pas des rapports de famille datés) → inclus.

### Contrôle des locks — scan FINAL (volatils)

- **Scan final : 94 fichiers `docs/lock-*.md`** (84 au glob initial → 92 → 93 → **94** au scan final : locks volatils en direct).
- **7 locks actifs** au scan final (`statut` ≠ libéré) : `lock-audit-23vr-promouvoir-moderateur`, `lock-audit-3ouu-billets-route`, `lock-audit-4b17-billetterie-anti-surreservation`, **`lock-audit-c411-pages-gardes`**, `lock-audit-efje-rapprochement-bancaire`, `lock-audit-v0hf-chatter-mentions-lu`, `lock-t035-modules-client`. **87 libérés.**
- **Grep du périmètre (`api/docs|pages-publiques|texte-riche|page-docs`) dans TOUS les 94 locks** → **0 occurrence** : **aucun lock actif ne verrouille une route API du périmètre**.
- **1 lock actif à portée partielle — exclusion appliquée** : `docs/lock-audit-c411-pages-gardes.md:4-6` (statut `locké`) = « audit en lecture seule des gardes d'authentification des Server Components `src/app/**/page.tsx` » → **les pages UI de la famille (`src/app/pages-publiques/page.tsx`, `[id]/page.tsx`, `nouveau/page.tsx`) sont EXCLUES du présent audit** (constat « page RSC sans garde de rôle » non relevé ici, cf. T5). Le lock **ne couvre pas `src/app/api/**`** → **0 route API exclue**.
- **Locks libérés mais à signaler** (ne s'appliquent plus) : `lock-audit-pages-publiques-upload`, `lock-audit-pages-publiques-renouveler`, `lock-audit-pages-publiques-quota` **absents** du scan final (nettoyés — audits y9ra/3ouu livrés) ; `lock-audit-c411-expiration-pages` / `lock-audit-4b17-expiration-pages` libérés.
- **`docs/coord-audit-docs-20261230.md` absent** au lancement (`Test-Path` → `False`) → **STOP non déclenché**, rapport créable. (`coord-audit-documents-stockage-20261230.md` existe bien mais couvre la GED `documents` — famille **différente**, non recoupée ici.)
- **Résultat : 5 fichiers retenus, 0 fichier exclu pour lock (routes API), 1 aspect UI exclu (lock c411), STOP non déclenché.**

### Antériorité (à ne pas redoubler) — état « encore ouvert ? »

| Cible | Audits antérieurs | État sur le code actuel (revérifié) |
|---|---|---|
| `api/pages-publiques/[id]` | `docs/coord-k9t4-audit-pages-publiques-id.md` (**0 P1 / 5 P2 / 6 P3**, tableau : #1-4,11 = P2 ; #5-10 = P3) + doublon `coord-coord-20261230-135708-9swh-report.md:250-267` | **Tous encore ouverts** : `date` sans `dateSchema` (#4, `:25`), PATCH remplacement total, quota `\n` (#11, `:32`), 0 test (#10, `:31`) — revérifiés ci-dessous |
| `api/pages-publiques` (création) | `9swh-report.md:599-608` : **P2-1** fail-open plafond (`Number(env)`→NaN), **P2-4** création non journalisée (grep `creerAvecAudit` = 0 dans la famille), Q70-Q72 ; TOCTOU **P2-2** (`:704`) | **Ouverts** (revérifiés B4/B5/B6) |
| `api/pages-publiques/upload` | `coord-coord-20261230-004853-y9ra-report.md:78-118` (audit P1 dédié) + `:118` P3-3 (`Number(env)` voisin) | **Ouverts** |
| `api/pages-publiques/[id]/renouveler` | `y9ra-report.md:260-270` (**enjeu `Host` → success_url/cancel_url** open-redirect post-paiement) | **Ouvert** (revérifié D2) |
| Libs famille | `3ouu-report.md:458-514` (audit 6 quota : **P2-2 TOCTOU** `:506`, P3-1 env `:505`, P3-4 helpers dupliqués `:499`) ; `4b17-report.md:231` (**P1-B** `calculerExpiration` NaN→RangeError, fail-closed) + `:235` (P2-2 helper ×3) ; `c411-report.md:82-83` (**E1 P2** env NaN, **E2 P2** GET sans `.limit()`) ; `az2a-report.md:202-203` (date → 500 `22007`) | **Ouverts** |
| `texte-riche.ts` / rendu vitrine | `coord-audit-ff3b-texte-riche.ts.md:35` (**P2-1** smuggling `\n` dans `urlPhotoValide`) + `:42` (P3-1 pas de re-validation à la lecture) ; `az2a:450` ; `9hol-report.md:159` (contenu non borné = P3) ; `lcln-report.md:128` (P3 sniffing upload) | **Ouverts** (revérifié T1) |
| `api/docs` (page publique) | `3ouu-report.md:132-133,176` (publicité **voulue**, échappement OK) ; `m7q-report.md:119,232` (P2 sur le **contenu OpenAPI** `api/public/docs`, hors périmètre) ; `coord-audit-api-publique-20261230.md` F1/F2/F (D4 délibéré, taux de régénération CPU) | Page `/api/docs` **validée** ; points F1/F2 couverts par l'audit api-publique |
| UI `src/app/pages-publiques/*.page.tsx` | `coord-audit-widget-20261230.md:104` (famille « API distincte, déjà auditée par k9t4 ») | **EXCLU ici** : lock actif `c411-pages-gardes` (gardes des Server Components) |

---

## Synthèse des 4 questions du brief

| Question | Réponse | Références |
|---|---|---|
| **1. Auth/RBAC** | **`/api/docs` : publicité assumée et MINIMALE** — présente dans `CHEMINS_PUBLICS` (`proxy.ts:15`), **absente de `PREFIXES_RBAC`** (cohérent : aucune table, `rbac-middleware.ts:17-46`), handler `GET` renvoyant un **HTML statique** sans donnée, sans reflet de requête, sans oracle (15 lignes, `docs/route.ts:6-15`) — conforme à la note « délibérément sans `verifierDroit` » de l'audit api-publique (D4). **`/api/pages-publiques/**` : 7/7 handlers contrôlés** : `verifierDroit` en **1re instruction** sur les 6 GET/POST/PATCH (`route.ts:30,41`, `[id]:20`, `renouveler:28`, `upload:28`) ; le **DELETE** passe le contrôle **dans** `supprimerParId` (`api.ts:23-24` → `verifierDroit(…,"suppression")`) sans `verifierDroit` en tête dans la route (`[id]:62-68`) → **P3 convention** (aucune faille). **MATRICE** `autorisation.ts:127-130` : `pagesPubliques` = **administrateur + gestionnaire seulement**, `mc`/`pilotage`/`artiste`/`editeur` deny-by-default. **Préfixe `PREFIXES_RBAC` présent** (`rbac-middleware.ts:36`, mapping méthode→droit identique aux droits appelés) ; `/api/pages-publiques` **hors `CHEMINS_PUBLICS`** (`proxy.ts:8-63`) → session exigée. Public = **minimale** : allowlist stricte de colonnes absente mais **aucune PII** dans la table (`titre/date/contenu/photoUrls/publie/expireLe`, `schema-metier.ts:450-465`) et l'endpoint public `/api/docs` ne renvoie **aucune donnée métier**. | — |
| **2. Validation** | **zod 3/3 entrées** POST/PATCH via `validerCorps` (`validation.ts:739-751`) + contrôle `urlPhotoValide` **hors** zod (`route.ts:49-52`, `[id]:30-33`) ; **0 corps** sur renouveler/upload-JSON (upload = `formData`). **Dates `AAAA-MM-JJ` : 0/2** — `pagePubliqueSchema.date` = `z.string().trim().nullable().optional().or(z.literal(""))` (`validation.ts:260`), **aucun `dateSchema`** (`validation.ts:7-9`) → « 31/12/2026 » → erreur PG `22007` → **500** (k9t4 #4, az2a — **ouverts**). **`request.json()` canonné : 0/2** (`route.ts:44`, `[id]:25`) → corps malformé = **500 non-JSON** au lieu de 400 ; `formData()` idem (`upload:31`). **`id` UUID : 0/4** (PATCH, DELETE, renouveler : 4 usages `eq(…, id)` sans validation → `22P02` → **500**). **GET bornés : 1/2 unitaires** (`renouveler:39` `.limit(1)` ; `[id]` n'a pas de GET) **mais 0/1 liste** : `GET /api/pages-publiques` sans `limit` ni pagination (`route.ts:33-36`). | — |
| **3. Écritures** | **7 écritures potentielles** (POST création, PATCH, DELETE, renouveler, upload) : **404 par comptage actif 3/3** (PATCH `[id]:43-57` via `.returning()` → 404 ; renouveler branche gratuite `:74-76` et branche Stripe `:41-43` ; DELETE via `supprimerParId` → 404 `api.ts:29-30`). **Idempotence** : PATCH sans verrou `version` (table **sans colonne `version`** `schema-metier.ts:450-465` → `modifierAvecAudit` inapplicable) → écrasement concurrent possible ; POST **non idempotent** (insert UUID, aucune clé de rejeu) ; renouveler gratuit = réécriture `expireLe` quasi idempotente, branche Stripe = 1 session Checkout par appel. **Audit transactionnel : 1/5** — seul le DELETE est audité (`supprimerAvecAudit` via `supprimerParId`) ; **`creerAvecAudit`/`consignerAudit` = 0 occurrence** dans la famille (9swh **P2-4 ouvert**) : création, modification, prolongation et upload **sans trace**. **TOCTOU quota** : `count()` → décision → `insert` sans transaction (`route.ts:62-83`, 3ouu **P2-2 ouvert**). | — |
| **4. Exposure** | **Aucune PII** (ni e-mail, ni contact, ni utilisateur dans `pages_publiques` ni dans la page de doc) ; **contenu utilisateur oui** (titre/contenu/photos = vitrine publique) mais **XSS stockée = 0 faille** : les 5/5 sites `dangerouslySetInnerHTML` passent par `rendreTexteRiche` qui **échappe avant transformation** (`texte-riche.ts:7-14,17`), les titres sont en enfants React (auto-échappés), la page `/api/docs` échappe son attribut (`page-docs-api.ts:5-11`) avec **test de non-régression XSS** (`page-docs-api.test.ts:12-16`) ; seule brèche = smuggling `\n` des URLs photo (**T1, P2**). **Méthodes** : GET, POST, PATCH, DELETE (PUT/HEAD → 405 Next) ; `/api/docs` et `/uploads` seuls publics (`proxy.ts:15,32`, assumés). **`console.*`/secret : 0** ; requêtes Drizzle **100 % paramétrées** ; **0 test sur les 7 handlers** (mais 8 tests sur les 2 libs) ; **0 rate-limit** sur upload/écritures (INFO : cohérent avec le repo, `limiteur.ts` réservé à auth/brevo/communaute). | — |

---

## Route A — `GET /api/docs` (`src/app/api/docs/route.ts`, 15 lignes)

### Points solides (publicité assumée, route minimale)

- **Le plus important du périmètre, conforme** : la route est notée « délibérément sans `verifierDroit` » (audit api-publique D4) et **elle l'est restée, en restant minimale** : 1 handler `GET`, corps HTML **statique** (`pageDocumentationApi("/api/public/docs")` — URL **constante**), aucune lecture de `request` (pas de query/path reflet), aucune donnée, aucun oracle (`docs/route.ts:6-15`).
- Triple cohérence d'exposition : `CHEMINS_PUBLICS` (`proxy.ts:15`, commentaire explicite), **absent de `PREFIXES_RBAC`** (correct : aucune table adossée — un préfixe aurait imposé une table inexistante), session non requise et **aucun contrôle RBAC contourné** (le proxy sort avant session, `proxy.ts:73-75`).
- En-têtes durcis **dans la route** : `X-Frame-Options: DENY` + `X-Content-Type-Options: nosniff` (`route.ts:11-12`, redondants avec `next.config.ts:13-14` — défense en profondeur) + `robots: noindex` (`page-docs-api.ts:20`) → la doc interactive n'est pas indexée.
- **Échappement** : `echapperAttribut` (`page-docs-api.ts:5-11`, `& " < >`) sur l'URL d'attribut, **testé** (`page-docs-api.test.ts:12-16` rejette un payload `<script>`).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A1 | INFO | `route.ts:6-15` ; `proxy.ts:15` ; `rbac-middleware.ts:17-46` | **Publicité assumée et minimale** : page statique 0 donnée, hors `PREFIXES_RBAC` (cohérent), dans `CHEMINS_PUBLICS` avec commentaire ; conforme à la note « délibérément sans `verifierDroit` » (api-publique D4) et à la validation 3ouu:133 (« elle doit rester publique »). | — |
| A2 | INFO | `page-docs-api.ts:5-11,14` ; `page-docs-api.test.ts:12-16` | **XSS nul** : attribut échappé, URL constante, contenu 100 % littéral statique, 1 test de non-régression XSS dédié (unique test XSS de route du périmètre). | — |
| A3 | INFO | `route.ts:6` (GET seul) ; `route.ts:7-14` (réponse fixe) | **Aucune donnée exposée, aucun oracle** : ni PII, ni version, ni existence ; méthodes autres que GET → 405 Next ; pas de paramètre lu. | — |
| A4 | **P3** | `route.ts:25` (`<script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference">` sans `integrity`/CSP) ; `next.config.ts:12-18` (0 `Content-Security-Policy` au repo) | **Page publique servant un script tiers (CDN) sans SRI ni CSP** : la page elle-même est statique et sans contenu utilisateur (risque réel nul aujourd'hui), mais c'est la **seule** route du périmètre qui exécute du code distant ; toute régression future sur ce HTML serait pleinement exploitable faute de CSP. Comportement assumé (« aucune dépendance npm », `page-docs-api.ts:2`) — constat défensif. | Si souhaité : `integrity`+`crossorigin` sur l'attribution Scalar (le pinning de version du CDN URL est déjà partiel) et/ou CSP `script-src 'self' https://cdn.jsdelivr.net` — **correctif global CSP à arbitrer repo-wide, hors GO ici**. |

**Route A : 0 P1 / 0 P2 / 1 P3 / 3 INFO.**

---

## Route B — `GET` / `POST /api/pages-publiques` (`src/app/api/pages-publiques/route.ts`, 86 lignes)

### Points solides

- `verifierDroit` en **première instruction** des 2 handlers (`:30` lecture, `:41` écriture) → 401/403 JSON, + double filet `rbac-middleware.ts:36` (préfixe couvre aussi `/upload` et `/[id]`) + session exigée (`proxy.ts:81-99`).
- **MATRICE stricte** : `administrateur`/`gestionnaire` seuls (`autorisation.ts:127-130`) — `mc`/`pilotage`/`artiste`/`editeur` deny-by-default : aucune lecture de brouillon (`publie=false`) ni de page expirée par un rôle hors équipe.
- **zod strip** (`validerCorps`) → aucun `id`/`expireLe`/`createdAt` injectable (pas de mass assignment), **201** avec la ligne créée ; **`urlPhotoValide` sur chaque URL** (`:49-52`, rejet 400) ; quotas **exclusivement serveur** (`:54-71`, jamais délégués au client) ; requêtes Drizzle **100 % paramétrées**.
- GET **trié** `createdAt` desc (`:36`) → ordre déterministe.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B1 | INFO | `route.ts:30,41` ; `autorisation.ts:127-130` ; `rbac-middleware.ts:36` ; `proxy.ts:8-63` | RBAC **conforme en 3 niveaux**, préfixe RBAC présent, route hors publics, 400 `{error}` FR sur les validations zod. | — |
| B2 | **P3** | `route.ts:33-36` (`db.select().from(pagesPubliques)` sans `limit`/`offset`) | **GET liste non borné** : toutes les lignes, **toutes les colonnes** (dont `contenu` complet, `photoUrls`, `expireLe` — `schema-metier.ts:450-465`), seul le tri est garanti. Pas de PII mais scan non borné + payload maximal (pages = texte riche). **Déjà c411 E2 (gré P2), 3ouu:473.** Gré **P3** aligné au modèle (A2/C2). | `.limit(500)` + pagination/filtres ; projection `{id,titre,date,publie,expireLe,createdAt}` (le `contenu` n'est pas utile en liste). |
| B3 | **P3** | `route.ts:44` (`await request.json()` hors `try`) | **Corps JSON non protégé sur POST** : corps absent/malformé → `SyntaxError` → **500 Next non-JSON** au lieu du **400 `{error}`** exigé par AGENTS.md. **Déjà lot 25 / 9swh / modèle A3.** | `const corps = await request.json().catch(() => null);` → 400 si `null` (patron `cles-api/route.ts:73-81`). |
| B4 | **P2** *(antériorité 9swh P2-1 + c411 E1, confirmé ouvert)* | `route.ts:14-27` (`plafondPages`/`maxPhotosParPage`/`joursValiditePages` = `process.env` brut) vs `env.ts:79-82,90` (vars **validées** `entierPositif`) ; `pages-publiques-quota.ts:14,30` ; `expiration-pages.ts:15` | **Les helpers contournent `env.ts` (lecture `process.env` brut)** : env `PLAFOND_PAGES_PUBLIQUES="abc"` → `NaN` → `nombreActuel >= NaN` = **toujours false** → **plafond payant fail-open** (D12-D25 neutralisé silencieusement) ; `PAGES_PUBLIQUES_MAX_PHOTOS="Infinity"` → quota photos illimité (fail-open inverse) ; `PAGES_PUBLIQUES_EXPIRATION_JOURS` malformé → `calculerExpiration(NaN)` → `RangeError` → **500 à la création** (4b17 P1-B fail-closed). **Confirmé 9swh P2-1 + c411 E1 + 3ouu P3-1 — jamais corrigé.** | Helper partagé `entierEnv(nom, defaut)` avec repli sûr (fail-closed 409 sur plafond, repli 1 sur photos) — **correctif transverse 3-4 copies → GO** (cf. T4). |
| B5 | **P2** *(antériorité 3ouu P2-2 TOCTOU, confirmé)* | `route.ts:62-64` (`count()`) → `:65-71` (décision) → `:73-83` (insert), **aucune transaction ni contrainte** | **TOCTOU sur plafond payant** : deux POST concurrents passent tous les deux le `count()` → **nombre de pages > plafond du palier** en toute légitimité (quota par palier = enjeu tarifaire D12-D25). **Déjà 3ouu P2-2 (`:506`) + 9swh `:704`.** | Transaction `db.transaction` avec re-comptage `FOR UPDATE` ou contrainte d'insertion conditionnée ; à défaut, contrainte applicative + rejeu 409. |
| B6 | **P2** *(antériorité 9swh P2-4, confirmé)* | `route.ts:73-83` (insert brut) ; grep famille : **0 occurrence** `creerAvecAudit`/`consignerAudit` ; vs `ecriture-auditee.ts:34-52` | **Création non journalisée** : une page est créée (et publiée sur la vitrine publique par défaut `publie ?? true`, `:80`) **sans aucune trace d'audit transactionnelle**, alors que 15+ routes du repo passent par `creerAvecAudit` (écriture et trace atomiques). Aucun « qui a publié quoi, quand » sur un contenu **visible des visiteurs anonymes**. **Confirmé 9swh P2-4 (« écriture payante sans trace, non atomique »).** | Basculer sur `creerAvecAudit(request, pagesPubliques, "pagesPubliques", …)` (la table a bien `id` uuid) ; arbitrage **GO** car touche la famille entière (B6/C6/D5). |
| B7 | **P3** | `route.ts:73-83` (insert UUID, aucune clé de rejeu, aucun `UNIQUE` métier) | **POST non idempotent** : double clic / rejeu après erreur réseau → **double page** (même titre/contenu), visible deux fois sur la vitrine. Aucune contrainte `UNIQUE`. (Modèle A6.) | Clé `Idempotency-Key` ou hash `(titre, date, contenu)` en `UNIQUE` + 409. |
| B8 | **P2** *(antériorité k9t4 #4 + az2a, confirmé)* | `validation.ts:260` (`date: z.string().trim()…` **sans `dateSchema`**) vs `validation.ts:7-9` ; `route.ts:77` (`date: validation.donnees.date \|\| null` → colonne PG `date` `schema-metier.ts:453`) | **Date sans aucun format `AAAA-MM-JJ`** : « 31/12/2026 » passe zod → erreur PG `22007 invalid input syntax for type date` non interceptée → **500 non-JSON** sur une saisie utilisateur **pleinement plausible** ; violation explicite de la convention AGENTS. (Pire que le modèle A7 : là **ni regex ni contrôle calendrier**.) **Déjà k9t4 #4 (P2) + az2a `:203`.** | `date: dateSchema.nullable().optional().or(z.literal(""))` → 400 ; **même fix sur le PATCH voisin (C3)**. |
| B9 | **P3** | `route.ts` (0 `try`/`catch` dans les 86 lignes) ; `:62-64,73-83` | **Erreurs DB/audit non capturées** (connexion, contrainte, quota) → **500 non-JSON**. (Modèle A4 / ff3b.) | `try/catch` → 500 `{error:"Erreur serveur"}` (helper partagé transverse). |
| B10 | **P3** *(antériorité az2a `:447`, 9hol `:159`)* | `validation.ts:261` (`contenu` **sans `.max()`**), `:264` (`photoUrls` sans longueur d'élément) vs `:259` (`titre` max 200) et `modules/guideline` (`contenu` max 20000) | **Contenu public non borné** : HTML/rich-text de taille illimitée stocké puis rendu aux visiteurs anonymes (coût de rendu serveur proportionnel, amplification sur `/vitrine` et le widget). Pas de ReDoS (pipeline linéaire, mesuré 9hol : 400 k caractères → 10 ms) → **P3** aligné 9hol/k9t4. | `.max(50000)` sur `contenu` (et longueur max sur chaque `photoUrls`) — changement de schéma à **GO** (affecte l'UI d'édition). |

**Route B : 0 P1 / 4 P2 / 5 P3 / 1 INFO.**

---

## Route C — `PATCH` / `DELETE /api/pages-publiques/[id]` (`src/app/api/pages-publiques/[id]/route.ts`, 68 lignes)

### Points solides

- `verifierDroit(…,"ecriture")` en tête du PATCH (`:20`), **avant** `params`/JSON/DB ; **404 compté** (`:43-57` : `.returning()` vide → 404) ; DELETE audité + 404/204 via `supprimerParId` (`api.ts:23-41`, `supprimerAvecAudit` transactionnel `ecriture-auditee.ts:138-166`) ; zod strip + `urlPhotoValide` + quota photos (`:30-41`) ; requêtes paramétrées.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| C1 | INFO | `route.ts:20` ; `api.ts:23-24` ; `rbac-middleware.ts:36` ; `autorisation.ts:127-130` | RBAC 3 niveaux conforme, 404 compté, DELETE audité transactionnellement, table **sans FK** vers `pagesPubliques` (les traductions ont `onDelete: cascade`, `schema-metier.ts:492`) → le 409 FK de `supprimerParId` est structurellement inatteignable (204/404 seulement = comportement correct). | — |
| C2 | **P2** *(antériorité k9t4 #1/#2, 9swh — confirmé)* | `route.ts:46-51` : `date: d.date \|\| null` (`:47`), `photoUrls: photoUrls.length>0 ? join : null` (`:49`), `publie: d.publie ?? true` (`:50`) | **PATCH = remplacement total, pas de fusion** : un payload partiel **efface silencieusement** les photos (omission de `photoUrls` → `NULL`), **efface la date**, et surtout **`publie ?? true` republie de force** une page qu'on avait dépubliée (un PATCH de simple correction de titre **remet la page en ligne sur la vitrine publique** sans que l'utilisateur l'ait demandé). Perte de données sans aucune erreur. **Déjà k9t4 #1-3 (P2) + modèle B4/D3.** | Fusion réelle : n'inclure dans `.set()` que les clés **présentes** (`Object.hasOwn`) ; `publie` jamais réintégré par défaut sur PATCH. |
| C3 | **P2** *(idem B8, k9t4 #4 — confirmé)* | `route.ts:25` → `validation.ts:260` ; insert `:47` | **Même `date` sans `dateSchema`** que B8 : saisie `JJ/MM/AAAA` plausible → PG `22007` → **500** au lieu de 400. **Confirmé k9t4 `:25` (P2).** | Même fix que B8 (central dans `pagePubliqueSchema` → corrige les 2 routes d'un coup). |
| C4 | **P3** | `route.ts:25` (`await request.json()` hors `try`) | **Corps JSON non protégé sur PATCH** → **500** au lieu de 400 (idem B3). | Même fix que B3. |
| C5 | **P3** | `route.ts:23,66` (`params.id` brute dans `eq(pagesPubliques.id, id)`) | **`id` non validé UUID** (2 handlers : PATCH + DELETE) → erreur PG `22P02` hors `try` → **500 non-JSON** sur `/api/pages-publiques/abc` (fail-closed, aucune donnée exposée). **Déjà v0hf Q-B / modèle B5 — helper unique ~40 routes `[id]`.** | Valider `id` en UUID en tête des handlers ; **helper transverse (GO v0hf Q-B)**. |
| C6 | **P3** | `route.ts:43-53` (update brut) ; `schema-metier.ts:450-465` (**pas de colonne `version`**) ; `ecriture-auditee.ts:70-117` | **PATCH ni audité ni verrouillé** : pas de `modifierAvecAudit` (inapplicable sans `version`), pas de `consignerAudit` → deux éditions concurrentes s'écrasent en dernier arrivé gagne, et **aucune trace** de la modification d'un contenu public. (La table n'a pas de `version` — ajout de colonne = migration additive à prévoir.) | Migration additive `version` + `modifierAvecAudit` (modèle repo) ; à défaut audit `consignerAudit` seul — **GO** (family-wide, cf. B6). |
| C7 | **P3** | `route.ts` (0 `try`/`catch`) ; `:43-53` | **Erreurs DB non capturées** → 500 non-JSON (idem B9). | Même fix que B9. |
| C8 | **P3** | `route.ts:62-68` vs AGENTS.md (« chaque route commence par `verifierDroit` en tête ») | **DELETE sans `verifierDroit` en tête** : contrôle délégué à `supprimerParId` (`api.ts:23`) — **aucune faille** (helper + filet central `rbac-middleware.ts:36` redondants) mais violation de la convention d'écriture. **Déjà v0hf:408 / modèle B8/D7.** | Ajouter `verifierDroit(…,"suppression")` avant l'appel (ou commentaire renvoyant à `api.ts:23`) + test `DELETE 403 mc`. |

**Route C : 0 P1 / 2 P2 / 5 P3 / 1 INFO.**

---

## Route D — `POST /api/pages-publiques/[id]/renouveler` (`src/app/api/pages-publiques/[id]/renouveler/route.ts`, 79 lignes)

### Points solides

- `verifierDroit(…,"ecriture")` en tête (`:28`) ; **404 compté sur les 2 branches** (Stripe `:41-43` avec `.limit(1)` `:39`, gratuite `:74-76`) ; sélection **minimale** `{id, titre}` (`:36`) ; absence de Stripe/montant = **dégradation propre** (`stripeConfigure()` `:34`, conforme AGENTS — aucune erreur sur variable optionnelle absente) ; `metadata.pagePubliqueId` transmis au webhook de confirmation (`:60`).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| D1 | INFO | `route.ts:28,39,41-43,74-76` ; `stripeConfigure` (`src/lib/stripe.ts`) | RBAC en tête, 404 sur les 2 branches, 1 requête bornée, dégradation propre sans Stripe, pas de corps à valider (0 `request.json()` sur cette route). | — |
| D2 | **P2** *(antériorité y9ra, confirmé ouvert)* | `route.ts:45` (`const origine = \`https://${request.headers.get("host")}\``) → `:61-62` (`success_url`/`cancel_url`) | **`Host` contrôlé par l'appelant → open-redirect au sortir d'un paiement réel** : un appelant (déjà en `pagesPubliques:ecriture`, ou via un `Host` spoofé derrière un proxy mal configuré) obtient une session Checkout dont la **redirection post-paiement pointe vers un domaine arbitraire** → phishing crédible en pleine chaîne monétique (« paiement confirmé, reconnectez-vous »). Même motif partagé avec `cotisations/[id]/paiement:54` et `store/panier/commander:80`. **Déjà y9ra `:270` — jamais corrigé.** | Origine dérivée d'une **variable d'environnement** (`APP_URL`/`NEXT_PUBLIC_URL`) ou `request.nextUrl.origin` servi par le proxy de confiance ; jamais le `Host` brut. **Arbitrage : fix commun aux 3 routes (1 agent × 1 fichier → R1/R4).** |
| D3 | **P2** *(antériorité c411 E1 + 4b17 P1-B, confirmé)* | `route.ts:9-17` (`joursValiditePages`/`montantRenouvellementCentimes` = `process.env` brut) vs `env.ts:82,90` (`entierPositif`) ; `expiration-pages.ts:15` | **Même bypass de `env.ts` que B4** : `PAGES_PUBLIQUES_EXPIRATION_JOURS` malformé → `calculerExpiration(NaN)` → `RangeError` → **500 au clic sur « Renouveler »** (bouton qui échoue, l'UI ne teste pas `res.ok`) ; `STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES="abc"` → `NaN` → `unit_amount: NaN` → **erreur Stripe 500**. Fail-closed, pas de fail-open monétaire (le montant sert de prix, pas de garde). **Confirmé c411 E1 (P2) + 4b17 P1-B — ouvert.** | Même helper `entierEnv` que B4/T4 ; valider `Number.isFinite(montant) && montant > 0` avant l'appel Stripe (sinon repli gratuit documenté). |
| D4 | **P3** | `route.ts:31,71` (`params.id` brute) | **`id` non validé UUID** (2 usages : select `:38` + update `:71`) → `22P02` → **500 non-JSON** (idem C5). | Idem C5 (helper transverse). |
| D5 | **P3** | `route.ts:68-72` (update `expireLe` brut) ; grep famille `consignerAudit` = 0 | **Prolongation non journalisée** : la mise à jour d'expiration (acte à enjeu tarifaire — gratuit ou payant) laisse **aucune trace** d'audit (idem B6). | `consignerAudit` dans une transaction avec l'update (ou helper famille, GO B6). |
| D6 | **P3** | `route.ts:46-63` (`checkout.sessions.create` hors `try/catch`) ; `:68-72` (update hors `try`) | **Erreurs Stripe/DB non capturées** → 500 non-JSON ; pas d'idempotence sur la branche Stripe (double clic = **2 sessions Checkout ouvertes** pour la même page — sans impact monétaire car le webhook cible par `metadata.pagePubliqueId`, prolongation du même `expireLe`). | `try/catch` → 500 `{error}` (B9) ; réutiliser la même session si `metadata.pagePubliqueId` déjà en `open` (INFO, optionnel). |

**Route D : 0 P1 / 2 P2 / 3 P3 / 1 INFO.**

---

## Route E — `POST /api/pages-publiques/upload` (`src/app/api/pages-publiques/upload/route.ts`, 62 lignes)

### Points solides

- `verifierDroit(…,"ecriture")` en tête (`:28`) ; **nom de fichier toujours généré serveur** (`randomUUID()`, `:54`) + **extension dérivée de l'allowlist MIME serveur** (`:15-20,38`) — jamais le nom client → **aucune traversée de chemin ni exécution** (commentaire `:23-26` vérifié) ; **taille bornée** (`:46-52`, défaut 1 Mo, plafond palier) ; destination `public/uploads` servie en statique **avec** les en-têtes globaux (`next.config.ts:13-14` : `nosniff`) et `/uploads` public **assumé** (`proxy.ts:30-32`, au même titre que la vitrine) ; 201 `{url}` cohérent avec `urlPhotoValide` (`texte-riche.ts:47`).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| E1 | INFO | `route.ts:28,54-59` ; `texte-riche.ts:47` ; `next.config.ts:13` ; `lcln-report.md:128` | RBAC en tête, nom serveur + allowlist extension, requêtes fs sans composant utilisateur dans le chemin, `/uploads` public documenté, `nosniff` global → **upload non exploitable en écriture de script** (le sniffing de signature reste absent, cf. E4). | — |
| E2 | **P3** | `route.ts:31` (`await request.formData()` hors `try`) | **Corps multipart malformé** → exception → **500 non-JSON** au lieu du 400 `{error}` attendu (idem B3, mais sur `formData`). | `const formulaire = await request.formData().catch(() => null);` → 400 si `null`. |
| E3 | **P3** | `route.ts:31` (parsé intégralement) **puis** `:47-52` (contrôle `fichier.size` après coup) | **Contrôle de taille APRÈS lecture du corps** : `formData()` matérialise l'upload **en mémoire** avant toute vérification → un appelant autorisé en écriture peut soumettre un fichier gigaoctet et faire monter la mémoire du conteneur avant le 400 (le garde-fou ne protège que le disque, `:56-59`). **Déjà c411 CH2/SB5 `:232` (« limiter Content-Length avant formData() »).** | Border `Content-Length`/`content-length` en tête du handler (400 si > `maxOctets + marge`) avant `formData()`, ou limite globale de corps multipart. |
| E4 | **P3** | `route.ts:38` (`EXTENSIONS_PAR_MIME[fichier.type]` — `fichier.type` = **déclaratif client**) ; `:56-59` (contenu écrit sans sniffing) | **MIME de confiance client, aucun contrôle de signature** : un contenu arbitraire déclaré `image/jpeg` est stocké avec l'extension `.jpg`. **Non exploitable aujourd'hui** : servi en `image/jpeg` + `nosniff` → non exécuté, et le risque d'upload de HTML est nul tant que l'extension suit le type. **Déjà lcln P3 (`:128`, « atténué par whitelist MIME + nosniff »).** | Sniffing des 4 signatures (`FF D8 FF`, `89 50 4E 47`, `RIFF…WEBP`, `GIF8`) avant écriture — défense en profondeur. |
| E5 | **P3** | glob `src/app/api/pages-publiques/**/*.test.ts` → **0** ; `upload/route.ts` (0 `try` sur fs : `mkdir`/`writeFile` `:55-59`) | **0 test + erreurs fs non capturées** : `EACCES`/disque plein → 500 non-JSON ; aucun test de non-régression sur l'allowlist MIME ni la taille (les 2 libs sont testées, pas la route). **Déjà k9t4 #10 (P3).** | `try/catch` → 500 `{error}` (B9) ; `route.test.ts` modèle `cles-api/route.test.ts` : 401/403, 400 (mauvais type, fichier absent), 201, taille max. |

**Route E : 0 P1 / 0 P2 / 4 P3 / 1 INFO.**

---

## Constats transversaux (famille + rendu public de la même famille)

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| T1 | **P2** *(antériorité ff3b P2-1 + k9t4 #11, confirmé ouvert)* | `texte-riche.ts:46-55` (`urlPhotoValide` : `new URL()` **supprime LF/CR/TAB** avant parse → `"https://a.fr/x.jpg\njavascript:alert(1)"` → `protocol https:` → `true`) ; `validation.ts:264` (élément sans contrôle de caractère) ; `route.ts:49-52` / `[id]:30-33` (validation sur la chaîne **entière**) ; `route.ts:79` / `[id]:49` (`join("\n")`) ; rendu `vitrine/[id]/page.tsx:51` (`split("\n")`), `:62` (`<img src>`) | **Smuggling de lignes dans les URLs photo** : 1) **contournement du quota photos payant** — N lignes comptées pour 1 (`photoUrls.length`) avec `PAGES_PUBLIQUES_MAX_PHOTOS=1` ; 2) les lignes 2+ **ne passent jamais par `urlPhotoValide`** mais sont stockées et **servies en `<img src>` public** (`javascript:`/`data:` ne s'exécutent pas en `src` d'image et React échappe l'attribut → **exploitabilité XSS nulle aujourd'hui**, mais l'invariant « jamais un schéma exécutable » du commentaire est faux, et la brèche devient critique dans tout autre contexte `<a href>`/`srcset`/CSS). Validation **uniquement à l'écriture**, jamais à la lecture. **Confirmé ff3b `:35` (P2-1) + `:42` (P3-1) + k9t4 #11 (P2) — jamais corrigé.** | Rejeter tout octet de contrôle `[\u0000-\u001F\u007F]` dans `urlPhotoValide` **et** recalculer le quota sur la chaîne **re-découpée** (`split("\n").length`) **et** filtrer `photos.filter(urlPhotoValide)` à la lecture (`vitrine/[id]:51`) — les 3 (déjà posées par ff3b/k9t4). **3 fichiers (`texte-riche.ts`, 2 routes) → séquencer R1/R4.** |
| T2 | INFO | grep `dangerouslySetInnerHTML` → **5/5** sites passent par `rendreTexteRiche` (`vitrine/[id]:64`, `vitrine/informations:52`, `pages-publiques/nouveau:82`, `page-publique-form:126`, `store/charte:21`) ; `texte-riche.ts:7-14,17` (échappement **avant** transformation) ; titres en enfants React ; `page-docs-api.ts:5-11` + test | **XSS stockée = 0 faille sur tout le périmètre** : échappement systématique avant toute transformation, aucun `innerHTML` brut (grep 0), aucun contexte attribut/href hors `data-url` constant et testé. Conforme à la note du brief (« Pages publiques : XSS, échappement `texte-riche` ») — **l'unique zone grise est T1 (URLs photo), pas le texte**. | Rien à corriger côté texte ; T1 pour les URLs. |
| T3 | **P2** *(gré du modèle T2 ; k9t4 #10 = P3)* | glob `src/**/route.test.ts` → **13 fichiers, 0 sur le périmètre** ; `src/app/api/pages-publiques/**/*.test.ts` → 0 ; helpers testés : `page-docs-api.test.ts` (2), `pages-publiques-quota.test.ts` (6) | **0 test sur les 7 handlers** : une régression retirant `verifierDroit` (`route.ts:30/41`, `[id]:20`, `renouveler:28`, `upload:28`), le 404, le quota ou l'échappement de la page de doc passerait lint/typecheck/build sans échec. Seul le **helper** de la page de doc a un test XSS, seule la **lib** de quota a ses 6 tests. | 1 `route.test.ts` par route (modèle `cles-api/route.test.ts`) : 401/403 par rôle (dont `mc`/`pilotage`/`artiste` 403), 400 (JSON/date/URL invalide), 404, 201/204, quota 409, non-régression « PATCH n'écrase pas `publie` » (C2) et « `\n` rejeté » (T1). |
| T4 | **P3** *(antériorité 3ouu P3-4, c411, 4b17 P2-2 — confirmé)* | `joursValiditePages()` en **3 copies** (`route.ts:24-27`, `renouveler:9-12`, `stripe/webhook:125-128`) ; `maxPhotosParPage()` en **2 copies** (`route.ts:18-21`, `[id]:11-14`) ; toutes `Number(env)` sans garde | **Helpers d'env dupliqués 5 fois** sans validation : toute correction de B4/D3 devra toucher **toutes les copies à l'unisson** sinon les quotas/validités **divergent silencieusement** entre création, PATCH, renouvelement et webhook Stripe. | `src/lib/quotas-pages.ts` unique (`entierEnv` + defaults documentés) — **GO partagé avec B4/D3** (3-4 fichiers). |
| T5 | INFO | Étape 0 : `docs/lock-audit-c411-pages-gardes.md:4-6` (statut `locké`) | **Aspect UI EXCLU par lock actif** : les pages RSC `/pages-publiques` et `/pages-publiques/[id]` (liste/fiche **sans garde de rôle visible** — même motif que T1 du rapport modèle) relèvent du lock c411 en cours (« gardes d'authentification des Server Components `src/app/**/page.tsx` ») → **non auditées ni comptées ici**. Signalé à COORD1 pour recouvrement : si le lock c411 ne couvre pas la famille, un arbitrage est nécessaire. | Recoupler avec c411 avant tout constat UI ; ne pas lancer un 2e agent sur `src/app/pages-publiques/*.page.tsx` (R1/R4). |
| T6 | INFO | Étape 0 + greps (`console`, secret, `Host`) sur le périmètre | **Contrats sains** : méthodes GET/POST/PATCH/DELETE seulement (405 Next), **100 % requêtes Drizzle paramétrées**, **0 `console.*`/secret/token** renvoyé, **0 PII** dans les réponses (tables sans champ personnel), 400 `{error}` FR sur les zod, audit transactionnel **1/5 écritures** (DELETE seul — cf. B6/C6/D5), zod strip sans mass assignment, `/api/docs` et `/uploads` seuls publics et assumés. | — |

---

## Divergences de sévérité avec les audits antérieurs (pour arbitrage COORD1)

| Constat | Ici | Avant | Écart / justification |
|---|---|---|---|
| `request.json()`/`formData()` non protégé (B3, C4, E2) | **P3** | lot 25/hdz4 = P2 ; modèle A3 = P3 | Gré du **modèle assigné** (route authentifiée, convention d'erreur) |
| `id` non UUID (C5, D4) | **P3** | hdz4/v0hf = P2 | Idem — fail-closed 500 sans donnée exposée ; modèle B5 = P3 |
| GET liste non borné (B2) | **P3** | c411 E2 = **P2** | Gré modèle (A2/C2 = P3) ; arbitrage possible (c411 a gradué P2) |
| `date` sans `dateSchema` (B8, C3) | **P2** | k9t4 #4 = P2 ; az2a = non coté ; 9swh = P3 | Aligné **k9t4** : saisie plausible → 500 + convention AGENTS violée explicitement ; modèle A7 (regex présente, calendrier seul faible) = P3, mais ici **aucun format** → maintien P2 |
| 0 test de route (T3) | **P2** | k9t4 #10 = P3 ; modèle T2 = P2 | Gré **modèle** ; arbitrage possible |
| `urlPhotoValide` smuggling `\n` (T1) | **P2** | ff3b = P2 ; k9t4 #11 = P2 | Aligné (3 audits concordants) |
| Création/édition sans audit (B6, C6, D5) | **P2** (B6) / **P3** (C6, D5) | 9swh P2-4 = P2 (création) | P2 sur la **création** (contenu publié anonymement sans trace), P3 sur modification/prolongation ; arbitrage possible vers P2 uniforme |
| `Host` → success_url (D2) | **P2** | y9ra = « enjeu » non coté dans l'extrait | Coté P2 : précondition = rôle `ecriture` (2 rôles) + chaîne monétique, pas de condition rare |

---

## Bilan global (chiffres exacts)

- **Périmètre retenu** : **5 fichiers `route.ts`**, **310 lignes** (15 + 86 + 68 + 79 + 62), **7 handlers** (GET ×1, POST ×4, PATCH ×1, DELETE ×1) ; **0 route API exclue pour lock** ; **1 aspect UI exclu** (lock actif `c411-pages-gardes`, cf. T5) ; périmètre primaire **présent** (2/2 sous-périmètres, aucun repli nécessaire).
- **Locks** : **94 fichiers `docs/lock-*.md`** scannés (84 → 92 → 93 → **94** pendant l'audit, volatils), **7 actifs / 87 libérés** ; **grep périmètre (`api/docs|pages-publiques|texte-riche|page-docs`) dans les 94 → 0 occurrence** → **aucune route API exclue** ; 1 lock actif à portée **UI seulement** (`lock-audit-c411-pages-gardes` = `src/app/**/page.tsx`). Les 3 locks dédiés à la famille (`pages-publiques-upload`, `-renouveler`, `-quota`) sont **absents du scan final** (libérés après livraison y9ra/3ouu).
- **`docs/coord-audit-docs-20261230.md`** : **absent** au lancement (`Test-Path` → `False`) → création autorisée, **seul fichier créé** ; `coord-audit-documents-stockage-20261230.md` = famille `documents` (GED), **non recoupée**.
- **Antériorité** : **10 sources** (k9t4 `[id]` 0P1/5P2/6P3 ; 9swh création + `[id]` ; y9ra upload + renouveler ; 3ouu quota (TOCTOU/env/dup) ; c411 E1/E2 ; 4b17 P1-B `calculerExpiration` ; az2a date + contenu ; ff3b `texte-riche` ; 9hol contenu borné ; lcln sniffing) — **tous leurs P1/P2 encore ouverts** (revérifiés par lecture du code), plus les validations antérieures conservées : `/api/docs` public = voulu (3ouu:133), XSS texte = sain (9hol/az2a).
- **Constats du présent audit : 39 au total → 0 P1 · 10 P2 · 19 P3 · 10 INFO.**
  - **P1 (0)** : aucun — la famille est petite, fortement auditée, RBAC en tête sur 7/7 handlers, aucune PII, XSS texte étanche ; tous les constats restants exigent une condition précise (env malformée, concurrence, rôle `ecriture`, octet de contrôle).
  - **P2 (10)** : **B4/D3** (env `process.env` brut contournant `env.ts` → fail-open plafond payant / `RangeError` 500, 9swh+c411+4b17) ; **B5** (TOCTOU quota `count()`→insert sans transaction, 3ouu) ; **B6** (création de contenu public sans audit, 9swh P2-4) ; **B8/C3** (`date` sans `dateSchema` → 500 `22007` sur saisie plausible, k9t4 #4) ; **C2** (PATCH remplacement total : `publie ?? true` **republie de force**, photos/date effacées, k9t4) ; **D2** (`Host` → `success_url` open-redirect post-paiement, y9ra) ; **T1** (smuggling `\n` URLs photo : quota contourné + lignes non validées servies en `<img>`, ff3b+k9t4) ; **T3** (0 test sur les 7 handlers, gré modèle).
  - **P3 (19)** : `request.json()`/`formData()` non protégé ×3 (B3, C4, E2) ; `id` non validé UUID ×3 (C5, D4, et C5 pour le DELETE) ; erreurs non capturées ×4 (B9, C7, D6, E5) ; GET liste non borné (B2) ; DELETE sans `verifierDroit` en tête (C8) ; POST non idempotent (B7) ; contenu public non borné (B10) ; PATCH/renouveler sans audit ni verrou `version` (C6, D5) ; upload : corps parsé avant contrôle de taille (E3) + MIME déclaratif sans sniffing (E4) ; helpers env dupliqués 5× (T4) ; page `/api/docs` : CDN sans SRI/CSP (A4) → **3+3+4+1+1+1+1+2+1+1+1+1 = 19**.
  - **INFO (10)** : A1, A2, A3 (route docs), B1, C1, D1, E1 (points solides RBAC/404 des 4 routes pages-publiques), T2 (XSS texte 0 faille), T5 (aspect UI exclu lock c411), T6 (contrats sains).
  - **Contrôle** : Route A 0/0/1/3 (=4) + Route B 0/4/5/1 (=10) + Route C 0/2/5/1 (=8) + Route D 0/2/3/1 (=6) + Route E 0/0/4/1 (=5) + transversaux 0/2/1/3 (=6) = **0 P1 / 10 P2 / 19 P3 / 10 INFO = 39 constats** (somme : 4+10+8+6+5+6 = **39**).
- **Réponse au brief** : **Auth/RBAC** — `/api/docs` **publique assumée et confirmée minimale** (HTML statique 0 donnée, échappé, testé, `noindex`, hors `PREFIXES_RBAC` = cohérent), `pages-publiques` **7/7 contrôlés** (préfixe RBAC présent, MATRICE 2 rôles, DELETE contrôlé dans le helper = P3 convention) ; **Validation** — zod **3/3**, dates **`AAAA-MM-JJ` 0/2** (sans `dateSchema` → 500), `request.json()` **canonné 0/2**, `id` UUID **0/4**, GET bornés **1/2** (liste non bornée) ; **Écritures** — 404 par comptage **3/3**, idempotence faible (pas de `version` sur la table, POST sans clé de rejeu), audit transactionnel **1/5** (DELETE seul) + **TOCTOU quota** ; **Exposure** — **0 PII**, **XSS texte = 0 faille** (échappement `texte-riche` vérifié 5/5), 1 brèche URL-photo (T1), méthodes GET/POST/PATCH/DELETE, **0 test sur les routes**, 0 rate-limit (INFO repo).
- **GO requis avant tout code** : B4/D3/T4 (helper `entierEnv` — 5 copies), B6/C6/D5 (audit de la famille + colonne `version` éventuelle), B10/C2 (`pagePubliqueSchema` : fusion PATCH + `.max()`), T1 (`urlPhotoValide` + quota re-découpé + filtre lecture), D2 (origine Stripe — arbitrage 3 routes), B8/C3 (passage à `dateSchema`).
- **Aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question utilisateur.**
