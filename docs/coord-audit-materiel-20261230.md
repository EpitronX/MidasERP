# Audit P1 — Routes API famille `materiel` (2026-12-30)

- **Agent** : subagent reconnaissance (lecture seule) — 0 fichier code modifié, 0 commande npm, 0 commit. Seul `docs/coord-audit-materiel-20261230.md` créé.
- **Branche** : `phase-2-conception-design`.
- **Périmètre audité** : `src/app/api/materiel/route.ts` (28 lignes, GET/POST) + `src/app/api/materiel/[id]/route.ts` (54 lignes, GET/PATCH/DELETE), lus intégralement ; contexte lecture seule : `src/lib/autorisation.ts` (MATRICE), `src/lib/validation.ts`, `src/lib/rbac-middleware.ts`, `src/lib/api.ts`, `src/lib/ecriture-auditee.ts`, `src/lib/rls.ts`, `src/db/schema-metier.ts`, `src/proxy.ts`.
- **Chiffres globaux** : **2 routes auditées — 0 P1 / 2 P2 / 5 P3 / 8 INFO**.

---

## (a) Étape 0 — État des locks

### Cibles demandées par COORD1

| Fichier lock | Périmètre | Statut réel | Owner |
|---|---|---|---|
| `lock-audit-c411-artistes-route.md` | `src/app/api/artistes/route.ts` | **ABSENT du disque** (nettoyage T-026 ; lock libéré après livraison audit) | `coord-20261230-160431-c411` |
| `lock-audit-c411-adherents-*` / famille adherents c411 | `adherents` | **ABSENT** (jamais créé ou purgé) — mais **`lock-audit-3ouu-adherents-route.md` était `locké`** à mes premiers scans, lui aussi **disparu du disque** au re-scan final | `coord-20261230-004111-3ouu` |
| `lock-audit-c411-materiel-route.md` | `src/app/api/materiel/route.ts` | **ABSENT** (libéré après livraison 18:35, cf. `coord-log.md:92`) | `coord-20261230-160431-c411` |
| `lock-audit-c411-mouvements-route.md` | `src/app/api/mouvements/route.ts` | **ABSENT** — lock posé puis **libéré/abandonné 18:35 (ZONE_FINANCE, audit non conduit)**, fichier ensuite purgé (`coord-audit-dons-20261230.md:33`, `coord-log.md:93`) | `coord-20261230-160431-c411` |
| `lock-audit-v0hf-artistes-id.md` | `src/app/api/artistes/[id]/route.ts` | **LIBÉRÉ pendant ma session** (lu `locké` à 18:36 puis `libéré` à la relecture : « audit livré 0 P1 / 2 P2 / 7 P3 ») — **fichier disparu du disque** au re-scan final | `coord-20261230-015455-v0hf` |
| `3ouu-configuration-initiale` (`lock-audit-3ouu-configuration-initiale-{import,entite,taux-tva,taux-tva-id}`) | `src/app/api/configuration-initiale/**` | **ABSENTS** (tous libérés puis purgés ; traces dans `coord-20261230-004111-3ouu-report.md:865,1057,1128,1198`) | `coord-20261230-004111-3ouu` |
| `t035-modules-actifs` → `lock-t035-modules-client.md` | `src/lib/modules-client.ts` | **LIBÉRÉ** (« 2026-12-30T18:00 fix commité 9758b89 », ligne 10) — puis **purgé du disque** | `coord-20261230-015321-2983` |
| `4b17-diffusion` (`lock-audit-4b17-diffusion-calcul`, `lock-t042-diffusion`) | `src/lib/diffusion*.ts` | **ABSENTS / LIBÉRÉS** (`lock-t042-diffusion.md:8` = libéré avant purge ; aucun `*4b17*` sur disque) | `coord-20261230-130003-4035` / `160429-4b17` |

