# Audit P1 lecture seule — Routes `src/app/api/mouvements/**` (2026-12-30)

- **Périmètre** : `src/app/api/mouvements/**` = **2 fichiers `route.ts` · 5 handlers** (2 GET, 1 POST, 1 PATCH, 1 DELETE) · **114 lignes** (45 + 69) · **0 test colocalisé**. Modèle : `docs/coord-audit-dons-20261230.md` (même jour, même famille finance) ; gré de référence : `docs/coord-audit-paiements-20261230.md`. **Les pages RSC `/mouvements*` sont hors périmètre** (déjà couvertes par le rapport dons, constat T1, et par e9ad P3-5) — non redoublées ici.
- **Mode** : LECTURE SEULE — aucun fichier `src/`, `drizzle/`, `scripts/` modifié, **aucun lock posé ni libéré**, aucun commit, aucune commande npm/npx, aucune question à l'utilisateur. **Seul fichier créé : `docs/coord-audit-mouvements-20261230.md`** (vérifié absent avant création).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).
- **Légende** : **P1** = invariant de sécurité non tenu sur le point d'entrée (exploitable sans condition rare) · **P2** = faille réelle à impact limité, ou défaut fonctionnel déterministe · **P3** = robustesse/convention/sécurité défensive · **INFO** = conforme ou sans objet.

---

## Étape 0 — Arbre exact, contrôle des locks (3 passages), rapport cible

### Arbre exact (glob `src/app/api/mouvements/**`)

```
src/app/api/mouvements/
├── route.ts        GET (L9-15) / POST (L17-45)                        45 l.
└── [id]/
    └── route.ts    GET (L10-22) / PATCH (L24-61) / DELETE (L63-69)     69 l.
```

**Total : 2 fichiers, 5 handlers, 114 lignes, 0 test colocalisé** (`glob src/app/api/mouvements/**/route.test.ts` → 0 ; `grep mouvementSchema src/**/*.test.ts` → 0 occurrence hors `src/lib/validation.ts` lui-même). **0 route exclue, 0 STOP.**

