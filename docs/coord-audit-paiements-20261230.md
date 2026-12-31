# Audit P1 lecture seule — Routes `src/app/api/paiements/**` (2026-12-30)

- **Périmètre** : famille racine de paiement réellement présente — `src/app/api/paiements/**` (2 fichiers `route.ts`, **5 handlers**). Modèle : `docs/coord-audit-cotisations-20261230.md`.
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question posée à l'utilisateur. **Seul fichier créé : `docs/coord-audit-paiements-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).
- **Légende** : **P1** = exploitable sans condition rare · **P2** = faille réelle sous conditions précises (ou défaut fonctionnel déterministe, tel que précisé) · **P3** = robustesse/convention·sécurité défensive · **INFO** = documentation/comportement assumé.

---

## Étape 0 — Arbre exact des routes et contrôle des locks

### Arbre (glob `src/app/api/paiements/**`, 2 fichiers `route.ts`, 5 handlers)

```
src/app/api/paiements/
├── route.ts        GET (L9-15) / POST (L17-49)
└── [id]/
    └── route.ts    GET (L10-22) / PATCH (L24-55) / DELETE (L57-63)
```

Aucun autre fichier dans l'arbre. Appelants UI (grep `/api/paiements` dans `src/` → 3 occurrences seulement) : `src/app/paiements/paiement-form.tsx:45` (POST racine / PATCH `[id]`) et `:144` (DELETE via `BoutonSuppression`) ; `src/lib/rbac-middleware.ts:37` (déclaration de préfixe). **Aucun appelant UI du GET liste** (les pages RSC lisent la DB directement : `src/app/paiements/page.tsx:9-20`, `src/app/paiements/[id]/page.tsx:17-21`).

### Contrôle des locks — scan LIVE (y compris untracked `??`)

