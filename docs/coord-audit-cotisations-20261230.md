# Audit P1 lecture seule — Routes `src/app/api/cotisations/**` (2026-12-30)

- **Périmètre** : zone GO paiements/cotisations, routes `src/app/api/cotisations/**` (3 fichiers `route.ts`, 6 handlers), modèle `docs/coord-audit-parametres-api-20261230.md`.
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question posée à l'utilisateur. **Seul fichier créé : `docs/coord-audit-cotisations-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).
- **Légende** : **P1** = exploitable sans condition rare · **P2** = faille réelle sous conditions précises (ou défaut fonctionnel déterministe, tel que précisé) · **P3** = robustesse/convention·sécurité défensive · **INFO** = documentation/comportement assumé.

---

## Étape 0 — Arbre exact des routes et contrôle des locks

### Arbre (glob `src/app/api/cotisations/**`, 3 fichiers `route.ts`, 6 handlers)

```
src/app/api/cotisations/
├── route.ts                        GET (L8-14) / POST (L16-34)
└── [id]/
    ├── route.ts                    GET (L10-22) / PATCH (L24-51) / DELETE (L53-58)
    └── paiement/
        └── route.ts                POST (L15-76)
```

Aucun autre fichier dans l'arbre. Consommateurs UI : `src/app/cotisations/cotisation-form.tsx:35-36,110` (POST racine, PATCH `[id]`, DELETE via `BoutonSuppression`) et `src/app/cotisations/[id]/lien-paiement.tsx:19` (POST `paiement`). **Aucun appelant UI du GET liste** (les pages RSC lisent la DB directement : `src/app/cotisations/page.tsx:17`, `src/app/cotisations/[id]/page.tsx:19`).

### Contrôle des locks — scan LIVE (y compris untracked `??`)

- **`git status --porcelain`** : 17 locks **untracked** (`lock-audit-3ouu-cles-api-route`, `lock-audit-3ouu-webhooks-abonnements-route`, `lock-audit-brevo-reserver-envoi-postfix`, `lock-audit-e9ad-lieux-id-route`, `lock-audit-hdz4-chatter-pieces-jointes`, `lock-audit-hdz4-chatter-racine`, `lock-audit-hdz4-couverture-rbac`, `lock-audit-hdz4-utilisateurs-mentionnables`, `lock-audit-k9t4-lieux-id`, `lock-audit-licence-verifier-postfix`, `lock-t036-brevo-quota`, `lock-t037-erreurs`) + 5 locks trackés modifiés — **tous analysés**.
- **`grep cotisation` (insensible casse) dans TOUS les `docs/lock-*.md` (trackés + untracked)** → **0 occurrence**.
- **`grep api/cotisations|paiement` dans tous les `docs/lock-*.md`** → **0 occurrence**.
- **`grep finance|stripe|stripe` dans les locks** → 3 fichiers seulement : `lock-audit-4035-stripe-lib` (cible `src/lib/stripe.ts`, **statut locké**), `lock-audit-4035-stripe-webhook` (cible `src/app/api/stripe/webhook/route.ts`, **libéré**) et `lock-audit-hdz4-echeances-financements-id` (cibles `echeances/[id]` + `financements/[id]`) — **aucun ne couvre `src/app/api/cotisations/**`**.
- **Lock fantôme** : `docs/handoff-coordinateurs.md:22` cite `docs/lock-lot25-finance-budget-cotisations-echeances-financements-paiements.md` — **ce fichier n'existe pas** (glob 0 résultat, idem glob `**/lock*.md` : 46 fichiers, tous sous `docs/`).
- **Lock actif adjacent à connaître** : `lock-audit-4035-stripe-lib` (statut `locké`) vise `src/lib/stripe.ts`, importé par `cotisations/[id]/paiement/route.ts:6` — lu ici uniquement comme contexte, **aucune modification proposée sur ce fichier** (mes recommandations F1/F2 visent la route elle-même).

**Résultat : 0 route exclue, aucun conflit de lock, périmètre intégralement auditable (3/3 fichiers, 6/6 handlers).**

---