**État git du périmètre** : `git status --short -- src/app/api/mouvements` → **vide** (aucune modification en cours) ; dernier commit touchant le périmètre : `b4096d3` (« porte l'audit et le verrouillage optimiste sur les routes API ») → **tous les constats des audits antérieurs sont confirmés non corrigés**.

### Contrôle des locks — 3 passages (environnement très concurrent)

- **Passage 1 (glob initial)** : **52** fichiers `docs/lock-*.md`.
- **Passage 2** : **11** fichiers (nettoyage massif concurrent entre-temps, cf. `scripts/clean-locks.ts` modifié + archive `locks-archive/` non suivie créée).
- **Re-scan final (immédiatement avant rédaction)** : **16** fichiers → **11 `locké` + 4 `libéré` + 1 `annulé`** :
  - **Actifs (11)** : `3ouu-materiel-route`, `c411-barre-navigation`, `c411-schema-webhooks`, `c411-seed-demo`, **`hdz4-dons`** (cible `src/app/api/dons/route.ts` **seulement** — lu en preuve, périmètre fichier seul, aucune écriture), `t042-diffusion`, `t048b-brevo-secret`, `t048c-panier-commander-r3x9`, `t048f-universign-webhook`, `t048f-webhooks-universign-route`, `t048g-m3d7-openreplay`.
  - **Libérés (4)** : `3ouu-adherents-route`, `3ouu-cotisations-route`, `3ouu-parametres-financiers-route`, `3ouu-questionnaires-route` ; **annulé (1)** : `t048e-api-publique-ratelimit`.
- **Grep périmètre sur TOUS les `docs/lock-*.md` du re-scan final** (motifs `api/mouvements|mouvements/`) : **0 occurrence**. Grep élargi `mouvements` : **1 occurrence**, `lock-audit-3ouu-cotisations-route.md:27` = **texte contextuel d'un lock libéré** (phrase énumérant ses propres greps de cible). → **Aucun lock, actif ou libéré, ne couvre `src/app/api/mouvements/**`.**
- **Lock ZONE_FINANCE suivi (consigne COORD1)** : `docs/lock-audit-c411-mouvements-route.md` (posé 18:10 sur `src/app/api/mouvements/route.ts`) → **statut final = `libéré — abandonné 2026-12-30T18:35 — ZONE_FINANCE (lot25), audit non conduit, 0 constat`** (preuves : `docs/coord-log.md:93`, `docs/coord-audit-dons-20261230.md:33`, `docs/coord-20261230-160431-c411-report.md:256,289-290` « constats NON retenus ») ; le fichier est ensuite **disparu du répertoire** — confirmé `git status` = **`D docs/lock-audit-c411-mouvements-route.md`** (suppression staged par le nettoyage concurrent). **Lock libéré → périmètre réintégré, STOP non déclenché.**
- **Rapport cible** : `Test-Path docs/coord-audit-mouvements-20261230.md` = **False** + glob `docs/coord-audit-mouvements*` = 0 → **absent avant création → STOP non déclenché.**

**Résultat Étape 0 : 0 STOP, 0 lock actif sur le périmètre, périmètre intégralement auditable (2/2 fichiers, 5/5 handlers).**

---

## Antériorité (à ne pas redoubler)

| Source | Ce qu'elle couvre | État |
|---|---|---|
| **`coord-audit-dons-20261230.md` Route 2 + Route 3** (modèle de ce rapport) | Audit complet des **2 routes de ce périmètre** : M1-M7 + D1-D10 (17 constats : 0 P1 / 4 P2 / 11 P3 / 2 INFO) | **FAIT — tous revérifiés ligne à ligne aujourd'hui, tous confirmés non corrigés** (git status vide sur le périmètre) ; **repris et confirmés ci-dessous** (anti-doublon : mêmes numéros M/D rappelés en colonne Constat) |
| **e9ad** (`coord-20261230-014917-e9ad-audit-mouvements-id.md`) | Audit P1 `[id]/route.ts` : **1 P1 (P1-1 version) / 2 P2 / 5 P3** | **FAIT — confirmé non corrigé** ; gré de référence du jour pour `[id]` |
| **r9en** (`coord-coord-20261230-020354-r9en-report.md:382-399`) | Audit `api/dons/route.ts` (8 constats) — périmètre adjacent | Hors périmètre ici (lock `hdz4-dons` actif sur cette cible en ce moment) |
| **lots 10/11/12** (`constats-securite-routes-10/11/12-2026-12-28.md`) | « `api/mouvements` conforme, GET sans pagination », « `api/mouvements/[id]` conforme » | Synthèse superficielle — **dépassée** |
| **`coord--report.md:730-745`** | #49 mouvements = risque FAIBLE ; `request.json()` non protégé ; GET sans pagination | Confirmé **non corrigé** |
| **c411 vague 5** (`coord-20261230-160431-c411-report.md:256,289`) | Arrêt ZONE_FINANCE sur `mouvements/route.ts`, 0 constat | Clôturé (voir Étape 0) ; **audit non conduit → ce rapport le conduit** |
| **Pages RSC `/mouvements*`** | dons rapport **T1 (P1)** + e9ad P3-5 | **Hors périmètre** (consigne COORD1) — non redoublé |

---

## Méthode et fait central (indispensable à la lecture des constats)

- **Fichiers lus (intégral)** : les 2 routes ; UI : `src/app/mouvements/mouvement-form.tsx` (132 l.), `src/app/mouvements/page.tsx` (preuves d'affichage) ; contexte : `src/lib/autorisation.ts` (MATRICE `mouvements` **L59-63**), `src/lib/validation.ts` (`dateSchema` L7-9, `champVersion` L15-17, `mouvementSchema` L146-164, `validerCorps` L739-751), `src/lib/ecriture-auditee.ts` (L34-52, L70-117, L119-128, L138-167), `src/lib/api.ts` (`supprimerParId` L17-41), `src/lib/rbac-middleware.ts` (113 l.), `src/proxy.ts` (L64-106), `src/lib/export-fec.ts` (`normaliserSens` L90-101), `src/app/pilotage/page.tsx` (L190-213), `src/lib/previsionnel-tresorerie.ts` (L137-140), `src/db/schema-metier.ts` L272-302, `node_modules/zod/v4/core/schemas.cjs` L676-704 (zod **4.6.7**), audits antérieurs ci-dessus.
- **Grille** : 1) auth/RBAC + scoping, 2) finance (montants serveur, idempotence, comptage lignes, cohérence débit/crédit), 3) validation zod + dates + `request.json()` + `id` + GET borné, 4) exposition (PII, méthodes, FK→409, tests).
- **Le fait central (à lire avant les constats)** : côté **API**, ce périmètre est **le mieux protégé de la famille finance** — les défauts récurrents des audits dons/paiements **sont ici déjà corrigés** :
  1. `verifierDroit(request, "mouvements", …)` en tête de **tous** les handlers (GET/POST `route.ts:10,18`, GET/PATCH `[id]:11,25`) ; DELETE délégué à `supprimerParId` → `api.ts:23-24` (droit `suppression`) ;
  2. **`PREFIXES_RBAC` : `/api/mouvements` EST présent** (`rbac-middleware.ts:35`, mapping GET→lecture / POST,PATCH→ecriture / DELETE→suppression cohérent avec les droits appelés) — **contrairement à `/api/dons` absent** (dons G2) ;
  3. **audit transactionnel présent sur les 3 mutations** : `creerAvecAudit` (`route.ts:27`), `modifierAvecAudit` (`[id]:36`), `supprimerAvecAudit` (via `api.ts:26`) — **contrairement au POST dons** (dons G3) ;
  4. **comptage → 404 exact** (GET `[id]:17-19`, PATCH `[id]:53-55`, DELETE `ecriture-auditee.ts:147`) et **verrou `version` → 409 + état actuel** (`[id]:36,56-58` → `ecriture-auditee.ts:87-89,91-98`) ;
  5. **triple filet d'authentification** : proxy session (`proxy.ts:81-99`, `/api/mouvements` hors `CHEMINS_PUBLICS` → 401) + filet RBAC central + contrôle en route.