- **`git status --porcelain`** : 16 locks **untracked** (`lock-audit-3ouu-cles-api-route`, `lock-audit-3ouu-stripe-webhook`, `lock-audit-3ouu-webhooks-abonnements-route`, `lock-audit-c411-sante`, `lock-audit-e9ad-lieux-id-route`, `lock-audit-hdz4-chatter-pieces-jointes`, `lock-audit-hdz4-chatter-racine`, `lock-audit-hdz4-couverture-rbac`, `lock-audit-hdz4-utilisateurs-mentionnables`, `lock-audit-k9t4-cles-api-id`, `lock-audit-k9t4-lieux-id`, `lock-audit-r3x9-api-publique-v1`, `lock-audit-r3x9-proxy` + 3 rapports/locks suivis) + locks trackés modifiés — **tous analysés** ; glob total `docs/lock-*.md` = **53 fichiers**.
- **`grep -i paiement` dans TOUS les `docs/lock-*.md`** (53 fichiers, trackés + untracked) → **0 occurrence** : **aucun lock ne couvre `src/app/api/paiements/**` ni `src/app/paiements/**`**.
- **Locks financiers voisins** : `lock-audit-4035-stripe-lib` (cible `src/lib/stripe.ts`, lu ici uniquement en lecture comme contexte d'import — **aucune modification proposée**), `lock-audit-3ouu-stripe-webhook` (**locké**, cible `src/app/api/stripe/webhook/route.ts` → **non audité ici**), `lock-audit-4035-stripe-webhook` (libéré), `lock-audit-hdz4-echeances-financements-id` (locké, `echeances/[id]` + `financements/[id]`), `lock-t010-audit-store-panier-commander` (libéré) — **aucun ne couvre le périmètre**.
- **Chevauchement à signaler (non bloquant)** : `lock-audit-hdz4-couverture-rbac` (**statut locké**, `docs/lock-audit-hdz4-couverture-rbac.md:6`) a pour périmètre « PREFIXES_RBAC vs routes `src/app/api/**/route.ts` » — il couvre donc *incidemment* la lecture du fichier `src/app/api/paiements/**`, mais comme **constat transversal de couverture RBAC**, pas comme route cible ; aucun lock cible une route `paiements`. Même lecture que le rapport modèle (cotisations) : **0 route exclue**.
- **Famille proche recherchée** : glob `src/app/api/*` → 50 familles ; `abonnements` **n'existe pas** en API (seul `webhooks/abonnements`), `remboursements` **n'existe pas** (grep `remboursement` dans `src/` → 0), `stripe/` existe mais est verrouillé (3ouu) et `store/**`/`cotisations/**` sont déjà audités → **la famille racine de paiement réellement présente est bien `src/app/api/paiements/**`, retenue**.

**Résultat : 0 route exclue, aucun conflit de lock bloquant, périmètre intégralement auditable (2/2 fichiers, 5/5 handlers).**

---

## Méthode et contexte d'architecture (indispensable à la lecture des constats)

- **Fichiers lus (intégral)** : les 2 routes ; en contexte : `src/lib/autorisation.ts` (MATRICE `paiements` L54-58, `verifierDroit` L286-302), `src/lib/validation.ts` (`dateSchema` L7-9, `champVersion` L15-17, `paiementSchema` L135-144, `validerCorps` L739-751), `src/lib/ecriture-auditee.ts` (`creerAvecAudit` L34-52, `modifierAvecAudit` L70-117, `supprimerAvecAudit` L138-167), `src/lib/api.ts` (`supprimerParId` L17-41), `src/lib/rbac-middleware.ts` (113 l.), `src/proxy.ts` (`CHEMINS_PUBLICS` L8-63), `src/lib/whatsapp.ts` (`notifierGroupesWhatsapp` L95-129), `src/db/schema-metier.ts` (L246-260), `drizzle/0000_neat_darkstar.sql:204-242`, `drizzle/0029:70-76`, `drizzle/0031:31` (grep `paiements`), `node_modules/zod/v4/core/schemas.cjs:676-705` (zod 4.6.7), UI : `paiement-form.tsx` (150 l.), `paiements/page.tsx` (61 l.), `paiements/[id]/page.tsx` (43 l.), `paiements/nouveau/page.tsx` (22 l.), `components/bouton-suppression.tsx` (54 l.), audits antérieurs `docs/constats-securite-routes-8-2026-12-28.md:8` et `docs/constats-securite-routes-25-finance-…-2026-12-28.md:60-65,69-71`.
- **Grille** : 1) auth/RBAC + scoping, 2) finance (montants serveur, idempotence, comptage lignes), 3) validation zod + dates + erreurs JSON, 4) exposition (fuite, méthodes, suppressions, pagination).
- **Le fait central** : les 5 handlers sont **triple protégés côté API** :
  - `src/proxy.ts:8-63` : `/api/paiements` n'est **pas** dans `CHEMINS_PUBLICS` → 401 en amont sans session valide (vérifié : aucun préfixe public ne préfixe `/api/paiements`) ;
  - `src/lib/rbac-middleware.ts:37` : préfixe présent dans `PREFIXES_RBAC` → table `paiements`, `correspond()` (L73-75) couvre les 2 fichiers ; `droitPourMethode` (L77-90) GET→lecture, POST/PATCH/PUT→ecriture, DELETE→suppression, **cohérent** avec les droits réellement appelés dans les routes ;
  - chaque handler vérifie `verifierDroit(...)` en tête (L10, L18, L11, L25) — **sauf DELETE**, délégué à `supprimerParId` → `api.ts:23-24` (droit `suppression` vérifié là aussi).
- **MATRICE `paiements`** (`autorisation.ts:54-58`) : `administrateur` 3 droits, `gestionnaire` lecture+écriture (**pas** de suppression), `pilotage` lecture seule ; `mc`/`artiste`/`editeur` absents → deny-by-default (aucun droit ad hoc codé dans les routes).
- **Fait finance structurant** : `paiements` est un **registre comptable manuel**, pas un encaissement : grep `paiements` dans `src/app/api/stripe/webhook/route.ts` → **0** (le webhook Stripe ne touche que les cotisations/pages/abonnements) ; aucun appel Stripe, aucun webhook, aucune transition de statut dans cette famille. Les colonnes `devise`/`tauxChangeId`/`tauxApplique` (`schema-metier.ts:256-258`) ne sont **jamais alimentées** par les routes (liste blanche explicite, `route.ts:27-36` / `[id]/route.ts:37-44`) → devise EUR **implicite**.

---

## Route A — `GET /api/paiements`

`src/app/api/paiements/route.ts` (49 lignes, handler GET L9-15)

### Points solides

