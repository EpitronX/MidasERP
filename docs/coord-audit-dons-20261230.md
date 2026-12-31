# Audit P1 lecture seule — Routes `src/app/api/dons/**` + `src/app/api/mouvements/**` (2026-12-30)

- **Périmètre** : famille dons = `src/app/api/dons/**` (1 fichier `route.ts`, **2 handlers**) ; famille mouvements = `src/app/api/mouvements/**` (2 fichiers `route.ts`, **5 handlers**) → **3 fichiers, 7 handlers, 150 lignes**. Modèle : `docs/coord-audit-brevo-20261230.md` ; gré de référence des défauts communs : `docs/coord-audit-paiements-20261230.md` (audit finance du même jour).
- **Mode** : LECTURE SEULE — aucun fichier `src/`, `drizzle/`, `scripts/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question posée à l'utilisateur. **Seul fichier créé : `docs/coord-audit-dons-20261230.md`** (ce rapport ; vérifié absent avant création).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).
- **Légende** : **P1** = invariant de sécurité non tenu sur le point d'entrée (exploitable sans condition rare) · **P2** = faille réelle à impact limité, ou défaut fonctionnel déterministe · **P3** = robustesse/convention/sécurité défensive · **INFO** = conforme ou sans objet.

---

## Étape 0 — Arbre exact des routes, contrôle des locks (3+ passages), antériorité

### Arbre exact (glob `src/app/api/{dons,mouvements}/**`)

```
src/app/api/dons/
└── route.ts                    GET (L7-13) / POST (L15-36)      36 l.

src/app/api/mouvements/
├── route.ts                    GET (L9-15) / POST (L17-45)       45 l.
└── [id]/
    └── route.ts                GET (L10-22) / PATCH (L24-61) / DELETE (L63-69)   69 l.
```

**Total : 3 fichiers, 7 handlers (3 GET, 2 POST, 1 PATCH, 1 DELETE), 150 lignes, 0 test colocalisé.** `src/app/api/dons/[id]/route.ts` **n'existe pas** (confirmé glob + `constats-securite-routes-21-2026-12-28.md:12` « Inexistants »).

**Appelants UI** (grep `fetch` sur les deux familles dans `src/`) : `src/app/dons/don-form.tsx:24` (POST `/api/dons`), `src/app/releves-bancaires/ligne-rapprochement.tsx:70` (POST `/api/dons` — flux « Enregistrer comme don »), `src/app/mouvements/mouvement-form.tsx:34-35,126` (POST/PATCH/DELETE). **Aucun appelant UI des GET liste** : les pages RSC lisent la DB directement (`dons/page.tsx:9-18`, `mouvements/page.tsx:9-12`) — même constat que `paiements` A1.

Pages RSC de la même famille (auditées en transversal) : `src/app/dons/page.tsx` (44 l.), `src/app/dons/nouveau/page.tsx` (18 l.), `src/app/dons/don-form.tsx` (81 l.), `src/app/mouvements/page.tsx` (44 l.), `src/app/mouvements/[id]/page.tsx` (32 l.), `src/app/mouvements/nouveau/page.tsx` (10 l.), `src/app/mouvements/mouvement-form.tsx` (132 l.).

### Contrôle des locks — scans successifs (environnement très concurrent)

- **Passages réalisés** : glob initial **83** fichiers `docs/lock-*.md` → **85** → **87** → **91** → **104** (créations en direct), puis **nettoyage massif concurrent** (T-026 / `scripts/clean-locks.ts` en modification) → **2** → **10** → **26** → **28** → **re-scan final : 42 fichiers** (nouvelles créations entre-temps : `t047*`, `t048*`, `v0hf-artistes-id`, `3ouu-cotisations/questionnaires`…).
- **Lock apparu en cours de session sur le périmètre** : `docs/lock-audit-c411-mouvements-route.md` (posé 18:10, statut `locké`, cible `src/app/api/mouvements/route.ts`) → **statut final relu : `libéré — abandonné 2026-12-30T18:35 — ZONE_FINANCE (lot25), audit non conduit, aucun constat retenu`** (confirmé aussi par `docs/coord-20261230-160431-c411-report.md:256,289-290` : « Arrêté dès la vérification de périmètre … constats NON retenus ») → **la route est réintégrée au périmètre**. Le fichier de lock a ensuite **disparu du répertoire** (nettoyage concurrent, cf. irritant c411 Q36).
- **Grep périmètre sur TOUS les `docs/lock-*.md` du re-scan final** (motifs `dons`, `mouvements`) : **1 seule occurrence**, dans `lock-audit-3ouu-cotisations-route.md:27` — **texte contextuel d'un lock `libéré`** (cible `src/app/api/cotisations/route.ts`, phrase énumérant les greps de son propre choix de cible) : **aucun lock, actif ou libéré, ne cible `src/app/api/dons/**`, `src/app/api/mouvements/**`, `src/app/dons/**` ni `src/app/mouvements/**`**.
- **Locks actifs au re-scan final (~22 sur 42)** : `t024-limiteur-multi-instance` (contexte : `src/lib/limiteur.ts`, cf. G11/T3), `t025`, `t041`, `t045`, `t046a/b`, `t047×2`, `t048a/b×2/c×2/d/e×2/h`, `v0hf-artistes-id`, `c411-db-schema/scripts-coord/chatter-mentions`… — **aucun sur les 7 fichiers du périmètre ni sur les 7 pages/formulaires UI de la famille**. `lock-audit-c411-pages-gardes` (cible `src/app/**/page.tsx`, donc incidemment mes pages) est **`libéré`** (19:05, rapport vague 5 livré).
- **Locks de contexte lus sans modification** : `lock-audit-efje-rapprochement-bancaire.md` (cible `src/lib/rapprochement-bancaire.ts`, disparu lors du nettoyage — ce fichier n'a été **ouvert à aucun moment**, seul son appelant UI `ligne-rapprochement.tsx` est lu en preuve).
- **Rapport cible** : `docs/coord-audit-dons-20261230.md` **vérifié ABSENT** avant création (`Test-Path` = False, glob `docs/coord-audit-dons*` = 0) → **STOP non déclenché**.

**Résultat Étape 0 : 0 route exclue, 0 STOP, périmètre intégralement auditable (3/3 fichiers, 7/7 handlers).**

### Antériorité (à ne pas redoubler)

| Source | Ce qu'elle couvre | État |
|---|---|---|
| **r9en** (`coord-coord-20261230-020354-r9en-report.md:382-399`) | Audit P1 `src/app/api/dons/route.ts` : **8 constats** (P1-1 prefix RBAC, P1-2 JSON, P1-3 GET, P1-4 montant, P1-5 audit, P1-6 FK, P1-7 date, P1-8 surface) | **FAIT — tous confirmés non corrigés** (vérifié ligne à ligne aujourd'hui, cf. §Route 1) |
| **e9ad** (`coord-20261230-014917-e9ad-audit-mouvements-id.md`) | Audit P1 `src/app/api/mouvements/[id]/route.ts` : **1 P1 / 2 P2 / 5 P3** | **FAIT — tous confirmés non corrigés** (0 commit sur la cible) |
| **c411 vague 5** (`coord-20261230-160431-c411-report.md:316-344`, lock `pages-gardes` libéré) | Gardes des 111 pages RSC : `dons` ×2 et `mouvements` ×2 classés **P2 « mono-couche »**, `mouvements/nouveau` P3 ; 0 P1 retenu sur les pages (rétractation DF3) | **FAIT — divergences de gré sur T1, cf. §Divergences** |
| **e9ad P3-5** (même rapport, L113-118) | Pages `/mouvements` sans contrôle de rôle — **signalé hors périmètre** « à traiter par un auditeur dédié » | Signalé — **repris et traité ici en T1** |
| **lots 10/11/12** (`constats-securite-routes-10/11/12-2026-12-28.md`) | « `api/dons` GET/POST conforme », « `api/mouvements` conforme, GET sans pagination », « `api/mouvements/[id]` conforme », « `api/dons/[id]` inexistant » | Synthèse superficielle — **dépassée** (détails ci-dessous) |
| **`coord--report.md:730-733,742-745`** | #47 dons = risque MODÉRÉ (JSON, audit, pagination, montant) ; #49 mouvements = risque FAIBLE | Confirmé **non corrigé** |
| **RBAC** : `q7z2:19` (P2.3), `w4n7:113` (T021-P2-1), `7k2m:112` (P2-1), `r9en:192` (P1-3) | `/api/dons` absent de `PREFIXES_RBAC` (constat croisé par 4 audits) | **Confirmé non corrigé** |
| **h4d9:52** | `api/mouvements/[id]` couvert par constat lot 11 | Anti-doublon : repris via e9ad |
| **lot 25** (`constats-securite-routes-25-finance-…-2026-12-28.md`) | id UUID, JSON, PATCH reset, montants sur `paiements/[id]` | Déjà traité par l'audit `paiements` (référence du jour) |

---

## Méthode et fait central (indispensable à la lecture des constats)

- **Fichiers lus (intégral)** : les 3 routes ; UI : `don-form.tsx`, `mouvement-form.tsx`, `ligne-rapprochement.tsx`, `dons/page.tsx`, `dons/nouveau/page.tsx`, `mouvements/page.tsx`, `mouvements/[id]/page.tsx`, `mouvements/nouveau/page.tsx` ; contexte : `src/lib/autorisation.ts` (MATRICE `mouvements` L59-63, `dons` L250-254, `verifierDroit` L286-302), `src/lib/validation.ts` (`dateSchema` L7-9, `champVersion` L15-17, `mouvementSchema` L146-164, `donSchema` L194-199, `validerCorps` L739-751), `src/lib/ecriture-auditee.ts` (`creerAvecAudit` L34, `modifierAvecAudit` L70, `supprimerAvecAudit` L138), `src/lib/api.ts` (`supprimerParId` L17-41), `src/lib/rbac-middleware.ts` (113 l.), `src/proxy.ts` (106 l.), `src/components/barre-navigation.tsx` (L17,18,23,139), `src/db/schema-metier.ts` (L272-302, L350-357, L392), `drizzle/0000:194`, `drizzle/0025:2-40`, `drizzle/0031:30`, audits antérieurs listés ci-dessus.
- **Grille** : 1) auth/RBAC + scoping, 2) finance (montants serveur, idempotence, comptage lignes), 3) validation zod + dates + erreurs JSON, 4) exposition (fuite, méthodes, suppressions, tests).
- **Le fait central** : les 7 handlers sont **doublement (voire triplement) protégés côté API** :
  - `src/proxy.ts:8-63` : `/api/dons` et `/api/mouvements` ne sont **pas** dans `CHEMINS_PUBLICS` → 401/redirect sans session valide (L84-91) ; `/api/` → 401 JSON (L85-87) ;
  - `src/lib/rbac-middleware.ts:35` : **`/api/mouvements` présent** dans `PREFIXES_RBAC` (table `mouvements`, `correspond()` L73-75 couvre les 2 fichiers, `droitPourMethode` L77-90 cohérent avec les droits appelés en route) ; **`/api/dons` ABSENT** (L17-46 → `return null` L97-99) → **un seul filet** sur les routes dons (voir G2) ;
  - chaque handler vérifie `verifierDroit(...)` en tête (dons L8/L16, mouvements L10/L18, `[id]` L11/L25) — **sauf DELETE**, délégué à `supprimerParId` → `api.ts:23-24` (droit `suppression` vérifié là aussi).
- **MATRICE** : `dons` (`autorisation.ts:250-254`) = admin 3 droits, gestionnaire lecture+écriture, pilotage lecture ; `mouvements` (`:59-63`) idem. `mc`/`artiste`/`editeur` **absents des deux** → deny-by-default, aucun droit ad hoc codé dans les routes.
- **Fait structurel finance** : ces deux tables sont des **registres comptables manuels**, pas des encaissements : grep `dons|mouvements` dans `src/app/api/stripe/webhook/route.ts` → **0** ; aucun webhook, aucune machine à états (pas de colonne `statut` : `mouvements.rapproche` est un booléen `schema-metier.ts:279`) → **aucune transition de statut à dédoubler, aucun TOCTOU webhook** dans ces familles (les questions « dédup webhook » du canevas ne s'y appliquent pas).

---

## Route 1 — `GET/POST /api/dons`

`src/app/api/dons/route.ts` (36 lignes, GET L7-13, POST L15-36)

### Points solides

- `verifierDroit(request, "dons", "lecture")` en tête du GET (`:8-9`) et `…"ecriture"` du POST (`:16-17`) ; refus retourné tel quel (401/403 JSON, `autorisation.ts:294,298`).
- Validation zod `donSchema` via `validerCorps` → 400 `{ error }` FR (`:19-22`) : `donateurId` uuid nullable (`validation.ts:195`), `montant` **positif** (`:196` — plus strict que `mouvementSchema`), `dateDon` **`dateSchema` AAAA-MM-JJ** nullable (`:197`, regex `validation.ts:7-9`), `commentaire` max 1000.
- Écoute en liste blanche champ par champ (`:27-32`) : `id`, `createdAt` jamais reçus du client ; Drizzle 100 % paramétré ; `z.number()` rejette `NaN`/`±Infinity` (zod v4) → aucun `Infinity` en base.
- Aucune fuite : aucune `console.*`, aucun secret, messages zod sans valeur d'entrée, réponse 201 = la ligne créée uniquement.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| G1 | **P2** | `route.ts:25-33` (insert direct, 0 contrainte d'unicité : `drizzle/0025:2-40` = FK seulement, aucun `UNIQUE`/index sur `dons`) ; `src/app/dons/don-form.tsx:20-43` (**grep `envoi\|disabled` → 0** : le bouton n'est jamais désactivé) ; `src/app/releves-bancaires/ligne-rapprochement.tsx:70-86` (POST don puis PATCH ligne, **2 appels non atomiques**) | **POST non idempotent → double don.** Ni contrainte d'unicité, ni clé d'idempotence, ni garde client : double-clic sur `don-form` = 2 dons strictement identiques ; dans le flux rapprochement, si le POST réussit mais le PATCH de la ligne échoue (réseau), le retry crée un **second don orphelin** (le premier reste non rapproché) → total des dons surinflé, double lien `don_id` possible. *Pattern exact du B4 de l'audit `paiements` (confirmé ici sur une seconde famille).* | Dédup serveur (rejet 409 si `(donateurId, montant, dateDon, commentaire)` déjà présent) **ou** table de clés d'idempotence ; côté UI, état `envoi` + `disabled` (modèle `ligne-rapprochement.tsx:36,43` déjà en place) ; transaction unique don+rapprochement. |
| G2 | **P2** | `src/lib/rbac-middleware.ts:17-46` (28 préfixes, **`/api/dons` absent**) vs `route.ts:8,16` ; `rbac-middleware.ts:97-99` (`regles.length === 0 → return null`) ; `proxy.ts:96-99` | **`/api/dons` hors du filet RBAC central** : la route tient bien son contrôle (`verifierDroit` présent) mais **la redondance prévue par `rbac-middleware.ts:4-8` n'existe pas** → toute régression future supprimant/mal paramétrant `verifierDroit` ici ne serait rattrapée par aucun second filet. *Déjà remonté 4 fois : r9en P1-1 (classé P1), q7z2 P2.3, w4n7 T021-P2-1, 7k2m P2-1 — **jamais corrigé**.* | Ajouter `{ prefix: "/api/dons", table: "dons" }` (1 ligne, cf. arbitrage §Divergences) ; idéalement dériver la correspondance chemin→`MATRICE` + test de non-régression (source unique). |
| G3 | **P2** | `route.ts:25-33` : `db.insert(dons)` direct, **0 import de `creerAvecAudit`** (imports : `db`, `schema-metier`, `autorisation`, `validation`) vs `mouvements/route.ts:6,27` qui l'utilise bien | **Écriture financière sans journal d'audit** : la création d'un don n'enregistre ni acteur, ni rôle, ni chemin, ni IP dans `audit_log` (contrairement à `mouvements`, `cotisations`, `paiements`, `budget`… tous via `ecriture-auditee.ts`). Une écriture comptable créée puis modifiée/supprimée par la suite laisse une trace « avant » sans trace de création. *r9en P1-5 = P2, confirmé non corrigé.* | Passer le POST sur `creerAvecAudit(request, dons, "dons", …)` (même signature que `mouvements/route.ts:27`). |
| G4 | **P3** | `route.ts:19` (`await request.json()` hors `try/catch`) | **500 au lieu de 400** sur corps vide/JSON malformé (hors contrat `{ error }`, AGENTS.md). *r9en P1-2 = **P2** → divergence de gré, cf. §Divergences ; gré `paiements` B1 = P3 retenu.* | `try { … } catch → 400 {"error":"Corps JSON invalide"}` (modèle `cles-api/route.ts:73-81`) ; idéal : helper partagé `lireCorps(request)`. |
| G5 | **P3** | `route.ts:11-12` (`db.select().from(dons)` — sans `limit`, sans projection) | **GET non borné sur donnée financière + PII** : toutes les lignes, tous les champs (`id, donateurId, montant, dateDon, commentaire, createdAt`, `schema-metier.ts:350-357`), dont `donateurId` (FK contact) et `commentaire` (souvent nominatif) ; **aucun appelant UI du GET** (grep : seuls des POST) → surface exposée inutilement, restreinte aux 3 rôles finances. *r9en P1-3 = P2, constat lot 10 + `coord--report.md:732`.* | Paginer (`limit`/`cursor`) + projection des colonnes utiles, **ou** retirer le GET liste (aucun client ne le consomme). |
| G6 | **P3** | `validation.ts:196` (`z.number().positive(…)` — ni `.max()`, ni précision 2 décimales) ; `route.ts:29` (`d.montant.toString()`) ; `schema-metier.ts:353` (`numeric` sans précision/échelle) | **Montant positif mais non borné en haut ni en précision** : `1e21` ou `0.001` acceptés en écriture ; politique incohérente avec `cotisationSchema` (`.nonnegative`, `:190`). Impact aval : total de dons et futurs KPI. *r9en P1-4 = P2 ; gré `paiements` B3 = P3 retenu.* | `.positive().max(…)` + 2 décimales (`.multipleOf(0.01)` ou arrondi serveur) ; documenter devise EUR implicite. |
| G7 | **P3** | `route.ts:25-33` (insert sans vérification d'existence) ; `schema-metier.ts:352` + `drizzle/0025:35` (`donateur_id → contacts(id)`) | **FK `donateurId` non interceptée** : uuid valide mais contact inexistant/supprimé → violation PG `23503` non catchée → **500** au lieu de 400/409 (le sélecteur `don-form.tsx:49-56` peut être périmé entre rendu et soumission). *r9en P1-6 = P3, confirmé.* | Vérifier l'existence (400) ou mapper `23503` → 409/400 (helper `erreurs-postgres.ts`, déjà exporté par `api.ts:6-9`). |
| G8 | **P3** | `validation.ts:7-9` (`dateSchema` = regex seule) → `donSchema.dateDon` (`:197`) | **Pas de validité calendaire** : `2026-02-30` passe zod, rejeté par PG (`date` column) → exception → **500** (même mécanique que G7). *r9en P1-7 = P3, e9ad P3-2, confirmé.* | Renforcer `dateSchema` **en un seul endroit** (AGENTS « un seul motif »), pas par route. |
| G9 | **P3** | `autorisation.ts:251` (MATRICE `dons` admin **`suppression`**) vs arbre Étape 0 (**aucun `[id]`, aucun DELETE/PATCH**) | **Surface API incohérente avec la MATRICE** : le droit de suppression admin est déclaré mais jamais exposé ; pas de lecture unitaire ni de correction d'une coquille de don. Pas d'IDOR (surface inexistante), mais écart capacité/implémentation. *r9en P1-8 = P3.* | Si le métier le demande : `dons/[id]` (GET/PATCH/DELETE via `supprimerParId` — la FK entrante `releves_bancaires_lignes.don_id`, `0025:39`, y rendra le 409 pertinent) ; sinon retirer `suppression` de la MATRICE. |
| G10 | **P3** | glob `src/app/api/dons/**/route.test.ts` → **0** ; grep `donSchema` dans `src/**/*.test.ts` → **0** (`validation.test.ts` ne la couvre pas) | **Zéro test** sur la route et le schéma : une régression retirant `verifierDroit` (`:8/:16`) passerait lint/typecheck/build sans échec. | Tests unitaires avec `verifierDroit`/`db` stubés (pattern `vi.mock` existant) : 401/403 par rôle, 400 (JSON, montant négatif), 201, 409 idempotence si retenue. |
| G11 | **P3** | grep `estLimite` dans `src/` → appelants = `auth/login:47`, `brevo/reserver-envoi:81`, `communaute/auth/connexion:25` **uniquement** ; `api/dons` : **0 appel** | **Aucun rate-limit sur le POST** : un `gestionnaire` (ou vol de session) peut rejouer le POST en rafale → **amplifie directement G1** (double-enregistrement comptable en masse). | `estLimite("dons:post:<user>")` sur le POST — **à traiter avec `src/lib/limiteur.ts` (T-024, lock fichier disparu lors du nettoyage concurrent : re-vérifier son statut avant toute reprise)**. |
| G12 | INFO | `route.ts:8-9,16-17,19-24,27-32,35` | RBAC in-handler, zod→400 JSON, dateSchema, liste blanche, 201, Drizzle paramétré, aucun log : **conforme**. Saisie manuelle assumée (aucun calcul serveur, usage `coord--report.md:731`). | — |

**Route 1 : 0 P1 / 3 P2 / 8 P3 / 1 INFO (12 constats).**

---

## Route 2 — `GET/POST /api/mouvements`

`src/app/api/mouvements/route.ts` (45 lignes, GET L9-15, POST L17-45)

### Points solides

- `verifierDroit(…, "mouvements", "lecture")` (`:10-11`) et `…"ecriture"` (`:18-19`) en tête ; **double filet complet** (route + `PREFIXES_RBAC:35` + proxy).
- POST validé par `mouvementSchema` → 400 JSON (`:21-24`) ; **écriture + audit atomiques** via `creerAvecAudit` (`:27-42`, transaction `ecriture-auditee.ts:40-51`) — **contrairement au POST dons (G3)** ; liste blanche de colonnes : `devise`/`tauxChangeId`/`tauxApplique`/`origineImportId`/`version` jamais modifiables depuis le corps.
- Spread conditionnel pour les colonnes `NOT NULL` (`:36-39`) : `compteTresorerieNum/Lib`, `journalCode/Lib` préservés si absents (incohérence corrigée *ici* par rapport au PATCH `[id]`, cf. D2).
- Tri déterministe `desc(date)` ; requête paramétrée ; aucune fuite.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| M1 | **P2** | `route.ts:27-42` (`creerAvecAudit` insère sans vérification d'existence ; grep `drizzle` `UNIQUE` sur `mouvements` → **0**, `0000:194` = PK seulement) ; `src/app/mouvements/mouvement-form.tsx:29-60` (**grep `envoi\|disabled` → 0**) | **POST non idempotent → double écriture au journal de trésorerie.** Double-clic ou retry réseau = 2 lignes `(date, poste, sens, montant)` strictement identiques dans le grand livre → `previsionnel-tresorerie.ts:205` et le KPI `pilotage/page.tsx:106-109` (somme des mouvements) **faussés**, export FEC avec doublon. *Jamais énoncé : ni `constats-10`, ni `coord--report.md:742-745` (lesquels ne signalent que le GET), ni e9ad (périmètre `[id]`).* | Dédup serveur sur `(date, poste, sens, montant, justificatif)` ou clé d'idempotence ; état `envoi` + `disabled` dans `mouvement-form` (modèle `ligne-rapprochement.tsx`). |
| M2 | **P3** | `route.ts:21` (`await request.json()` hors `try/catch`) | **500 au lieu de 400** sur JSON malformé (idem G4). *Déjà listé `coord--report.md:744` (« request.json() non protégé (500) ») — non corrigé.* | Même fix que G4. |
| M3 | **P3** | `route.ts:13` (`db.select().from(mouvements).orderBy(desc(date))` — sans `limit`) | **GET non borné sur le journal financier** : toutes les écritures, croissance linéaire, **aucun appelant UI** (le `fetch` de `mouvement-form.tsx:33-38` n'utilise que POST/PATCH/DELETE). *Constat lot 10 + `coord--report.md:744`.* | Paginer ou retirer le GET liste. |
| M4 | **P3** | `validation.ts:150` (`montant: z.number()` — **aucune contrainte de signe**) vs `:190` cotisations `.nonnegative()`, `:196` dons `.positive()` ; `route.ts:31` (`montant.toString()`) | **Montant négatif accepté** en écriture de journal (le `sens` porte déjà l'information → couple `(montant négatif, sens)` ambigu à la saisie ; FEC prend la valeur absolue, donc pas de corruption, cf. e9ad P3-3). | Aligner sur `.nonnegative()` (ou borne `sens`) ; précision 2 décimales (cf. G6). |
| M5 | **P3** | glob `src/app/api/mouvements/**/route.test.ts` → **0** ; grep `mouvementSchema` dans `src/**/*.test.ts` → **0** (seules fixtures `export-fec.test.ts` et `donnees-demo.test.ts:31`) | **Zéro test** sur route et schéma (e9ad P3-1, confirmé). | `route.test.ts` sur le modèle `questionnaires/[id]/route.test.ts` : 401/403/400/201. |
| M6 | **P3** | grep `estLimite` : 0 appel dans `api/mouvements/**` | **Aucun rate-limit sur le POST** → amplifie M1 (rafale d'écritures au journal). | Idem G11 (T-024). |
| M7 | INFO | `route.ts:10-11,18-19,27-42` + `rbac-middleware.ts:35` + `proxy.ts:96-99` | RBAC route + filet central + proxy **cohérents** (mapping GET→lecture / POST→ecriture identique aux droits appelés) ; audit transactionnel, liste blanche, 201. | — |

**Route 2 : 0 P1 / 1 P2 / 5 P3 / 1 INFO (7 constats).**

---

## Route 3 — `GET/PATCH/DELETE /api/mouvements/[id]`

`src/app/api/mouvements/[id]/route.ts` (69 lignes, GET L10-22, PATCH L24-61, DELETE L63-69)

### Points solides

- `verifierDroit` en tête du GET (`:11-12`) et du PATCH (`:25-26`) ; DELETE délégué à `supprimerParId` → `api.ts:23-24` vérifie `suppression` (admin seul, `gestionnaire` exclu — cohérent avec `rbac-middleware.ts:85-86`).
- **Comptage de lignes exact** : 404 « Introuvable » si absent (GET `:17-19`, PATCH via `resultat.statut === "introuvable"` `:53-55`, DELETE via `supprimerAvecAudit` `ecriture-auditee.ts:147`) ; **409 + état actuel** si version périmée (`:56-58` → `ecriture-auditee.ts:85,88,100-105`, re-`SELECT` de contrôle en course) → **jamais de succès silencieux**.
- Verrouillage optimiste `champVersion` (`validation.ts:15-17`, requis) ; audit avant/après transactionnel ; liste blanche (`:36-51`) : `id`, `version`, `devise`, `tauxChangeId`, `tauxApplique`, `origineImportId` non modifiables ; zod strip des clés inconnues.
- 404/409/400 distincts et JSON ; aucune `console.*`, aucun secret.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| D1 | **P2** | `[id]/route.ts:30` (`mouvementSchema.extend(champVersion)` — `version` **requis**) vs `src/app/mouvements/mouvement-form.tsx:41-50` (corps = `date, poste, sens, montant, justificatif, rapproche, compteNum, compteLib` — **jamais `version`** ; grep `version` dans `src/app/**/*.tsx` : seuls 4 formulaires l'envoient, cf. e9ad L60) | **Défaut fonctionnel déterministe : toute édition d'un mouvement depuis l'UI échoue en 400** (`form.tsx:53-55` affiche le message générique sans cause racine), alors que `/mouvements/[id]` est bien atteignable (`page.tsx:29`). POST fonctionne, PATCH non. *e9ad **P1-1** ; gré `paiements` D1 = **P2** retenu (défaut fonctionnel, échec sûr, pas de fuite) — cf. §Divergences.* | Ajouter `version: mouvement.version` au corps (référence `contacts/[id]/contact-form.tsx:99`) **ou** rendre `version` optionnel avec repli de lecture serveur. |
| D2 | **P2** | `[id]/route.ts:41-44,49-50` (`?? null` systématique sur `justificatif, rapproche, compteNum, compteLib, pieceDate, ecritureLib`) vs `:45-48` (spread conditionnel pour les `NOT NULL`) ; `mouvement-form.tsx:41-50` n'envoie ni `pieceDate` ni `ecritureLib` ; `export-fec.ts:195-196` consomme `pieceDate ?? date` et `ecritureLib ?? poste` | **PATCH = réécriture complète destructrice** : une fois D1 corrigé, chaque édition **efface `piece_date` et `ecriture_lib`** (valeurs comptables importées/reprises) et remet `compteNum/Lib` à `null` si absents, tout en *préservant* à l'inverse les colonnes `NOT NULL` → **incohérence interne au même payload**. *e9ad P2-2, confirmé non corrigé ; même famille que `paiements` D5 (P3) — gré e9ad P2 conservé (impact FEC démontré).* | Variante partielle type `evenementMajSchema` (`validation.ts:44`) : n'écraser que les clés **présentes** ; aligner colonnes nullables et `NOT NULL`. |
| D3 | **P3** | `[id]/route.ts:14-15` (GET), `:28` (PATCH), `:67-68` (DELETE → `supprimerAvecAudit`) — `id` **jamais validé UUID** ; `schema-metier.ts:273` (`uuid`) ; aucun `idSchema` dans `validation.ts` | **`id` malformé → erreur PG `22P02` non interceptée → 500 non JSON** sur les 3 verbes (fail-closed, aucune donnée exposée) ; même défaut sur la page RSC `mouvements/[id]/page.tsx:16-19`. *e9ad **P2-1** ; gré `paiements` C1/D3/E1 = **P3** retenu — cf. §Divergences.* | Valider `id` en `z.string().uuid()` en tête de route (400/404 JSON) ; helper partagé pour toutes les routes `[id]`. |
| D4 | **P3** | `[id]/route.ts:30` (`await request.json()` hors `try/catch`) | **500 au lieu de 400** (idem G4/M2). | Même fix que G4. |
| D5 | **P3** | `validation.ts:7-9` → `mouvementSchema.date` (`:147`) et `pieceDate` (`:162`) | **Pas de validité calendaire** : `2026-13-01` passe zod → rejet PG → 500 (e9ad P3-2, confirmé). | Fix central `dateSchema` (idem G8). |
| D6 | **P3** | `validation.ts:150` (idem M4) | **Montant sans contrainte de signe** sur le PATCH (e9ad P3-3, confirmé). | Idem M4. |
| D7 | **P3** | `ecriture-auditee.ts:100-105` (`conflit` avec `actuel ?? null`) + `:119-128` (sérialisation telle quelle) ; `[id]/route.ts:56-58` | La **409 peut contenir `actuel: null`** (course étroite) alors que le message invite à « Rechargerz-la » : le client n'a aucun état à recharger depuis la réponse (e9ad P3-4, confirmé). | Propager un état ou un message explicite quand `actuel` est nul. |
| D8 | **P3** | glob `src/app/api/mouvements/[id]/route.test.ts` → **0** (e9ad P3-1, confirmé) | **Zéro test de route** : le filet qui aurait détecté D1 (version) n'existe pas. | `route.test.ts` : 401/403 (`pilotage` en PATCH/DELETE), 400 corps, 404, 409 version, 200/204. |
| D9 | INFO | `[id]/route.ts:11-12,17-19,25-26,36-58,63-69` ; `api.ts:23-24` ; `rbac-middleware.ts:35,77-90` | RBAC (3 verbes) + double filet cohérents ; **404/409 correctement comptés** (0 ligne = introuvable/conflit, jamais de succès silencieux) ; audit transactionnel ; verrou optimiste ; DELETE 204/404. **Aucune table ne référence `mouvements` en FK** (grep `drizzle` `REFERENCES "mouvements"` → **0**) → le 409 FK est **structurellement inatteignable** : une écriture du journal peut être supprimée par l'`administrateur`, tracée dans `audit_log` (valeurs « avant ») mais sans garde métier. | Accepté (admin seul, audit) ; optionnel : motif de suppression exigé ou passage en « annulé » plutôt qu'effacement. |
| D10 | INFO | `schema-metier.ts:272-302` (pas de `responsableId`) | RLS applicative non pertinente sur cette table, volontairement non passée — cohérent avec `rls.ts:12-13` (e9ad le confirme). | — |

**Route 3 : 0 P1 / 2 P2 / 6 P3 / 2 INFO (10 constats).**

---

## Constats transversaux (familles + pages RSC)

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| T1 | **P1** | `src/app/dons/page.tsx:8-18` (aucune lecture de session, jointure `contacts` → `donateurNom`), `src/app/dons/nouveau/page.tsx:8-10` (**liste complète `contacts(id, nom)`**), `src/app/mouvements/page.tsx:9-12`, `src/app/mouvements/[id]/page.tsx:16-20`, `src/app/mouvements/nouveau/page.tsx:3-8` — vs `autorisation.ts:250-254,59-63` (`mc`/`artiste`/`editeur` **absents** des deux tables) et `proxy.ts:84-91` (ne contrôle que la **présence** d'une session, jamais le rôle, sur les chemins non publics) | **Bypass RBAC complet des MATRICES `dons` et `mouvements` côté UI : 5 pages RSC sans aucun contrôle de rôle serveur.** Tout utilisateur authentifié — y compris `artiste`, `mc`, `editeur` (deny-by-default, l'API répond pourtant 403) — ouvre l'URL directement et lit : **noms de donateurs + montants + commentaires** (`dons/page.tsx:14,17,36-37`), **l'annuaire complet des contacts** (`dons/nouveau` — or la MATRICE `contacts` n'accorde `lecture` qu'à admin/gestionnaire : fuite PII plus large que la table elle-même), **le journal de trésorerie et les montants** (`mouvements/page.tsx:28-38`, fiche complète `[id]`). Seul garde-fou : la **liaison de navigation** masque les liens (`barre-navigation.tsx:17-18,23` + `:139 estAutorise(role, section.table, "lecture")`) — l'accès direct par URL/refresh n'est pas protégé. Contraste : `pilotage/page.tsx:65-76` applique **bien** un garde de rôle serveur → le patron existe. *Antériorité : e9ad **P3-5** l'a signalé (« hors périmètre, à traiter par un auditeur dédié ») ; c411 vague 5 l'a classé **P2 « mono-couche »** sur `dons ×2` + `mouvements ×2` — cf. §Divergences.* | Appliquer le garde de `pilotage/page.tsx:65-76` dans les 5 pages : `if (!session \|\| !estAutorise(session.role, "dons"/"mouvements", "lecture")) redirect("/login")` (+ `ecriture` sur les pages `nouveau`), ou helper `exigerSession(role, table, droit)` déjà proposé par c411 (Q33). **Arbitrage COORD1 : 5 fichiers `page.tsx`, 1 agent par fichier (R4).** |
| T2 | **P3** | 7 handlers des 3 routes + `validation.test.ts` (0 `donSchema`/`mouvementSchema`) | **Zéro test de route sur toute la périmètre** (regroupe G10, M5, D8) : aucune non-régression sur `verifierDroit`, 404, 409 version, idempotence. | Vague de tests dédiée (pattern `vi.mock` + `route.test.ts` existants). |
| T3 | **P3** | grep `estLimite` → 3 routes seulement (login, brevo, communaute) ; `api/dons`, `api/mouvements` : **0 appel** | **Aucun rate-limit sur les mutations** de la famille (regroupe G11, M6) → amplifie G1/M1 (rafale = enregistrements comptables dupliqués en masse). | `estLimite` sur les POST/PATCH — **dépend de `src/lib/limiteur.ts` (T-024 : lock fichier disparu lors du nettoyage concurrent, statut à re-vérifier)**. |
| T4 | INFO | `rbac-middleware.ts:35` vs `:17-46` ; `proxy.ts:8-63` | **Double authentification + filet central** : `/api/mouvements` couvert avec mapping méthode→droit **identique** aux droits appelés en route (aucune divergence route ↔ filet) ; `/api/dons` non couvert (= G2) ; ni `/api/dons` ni `/api/mouvements` dans `CHEMINS_PUBLICS` (401/redirect en amont). | — |
| T5 | INFO | arbre Étape 0 | **Méthodes bornées** : GET/POST (dons, mouvements), GET/PATCH/DELETE (`[id]`) → PUT/autres = 405 Next ; **aucune suppression en masse**, aucun `Host`/redirection construit dans la famille, aucun secret/stack/`console.error` renvoyé au client, aucune route publique. | — |
| T6 | INFO | grep `dons\|mouvements` dans `src/app/api/stripe/webhook/route.ts` → **0** ; `schema-metier.ts:279` (`rapproche` booléen, pas d'enum de statut) | **Aucune transition de statut, aucun webhook, aucun encaissement** dans ces familles : les questions « dédup webhook / TOCTOU double encaissement » du canevas **ne s'appliquent pas** (conforme `paiements` T6) ; le seul 404 à compter est celui de `[id]` — **compté correctement** (D9). | — |

---

## Divergences de gré avec les audits antérieurs (arbitrage COORD1)

| Constat | Ici | Avant | Justification |
|---|---|---|---|
| Pages RSC sans contrôle de rôle (T1) | **P1** | c411 vague 5 = **P2** (« mono-couche », 0 P1 car proxy exige une session) ; e9ad = **P3-5** (hors périmètre) | Gré de l'audit `paiements` T1 conservé (même jour, même famille finance) : l'invariant violé n'est **pas** « accessible sans session » (proxy le couvre) mais **« accessible sans le rôle exigé par la MATRICE »** — un `artiste` lit l'annuaire complet des contacts (`dons/nouveau`) et les montants. La rétractation DF3 de c411 (pages accessibles **sans session**) ne touche pas ce constat. |
| `/api/dons` hors `PREFIXES_RBAC` (G2) | **P2** | r9en = **P1-1** ; q7z2/w4n7/7k2m = **P2** | Gré majoritaire (3 vs 1) + convention : le **point d'entrée tient l'invariant** (`verifierDroit` présent aux deux handlers), seul le second filet manque → faille défensive à impact limité = P2. |
| PATCH `version` exigée jamais envoyée (D1) | **P2** | e9ad = **P1-1** ; `paiements` D1 = **P2** | Gré `paiements` (référence du jour, consigne COORD1 explicite) : défaut fonctionnel **déterministe mais échec sûr** (400, aucune donnée exposée ni altérée) = P2. |
| `id` non validé UUID (D3) | **P3** | e9ad = **P2-1** ; `paiements` C1/D3/E1 = **P3** | Gré `paiements` conservé (3 occurrences là-bas) : fail-closed, 500 sans fuite ni altération = convention/robustesse. |
| `request.json()` hors try/catch (G4/M2/D4) | **P3** | r9en = **P1-2 (P2)** ; `paiements` B1/D2 = **P3** | Gré `paiements` : 500 fail-closed hors contrat d'erreur, pas une faille d'accès. |
| GET non borné (G5/M3) | **P3** | r9en = **P1-3 (P2)** ; `paiements` A1 = **P3** | Gré `paiements` (mêmes arguments : accès restreint aux rôles finances, aucune donnée au-delà du périmètre autorisé). |
| Montant sans borne (G6) / positif mais non borné | **P3** | r9en = **P1-4 (P2)** ; `paiements` B3 = **P3** | Gré `paiements` : saisie manuelle assumée, impact sur les totaux mais pas sur l'accès. |
| POST dons sans audit (G3) | **P2** | r9en = **P1-5 (P2)** | **Convergence P2** : incohérence de contrôle réelle — seules les écritures financières de la famille `dons` échappent à `audit_log`, alors que toutes les autres tables financières du projet y passent. |
| PATCH réécriture complète (D2) | **P2** | e9ad = **P2-2** ; `paiements` D5 = **P3** | Gré e9ad conservé : ici l'effacement est **prouvé utile à l'export FEC** (`export-fec.ts:195-196` consomme les deux champs effacés), pas seulement une perte de confort. |

---

## Synthèse

- **Routes du périmètre** : **3 fichiers `route.ts` · 7 handlers** (3 GET, 2 POST, 1 PATCH, 1 DELETE) · **150 lignes** · **0 test colocalisé** · **0 route exclue** (re-scan final : **42** `docs/lock-*.md`, grep `dons|mouvements` = **1 occurrence contextuelle dans un lock libéré** (`3ouu-cotisations:27`), **~22 locks actifs** dont aucun sur le périmètre ; lock `c411-mouvements-route` posé puis **libéré/abandonné ZONE_FINANCE** puis supprimé par un nettoyage concurrent → route réintégrée ; lock `c411-pages-gardes` **libéré** ; **`coord-audit-dons-20261230.md` absent** avant création → **STOP non déclenché** ; environnement fortement concurrent : 83 → 104 → nettoyage → 42 fichiers lock au total pendant la session).
- **Constats** : **1 P1 · 6 P2 · 21 P3 · 7 INFO** = **35 constats** (Route 1 : 0/3/8/1 = 12 · Route 2 : 0/1/5/1 = 7 · Route 3 : 0/2/6/2 = 10 · Transversal : 1/0/2/3 = 6 ; les divergences de gré ne créent pas de constat supplémentaire).
  - **P1 (1)** : **T1** — les **5 pages RSC** `/dons*` et `/mouvements*` ne font **aucun contrôle de rôle** alors que `mc`/`artiste`/`editeur` sont deny-by-default sur `dons` et `mouvements` : noms de donateurs, **annuaire complet des contacts** (`dons/nouveau`) et journal de trésorerie lisibles par URL directe (l'API répond 403). **Le pattern P1 de l'audit `paiements` (T1) est donc bien répété ici, en plus large (PII contacts).**
  - **P2 (6)** : **G1** (POST dons non idempotent → double don, ni contrainte d'unicité, ni garde `disabled` dans `don-form`, flux rapprochement à 2 appels non atomiques), **G2** (`/api/dons` absent de `PREFIXES_RBAC` → un seul filet, remonté 4 fois sans correction), **G3** (POST dons sans `creerAvecAudit` → écriture financière non tracée), **M1** (POST mouvements non idempotent → double écriture au journal, KPI `pilotage` et export FEC faussés), **D1** (`version` exigée jamais envoyée par `mouvement-form` → **toute édition de mouvement échoue en 400**), **D2** (PATCH réécriture complète → effacement de `pieceDate`/`ecritureLib` consommés par l'export FEC). **Le pattern P2 « POST non idempotent + `version` exigée jamais envoyée » de l'audit `paiements` (B4 + D1) est donc répété à l'identique** (G1/M1 = B4, D1 = D1).
  - **P3 (21)** regroupés en 6 chantiers : **contrat d'erreur** (G4, M2, D4 — `request.json()` sans try/catch, 3 occurrences), **UUID de route** (D3 — 3 verbes + page RSC), **validation dates/montants** (G6, G8, M4, D5, D6 — `dateSchema` regex seule, montants non bornés/signés, 5 occurrences), **clés étrangères** (G7 — `donateurId` → 500), **volumétrie/surface** (G5, M3, G9), **observabilité/tests** (G10, M5, D8, T2 — 0 test), **débit** (G11, M6, T3 — 0 rate-limit), **robustesse concurrence** (D7 — 409 avec `actuel: null`).
  - **INFO (7)** : RBAC in-handler et double filet cohérents sur `mouvements` (G12, M7, T4), 404/409 correctement comptés + audit transactionnel + verrou optimiste (D9, D10), méthodes bornées sans fuite (T5), **aucune transition de statut ni webhook dans la famille** (T6 — les questions dédup webhook/TOCTOU du canevas ne s'y appliquent pas), FK `mouvements` inexistante (409 suppression inatteignable).
- **Finance (grille 2)** : montants **validés côté serveur en signe** sur `dons` (`.positive()`) mais **non bornés** (G6) et **sans borne du tout** sur `mouvements` (M4/D6) ; **idempotence des deux POST ❌** (G1, M1 — ni `UNIQUE`, ni clé, ni garde UI) ; **comptage des lignes UPDATE/DELETE → 404/409 ✅** sur `[id]` (D9) ; **écriture auditable : `mouvements` ✅ / `dons` ❌** (G3) ; **verrou `version` : en place côté serveur mais inutilisable côté UI** (D1) ; **PATCH destructeur** (D2) ; **aucun montant calculé ni encaissement serveur** (saisie manuelle assumée) ; **aucune transition de statut ni webhook** (T6).
- **Validation (grille 3)** : zod `validerCorps` sur les 3 entrées POST/PATCH ✅ ; dates `AAAA-MM-JJ` via `dateSchema` sur `dateDon`/`date`/`pieceDate` ✅ (validité calendaire ❌, 5 occurrences) ; `NaN`/`Infinity` rejetés par zod 4 ✅ ; erreurs JSON **sauf 6 chemins 500** (G4, M2, D4 = JSON non protégé ; D3 = `id` ×3 verbes ; G7, G8 = FK/date → PG) ; `id` UUID validé ❌ sur `[id]`.
- **Exposition (grille 4)** : côté API, périmètre respecté (3 rôles finances) ✅, aucune fuite de secret/stack/`Host` ✅, méthodes bornées ✅, suppressions 204/404 (409 FK `mouvements` structurellement inatteignable, `dons` non exposé) ✅ ; **la fuite réelle est côté UI (T1, P1)** : 5 pages RSC dont une expose l'annuaire complet des contacts ; **0 test** (T2) ; **1 GET liste sans appelant UI** (G5, M3).
- **Dette identifiée, hors périmètre de correction ici** : correctifs = **5 pages `page.tsx`** (T1) + **2 fichiers de route** (G1/G3 sur `dons/route.ts`, M1 sur `mouvements/route.ts`) + **1 formulaire** (D1 `mouvement-form.tsx`) + **1 ligne `rbac-middleware.ts`** (G2) → **GO COORD1 requis** (R4 : 1 fichier par agent) ; `src/lib/limiteur.ts` (T3) et `src/lib/rapprochement-bancaire.ts` (contexte flux don) à re-vérifier côté lock (fichiers disparus lors du nettoyage concurrent).

**Rapport livré en lecture seule : 0 modification de code, 0 lock posé ou libéré, 0 commit, 0 commande npm, 0 question utilisateur.**