- **MATRICE `mouvements`** (`autorisation.ts:59-63`) : `administrateur` = 3 droits, `gestionnaire` = lecture+écriture, `pilotage` = lecture seule ; `mc`/`artiste`/`editeur` **absents** → deny-by-default, aucun droit ad hoc codé en dur.
- **Fait structurel** : registre comptable **manuel** (pas d'encaissement) — grep `mouvements` dans `src/app/api/stripe/webhook/route.ts` → **0** ; pas de colonne `statut` (`rapproche` booléen, `schema-metier.ts:279`) → **aucune transition à dédoubler, aucun TOCTOU webhook** (questions du canevas non applicables) ; **aucune table ne référence `mouvements` en FK** (grep `REFERENCES "mouvements"` dans `drizzle/` → **0**) → 409 FK à la suppression **structurellement inatteignable**.

---

## Route A — `GET/POST /api/mouvements`

`src/app/api/mouvements/route.ts` (45 lignes, GET L9-15, POST L17-45)

### Points solides

- `verifierDroit(…, "mouvements", "lecture")` (`:10-11`) et `…"ecriture"` (`:18-19`) en tête, refus retourné tel quel ; double filet complet (`rbac-middleware.ts:35` + `proxy.ts:96-99`).
- POST validé `mouvementSchema` → 400 JSON (`:21-24`) ; **écriture + audit atomiques** via `creerAvecAudit` (`:27-42`, transaction `ecriture-auditee.ts:40-51`) ; liste blanche champ par champ : `id`, `version`, `devise`, `tauxChangeId`, `tauxApplique`, `origineImportId` **jamais modifiables depuis le corps** ; zod v4 strip des clés inconnues.
- Spread conditionnel pour les colonnes `NOT NULL` (`:36-39`) → `compteTresorerieNum/Lib`, `journalCode/Lib` préservés si absents.
- `z.number()` (zod 4.6.7, `schemas.cjs:686`) exige `Number.isFinite` → **`NaN`/`±Infinity` rejetés** : `d.montant.toString()` (`:31`) ne peut jamais écrire `Infinity` en `numeric`.
- Aucune fuite : aucun `console.*`, aucun secret, messages zod sans valeur d'entrée ; réponse 201 = la ligne créée.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A1 | **P2** (dons **M1**, confirmé) | `route.ts:27-42` (`creerAvecAudit` insère sans dédup ; grep `UNIQUE` sur `mouvements` → 0, `drizzle/0000:194` = PK seul) ; `src/app/mouvements/mouvement-form.tsx:29-60` (**grep `envoi\|disabled` → 0**) | **POST non idempotent → double écriture au journal de trésorerie.** Double-clic ou retry réseau = 2 lignes `(date, poste, sens, montant)` identiques dans le grand livre → solde `previsionnel-tresorerie.ts` et KPI `pilotage/page.tsx:190-213` (somme des mouvements) faussés, export FEC avec doublon. *Jamais corrigé (git status vide).* | Dédup serveur sur `(date, poste, sens, montant, justificatif)` ou table de clés d'idempotence ; état `envoi` + `disabled` dans `mouvement-form` (modèle `ligne-rapprochement.tsx:36,43`). |
| A2 | **P3** (dons **M2**, confirmé) | `route.ts:21` (`await request.json()` hors `try/catch`) | **500 au lieu de 400** sur corps vide/JSON malformé, hors contrat `{ error }` AGENTS.md. | `try/catch → 400 {"error":"Corps JSON invalide"}` (modèle `cles-api/route.ts:73-81`) ; helper partagé `lireCorps(request)`. |
| A3 | **P3** (dons **M3**, confirmé) | `route.ts:13` (`db.select().from(mouvements).orderBy(desc(date))` — ni `limit`, ni projection, **ni tiebreak sur `id`** → tri non déterminant à date égale) | **GET non borné sur le journal financier** : toutes les écritures, croissance linéaire, toutes les colonnes ; **aucun appelant UI** (grep `/api/mouvements` → seuls `mouvement-form.tsx:34-35,126` = POST/PATCH/DELETE) → surface exposée inutilement, restreinte aux 3 rôles finances. | Paginer (`limit`/cursor + tiebreak) + projection, **ou retirer le GET liste** (aucun client ne le consomme). |
| A4 | **P3** (dons **M4** + **G6** étendu) | `validation.ts:150` (`montant: z.number()` : **ni signe, ni `.max()`, ni 2 décimales**) vs `:190` cotisations `.nonnegative()`, `:196` dons `.positive()` ; `route.ts:31` (`toString()`); `schema-metier.ts:277` (`numeric` sans précision/échelle) | **Montant sans aucune contrainte** : négatif, `1e308`, `0.001` acceptés en écriture de journal. Couple `(montant négatif, sens)` ambigu (FEC prend la valeur absolue, `export-fec.ts:111+`, donc pas de corruption FEC, mais totaux/KPI impactés). `±Infinity` exclu par zod (vérifié `schemas.cjs:686`). | `.nonnegative().max(…)` + 2 décimales (`.multipleOf(0.01)` ou arrondi serveur) ; trancher avec T1 (borne `sens`) pour lever l'ambiguïté signe. |
| A5 | **P3** (dons **M5**, confirmé) | glob `src/app/api/mouvements/**/route.test.ts` → **0** ; `grep mouvementSchema src/**/*.test.ts` → **0** | **Zéro test** sur route et schéma : une régression retirant `verifierDroit` (`:10/:18`) ou l'audit passerait lint/build sans échec. | `route.test.ts` sur modèle `questionnaires/[id]/route.test.ts` (vi.mock `@/db` + `verifierDroit`) : 401/403/400/201. |
| A6 | **P3** (dons **T3/M6**, confirmé) | grep `estLimite` dans `src/app/api/mouvements/**` → **0 appel** (appelants actuels : `auth/login`, `brevo/reserver-envoi`, `communaute/auth/connexion` seulement) | **Aucun rate-limit sur le POST** → amplifie A1 (rafale d'écritures comptables dupliquées). | `estLimite("mouvements:post:<user>")` — **dépend de `src/lib/limiteur.ts` (T-024 : lock `t024-limiteur-multi-instance` a disparu du répertoire lors du nettoyage → re-vérifier son statut avant toute reprise)**. |
| A7 | INFO | `route.ts:10-11,18-19,21-24,27-44` + `rbac-middleware.ts:35` + `proxy.ts:84-99` + `autorisation.ts:59-63` | RBAC in-handler + filet central + proxy **cohérents** (mapping méthode→droit identique aux droits appelés) ; **audit transactionnel présent** ; zod→400 JSON ; dateSchema ; liste blanche ; 201 ; Drizzle paramétré. | — |

**Route A : 0 P1 / 1 P2 / 5 P3 / 1 INFO (7 constats).**

---

## Route B — `GET/PATCH/DELETE /api/mouvements/[id]`

`src/app/api/mouvements/[id]/route.ts` (69 lignes, GET L10-22, PATCH L24-61, DELETE L63-69)

### Points solides

- `verifierDroit` en tête du GET (`:11-12`) et du PATCH (`:25-26`) ; DELETE délégué à `supprimerParId` → `api.ts:23-24` (droit `suppression` vérifié là aussi, admin seul).
- **Comptage exact → 404** (GET `:17-19`, PATCH `:53-55`, DELETE `ecriture-auditee.ts:147`) ; **409 + état actuel sur version périmée** (`:56-58` → `ecriture-auditee.ts:87-89` + re-`SELECT` de contrôle en course `:100-105`) → **jamais de succès silencieux**.
- Verrouillage optimiste `champVersion` requis (`validation.ts:15-17`, `[id]:30`) ; **audit avant/après transactionnel** (`ecriture-auditee.ts:107-113`) ; liste blanche (`:36-51`) : `id`, `version`, `devise`, `tauxChangeId`, `tauxApplique`, `origineImportId` non modifiables.
- 404/409/400 distincts et JSON ; aucun `console.*`, aucun secret.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B1 | **P2** (dons **D1** / e9ad **P1-1**, gré paiements conservé) | `[id]:30` (`mouvementSchema.extend(champVersion)` — `version` **requis**, `validation.ts:15-17`) vs `src/app/mouvements/mouvement-form.tsx:41-50` (corps = `date, poste, sens, montant, justificatif, rapproche, compteNum, compteLib` — **jamais `version`**) ; grep `version` dans `src/app/**/*.tsx` → seuls **4** formulaires l'envoient (`lieu-form:29`, `contact-form:99`, `evenement-form:33`, `artiste-form:25`) ; `[id]/page.tsx:29` rend bien le formulaire | **Défaut fonctionnel déterministe : toute édition d'un mouvement depuis l'UI échoue en 400** (message générique `mouvement-form.tsx:53-55`), alors que POST et DELETE fonctionnent. Échec sûr, aucune donnée altérée → gré **P2** (e9ad = P1, cf. §Divergences). | Ajouter `version: mouvement.version` au corps (référence `contact-form.tsx:99`) **ou** rendre `version` optionnel avec relecture serveur. |
| B2 | **P2** (dons **D2** / e9ad **P2-2**, confirmé) | `[id]:41-44,49-50` (`?? null` systématique sur `justificatif, rapproche, compteNum, compteLib, pieceDate, ecritureLib`) vs `:45-48` (spread conditionnel pour les `NOT NULL`) ; `mouvement-form.tsx:41-50` n'envoie ni `pieceDate` ni `ecritureLib` ; `export-fec.ts:195-196` consomme `pieceDate ?? date` et `ecritureLib ?? poste` | **PATCH = réécriture complète destructrice** : une fois B1 corrigé, chaque édition **efface `piece_date` et `ecriture_lib`** (valeurs comptables importées/reprises), remet `rapproche` à `false` si absent et `compteNum/Lib` à `null`, tout en *préservant* à l'inverse les colonnes `NOT NULL` → **incohérence interne au même payload** (« absent » et « explicitement null » confondus, `validation.ts:151-163`). | Variante partielle type `evenementMajSchema` (`validation.ts:44`) : n'écraser que les clés **présentes** ; aligner colonnes nullables / `NOT NULL`. |
| B3 | **P3** (dons **D3** / e9ad **P2-1**, gré paiements conservé) | `[id]:14-15` (GET), `:28` (PATCH), `:67-68` (DELETE → `supprimerAvecAudit`) — `id` **jamais validé UUID** ; `schema-metier.ts:273` (`uuid`) ; aucun `idSchema` dans `validation.ts` | **`id` malformé → erreur PG `22P02` non interceptée → 500 non JSON** sur les 3 verbes (fail-closed, aucune donnée exposée ni altérée). | Valider `id` en `z.string().uuid()` en tête de route (400/404 JSON) ; helper partagé pour toutes les routes `[id]`. |
| B4 | **P3** (dons **D4**, confirmé) | `[id]:30` (`await request.json()` hors `try/catch`) | **500 au lieu de 400** sur JSON malformé (idem A2). | Même fix que A2. |
| B5 | **P3** (dons **D5** / e9ad **P3-2**, confirmé) | `validation.ts:7-9` (regex seule) → `mouvementSchema.date` (`:147`) et `pieceDate` (`:162`) | **Pas de validité calendaire** : `2026-02-30` passe zod → rejet PG (`date` column) → exception → **500** (même mécanique que B3). La saisie UI (`<input type="date">`) l'empêche, l'API non. | Renforcer `dateSchema` **en un seul endroit** (AGENTS « un seul motif »), pas par route. |
| B6 | **P3** (dons **D6** / e9ad **P3-3**, confirmé) | `validation.ts:150` (racine identique à A4) appliquée au PATCH `[id]:40` | **Montant sans contrainte de signe/borne sur l'édition** aussi (idem A4, seconde occurrence). | Idem A4. |
| B7 | **P3** (dons **D7** / e9ad **P3-4**, confirmé) | `ecriture-auditee.ts:100-105` (`conflit` avec `actuel ?? null`) + `:119-128` (sérialisation telle quelle) ; `[id]:56-58` | La **409 peut contenir `actuel: null`** (course étroite) alors que le message invite à « Rechargez-la » : aucun état à recharger dans la réponse. | Propager un état ou un message explicite quand `actuel` est nul. |
| B8 | **P3** (dons **D8**, confirmé) | glob `src/app/api/mouvements/[id]/route.test.ts` → **0** | **Zéro test de route** : le filet qui aurait détecté B1 (version) n'existe pas. | `route.test.ts` : 401/403 (`pilotage` en PATCH/DELETE), 400 corps, 404, 409 version, 200/204. |
| B9 | INFO | `[id]:11-12,17-19,25-26,36-58,63-69` ; `api.ts:23-40` ; `rbac-middleware.ts:35,77-90` | RBAC (3 verbes) + double filet cohérents ; **404/409 correctement comptés** ; audit transactionnel ; verrou optimiste ; DELETE 204/404/409-FK ; **FK 409 inatteignable** (0 `REFERENCES "mouvements"`) → suppression admin toujours possible mais tracée `audit_log` (valeurs « avant »). | Accepté (admin seul, audit) ; optionnel : motif de suppression exigé ou passage en « annulé » plutôt qu'effacement. |

**Route B : 0 P1 / 2 P2 / 6 P3 / 1 INFO (9 constats).**

---

## Constats transversaux (périmètre API)

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| T1 | **P2** (**nouveau** — jamais énoncé par les audits antérieurs : dons M4 ne le citait qu'en note de recommandation « ou borne `sens` ») | `validation.ts:149` (`sens: z.string().trim().min(1).max(50)` — **texte libre, aucun enum**) ; `mouvement-form.tsx:19` (état `""`, **aucun défaut**) + `:79` (champ **libre**, aucune liste ni exemple) ; consommateurs : `pilotage/page.tsx:190,196,213` (`m.sens === "entree" ? +montant : -montant` → **tout autre valeur compte en négatif**), `previsionnel-tresorerie.ts:137-140` (filtres stricts `=== "entree"` / `=== "sortie"` → valeur inconnue **exclue des deux listes, perte silencieuse**), `export-fec.ts:90-101` (`normaliserSens` tolère accents/synonymes → `null` → erreur `sens_non_reconnu`, `export-fec-form.tsx:24`) | **`sens` non borné côté serveur : les 3 consommateurs divergent pour une même saisie.** Saisie « Entrée » (capitale/accents, champ libre sans guidance) = **FEC OK** (tolérant) mais **KPI `pilotage` signé à l'envers** et **prévisionnel silencieusement amputé** ; saisie synonyme « crédit/débit » = FEC OK, pilotage inversé. Défaut fonctionnel **déterministe** sur des KPI financiers, atteignable par une saisie normale (aucune condition rare). La colonne est `text` notNull sans défaut (`schema-metier.ts:276`) : la contrainte doit être appliquée à la validation. | `z.enum(["entree","sortie"])` (ou liste fermée assainie) dans `mouvementSchema` + sélecteur dans `mouvement-form` (modèle `echeance-form.tsx:19` qui default `"sortie"`) ; si texte libre assumé, affiner `pilotage`/`previsionnel` sur `normaliserSens` (source unique `export-fec.ts:90`). |
| T2 | INFO (**nouveau**) | `schema-metier.ts:296-298` (colonnes D3 `devise`/`tauxChangeId`/`tauxApplique`, défaut `EUR`) vs `validation.ts:146-164` (**aucun champ `devise`**) + `route.ts:27-42` / `[id]:36-51` (liste blanche qui ne les porte pas) ; grep `devise:` écrivain → aucun sur `mouvements` | **Les colonnes multi-devises D3 sont inalimentables par l'API** : tout mouvement est `EUR` par défaut de colonne ; `tauxChangeId`/`tauxApplique` restent `NULL`. Volontaire si la saisie manuelle est EUR-uniquement (défaut `EUR` = comportement historique, cf. commentaire `schema-metier.ts:292-295`) — à confirmer comme périmètre D3 (l'import setup ne les porte pas non plus : `importSoldeTresorerieSchema`, `validation.ts:727-731`). | Documenter D3 comme « import seul » ou ajouter `devise` au schéma d'écriture si la saisie multi-devises est attendue. |
| T3 | INFO | `rbac-middleware.ts:35` + `proxy.ts:8-62,84-99` + routes | **Triple filet complet** : session proxy (401) + RBAC central (403, mapping méthode→droit identique aux droits appelés, `correspond()` couvre les 2 fichiers) + `verifierDroit` en route ; `/api/mouvements` hors `CHEMINS_PUBLICS` ; `mc`/`artiste`/`editeur` deny-by-default (`autorisation.ts:59-63`). **Aucune divergence route ↔ filet** (contrairement à `/api/dons`, dons G2). | — |
| T4 | INFO | arbre Étape 0 ; grep `mouvements` dans `src/app/api/stripe/webhook/route.ts` → 0 ; `grep estLimite` → 0 (A6) ; `grep console\.` → 0 | **Méthodes bornées** (GET/POST, GET/PATCH/DELETE → PUT/autres = 405 Next) ; **aucune fuite** (secret/stack/`Host`/log) ; **aucune transition de statut ni webhook** dans la famille (questions dédup webhook/TOCTOU du canevas non applicables) ; **0 test** sur tout le périmètre (A5+B8) ; **0 rate-limit** (A6) ; **aucune suppression en masse**. | — |

**Transversal : 0 P1 / 1 P2 / 0 P3 / 2 INFO (3 constats) + T3/T4 INFO = 4.**

*(Totaux transversaux : T1 P2, T2 INFO, T3 INFO, T4 INFO.)*

---

## Divergences de gré (arbitrage COORD1)

| Constat | Ici | Avant | Justification |
|---|---|---|---|
| `sens` non borné → KPI signés à l'envers (T1) | **P2** | jamais énoncé ; note de recommandation M4 (sous-gré montant = P3) | **Nouveau constat** : gré P2 = « défaut fonctionnel déterministe » — la divergence des 3 consommateurs (pilotage signe strict vs prévisionnel exclusion silencieuse vs FEC tolérant) est prouvée en code et atteignable par une saisie normale du champ libre ; ce n'est pas un simple défaut de borne de montant (magnitude) mais un **renversement de signe** sur des KPI. Si COORD1 préfère le gré « validation de saisie = P3 » (montant, date), rétrograder en P3 ne change pas le chantier de fix. |
| PATCH `version` exigée jamais envoyée (B1) | **P2** | e9ad = **P1-1** ; dons D1 = P2 ; paiements D1 = P2 | Gré majoritaire du jour (2 vs 1) : défaut fonctionnel **déterministe mais échec sûr** (400, rien exposé ni altéré). |
| `id` non validé UUID (B3) | **P3** | e9ad = **P2-1** ; dons D3 = P3 ; paiements C1/D3/E1 = P3 | Gré majoritaire (3 vs 1) : fail-closed, 500 sans fuite ni altération. |
| `request.json()` sans try/catch (A2, B4) | **P3** | r9en = P1-2 (P2) ; dons M2/D4 = P3 ; paiements B1/D2 = P3 | Gré `paiements` conservé (3 occurrences) : 500 fail-closed hors contrat d'erreur. |
| GET non borné (A3) | **P3** | r9en = P1-3 (P2) ; dons M3 = P3 ; paiements A1 = P3 | Gré `paiements` : accès restreint aux 3 rôles finances, aucun appelant UI, pas d'extension de périmètre. |
| Montant sans borne/signé (A4, B6) | **P3** | dons M4/D6 = P3 ; r9en = P2 | Gré conservé : saisie manuelle assumée, impact totaux mais pas accès ; `±Infinity` déjà exclu par zod (vérifié). |
| POST non idempotent (A1) | **P2** | dons M1 = P2 ; paiements B4 = P2 | **Convergence P2** : pattern exact « POST non idempotent » répété sur 3 familles le même jour. |

---

## Synthèse

- **Routes du périmètre** : **2 fichiers `route.ts` · 5 handlers** (2 GET, 1 POST, 1 PATCH, 1 DELETE) · **114 lignes** (45 + 69) · **0 test colocalisé** · **0 route exclue**, **0 STOP** (re-scan final : **16** `docs/lock-*.md` → **11 lockés / 4 libérés / 1 annulé**, grep `api/mouvements|mouvements/` = **0 occurrence** ; lock ZONE_FINANCE `c411-mouvements-route` **libéré/abandonné 18:35 puis supprimé (staged `D`)** → périmètre réintégré ; **`coord-audit-mouvements-20261230.md` absent** avant création ; environnement très concurrent : 52 → 11 → 16 locks pendant la session ; `git status` sur le périmètre **vide** → aucun fix en cours).
- **Constats** : **0 P1 · 4 P2 · 11 P3 · 5 INFO = 20 constats** (Route A : 0/1/5/1 = 7 · Route B : 0/2/6/1 = 9 · Transversal : 0/1/0/4 = 4).
  - **P2 (4)** : **A1** (POST non idempotent → double écriture au journal, KPI/ FEC faussés), **B1** (`version` exigée jamais envoyée par `mouvement-form` → **toute édition de mouvement échoue en 400**), **B2** (PATCH réécriture complète destructrice → effacement de `pieceDate`/`ecritureLib` consommés par l'export FEC + `rapproche` remis à `false`), **T1 nouveau** (`sens` texte libre non borné → **KPI `pilotage` signés à l'envers et prévisionnel amputé** alors que FEC le reconnaît → 3 consommateurs divergents).
  - **P3 (11)** regroupés en 5 chantiers : **contrat d'erreur** (A2, B4 — `request.json()` sans try/catch, 2 occurrences), **UUID de route** (B3 — 3 verbes), **validation dates/montants** (A4, B5, B6 — `dateSchema` regex seule + montants non bornés/signés, 3 occurrences), **volumétrie** (A3 — GET non borné, 0 appelant UI, tri sans tiebreak), **concurrence/débit/tests** (B7 — 409 `actuel: null` ; A5+B8 — **0 test** ; A6 — **0 rate-limit**).
  - **INFO (5)** : conformité RBAC triple filet (A7, T3), 404/409/audit/verrou exacts (B9), colonnes D3 inalimentables (T2), méthodes bornées sans fuite ni webhook (T4).
- **Finance (grille 2)** : **idempotence du POST ❌** (A1) ; **montants bornés/signés côté serveur ❌** (A4/B6 — ni signe, ni max, ni 2 décimales ; `±Infinity` exclu ✅) ; **cohérence débit/crédit ❌** (T1 — `sens` libre, 3 consommateurs divergents) ; **comptage UPDATE/DELETE → 404 ✅** ; **audit transactionnel sur les 3 mutations ✅** ; **verrou `version` côté serveur ✅ mais inutilisable côté UI ❌** (B1) ; **PATCH destructeur ❌** (B2) ; **aucun montant calculé ni encaissement serveur** (saisie manuelle assumée) ; **aucune transition de statut ni webhook** (T4).
- **Validation (grille 3)** : zod `validerCorps` sur les 2 entrées POST/PATCH ✅ ; dates `AAAA-MM-JJ` via `dateSchema` sur `date`/`pieceDate` ✅ (validité calendaire ❌, B5) ; `NaN`/`±Infinity` rejetés ✅ (zod 4.6.7 vérifié) ; erreurs JSON **sauf 5 chemins 500** (A2/B4 = JSON non protégé ; B3 = `id` ×3 verbes ; B5 = date → PG) ; `id` UUID validé ❌ (B3) ; **`sens` non enum ❌ (T1)** ; **`montant` sans contrainte ❌ (A4/B6)**.
- **Exposition (grille 4)** : API bornée aux 3 rôles finances ✅, aucune fuite de secret/stack/`console` ✅, méthodes bornées ✅, suppressions 204/404 (409 FK structurellement inatteignable) ✅, **PII : 0 colonne nominative** dans `mouvements` (poste/justificatif = texte libre pouvant contenir un nom, mais accès role-gated et GET liste **sans appelant UI** → surface inutile, cf. A3) ; **0 test** (A5+B8) ; **0 rate-limit** (A6).
- **Comparaison famille (valeur ajoutée du rapport)** : ce périmètre **porte déjà les 3 correctifs structurels absents sur `dons`** — `PREFIXES_RBAC` présent (dons G2), audit sur le POST (dons G3), `[id]` avec 404/409/verrou — les défauts restants sont **fonctionnels (B1, B2, T1, A1)** plus que d'autorisation : **0 P1 côté API**. Le seul P1 de la famille `mouvements` reste **T1 du rapport dons (pages RSC sans contrôle de rôle)** — hors périmètre ici.
- **Dette de correction (hors périmètre de ce rapport)** : **1 formulaire** (`mouvement-form.tsx` — `version` + `envoi/disabled` + sélecteur `sens`), **2 fichiers de route** (dédup POST `mouvements/route.ts` ; PATCH partiel `[id]/route.ts`), **1 schéma** (`validation.ts` : enum `sens`, bornes `montant`, `dateSchema` central), **1 helper** (`lireCorps` + `idSchema` partagés), **tests** (2 `route.test.ts`) → **GO COORD1 requis** (R4 : 1 fichier par agent) ; `src/lib/limiteur.ts` (A6) à re-vérifier côté lock avant tout reprise.

**Rapport livré en lecture seule : 0 modification de code, 0 lock posé ou libéré, 0 commit, 0 commande npm/npx, 0 question utilisateur.**