- `verifierDroit(request, "paiements", "lecture")` en tête (`route.ts:10-11`) + double filet proxy/RBAC central.
- Aucun paramètre de requête lu (aucune injection, aucun tri/filtre pilotable par le client), requête Drizzle paramétrée, pas de `raw`.
- Réponse = lignes de la table uniquement (aucune jointure, aucun secret, aucun agrégat).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A1 | **P3** | `route.ts:13` | **GET sans pagination ni filtre** : `db.select().from(paiements)` — table non bornée (une ligne par versement × artiste × année, croissance indéfinie), payload entier sérialisé à chaque appel. Endpoint **sans appelant UI** (grep `/api/paiements` : seul `paiement-form.tsx` pour POST/PATCH/DELETE) : surface exposée inutilement, mais restreinte aux 3 rôles finances. Même constat que le rapport modèle A1 (non corrigé ailleurs). | Paginer (`limit`/`cursor`) ou retirer le GET liste si aucun client API ne le consomme ; à défaut, documenter l'usage attendu. |
| A2 | INFO | `route.ts:10-11` | Auth/RBAC et absence de fuite conformes : 401/403 JSON (`autorisation.ts:294,298`), pas de nom de variable secrète, pas de stack. | — |

**Route A : 0 P1 / 0 P2 / 1 P3 / 1 INFO.**

---

## Route B — `POST /api/paiements`

`src/app/api/paiements/route.ts` (49 lignes, handler POST L17-49)

### Points solides