**Conclusion Étape 0** : **aucun lock actif ne couvre `src/app/api/artistes/**`, `src/app/api/materiel/**` ni `src/app/api/mouvements/**`** — vérifié par grep final `materiel|artiste|mouvement` sur `docs/lock-*.md` (7 occurrences = notes historiques internes à d'autres locks, aucune prise de périmètre).

### Scan complet des locks (instantané final — les locks purge en masse pendant la session)

**Passage 1 : 48 fichiers** (glob initial) → **passage 2 : 53** (nouveaux : `c411-seed-demo`, `c411-schema-webhooks`, `c411-couverture-tests`, `c411-barre-navigation`, `3ouu-adherents-route`, `hdz4-mes-abonnements`, `hdz4-sav-quota`, `t007-correction-auth`, `t048f-webhooks-universign`) → **passage final (shell `Get-ChildItem`) : 10 fichiers seulement** — purge T-026 observée en direct pendant l'audit.

| Fichier | Statut | Owner |
|---|---|---|
| `lock-audit-c411-barre-navigation.md` | **locké** | `coord-20261230-160431-c411` |
| `lock-audit-c411-schema-webhooks.md` | **locké** | `coord-20261230-160431-c411` |
| `lock-audit-c411-seed-demo.md` | **locké** | `coord-20261230-160431-c411` |
| `lock-t048b-brevo-secret.md` | **locké** | sous-agent COORD1 T-048b |
| `lock-t048c-panier-commander-r3x9.md` | **locké** | `coord-20261230-014651-r3x9` |
| `lock-t048f-universign-webhook.md` | **locké** | `coord-20261230-015321-2983` |
| `lock-t048f-webhooks-universign-route.md` | **locké** | `coord-20261230-014927-l79q` |
| `lock-audit-3ouu-cotisations-route.md` | libéré (18:45, 1P1/1P2/5P3) | `coord-20261230-004111-3ouu` |
| `lock-audit-3ouu-parametres-financiers-route.md` | libéré (18:32, 1P1/2P2/5P3) | `coord-20261230-004111-3ouu` |
| `lock-audit-3ouu-questionnaires-route.md` | libéré (18:39, 0P1/2P2/5P3) | `coord-20261230-004111-3ouu` |

**Locks actifs entre les 2 scans puis purgés** (relevés puis disparus, à ne pas considérer comme libérés par acquiescement — disparition = nettoyage) : `t024-limiteur-multi-instance`, `t025-migration-doublon-0022`, `t041`, `t045-rembourser`, `t046a`, `t046b`, `t047-compose-413`, `t047-documents-stockage-p2`, `t048d`, `t048e-*` ×2, `t048g-openreplay`, `t007-correction-auth`, `hdz4-mes-abonnements`, `hdz4-sav-quota`, `validation-postfix`, `env-postfix`, `c411-couverture-tests`, `3ouu-adherents-route`, `efje-questionnaire-stats`, `openreplay-postfix`, `lib-csv`, `v0hf-artistes-id`… **7 locks `ANNULÉ — CONFLIT`** (`t048c-panier-commander`, `t048h-demandes-amelioration`) et **~20 `libéré`** également purgés.

### Choix de famille (étape 1 du brief)

1. **`artistes` — ÉCARTÉE : déjà audité.** `artistes/route.ts` = audit c411 (0 P1 / 0 P2 / 4 P3 / 2 Info, `coord-log.md:90`, `coord-20261230-160431-c411-report.md:263`) ; `artistes/[id]/route.ts` = audit v0hf (0 P1 / 2 P2 / 7 P3, `coord-20261230-015455-v0hf-report.md:500-653`, lock libéré pendant ma session). Couverture complète des 2 fichiers → critère « non déjà audité » non rempli.
2. **`mouvements` — écartée au profit de materiel** : `mouvements/[id]/route.ts` audité par e9ad (`coord-20261230-014917-e9ad-audit-mouvements-id.md`), `mouvements/route.ts` partiellement couvert par l'audit dons (M1, `coord-audit-dons-20261230.md:104,199`) — et famille **ZONE_FINANCE/lot25** (abandon c411 `:289-290`), signalée comme telle par un pair.
3. **`materiel` — RETENUE** (priorité 2) : non lockée (étape 0), **aucun `docs/coord-audit-materiel-20261230.md` avant session** (glob 0 résultat → pas de STOP) ; `materiel/route.ts` couvert par c411 (MT1–MT10) mais **`materiel/[id]/route.ts` n'a jamais eu de dédié P1** (seulement le balayage `coord--report.md:884-887` §75 et `constats-securite-routes-31-2026-12-28.md:7`) → audit des 2 fichiers avec dédup explicite ci-dessous.

---

## (b) Constats — `src/app/api/materiel/route.ts` (GET L8-14, POST L16-28)

### 1. Auth / RBAC

- **`verifierDroit` en tête, refus retourné tel quel** : GET `route.ts:9-10` (`"materiel","lecture"`), POST `route.ts:17-18` (`"materiel","ecriture"`) — **avant** toute lecture DB ou parsing de corps. ✅
- **MATRICE deny-by-default** : `autorisation.ts:104-108` = `administrateur [lecture,ecriture,suppression]`, `gestionnaire [lecture,ecriture]`, `mc [lecture,ecriture]` — **aucune entrée `artiste`, `pilotage`, `editeur`** → `estAutorise` false → 403, 401 sans session. ✅
- **Filet central `PREFIXES_RBAC`** : `/api/materiel` présent (`rbac-middleware.ts:33`) ; `droitPourMethode` GET→lecture, POST/PATCH→ecriture, DELETE→suppression (`:77-90`) → double filet actif via `proxy.ts` (session HMAC exigée : `/api/materiel` absent de `CHEMINS_PUBLICS`). ✅
- **Scopage par ligne** : **non applicable** — la table `materiel` ne porte **aucune colonne `responsableId`** (`schema-metier.ts:414-424`), principe posé dans `rls.ts:12-13` (« chaque table concernée porte une colonne responsableId ») → aucun `clauseResponsable` possible, ni omission. `ROLES_FILTRES` (`rls.ts:18`) inclut `gestionnaire`/`mc` mais sans colonne de filtre, ils lisent **toutes les lignes** (donnée non sensible, voir I-2).

### 2. Validation / robustesse

- **Zod + `request.json()` canonné** : POST `route.ts:20` `validerCorps(materielSchema, await request.json())` → 400 JSON `{ error }` (`validation.ts:739-751`). `materielSchema` (`validation.ts:234-239`) : `nom` requis min 1 max 200, `etat`/`localisation` max 200 nullable, `alerte` booléen — **bornes présentes**. ⚠️ voir P3-1 (`request.json()` nu).
- **Pas d'`id` en entrée** sur cette route (UUID généré serveur `schema-metier.ts:415`) → pas de validation UUID requise. ✅
- **GET borné** : ❌ `route.ts:12` `db.select().from(materiel)` — **ni `.limit()`, ni `orderBy`, ni pagination** → voir P2-2.
- **Idempotence** : ❌ POST ré-exécuté → ligne dupliquée (aucune contrainte `unique` sur `nom`, aucun hash d'idempotence) → P3-3.
- **Audit transactionnel** : ✅ `creerAvecAudit` (`route.ts:25`, `ecriture-auditee.ts:34-52` : insert + `consignerAudit` dans la même transaction). Échec DB/audit non intercepté → 500 non-JSON (I-8, déjà couvert ff3b).

### 3. Exposure

- **PII** : aucune (nom/état/localisation/alerte = matériel associatif). `select()` complet expose `origineImportId`, `rangAlerte`, `version` → P3-2.
- **Méthodes HTTP** : GET/POST exportés ; toute autre → 405 Next. ✅
- **FK → 409** : **0 FK** — grep `materielId|=> materiel.id` dans `src/` → 0 colonne référençant `materiel` (seules pages UI `materiel/[id]/page.tsx:19`) → branche 409 jamais déclenchée, mais aussi **aucun risque de 500 FK** sur POST. ✅
- **Tests** : **0** (`glob src/app/api/materiel/**/*.test.ts` → 0 résultat) → P3-5.

---

## (b) Constats — `src/app/api/materiel/[id]/route.ts` (GET L10-22, PATCH L24-46, DELETE L48-54)

### 1. Auth / RBAC

- **`verifierDroit` en tête** : GET `:11-12` (lecture), PATCH `:25-26` (ecriture) ; **DELETE délègue** à `supprimerParId` qui appelle `verifierDroit(request,"materiel","suppression")` en **première ligne** (`api.ts:23-24`) avant toute DB → les 3 verbes couverts. ⚠️ INFO-7 : sur DELETE, `await params` (`:52`) précède le contrôle d'habilitation (harmless, aucun accès ressource avant).
- **MATRICE** : idem ci-dessus — `mc` peut GET/PATCH mais **pas DELETE** (pas de `suppression`) ; le mapping central DELETE→suppression (`rbac-middleware.ts:85-86`) renvoie 403 même si la route l'oubliait. ✅
- **Scopage** : non applicable (pas de `responsableId`, cf. supra) — 404 « Introuvable » identique pour id absent et id hors périmètre (aucun périmètre existant). ✅

### 2. Validation / robustesse

- **Zod** : PATCH `:30` `validerCorps(materielSchema.extend(champVersion), await request.json())` → 400 JSON ; `version` extraite (`:35`) puis passée au verrou optimiste. ✅
- **404/409/201 propres** : GET 404 JSON `:17-19` ✅ ; PATCH `introuvable`→404 `:38-40`, `conflit`→`reponseConflitVersion` 409 `:41-43` ✅ ; DELETE → 204/404 via helper.
- **`id` UUID** : ❌ **non validé** (`:14`, `:28`, `:52`) → P2-1.
- **GET borné** : ✅ `.limit(1)` (`:15`).
- **Idempotence** : PATCH = remplacement partiel borné par `version` (2ᵉ envoi identique → 409, correct) ; DELETE 2ᵉ fois → 404 (correct).
- **Audit transactionnel** : ✅ `modifierAvecAudit` (`:36`, audit + `where(eq(id),eq(version))` atomique), `supprimerParId`→`supprimerAvecAudit` (`:53`).

### 3. Exposure

- **PII** : aucune ; réponse = ligne complète (cf. P3-2).
- **Méthodes** : GET/PATCH/DELETE ; POST → 405.
- **FK → 409** : 0 FK sur `materiel` → branche 409 de `supprimerParId` inatteignable (INFO-4).
- **Tests** : 0 (même glob).

---

## Constats P1 / P2 / P3 / INFO — **0 P1 / 2 P2 / 5 P3 / 8 INFO**

### P1 — aucun

Aucune faille d'habilitation, d'IDOR ou de contournement RBAC : les 5 handlers commencent par `verifierDroit` (ou le déléguent en 1ʳᵉ ligne), la MATRICE est deny-by-default, le filet central couvre le préfixe, zod strip les clés inconnues, toutes les écritures passent par les helpers audités.

### P2 (2)

| # | Sévérité | Réf. | Constat |
|---|---|---|---|
| **P2-1** | **P2** | `materiel/[id]/route.ts:14,15,28,36,52,53` (+ `api.ts:26`, `ecriture-auditee.ts:81,92,145,150`) | **`id` jamais validé en UUID** : `DELETE/PATCH/GET /api/materiel/abc` → `eq(materiel.id,"abc")` → erreur Postgres **`22P02`**, non couverte par `estViolationContrainteFk` (ne traite que `23503`/`23505`) → **500 non-JSON** au lieu du 404 contractuel, cassant `{ error }` + le contrat 404/409/204 du helper. Reproductible par `administrateur`/`gestionnaire`/`mc` (mc en GET/PATCH). *Antériorité : v0hf `artistes/[id]` (même finding, classé P2), 7k2m/r9en transversal ~30 routes `[id]`.* → Valider `z.uuid()` sur `params.id` (404 JSON si invalide) — sous GO, 1 fichier. |
| **P2-2** | **P2** *(gré c411 MT5 = P2 ; lieux A2 = P3 — P2 retenu, aligné c411)* | `materiel/route.ts:12` | **GET liste non borné** : `db.select().from(materiel)` sans `.limit()`, sans `orderBy` déterministe, sans pagination — payload et temps de réponse croissent sans borne, ordre unstable. *Antériorité : c411 MT5 P2 (question COORD1 n°24 « convention bornage GET » ouverte), coord--report §56, lieux A2.* → `.limit(500)` + tri `nom`/`id`, ou `?limite=&offset=` (décision transverse à trancher). |

### P3 (5)

| # | Réf. | Constat |
|---|---|---|
| **P3-1** | `materiel/route.ts:20` ; `materiel/[id]/route.ts:30` | **`await request.json()` nu, sans try/catch** → corps non JSON (`SyntaxError`) → **500 HTML** au lieu d'une 400 `{ error }`. Motif transversal reconnu (c411 MT8/AR3/AD9 : ~15-30 routes ; question COORD1 n°25 « helper `lireCorps()` »). |
| **P3-2** | `materiel/route.ts:12` ; `materiel/[id]/route.ts:15,21,45` | **`select()` complet** : expose `origineImportId`, `rangAlerte`, `version` (métadonnées d'import interne — non sensible, cf. c411 MT4) sur les 3 lectures. Projection minimale recommandée si la colonne `origine_import_id` doit rester interne. |
| **P3-3** | `materiel/route.ts:20-27` + `schema-metier.ts:414-424` | **POST non idempotent** : aucune contrainte `unique` (pas sur `nom`), aucun hash d'idempotence, aucun 409 doublon → double-clic/rejeu réseau crée des lignes de matériel en double (donnée non financière, d'où P3). *Même famille que c411 AD8 (adherents).* → contrainte `unique(nom)` (migration additive) ou garde serveur. |
| **P3-4** | `materiel/[id]/route.ts:30` + `validation.ts:235` | **PATCH non partiel** : `materielSchema.nom` est **requis** → un PATCH ne changeant que `etat` ou `alerte` est **rejeté 400** tant que `nom` n'est pas renvoyé. Fonctionnel aujourd'hui (le formulaire `materiel-form.tsx:23` renvoie tout le modèle) mais verrouille toute intégration API partielle. → `.partial()` côté PATCH ou `nom: … .optional()` + garde « au moins un champ ». |
| **P3-5** | `glob src/app/api/materiel/**/*.test.ts` → **0** | **Aucun test** sur les 5 handlers : le contrat critique (404 id hors périmètre **vs** 400 corps invalide, 409 version, `DELETE → suppression`, zod strip) n'est verrouillé par aucune assertion ; une régression retirant `verifierDroit` passerait silencieusement vert. *Modèle existant : `questionnaires/[id]/route.test.ts` ; pattern AGENTS attendu = extraire la logique dans `src/lib/` + test unitaire.* |

### INFO (8)

| # | Réf. | Constat |
|---|---|---|
| **I-1** | `autorisation.ts:104-108` | MATRICE `materiel` : admin L/E/S, gestionnaire L/E, **mc L/E** ; `artiste`/`editeur`/`pilotage` exclus (deny-by-default). **`pilotage` n'a aucun droit materiel** — incohérence avec « pilotage = lecture seule KPI » ailleurs (c411 MT6, arbitrage ouvert). |
| **I-2** | `rls.ts:12-18,46-50` ; `schema-metier.ts:414-424` | RLS non applicable (aucun `responsableId`) : `gestionnaire` et `mc` lisent **toutes** les lignes — assumé ici (matériel non sensible, contrairement aux adhérents AD6), mais documenter « vue globale assumée » si la règle change. |
| **I-3** | `rbac-middleware.ts:17-46,33,77-90,108-109` ; `proxy.ts` | Double filet conforme : préfixe `/api/materiel` dans `PREFIXES_RBAC`, mapping méthode→droit, 403 central, session HMAC en amont (hors `CHEMINS_PUBLICS`). |
| **I-4** | grep `materielId|=> materiel.id` → 0 dans `src/` | **0 FK référençant `materiel`** : la branche 409 de `supprimerParId` est structurellement inatteignable sur cette table (DELETE → toujours 204 ou 404), et POST ne peut pas échouer en `23503`. |
| **I-5** | `route.ts:25` ; `[id]/route.ts:36,53` | Écritures **toutes** auditées et transactionnelles via `creerAvecAudit`/`modifierAvecAudit`/`supprimerAvecAudit` (conforme `audit.ts:17-24`) — contrairement à `configuration-initiale/import` qui insert `materiel` nu (`import/route.ts:102-122`). |
| **I-6** | `validation.ts:234-239` ; `schema-metier.ts:420,422` ; `import/route.ts:98,113,122` | **Zod strip** : `id`, `version`, `rangAlerte`, `origineImportId` inaccessibles depuis le corps (pas de mass assignment). `origineImportId` n'est écrit que par l'import d'ouverture, `rangAlerte` jamais écrit par l'API (colonnes muettes côté routes, même motif que `artistes.langue` v0hf P3-5). |
| **I-7** | `[id]/route.ts:48-54` | DELETE : `await params` (`:52`) avant le contrôle d'habilitation interne à `supprimerParId` (`:53`) — aucun accès DB avant le refus, mais l'ordre conventionnel « refus en 1ʳᵉ ligne » n'est pas littéralement respecté côté route (le contrôle reste garanti par le helper + le filet central). |
| **I-8** | ff3b `coord-audit-ff3b-ecriture-auditee.ts.md:26` | Échec DB/audit dans les 3 helpers → **500 non-JSON** (fail-closed assumé, déjà classé P2 transverse par ff3b, non recompté ici) : les 5 handlers sont sans `try/catch`. |

---

## Antériorité / déduplication

- **c411, vague 4** (`coord-20261230-160431-c411-report.md:281-287`) : `materiel/route.ts` = **0 P1 / 1 P2 (MT5) / 2 P3 (MT4, MT8) / 7 Info** — mes P2-2/P3-1/P3-2 recoupent MT5/MT8/MT4 ; **`materiel/[id]` non audité par c411**.
- **`coord--report.md:781-784` (§56)** : `materiel/route.ts` risque FAIBLE (request.json, pagination, erreurs DB) ; **`:884-887` (§75)** : `materiel/[id]` risque MODÉRÉ (« id non validé », request.json, pas de try/catch) — balayage synthétique, pas un P1 dédié.
- **`constats-securite-routes-31-2026-12-28.md:7`** : constat de couverture GET/PATCH/DELETE déjà conforme (RBAC + zod + version + supprimerParId).
- **ff3b** (`ecriture-auditee.ts.md:14,26`) : `materiel/route.ts:25` et `materiel/[id]` cités comme appelants `creerAvecAudit`/sans try-catch (P2 transverse, I-8).
- **Aucun P1 antérieur sur cette famille** (grep `materiel` dans `docs/coord-audit-*.md` + rapports : 0 P1) → **0 P1 confirmé ouvert = 0 P1**.

## Méthode / preuves

- Étape 0 : 3 scans de `docs/lock-*.md` (48 → 53 → **10** fichiers, purge observée en direct) + grep statut `locké|libéré|ANNULÉ` sur chaque fichier + grep ciblé `materiel|artiste|mouvement` (7 mentions, 0 prise de périmètre) + grep `coord-audit-(artistes|materiel|mouvements)` → **0 rapport existant**.
- Lecture intégrale des 2 fichiers de route (28 + 54 lignes) ; contexte : `autorisation.ts:104-108`, `validation.ts:15-17,234-239,739-751`, `rbac-middleware.ts:17-46,60-109`, `schema-metier.ts:414-424`, `rls.ts:12-50`, `api.ts:17-41`, `ecriture-auditee.ts:34-52,70-167`.
- Greps : `materielId|=> materiel.id` (0 FK), `rangAlerte|origineImportId` (écrits par import uniquement), `api/materiel` (appelant UI : `materiel-form.tsx:23,75`), tests glob (0).
- 0 fichier hors `docs/` modifié, 0 commande npm, 0 git.

*Fin de rapport — lecture seule, seul `docs/coord-audit-materiel-20261230.md` créé.*