## Méthode et contexte d'architecture (indispensable à la lecture des constats)

- **Fichiers lus (intégral)** : les 3 routes ; en contexte : `src/lib/autorisation.ts` (MATRICE `cotisations` L80-84, `verifierDroit`), `src/lib/validation.ts` (`dateSchema` L7-9, `champVersion` L15-17, `cotisationSchema` L187-192, `validerCorps` L739-751), `src/lib/ecriture-auditee.ts` (`creerAvecAudit` L34-52, `modifierAvecAudit` L70-117, `supprimerAvecAudit` L138-167), `src/lib/api.ts` (`supprimerParId` L17-41), `src/lib/rbac-middleware.ts` (113 l.), `src/lib/stripe.ts` (L8-16), `src/proxy.ts` (`CHEMINS_PUBLICS` L8+), `src/db/schema-metier.ts` (L337-346), `src/app/api/stripe/webhook/route.ts` (L172-200, confirmation du paiement), `drizzle/*.sql` (grep `cotisations`), UI : `cotisation-form.tsx` (116 l.), `lien-paiement.tsx` (53 l.).
- **Grille** : 1) auth/RBAC + scoping, 2) finance (montants serveur, idempotence, comptage lignes), 3) validation zod + dates + erreurs JSON, 4) exposition (fuite, méthodes, suppressions, pagination).
- **Le fait central** : les 6 handlers sont **triple protégés** :
  - `src/proxy.ts:8-63` : `/api/cotisations` n'est **pas** dans `CHEMINS_PUBLICS` → 401 en amont sans session valide ;
  - `src/lib/rbac-middleware.ts:24` : préfixe présent dans `PREFIXES_RBAC` → table `cotisations`, `correspond()` (L73-75) couvre les 3 fichiers dont `…/paiement` ; `droitPourMethode` (L77-90) GET→lecture, POST/PATCH→ecriture, DELETE→suppression, **cohérent** avec les droits réellement appelés dans les routes ;
  - chaque handler appelle `verifierDroit(...)` en tête (saunt DELETE, délégué à `supprimerParId` → `api.ts:23-24`).
- **MATRICE `cotisations`** (`autorisation.ts:80-84`) : `administrateur` 3 droits, `gestionnaire` lecture+écriture (**pas** de suppression), `pilotage` lecture seule ; `mc`/`artiste`/`editeur` absents → deny-by-default (aucun droit ad hoc codé dans les routes).

---

## Route A — `GET /api/cotisations`

`src/app/api/cotisations/route.ts` (34 lignes, handler GET L8-14)

### Points solides

- `verifierDroit(request, "cotisations", "lecture")` en tête (`route.ts:9-10`) + double filet proxy/RBAC central.
- Réponse = lignes complètes mais **aucune fuite au-delà des droits** : seuls `administrateur`/`gestionnaire`/`pilotage` passent la MATRICE, tous légitimes sur des données financières membres.
- Aucun paramètre de requête lu (aucune injection, aucun tri/filtre pilotable par le client).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A1 | **P3** | `route.ts:12` | **GET sans pagination ni filtre** : `db.select().from(cotisations)` — table non bornée (une ligne par adhérent × année, croissance indéfinie) ; payload entier sérialisé à chaque appel. Endpoint **sans appelant UI** (les pages lisent la DB en RSC, `page.tsx:17` / `[id]/page.tsx:19`) : surface exposée inutilement, mais restreinte aux 3 rôles finances. | Paginer (`limit`/`cursor`) ou retirer le GET liste si aucun client API ne le consomme ; à défaut, documenter l'usage attendu. |
| A2 | INFO | `route.ts:9-10` | Auth/RBAC et absence de fuite conformes : 401/403 JSON, pas de secret, pas d'agrégat. | — |

**Route A : 0 P1 / 0 P2 / 1 P3 / 1 INFO.**

---

## Route B — `POST /api/cotisations`

`src/app/api/cotisations/route.ts` (34 lignes, handler POST L16-34)

### Points solides