- `verifierDroit(request, "paiements", "ecriture")` en tête (`route.ts:18-19`) + double filet proxy/RBAC → `mc`/`artiste`/`editeur`/`pilotage` refusés (403) avant toute écriture.
- Validation zod → 400 `{ error }` (`route.ts:21-24`) : `evenementId`/`artisteId` uuid nullable (validation.ts:136-137), `referenceFacture`/`role` max 200 (L138,142), `dateVersement` **`dateSchema` AAAA-MM-JJ** nullable (L143, regex `validation.ts:7-9`) — dates conformes à la convention AGENTS.
- Écriture + audit **atomiques** dans une transaction (`ecriture-auditee.ts:40-51`) ; liste blanche de colonnes (aucun champ auto-déclaré, `devise` jamais modifiable) ; Drizzle paramétré.
- Notification WhatsApp **non bloquante et dégradée silencieusement** : `.catch(...)` (`route.ts:42-45`), `whatsappConfigure()` faux → retour immédiat (`whatsapp.ts:19-24,99-101`) — conforme à la règle d'optionnalité d'AGENTS.md.
- Réponse 201 avec la ligne créée ; `NaN`/`Infinity` **rejetés par zod 4** (preuve `node_modules/zod/v4/core/schemas.cjs:686` : `Number.isFinite`) → 400, pas de `Infinity` en base.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B1 | **P3** | `route.ts:21` | **`await request.json()` hors `try/catch`** : corps vide/JSON malformé → exception → **500** hors convention `{ error }` (AGENTS.md « Erreurs JSON »). Même motif que B1 du rapport modèle ; le patron 400 existe déjà (`src/app/api/cles-api/route.ts:73-81`). | `try { … } catch → 400 {"error":"Corps JSON invalide"}` ; idéal : helper partagé `lireCorps(request)`. |
| B2 | **P3** | `route.ts:27-36` ; `schema-metier.ts:248-249` | **FK `evenementId`/`artisteId` non gérées** : uuid valide mais événement/artiste inexistant ou supprimé (sélecteur `paiement-form.tsx:85-103` périmé entre rendu et soumission) → violation FK (`0000_neat_darkstar.sql:241-242`) ou `22P02` non catchés → **500** au lieu de 400/409 JSON. | Vérifier l'existence (400) ou mapper la FK (23503) → 409/400 via un helper type (`erreurs-postgres.ts`). |
| B3 | **P3** | `route.ts:31-32` ; `validation.ts:139-140` ; `schema-metier.ts:251-252` | **Montants non bornés** : `montantSaisi`/`montantCalcule` = `z.number().nullable().optional()` — **sans `.nonnegative()`, sans `.max()`, sans contrainte de précision décimale**, et `numeric` sans précision/échelle déclarée → montant **négatif** ou `1e21` acceptés en écriture. Impact aval direct : `pilotage/page.tsx:198-201` somme `montantCalcule ?? montantSaisi` → KPI « paiements en attente » faussé par une saisie négative. (NaN/Infinity : rejetés, cf. ci-dessus.) | Borner (`z.number().nonnegative().max(…)` + 2 décimales), mapper en 400 ; documenter la devise EUR (implicite, `schema-metier.ts:256`). |
| B4 | **P2** | `route.ts:21-36` ; `drizzle/` (grep `paiements` : **0 `UNIQUE`/index unique**, seuls FK `0000:241-242`, `devise` `0029:70-76`, `version` `0031:31`) | **Aucune idempotence de création → double POST = double ligne comptable.** `creerAvecAudit` insère sans vérification d'existence et sans `idempotencyKey` : double-clic, retry réseau ou onglets multiples (conditions **non rares**) créent deux lignes strictement identiques (même événement, artiste, rôle, montant, date) → double recette dans les KPI `pilotage/page.tsx:198-201` et `mes-paiements/page.tsx:66`, rapprochement ambigu. Aucune clé naturelle d'unicité (contrairement à `cotisations(adherent_id, annee)`) : **un index UNIQUE n'est pas applicable** → la dédup doit se faire à la requête. Aucun appelant UI ne protège contre le double-envoi (`paiement-form.tsx:41-66` : pas de bouton désactivé pendant l'envoi). Déjà listé en recommandation n°5 du rapport lot 25 (`constats-securite-routes-25-…-2026-12-28.md:72`) — **non corrigé**. | Dédup côté serveur : rejet 409 si une ligne identique (évenementId, artisteId, role, montantSaisi, dateVersement) existe déjà, **ou** table de clés d'idempotence / `Idempotency-Key` header ; côté UI, désactiver le bouton pendant l'envoi. Arbitrage COORD1 sur la sémantique exacte (« même versement saisi deux fois » est-il toujours un doublon ?). |
| B5 | **P3** | `route.ts:42-45` ; `whatsapp.ts:69-88,121` | **Contenu utilisateur injecté dans un message sortant** : le texte envoyé aux groupes WhatsApp interpole `cree.role` (`route.ts:44`), champ libre `max(200)` (`validation.ts:138`) **sans filtrage ni échappement** → un `gestionnaire` peut pousser un texte libre (URL auto-liens WhatsApp, faux message d'équipe) dans les groupes de notification financière. Émetteur de confiance et longueur bornée à 200 → pas d'escalade, mais contenu non contrôlé sur un canal externe. | Restreindre `role` à une liste fermée de rôles métier (enum zod) ou n'y mettre que l'id/uuid de la ligne dans le message. |
| B6 | INFO | `route.ts:17-19,21-24,27-36,48` | RBAC, zod→400 JSON, audit transactionnel, 201, liste blanche de colonnes, notification non bloquante : conforme. Saisie **entièrement manuelle** des montants (usage assumé : `montantSaisi` vient du formulaire, aucun calcul serveur) — pas d'encaissement réel côté cette route. | — |

**Route B : 0 P1 / 1 P2 / 4 P3 / 1 INFO.**

---

## Route C — `GET /api/paiements/[id]`

`src/app/api/paiements/[id]/route.ts` (63 lignes, handler GET L10-22)

### Points solides

- `verifierDroit(request, "paiements", "lecture")` en tête (L11-12) + double filet proxy/RBAC → `artiste`/`mc`/`editeur` en 403 (leur accès à leurs propres paiements passe par `/api/moi/paiements`, hors périmètre, scopé par `artiste_id`).
- `.limit(1)` (L15), **404 JSON « Introuvable » si absent** (L17-19), requête paramétrée Drizzle.
- Réponse limitée aux colonnes de la table (pas de jointure).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| C1 | **P3** | `route.ts:14-15` | **`id` non validé UUID** : `eq(paiements.id, id)` avec n'importe quelle chaîne → erreur PG `22P02` hors try → **500 non JSON** (écart convention AGENTS ; fail-closed, aucune donnée exposée). Même motif sur le PATCH (D3), le DELETE (E1) — déjà signalé lot 25 §7 (`constats-securite-routes-25-…:62,69`) et `audit-routes-id-2026-12-28.md:7`, **non corrigé**. | Valider `id` en `z.string().uuid()` en tête de route (400/404 JSON) ; idéalement helper partagé pour toutes les routes `[id]`. |
| C2 | INFO | `route.ts:11-12,17-19` | RBAC, 404 propre, pas de fuite (message identique quel que soit le rôle lecteur). | — |

**Route C : 0 P1 / 0 P2 / 1 P3 / 1 INFO.**

---

## Route D — `PATCH /api/paiements/[id]`

`src/app/api/paiements/[id]/route.ts` (63 lignes, handler PATCH L24-55)

### Points solides

- `verifierDroit(request, "paiements", "ecriture")` en tête (L25-26) + double filet proxy/RBAC.
- **Verrouillage optimiste** : `champVersion` exigé (`validation.ts:15-17`) + `modifierAvecAudit` (L36-45) → 404 si ligne absente, **409 + état actuel** si version périmée (`ecriture-auditee.ts:85,87-89,100-105` : **comptage lignes correct** — 0 ligne = introuvable/conflit, jamais de succès silencieux ; re-`SELECT` de contrôle en cas de course L103-104) ; audit avant/après transactionnel (L107-113).
- Validation zod complète → 400 `{ error }` (L30-33) ; liste blanche de colonnes (L37-44) : `version`, `devise`, `tauxChangeId`, `tauxApplique` **jamais** écrasables depuis le corps.
- 404/409 distincts et JSON (`L47-52`).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| D1 | **P2** | `[id]/route.ts:30` vs `src/app/paiements/paiement-form.tsx:45-59` | **Défaut fonctionnel déterministe : l'édition est cassée depuis l'UI.** Le PATCH exige `version` (`paiementSchema.extend(champVersion)`, requis non optionnel, `validation.ts:15-17`) mais le formulaire n'envoie que `{evenementId, artisteId, role, montantSaisi, referenceFacture, factureRecue, dateVersement}` — **jamais `version`** (grep : le seul appelant PATCH de la route est ce form) → **400 systématique** pour toute modification d'un paiement existant, affiché en message générique (`form.tsx:62-66`). Même famille de défaut que le constat D1 du rapport modèle (cotisations) et la recommandation n°4 du lot 25 (`constats-securite-routes-25-…:71`). Pas une faille de sécurité (échec sûr), mais perte de fonctionnalité de la zone GO. | Ajouter `version: paiement.version` au body (référence `contacts/[id]/contact-form.tsx:99`), ou rendre `version` optionnel avec repli de lecture serveur si non fourni. |
| D2 | **P3** | `[id]/route.ts:30` | **`await request.json()` hors `try/catch`** → 500 au lieu de 400 sur corps invalide (idem B1). | Même fix que B1. |
| D3 | **P3** | `[id]/route.ts:28` | **`id` non validé UUID** → 500 `22P02` (idem C1). | Même fix que C1. |
| D4 | **P3** | `[id]/route.ts:36` ; `schema-metier.ts:248-249` | **FK `evenementId`/`artisteId` non mappées** sur mise à jour → `23503`/`22P02` → **500** (idem B2). | Même fix que B2. |
| D5 | **P3** | `[id]/route.ts:37-44` (`?? null` systématique) ; `paiement-form.tsx:51-59` | **PATCH = réécriture complète : tout champ omis est mis à `null`/`false`.** Le formulaire n'envoie **jamais `montantCalcule`** → chaque édition **écrase `montant_calcule` à `NULL`** (valeur présente en base via `db/seed-demo.ts`/`donnees-demo.ts:95`, affichée `paiements/page.tsx:52`, lue par le KPI `pilotage/page.tsx:200` qui retombe alors sur `montantSaisi`). Toute intégration faisant un PATCH partiel réinitialise silencieusement `role`/montants/`referenceFacture`/`dateVersement`. Déjà listé « Moyenne — écrasement silencieux » au lot 25 §7 (`constats-securite-routes-25-…:64-65,71`) — **non corrigé**. | Soit PATCH réellement partiel (appliquer uniquement les clés présentes, `undefined` = inchangé), soit exiger tous les champs ; au minimum ne pas écraser `montantCalcule` s'il est absent. |
| D6 | INFO | `[id]/route.ts:25-26,36-52` | RBAC, 404/409 propres par comptage de lignes, audit transactionnel, verrou optimiste, liste blanche. | — |

**Route D : 0 P1 / 1 P2 / 4 P3 / 1 INFO.**

---

## Route E — `DELETE /api/paiements/[id]`

`src/app/api/paiements/[id]/route.ts` (63 lignes, handler DELETE L57-63)

### Points solides

- Droit `suppression` vérifié **dans** `supprimerParId` (`api.ts:23-24`) : `gestionnaire` n'a **pas** ce droit (`autorisation.ts:56`) → 403, **cohérent** avec le filet central (`rbac-middleware.ts:85-86` DELETE→suppression) — pas de droit ad hoc codé dans la route.
- Comptage lignes exact : **404 si absent** (`ecriture-auditee.ts:147`), 409 si FK rattachée (`api.ts:31-37`), 204 vide sinon ; audit « avant » transactionnel (L144-166).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| E1 | **P3** | `[id]/route.ts:61-62` | **`id` non validé UUID** → `22P02` → 500 non JSON (idem C1), **avant** même l'audit de suppression. | Même fix que C1. |
| E2 | INFO | `[id]/route.ts:57-63` ; `api.ts:17-41` ; grep `drizzle` `paiements` | Suppression conforme 404/204 + audit ; méthode DELETE seule (PUT → 405 Next). **Aucune table ne référence `paiements` en FK** (grep `paiements` dans `drizzle/` : seules les FK *sortantes* `0000:241-242`, `0029:76`) → le 409 est **structurellement inatteignable** ici : une écriture financière peut être supprimée par un `administrateur`, **tracée** dans `audit_log` (valeurs « avant ») mais sans garde métier ni double validation. | Accepté (rôle `administrateur` seul) ; optionnel : exiger un motif de suppression ou interdire la suppression des lignes avec `dateVersement` renseignée (passage en « annulé » plutôt qu'effacement). |

**Route E : 0 P1 / 0 P2 / 1 P3 / 1 INFO.**

---

## Constats transversaux (toutes routes + UI de la même famille)

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| T1 | **P1** | `src/app/paiements/page.tsx:8-61` (aucune lecture de session), `src/app/paiements/[id]/page.tsx:10-43` (idem), `src/app/paiements/nouveau/page.tsx:7-21` (idem) vs `src/lib/autorisation.ts:54-58` (MATRICE : `mc`/`artiste`/`editeur` **absents**) et `src/proxy.ts:81-101` (le proxy ne contrôle que **la présence** d'une session, jamais le rôle, sur les chemins non publics) | **Bypass RBAC complet de la matrice `paiements` côté UI : les 3 pages RSC ne font aucun contrôle de rôle.** N'importe quel utilisateur authentifié — y compris `artiste`, `mc`, `editeur`, qui sont **deny-by-default** sur la table `paiements` (l'API renvoie pourtant 403) — ouvre `/paiements` et `/paiements/{uuid}` et lit **tous les paiements** : montants saisis/calculés (`page.tsx:51-52`), noms d'artistes et d'événements, `factureRecue`, et sur la fiche : `referenceFacture`, `dateVersement`, `role`, `devise` (`[id]/page.tsx:35-39` → `paiement-form.tsx:24-38`). Seul garde-fou : la **liaison de navigation** masque le lien (`barre-navigation.tsx:16` + `:139 estAutorise(role,…,"lecture")`) — l'accès direct par URL/refresh n'est pas protégé. Contraste : les pages `pilotage/page.tsx:74` et `parametres-financiers/page.tsx:17` appliquent **bien** un garde de rôle serveur → le patron existe. Aucun audit antérieur ne relève ce point sur `/paiements`. | Ajouter dans les 3 pages le même garde que `pilotage/page.tsx:74` : `if (!session \|\| !estAutorise(session.role, "paiements", "lecture")) notFound()/redirect("/login")` (et `ecriture` pour `nouveau`), ou appliquer `verifierDroit` côté serveur. **Hors `src/app/api/paiements/**` mais même famille métier : arbitrage COORD1 requis (correctif = 3 fichiers `page.tsx`, 1 agent par fichier).** |
| T2 | **P3** | glob `src/**/paiements*.test.ts` → **0 fichier** ; grep `paiements` dans `src/**/*.test.ts` → **0** | **Zéro test de route paiements** : une régression retirant `verifierDroit` (`route.ts:10/18/25`, `api.ts:23`), la garde 404 ou le verrou `version` passerait lint/typecheck/build sans échec. Les helpers sont couverts (`ecriture-auditee.test.ts`, `api.test.ts`, `autorisation.test.ts`, `validation.test.ts`) mais pas les 5 handlers. | Tests unitaires des handlers avec `verifierDroit`/`db` stubés (pattern `vi.mock` existant, ex. `store/commandes/[id]/route.test.ts`) : 401/403 par rôle, 400 (corps invalide, version manquante, montant négatif), 404, 409, 201/200/204, 500→400 sur `id` non uuid. |
| T3 | **P3** | grep `limiteur` dans `src/` : appelants = `auth/login/route.ts:10`, `brevo/reserver-envoi/route.ts:5`, `communaute/auth/connexion/route.ts:11` uniquement ; `src/app/api/paiements/**` : **0 appel** | **Aucun rate limiting sur les mutations `paiements`** : un `gestionnaire` (ou un vol de session) peut rejouer `POST /api/paiements` en rafale → **amplifie directement le double-encaissement comptable B4** (pas de limite de vitesse, pas de plafond de création). Login seul est protégé (atténuation : authentification requise). | Appliquer `estLimite`/`enregistrerEchec` (`src/lib/limiteur.ts`) sur POST/PATCH, ou plafond quotidien de créations par utilisateur ; après arbitrage COORD1 (T-022/T-024 = `src/lib/limiteur.ts`, sous lock actif `lock-t024-limiteur-multi-instance`). |
| T4 | INFO | `proxy.ts:8-63,96-99` ; `rbac-middleware.ts:24,37,73-90,108` | **Double authentification + filet RBAC central cohérents** : préfixe `/api/paiements` présent, `correspond()` couvre les 2 fichiers, mapping méthode→droit **identique** aux droits appelés dans les routes (GET→lecture, POST/PATCH→ecriture, DELETE→suppression — aucune divergence route ↔ filet sur ce périmètre), rôle inconnu → 403 (`:108`). | — |
| T5 | INFO | arbre Étape 0 | **Méthodes** : GET, POST, PATCH, DELETE uniquement (PUT/autres → 405 Next) ; toutes les erreurs de validation sont JSON `{ error }` (400/401/403/404/409/201/204) **sauf** les 500 listés B1, B2, B4(→non, D4), C1, D2, D3, D4, E1. Aucune suppression en masse, aucun endpoint public, aucun `Host`/redirection construite dans la famille (**pas de fuite d'en-tête type F1 des cotisations**), aucun nom de variable secrète dans une réponse, aucun `console.error` renvoyé au client. | — |
| T6 | INFO | grep `paiements` dans `src/app/api/stripe/webhook/route.ts` → **0** ; grep `paiement` dans `src/app/api/cotisations/**`/`store/**` → hors famille | **Aucune transition de statut, aucun webhook, aucun encaissement Stripe dans cette famille** : la table `paiements` n'est **jamais** écrite par le webhook Stripe (qui ne touche que cotisations/pages/abonnements) → les questions « dédup webhook / TOCTOU double encaissement » du canevas **ne s'appliquent pas ici** ; la seule « double écriture » possible est le POST manuel (B4). La détermination « payé » est manuelle (`factureRecue`/`dateVersement` saisis à la main, alerte WhatsApp si `factureRecue = false`, `route.ts:38-46`). | — |
| T7 | INFO | audits antérieurs : `constats-securite-routes-8-2026-12-28.md:8` (GET sans pagination), `constats-securite-routes-25-finance-…-2026-12-28.md:60-65,69-71` (id UUID, JSON, PATCH reset, montants, pagination) | **État des correctifs** : **tous les constats P1/P2 du lot 25 sur `paiements/[id]` et du lot 8 sur `api/paiements` sont encore ouverts** sur le code actuel (vérifiés ligne à ligne aujourd'hui). Le présent audit confirme leur non-correction et ajoute T1 (UI) et B4/B5/T3. | Prioriser T1 (P1) puis D1/B4 (P2) en prochaine vague GO. |

---

## Bilan global (chiffres exacts)

- **Routes du périmètre** : 2 fichiers `route.ts` · **5 handlers** (GET, POST, GET, PATCH, DELETE) · **0 route exclue** (0 lock actif ne couvre `src/app/api/paiements/**` : `grep -i paiement` dans les **53** `docs/lock-*.md` trackés + untracked → **0 occurrence** ; locks voisins `4035-stripe-lib` (`src/lib/stripe.ts`, lu en contexte), `3ouu-stripe-webhook` (locké, `api/stripe/webhook`), `hdz4-echeances-financements-id` (locké) hors périmètre ; chevauchement transversal signalé : `hdz4-couverture-rbac` locké sur « toutes routes api »).
- **Constats** : **1 P1 · 2 P2 · 13 P3 · 8 INFO** = **24 constats**.
  - **P1 (1)** : T1 — les 3 pages RSC `/paiements*` ne font **aucun contrôle de rôle** alors que `mc`/`artiste`/`editeur` sont deny-by-default dans la MATRICE `paiements` : toute donnée de paiement (montants, artistes, référence facture) lisible par URL directe par un rôle non autorisé (l'API, elle, répond 403).
  - **P2 (2)** : D1 (`version` exigée par le PATCH mais jamais envoyée par le seul formulaire → **toute édition de paiement échoue en 400**, défaut fonctionnel déterministe), B4 (POST sans idempotence ni clé unique → double-clic/retry = **double ligne comptable**, KPI pilotage faussé ; index UNIQUE inapplicable, dédup à faire côté requête).
  - **P3 (13)** : A1 (GET liste sans pagination, sans appelant UI), B1/D2 (`request.json()` hors try/catch → 500, 2 occurrences), B2/D4 (FK `evenementId`/`artisteId` non mappée → 500, 2 occurrences), B3 (montants non bornés, négatif possible → KPI faussé), B5 (`role` libre injecté dans le message WhatsApp sortant), C1/D3/E1 (`id` non validé UUID → 500 `22P02`, 3 occurrences), D5 (PATCH = réécriture complète → `montantCalcule` écrasé à `NULL` par l'UI, payload partiel destructif), T2 (0 test de route), T3 (aucun rate limiting sur POST/PATCH).
  - **INFO (8)** : A2, B6, C2, D6, E2 (404/204 + audit ; 409 FK inatteignable sur `paiements`), T4 (double filet RBAC cohérent), T5 (méthodes/contrats d'erreur, aucune fuite `Host`/secret), T6 (aucun webhook ni transition de statut dans la famille), T7 (correctifs antérieurs lot 8/lot 25 toujours ouverts).
- **Finance (grille 2)** : écritures **listées en blanc** côté serveur, `devise`/taux jamais modifiables, **audit transactionnel** sur création/modification/suppression ✅ ; **idempotence des écritures ❌** (B4 P2, amplifié par T3) ; comptage lignes UPDATE/DELETE → 404/409 **correct** sur PATCH/DELETE (`ecriture-auditee.ts:85,100-105`, `api.ts:28-39`) ✅ ; **aucun montant calculé côté serveur** (saisie manuelle assumée) et **aucune borne monétaire** ❌ (B3) ; devise EUR **implicite non formalisée** ; **pas de webhook/encaissement** dans la famille (T6) → pas de risque de dédup webhook ni de TOCTOU d'encaissement.
- **Validation (grille 3)** : zod `validerCorps` sur les 2 entrées POST/PATCH ✅ ; dates `AAAA-MM-JJ` via `dateSchema` sur `dateVersement` ✅ ; `NaN`/`Infinity` rejetés par zod 4 ✅ ; erreurs JSON **sauf 9 chemins 500** (B1, B2, C1, D2, D3, D4, E1 — dont **3 par `id` non validé**, 2 par JSON non protégé, 2 par FK).
- **Exposition (grille 4)** : aucun secret, aucune donnée au-delà des rôles finances **côté API** ✅ ; suppressions 204/404 (+409 structurellement inatteignable) ✅ ; 1 endpoint GET liste sans pagination (A1) ; **aucune redirection/`Host` exploitable** dans la famille ✅ ; **la fuite réelle est côté UI** (T1, P1) ; zéro test (T2).
- **Dette identifiée, hors périmètre de correction ici** : correctifs 3 pages `page.tsx` (T1) + 2 fichiers de route (D1/B4) → GO COORD1 requis ; `src/lib/stripe.ts` lu en contexte (lock `4035-stripe-lib`, statut `libéré` au moment du scan) ; `src/lib/limiteur.ts` sous lock actif `lock-t024-limiteur-multi-instance` (T3).

**Rapport livré en lecture seule : 0 modification de code, 0 lock posé ou libéré, 0 commit, 0 commande npm, 0 question utilisateur.**