- `verifierDroit(request, "cotisations", "ecriture")` en tête (`route.ts:17-18`) + double filet proxy/RBAC.
- Validation zod complète → 400 `{ error }` (`route.ts:20-23`) : `adherentId` uuid (`validation.ts:188`), `annee` int bornée 2000-2100 (L189), `montant` nonnegative (L190), `datePaiement` **`dateSchema` AAAA-MM-JJ** nullable/optional (L191, regex `validation.ts:7-9`) — dates conformes à la convention AGENTS.
- Écriture + audit **atomiques** dans une transaction (`ecriture-auditee.ts:40-51`) ; mapping camelCase→snake_case explicite (`route.ts:27-30`) ; Drizzle paramétré (aucun `raw`).
- 201 avec la ligne créée, rôle limité aux finances.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B1 | **P3** | `route.ts:20` | **`await request.json()` hors `try/catch`** : corps vide/JSON malformé → exception → **500** hors convention `{ error }` (AGENTS.md « Erreurs JSON »). Même motif que le P3 B2 du modèle (`parametres-api`) ; le patron 400 existe déjà (`src/app/api/cles-api/route.ts:73-81`, `contacts/[id]/route.ts:24`, `auth/login/route.ts:34`). | `try { … } catch → 400 {"error":"Corps JSON invalide"}` ; idéal : helper partagé `lireCorps(request)`. |
| B2 | **P3** | `route.ts:26-31` | **FK `adherentId` non gérée** : uuid valide mais adhérent inexistant/supprimé (sélecteur `cotisation-form.tsx:62-77` périmé entre rendu et soumission) → violation FK (`0000_neat_darkstar.sql:236`) non catchée → **500** au lieu de 400/409 JSON. | Vérifier l'existence de l'adhérent (400) ou mapper la FK (code 23503) → 409/400 via un helper type `estViolationContrainteFk` (`erreurs-postgres.ts`). |
| B3 | **P3** | `route.ts:29` ; `validation.ts:190` ; `schema-metier.ts:343` | **`montant` non plafonné ni décimale bornée** : `z.number().nonnegative()` sans `.max()`, sans contrainte de précision monétaire ; `numeric` sans précision/échelle déclarée — valeurs `1e21` acceptées (même constat `g2xx-report.md:110`, non corrigé). Aucune colonne `devise` sur `cotisations` → devise **EUR implicite** jamais formalisée ; impact aval : `Math.round(Number(montant)*100)` côté Stripe (`paiement/route.ts:65`). | Borner (`z.number().nonnegative().max(…)` + décimales ≤ 2) et documenter la devise EUR (ou ajouter la colonne, migration additive). |
| B4 | INFO | `route.ts:17-18,20-23,26-33` | RBAC, zod→400 JSON, audit transactionnel, 201, aucun champ auto-déclaré côté finance (les montants viennent du form, usage métier assumé : saisie manuelle d'un montant + `datePaiement` = marquer payée à la main, tracé dans `audit_log`). | — |

**Route B : 0 P1 / 0 P2 / 3 P3 / 1 INFO.**

---

## Route C — `GET /api/cotisations/[id]`

`src/app/api/cotisations/[id]/route.ts` (59 lignes, handler GET L10-22)

### Points solides

- `verifierDroit(request, "cotisations", "lecture")` en tête (L11-12) + double filet proxy/RBAC.
- `.limit(1)` (L15), 404 JSON « Introuvable » si absent (L17-19), requête paramétrée Drizzle.
- Réponse limitée aux colonnes de la table (pas de jointure, pas de donnée d'autres rôles).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| C1 | **P3** | `route.ts:14-15` | **`id` non validé UUID** : `eq(cotisations.id, id)` avec n'importe quelle chaîne → erreur PG `22P02` hors try → **500 non JSON** (écart convention AGENTS ; fail-closed, aucune donnée exposée). Même motif sur le PATCH (D3), le DELETE (E2) et le `paiement` (F3) — déjà signalé `g2xx-report.md:90`, `9hol-report.md:106`, non corrigé. | Valider `id` en `z.string().uuid()` en tête de route (400/404 JSON) ; idéalement helper partagé pour les routes `[id]`. |
| C2 | INFO | `route.ts:11-12,17-19` | RBAC, 404 propre, pas de fuite (message identique quel que soit le rôle lecteur). | — |

**Route C : 0 P1 / 0 P2 / 1 P3 / 1 INFO.**

---

## Route D — `PATCH /api/cotisations/[id]`

`src/app/api/cotisations/[id]/route.ts` (59 lignes, handler PATCH L24-51)

### Points solides

- `verifierDroit(request, "cotisations", "ecriture")` en tête (L25-26) + double filet proxy/RBAC.
- **Verrouillage optimiste** : `champVersion` exigé (`validation.ts:15-17`) + `modifierAvecAudit` (L36-41) → 404 si ligne absente, **409 + état actuel** si version périmée (`ecriture-auditee.ts:87-89,100-105` : **comptage lignes correct**, 0 ligne = conflit/introuvable, jamais de succès silencieux) ; audit avant/après transactionnel.
- Validation zod complète (idem B : dates `AAAA-MM-JJ`, montant nonnegative) → 400 `{ error }`.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| D1 | **P2** | `route.ts:30` vs `src/app/cotisations/cotisation-form.tsx:42-47` | **Défaut fonctionnel déterministe : l'édition est cassée depuis l'UI.** Le PATCH exige `version` (`cotisationSchema.extend(champVersion)`, requis non optionnel) mais le formulaire n'envoie que `{adherentId, annee, montant, datePaiement}` — **jamais `version`** (grep : le seul appelant PATCH de la route est ce form) → **400 systématique** pour toute modification d'une cotisation existante, affiché en message générique (L50-52). Même famille de défaut que `e9ad-audit-mouvements-id-report.md:152` (formes financiers sans `version`). Pas une faille de sécurité (échec sûr), mais perte de fonctionnalité de la zone GO. | Ajouter `version: cotisation.version` au body (référence `contacts/[id]/contact-form.tsx:99`), ou rendre `version` optionnel avec repli de lecture serveur si non fourni. |
| D2 | **P3** | `route.ts:30` | **`await request.json()` hors `try/catch`** → 500 au lieu de 400 sur corps invalide (idem B1). | Même fix que B1. |
| D3 | **P3** | `route.ts:28` | **`id` non validé UUID** → 500 `22P02` (idem C1). | Même fix que C1. |
| D4 | INFO | `route.ts:25-26,36-50` | RBAC, 404/409 propres, audit transactionnel, verrou optimiste ; `adherentId`/`annee` réassignables librement — normalisé par T1 (unicité absente). | — |

**Route D : 0 P1 / 1 P2 / 2 P3 / 1 INFO.**

---

## Route E — `DELETE /api/cotisations/[id]`

`src/app/api/cotisations/[id]/route.ts` (59 lignes, handler DELETE L53-58)

### Points solides

- Droit `suppression` vérifié **dans** `supprimerParId` (`api.ts:23-24`) : `gestionnaire` n'a pas ce droit (`autorisation.ts:82`) → 403, **cohérent** avec le filet central (`rbac-middleware.ts:85-86` DELETE→suppression) — pas de droit ad hoc.
- Comptage lignes exact : 404 si absent (`api.ts:29-30`), **409** si FK rattachée (`api.ts:31-37`) — couvre bien `cotisations_adherent_id_adherents_id_fk` (`0000:236`) et `releves_bancaires_lignes_cotisation_id` (`0025:38`) ; 204 vide sinon ; audit « avant » transactionnel (`ecriture-auditee.ts:144-166`).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| E1 | **P3** | `route.ts:57` | **`id` non validé UUID** → 500 `22P02` (idem C1) avant même l'audit. | Même fix que C1. |
| E2 | INFO | `route.ts:53-58` ; `api.ts:17-41` | Suppression conforme 404/409/204, audit, aucun droit ad hoc, méthode DELETE seule (PUT → 405 Next). | — |

**Route E : 0 P1 / 0 P2 / 1 P3 / 1 INFO.**

---

## Route F — `POST /api/cotisations/[id]/paiement`

`src/app/api/cotisations/[id]/paiement/route.ts` (76 lignes, handler POST L15-76)

### Points solides

- `verifierDroit(request, "cotisations", "ecriture")` en tête **avant** toute lecture DB/appel Stripe (L19-20) + double filet proxy/RBAC.
- **Aucun paramètre monétaire côté client** : `annee`/`montant` lus en base (L33-34), `unit_amount` calculé **côté serveur** (L65), devise fixe `"eur"` (L61), `metadata` minimale `{type:"cotisation", cotisationId}` (L70) — rien de falsifiable envoyé à Stripe.
- **La route ne constate jamais le paiement** (engagement L13-14 respecté) : seul le webhook signé passe la cotisation à `payée`, avec **garde atomique** `isNull(cotisations.datePaiement)` (`stripe/webhook/route.ts:191-199`) → rejeu Stripe inoffensif.
- Gardes 404 (L44-46) / **409 déjà payée avant tout appel Stripe** (L47-52) ; messages génériques, aucune donnée Stripe/DB détaillée ; requête paramétrée Drizzle, projection de colonnes minimale (L31-37).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| F1 | **P2** | `route.ts:54,71-72` | **URLs de redirection Stripe construites depuis l'en-tête `Host` non validé** : `origine = \`https://${request.headers.get("host")}\`` → `success_url`/`cancel_url` sur domaine potentiellement influençable (proxy mal configuré ou en-tête réécrit) → **redirection de fin de paiement vers un site tiers** (phishing post-paiement crédible, le lien étant transmis à l'adhérent par l'équipe, `lien-paiement.tsx:45-48`). Déjà relevé `9hol-report.md:103` (C-P2-1), **non corrigé**. Aucun secret dans l'URL. | Construire l'origine depuis une variable d'env de base publique (`NEXT_PUBLIC_URL`/`APP_URL`) ou valider `Host` contre une allow-list (patron `correspond()` de `rbac-middleware.ts:73-75`) → 400 sinon. |
| F2 | **P2** | `route.ts:47-52` puis `L55-73` | **TOCTOU : double session Stripe pour la même cotisation → double encaissement possible.** Garde `datePaiement` (L47) puis `checkout.sessions.create` (L55) **sans transaction, sans verrou, sans `idempotencyKey`** : deux requêtes concurrentes (double-clic, retry) passent toutes les deux la garde et créent deux sessions. Si l'adhérent règle les deux, le webhook ne marque payée qu'une seule fois (garde `isNull`, `webhook/route.ts:197`) → **deux prélèvements, un seul état « payée », aucun remboursement automatique** (grep `refund` dans `src/` : 0 mécanisme). Déjà relevé `9hol-report.md:104` (C-P2-2), **non corrigé**. | Passer une `idempotencyKey` dérivée de `cotisation.id` à `sessions.create`, ou réserver la génération (SELECT…FOR UPDATE / table d'unicité `cotisationId` non soldée) ; documenter que seul le webhook fait foi. |
| F3 | **P3** | `route.ts:29,41` | **`id` non validé UUID** → `22P02` → 500 non JSON (idem C1). | Même fix que C1. |
| F4 | **P3** | `route.ts:22-27` | **Stripe non configuré → `500` au lieu de `503`** + message exposant le **nom de variable** `STRIPE_SECRET_KEY` au client (fuite technique mineure ; la variable elle-même n'est pas exposée). Dégradation silencieuse attendue par AGENTS = message d'erreur métier, statut de service indisponible. | 503 `{ error: "Paiement en ligne indisponible." }` sans nom de variable (log serveur seul). |
| F5 | **P3** | `route.ts:55-73,65` | **`sessions.create` sans `try/catch`** : erreur Stripe (réseau, refus API, `unit_amount` invalide) → **500 non JSON**, pas de `{ error }`, pas de journal. Cas concret : `montant = 0` est accepté par `cotisationSchema` (`nonnegative`, `validation.ts:190`) → `unit_amount: 0` refusé par Stripe en 500. | `try/catch → { error }` 502/500 JSON ; exiger `Number(montant) > 0` avant l'appel (garde 400/409). |
| F6 | **P3** | `route.ts:55-73` | **Aucune écriture d'audit** pour la génération du lien de paiement, alors que le reste de la famille audite toutes ses écritures (`[id]/route.ts:36,58`, `route.ts:26`) : qui a émis le lien, quand, pour quelle cotisation → **non corrélable** dans `audit_log` en cas de litige (« ce lien n'a pas été généré par nous »). | `consignerAudit(request, {action:"creation", table:"cotisations", entiteId:id, …})` après `sessions.create`, hors chemin critique (catch + log). |
| F7 | INFO | `route.ts:19-20,44-52,61,70` | RBAC, 404/409, montants serveur, devise fixe, metadata minimale, route qui ne constate pas le paiement, aucune injection SQL — tout conforme. | — |

**Route F : 0 P1 / 2 P2 / 4 P3 / 1 INFO.**

---

## Constats transversaux (toutes routes)

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| T1 | **P1** | `cotisations/route.ts:26-31` (POST) + `cotisations/[id]/route.ts:36-41` (PATCH) + `src/db/schema-metier.ts:337-346` + `drizzle/` (grep `cotisations` : **0 `UNIQUE`/index unique**, seuls ajouts FK `0000:236` et `version` `0031:23`) | **Aucune unicité `(adherent_id, annee)` et aucune idempotence d'écriture → double POST = double cotisation.** `creerAvecAudit` insère sans vérification d'existence ; le PATCH réécrit `adherentId`/`annee` librement et peut donc **créer** un doublon comme le POST (double-clic, retry réseau, onglets multiples : conditions non rares). Impact : **comptabilité/trésorerie faussée** (double recette, rapprochement bancaire ambigu via `releves_bancaires_lignes.cotisation_id`, stats membres), aucun garde-fou applicatif (l'UI ne teste pas l'existence année/membre : `cotisation-form.tsx` sans appel HEAD/GET). Déjà relevé P1 par `l79q-report.md:23-27` et `g2xx-report.md:83-85` — **non corrigé à ce jour**. | Migration **additive** `CREATE UNIQUE INDEX … ON cotisations (adherent_id, annee)` + `schema-metier.ts` `unique().on(...)` ; dans les routes, capturer 23505 → **409** (le helper `estViolationUnicite` existe déjà : `erreurs-postgres.ts:3,17`, réutilisé `utilisateurs/route.ts:64`). Arbitrage COORD1 requis (migration = écriture hors périmètre de cet audit). |
| T2 | **P3** | glob `src/**/cotisations*.test.ts` → **0 fichier** ; grep `api/cotisations` dans `src/**/*.test.ts` → **0** | **Zéro test de route cotisations** : une régression retirant `verifierDroit` (`route.ts:9/17/25`, `paiement:19`) ou la garde 409 passerait lint/typecheck/build sans échec. Les helpers sont couverts (`ecriture-auditee.test.ts`, `api.test.ts`, `autorisation.test.ts`, `validation.test.ts`) mais pas les 6 handlers. | Tests unitaires des handlers avec `verifierDroit`/`db`/`obtenirStripe` stubés (pattern `vi.mock` existant, ex. `store/commandes/[id]/route.test.ts`) : 401/403 par rôle, 400 (corps invalide, version manquante), 404, 409 (doublon, déjà payée, FK), 201/200/204, métadonnées Stripe + host rejeté. |
| T3 | INFO | `proxy.ts:8-63` (pas de `/api/cotisations` dans `CHEMINS_PUBLICS`) ; `rbac-middleware.ts:24,73-90` | **Double authentification + filet RBAC central cohérents** : préfixe présent, `correspond()` couvre les 3 fichiers, mapping méthode→droit identique aux droits appelés dans les routes (GET→lecture, POST/PATCH→ecriture, DELETE→suppression — aucune divergence route ↔ filet sur ce périmètre). | — |
| T4 | INFO | arbre Étape 0 | **Méthodes** : GET, POST, PATCH, DELETE uniquement (PUT/autres → 405 Next) ; toutes les erreurs de validation sont JSON `{ error }` (400/401/403/404/409/201/204) **sauf** les 500 listés B1/B2/D2/D3/E1/F3/F5. Aucune suppression en masse, aucun endpoint public. | — |
| T5 | INFO | audits antérieurs `l79q` (route racine), `g2xx` ([id]), `9hol` (paiement) | **État des correctifs** : les constats P1/P2 des audits précédents sur ces 3 routes sont **tous encore ouverts** (unicité, `request.json()`, UUID, Host, TOCTOU, audit de lien) — le présent audit confirme leur non-correction sur le code actuel. | Prioriser T1 (P1) puis F1/F2/D1 (P2) en prochaine vague GO. |

---

## Bilan global (chiffres exacts)

- **Routes du périmètre** : 3 fichiers `route.ts` · **6 handlers** (GET, POST, GET, PATCH, DELETE, POST) · **0 route exclue** (0 lock actif ne couvre `src/app/api/cotisations/**` : grep `cotisation` + grep `api/cotisations|paiement` dans les 46 `docs/lock-*.md` trackés et untracked → 0 occurrence ; lock cité `lock-lot25-finance-…` inexistant ; seul lock voisin actif `lock-audit-4035-stripe-lib` vise `src/lib/stripe.ts`).
- **Constats** : **1 P1 · 3 P2 · 13 P3 · 8 INFO** = **25 constats**.
  - **P1 (1)** : T1 — unicité `(adherent_id, annee)` absente (schéma + 0 index unique en migration) et idempotence d'écriture inexistante → double POST/PATCH = double cotisation, comptabilité faussée ; déjà relevé 2× et non corrigé.
  - **P2 (3)** : D1 (formulaire UI sans `version` → **toute édition de cotisation échoue en 400**, défaut fonctionnel déterministe), F1 (`Host` → URLs Stripe redirectionnelles, phishing post-paiement), F2 (TOCTOU double session Stripe sans `idempotencyKey` → double encaissement sans remboursement auto).
  - **P3 (13)** : A1 (GET liste sans pagination, endpoint sans appelant UI), B1/D2 (`request.json()` hors try/catch → 500), B2 (FK adherentId → 500), B3 (montant non plafonné, devise EUR implicite), C1/D3/E1/F3 (`id` non validé UUID → 500 `22P02`, 4 occurrences), F4 (500 au lieu de 503 + nom de var fuité), F5 (`sessions.create` sans try/catch + `montant=0` → 500), F6 (aucun audit de génération de lien), T2 (0 test de route).
  - **INFO (8)** : A2, B4, C2, D4, E2 (204/404/409 + audit), F7 (montants serveur, webhook seul fait foi), T3 (double filet RBAC cohérent), T4 (méthodes/contrats d'erreur), T5 (correctifs antérieurs ouverts).
- **Finance (grille 2)** : montants du paiement **calculés côté serveur depuis la BDD** (F7) ✅ ; **idempotence des écritures ❌** (T1 P1, F2 P2) ; comptage lignes UPDATE/DELETE → 404/409 **correct** sur PATCH/DELETE (`ecriture-auditee.ts:85,100-105`, `api.ts:28-39`) ✅ ; devise EUR **implicite non formalisée** (B3).
- **Validation (grille 3)** : zod `validerCorps` sur les 3 entrées POST/PATCH ✅ ; dates `AAAA-MM-JJ` via `dateSchema` ✅ ; erreurs JSON **sauf 7 chemins 500** (B1, B2, C1, D2, D3, E1, F3, F5 — dont 4 par `id` non validé).
- **Exposition (grille 4)** : aucun secret, aucune donnée au-delà des rôles finances ✅ ; suppressions 204/404/409 ✅ ; 1 endpoint GET liste sans pagination (A1) ; `Host` non validé (F1).
- **Dette identifiée, hors périmètre de correction ici** : migration d'unicité (T1) → GO COORD1 requis ; `src/lib/stripe.ts` sous lock actif `4035-stripe-lib`.

**Rapport livré en lecture seule : 0 modification de code, 0 lock posé ou libéré, 0 commit, 0 commande npm, 0 question utilisateur.**
