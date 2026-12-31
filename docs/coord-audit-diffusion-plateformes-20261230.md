# Audit P1 READ-ONLY — Routes `diffusion-plateformes` + `budget` (2026-12-30)

- **Agent** : sous-agent reconnaissance (COORD1), branche `phase-2-conception-design`.
- **Mode** : lecture seule stricte — 0 modification de code, 0 commande npm, 0 commit. **Seul fichier créé : ce rapport.**
- **Modèle** : `docs/coord-audit-parametres-financiers-20261230.md` (structure Étape 0 + A/B/C/D/E/F + questions + chiffres).
- **Périmètre transmis** : `src/app/api/diffusion-plateformes/**` + `src/app/api/budget/**` (si non couvert par l'audit v0hf) ; points d'attention locks `4b17-diffusion-calcul` et `lock-t041`.

---

## Étape 0 — Inventaire exact + locks (volatile, rescanné 4×)

### Arbre exact du périmètre

```
src/app/api/diffusion-plateformes/route.ts        47 l.  (GET, POST)
src/app/api/diffusion-plateformes/[id]/route.ts    45 l.  (PATCH, DELETE)
src/app/api/budget/route.ts                       35 l.  (GET, POST)
src/app/api/budget/[id]/route.ts                   60 l.  (GET, PATCH, DELETE)
```

**4 fichiers, 187 lignes, 9 handlers.** Exclusion v0hf : `budget/[id]/route.ts` (**3 handlers**) = déjà audité par `docs/coord-20261230-015455-v0hf-report.md:349-423` (0 P1 / 2 P2 / 6 P3) → **re-comptage interdit**, dédupliqué en §D. **Retenus : 4 fichiers / 6 handlers** (les 2 routes `diffusion-plateformes` + `budget/route.ts`).

Contexte lu (lecture seule, hors périmètre strict) : `src/lib/autorisation.ts:12-140` (MATRICE `diffusionPlateformes:31-34`, `budget:90-95`), `src/lib/rbac-middleware.ts` (113 l.), `src/lib/validation.ts:7-17,54-66,226-232,739-751`, `src/lib/api.ts` (41 l.), `src/lib/ecriture-auditee.ts:30-165`, `src/lib/erreurs-postgres.ts` (19 l.), `src/db/schema-metier.ts:150-192,403-412`, `src/proxy.ts:8-63`, `src/lib/diffusion.ts` (100 l.), `node_modules/drizzle-orm/utils.js:83-95` + `pg-core/dialect.js:100-130` (preuve du P2-4), `git log` (antériorité des fichiers).

### Scans `docs/lock-*.md` (volatilité extrême confirmée 4×)

- **Scan 1 (glob initial)** : **17** fichiers lock ; **scan 2** : **20** ; **scan 3** : **40** ; **scan final (immédiatement avant rédaction)** : **49** fichiers — création massive en cours pendant l'audit (t042, t047×2, t048c-r3x9, t048e×2, t048g, t048h, c411-seed-demo/couverture-tests/schema-webhooks/barre-navigation, 3ouu-adherents… sont apparus entre deux commandes).
- Occurrences `diffusion-plateformes|api/budget` dans TOUS les `docs/lock-*.md` : **0 aux 4 scans** (grep literal).
- Occurrences plus larges `diffusion|budget` dans les locks (scan 3) : **4 résultats, tous non exclusifs** → `lock-t042-diffusion.md:1,5,8` (cible **`src/lib/diffusion.ts`**, **`statut: libéré`** à 17:35:34Z, audit livré 1P1/2P2/3P3/6INFO — ni actif, ni route) ; `lock-t048f-webhooks-universign-route.md:14` et `lock-audit-3ouu-questionnaires-route.md:35` = simples renvois de liste.
- **Locks connexes demandés** :
  - **`4b17-diffusion-calcul`** : le fichier `docs/lock-audit-4b17-diffusion-calcul.md` **n'existe plus** (glob `docs/*4b17*` → 0 fichier lock, seul `coord-coord-…-4b17-report.md` subsiste) ; périmètre historique = `src/lib/diffusion-calcul.ts` (lib pure, **jamais de routes**, cf. `coord-audit-questionnaires-20261230.md:41`) → **aucune couverture du périmètre, aucun STOP**.
  - **`lock-t041`** : `docs/lock-t041.md:4-6` → cible `src/lib/previsionnel-tresorerie.ts`, **`statut: locké`**. **Chevauchement 0** : grep `previsionnel-tresorerie` dans `src/` → appelants = `src/app/parametres-financiers/page.tsx`, `src/app/pilotage/page.tsx`, `src/app/api/parametres-financiers/route.ts` + test — **aucun des 4 fichiers du périmètre ne l'importe** (budget passe par `ecriture-auditee.ts`, diffusion n'a aucun helper externe) → **pas d'exclusion, pas de coordination nécessaire**.
- **Lock actif couvrant le périmètre : 0** → périmètre non locké → **pas de STOP**.
- **`docs/coord-audit-diffusion-plateformes-20261230.md` absent** (vérifié 3× : glob + 2 re-scans, `No files found`) → **pas de STOP** ; c'est le seul fichier créé ici.

### Antériorité (ne pas re-doubler)

- **`docs/coord-coord-20261230-020354-r9en-report.md:401-417`** : audit P1 `diffusion-plateformes/route.ts` **+ `diffusion/[id]/route.ts`** (autre famille). **Écarts importants** : (1) r9en déclare `:409-410` « **aucune route GET/PATCH/DELETE par id pour diffusion-plateformes** (seulement collection GET/POST) » et `:409` « `diffusionPlateformeMajSchema` n'est utilisé par aucune route » → **FAUX aujourd'hui** : `diffusion-plateformes/[id]/route.ts` existe (ajouté au commit `9868eb6`, 2026-12-27, vérifié `git log --diff-filter=A`) et branche `diffusionPlateformeMajSchema` (`[id]/route.ts:19`) → **la route `[id]` n'a jamais été auditéée** → **nouveau ici (§B)**. (2) Ses constats sur `route.ts` (JSON non gardé `:30`, `ordre` sans borne `validation.ts:57`, unicité `nom` → 500, 0 test) sont **confirmés et ouverts** ci-dessous, avec dédup.
- **`docs/coord-20261230-015455-v0hf-report.md:349-423`** : audit P1 `budget/[id]/route.ts` (**0 P1 / 2 P2 / 6 P3**) — **couvre les 3 handlers de `budget/[id]`** → exclus du re-comptage (§D), mais ses P2-1 (`mc: lecture` sur données financières) et P2-2 (id non UUID + JSON non gardé) **s'appliquent aussi aux handlers retenus** ci-dessous.
- **`docs/coord-20261230-015455-v0hf-report.md:351,423`** : `budget/route.ts` n'a été audité que « **pour contexte uniquement** » → **route retenue ici** (audit dédié nouveau).
- **`docs/constats-securite-routes-14-2026-12-28.md:4`** et **`…-30-2026-12-28.md:4-5`** : revues de synthèse (risques « Faible ») sur les 4 routes — concordants, pas des audits P1 dédiés.
- **`docs/coord-20261230-020354-r9en-report.md:419-437`** + **`coord-audit-parametres-financiers-20261230.md`** : même motif `request.json()` non gardé et même `PREFIXES_RBAC` incomplet → **dette transverse déjà suivie** (Q-C6 du rapport jumeau), ne pas créer de tâche isolée.

---

## A. `src/app/api/diffusion-plateformes/route.ts` (47 l., GET + POST) — RETENUE

| Sév. | Réf. | Constat (fichier:ligne) | Recommandation |
|---|---|---|---|
| **P2-1** | A1 | **`request.json()` non canonné sur le POST** : `route.ts:30` → `validerCorps(schema, await request.json())` (`validation.ts:739-751` est appelée **après** le parsing) : corps vide/absent/malformé fait lever `SyntaxError` **avant** la validation zod → exception non interceptée → **500** au lieu du **400 `{ error }`** exigé par AGENTS.md. Constat r9en `:409` (« robustesse ») **confirmé, ouvert**. | `const corps = await request.json().catch(() => null);` puis `validerCorps(…, corps)` → 400 `{ error: "Corps de requête invalide (JSON attendu)." }` (patron `consentements/[id]`). Dette transverse : lot avec les 2 autres occurrences (B1, C1, Q-C6). |
| **P2-2** | A2 | **Écriture sans audit transactionnel** : `route.ts:36-44` → `db.insert(…).returning()` nu : **ni `creerAvecAudit`** (`ecriture-auditee.ts:34-52`, pourtant importable et utilisé par le POST budget) → **aucune ligne `audit_log`** sur la création d'une plateforme de diffusion (qui définit les colonnes obligatoires de tous les futurs événements). Antériorité r9en : **non relevée** sur cette route → **nouveau**. | Passer par `creerAvecAudit(request, diffusionPlateformes, "diffusionPlateformes", {…})` (pattern `budget/route.ts:26`) — 1 fichier, aucun besoin de migration (la table n'a pas de colonne `version`, cf. B2). |
| **P3-1** | A3 | **Contrainte `nom` unique non gérée → 500 brut** : `schema-metier.ts:158` (`nom: text().notNull().unique()`), alors que `erreurs-postgres.ts:13-19` n'expose que `23503` (FK) et `23505`-email → un POST « Instagram » en double → violation `23505` non interceptée → **500 framework** au lieu d'un 400/409 `{ error }`. Déjà noté en recommandation R5 par r9en `:411,413` → **confirmé, ouvert**. | `catch` sur l'insert + `estViolationUnicite…` générique (ou mapper `23505`) → `400 { error: "Une plateforme porte déjà ce nom." }`. |
| **P3-2** | A4 | **GET non borné** : `route.ts:16-19` → `select().from(…).orderBy(…)` sans `.limit()` ni pagination → liste complète systématique. Table de réglage à faible volume (D1) → risque quasi nul, mais l'écart est littéral vis-à-vis de la règle « GET borné ». | `.limit(100)` (bornier haute défensif) ou documenter l'exception « table de paramétrage » en commentaire. |
| **P3-3** | A5 | **Pas de `Cache-Control: no-store` sur le GET** (`route.ts:21`) : liste de réglages stockable en cache navigateur/proxy (seules 2 routes du projet le posent : `documents/[id]/fichier:70`, `contacts/export:39`). | En-tête `Cache-Control: no-store`. |
| **P3-4** | A6 | **`ordre` sans borne** : `validation.ts:57` → `z.number().int().optional()` accepte `-2147483648` ou `1e15` (cast Drizzle `integer` → overflow `22003` → 500 sur valeurs extrêmes). r9en R4 `:409,413` → **confirmé, ouvert**. | `z.number().int().min(0).max(9999)` (le tri `route.ts:19` n'en a pas besoin d'autre). |
| INFO | A7 | **Auth/RBAC conforme** : `verifierDroit(request,"diffusionPlateformes","lecture")` en **1re instruction** du GET (`route.ts:13-14`) et `…"ecriture"` en tête du POST (`:25-26`), **avant** `request.json()`/DB ; MATRICE `autorisation.ts:31-34` = admin **L/E/S**, gestionnaire **lecture seule**, `mc`/`artiste`/`pilotage`/`editeur` **deny-by-default** (POST = admin **seul**) ; session exigée par `proxy.ts:81-91` (`/api/diffusion-plateformes` absent de `CHEMINS_PUBLICS`, `proxy.ts:8-63`). | — |
| INFO | A8 | **Validation zod saine** : `diffusionPlateformeSchema` (`validation.ts:54-59`) → `nom` trim/min 1/max 100, booléens stricts, **zod strip** → aucun champ hors schéma écrit (pas de mass-assignment : `id`/`createdAt` non injectables) ; `?? true`/`?? 0` sur les défauts (`route.ts:40-42`) explicites et commentés (D1). | — |
| INFO | A9 | **Exposition** : GET renvoie `{id, nom, obligatoire, ordre, actif, createdAt}` (`schema-metier.ts:156-163`) — **0 PII, 0 secret, 0 variable d'env, 0 `fetch`** dans le fichier ; 0 `dangerouslySetInnerHTML` ; réponses en `{ error }` 400 (`:33`). **Méthodes** : seuls GET/POST exportés → Next renvoie **405** sur PATCH/PUT/DELETE/HEAD ; **0 scope API publique** (`api-publique-scopes.ts` : 0 occurrence `diffusion`). | — |
| INFO | A10 | **Intégration « post-réseaux » (point 2 du briefing) : NON APPLICABLE, vérifié.** Aucune des 4 routes du périmètre ne fait d'appel réseau : grep `fetch\|process\.env\|https?://\|timeout\|AbortSignal` sur `diffusion-plateformes/**` → **0 occurrence** ; `src/lib/diffusion.ts` (100 l.) ne contient ni `fetch` ni env → **0 secret potentiel, 0 timeout à définir, 0 dégradation D13 à coder**. Le module « diffusion » est un **suivi interne** (statut `a_faire`/`fait` + `url`, `schema-metier.ts:165-192`), pas un poster vers les réseaux (grep `mastodon\|facebook\|twitter\|bluesky\|instagram\|oauth` sur `src/lib/diffusion*.ts` → 0). | — |
| INFO | A11 | **Rate-limit** : 0 appel `limiteur` ici — mais `limiteur.ts` n'est branché que sur `auth/login`, `brevo/reserver-envoi`, `communaute/auth/connexion` (grep) : **cohérent** (routes session + admin, pas d'entrée anonyme brute-forceable). POST sans limite = spam admin possible uniquement → non retenu. | — |

---

## B. `src/app/api/diffusion-plateformes/[id]/route.ts` (45 l., PATCH + DELETE) — RETENUE — **jamais auditéée**

| Sév. | Réf. | Constat (fichier:ligne) | Recommandation |
|---|---|---|---|
| **P2-3** | B1 | **`id` non validé UUID → 500** : `route.ts:16` (PATCH) et `:43` (DELETE) passent `id` à `eq(diffusionPlateformes.id, id)` / `supprimerParId` sans contrôle de format, alors que la colonne est `uuid` (`schema-metier.ts:157`) : `GET/PATCH …/pas-un-uuid` → cast `22P02` Postgres, exception non interceptée → **500** au lieu de 400/404 JSON. Même motif que v0hf P2-2 sur `budget/[id]` (`route.ts:14-15,28,58`) et r9en `:409` (sur `diffusion/[id]`) → **confirmé ici sur une route neuve**. | `const idSchema = z.string().uuid("Identifiant invalide")` en tête des 2 handlers (pattern `contacts/[id]/anonymiser/route.ts:10,24`) → 400 ; **helper partagé** recommandé par v0hf P2-2 (Q-A) pour ne pas dupliquer sur ~40 routes `[id]`. |
| **P2-4** | B2 | **PATCH : ni audit, ni verrou `version`** : `route.ts:26-30` → `db.update(…).set(validation.donnees).returning()` nu : **0 `modifierAvecAudit`**, **0 `champVersion`** (`validation.ts:15-17` non référencé) ; la table `diffusion_plateformes` n'a **aucune colonne `version`** (`schema-metier.ts:156-163`) → **last-write-wins** entre 2 admins sur `obligatoire`/`actif` (réglage structurant pour les futurs événements, cf. commentaire `:8-11`) et **0 trace d'audit**. Contrairement aux 2 PATCH budget (§C/D) qui sont exemplaires. *Antériorité : r9en a relevé le même point sur `diffusion/[id]` (P1-3, mal étiqueté P1) `:407` mais PAS sur cette route.* | Migration additive `version integer not null default 0` (**GO COORD1**, cf. règle T-025 sur `drizzle/`) + `modifierAvecAudit`/`reponseConflitVersion` (pattern `budget/[id]:36-49`) ; à défaut, `consignerAudit` minimal dans la même transaction. |
| **P2-5** | B3 | **`request.json()` non canonné sur le PATCH** : `route.ts:20` → même mécanique que A1 : JSON invalide → **500** avant `validerCorps` (`:18-24` jamais atteint) au lieu de 400. Nouveau (route non audité). | `request.json().catch(() => null)` → 400 `{ error }`. Lot transverse (Q-C6). |
| **P3-5** | B4 | **PATCH à corps vide → 500 « No values to set »** : `diffusionPlateformeMajSchema = diffusionPlateformeSchema.partial()` (`validation.ts:61`) accepte `{}` ; `route.ts:26-30` fait `.set(validation.donnees)` avec un objet vide → Drizzle `mapUpdateSet` **throw `Error("No values to set")`** (`node_modules/drizzle-orm/utils.js:91-93`, prouvé par lecture) → exception non interceptée → **500** au lieu d'un 400 `{ error }` (ou 200 no-op). | Refuser `{}` explicitement : `if (Object.keys(validation.donnees).length === 0) return 400 { error: "Aucun champ à modifier." }` (avant l'update). |
| **P3-6** | B5 | **DELETE : `verifierDroit` pas littéralement en tête** : `route.ts:43-44` commence par `const { id } = await params;` puis délègue à `supprimerParId` qui contrôle `suppression` en `api.ts:23-24` **avant toute requête DB** → conforme sur le fond, **contraire au littéral** d'AGENTS.md (« chaque route commence par `verifierDroit` »). Même motif que v0hf P3-5 sur `budget/[id]:54-59`. | Remonter l'appel dans le handler, ou préciser dans AGENTS.md que `supprimerParId` satisfait l'exigence (arbitrage, cf. Q-C4). |
| **P3-7** | B6 | **Aucun `try/catch` DB** sur les 2 handlers (`route.ts:9-45`) : toute erreur non mappée (42703, 22P02 hors idSchema, 23505 sur `nom` en PATCH) → **500 corps non-JSON**, contre la convention « Erreurs JSON `{ error }` ». | Helper `essayer(fn)` partagé (dette v0hf P3-4, ~40 routes). |
| INFO | B7 | **Auth/RBAC conforme** : `verifierDroit(request,"diffusionPlateformes","ecriture")` en **1re instruction** du PATCH (`route.ts:13-14`) avant params/JSON/DB ; DELETE conforme **via helper** (B6) ; MATRICE admin seul en écriture/suppression (gestionnaire = lecture → 403) ; **comptage → 404 présent** : `route.ts:32-34` → `if (!mis_a_jour) 404 { error: "Introuvable" }` ✓ (règle « écritures : comptage → 404 » satisfaite côté PATCH ; DELETE via `supprimerParId` → 404 `api.ts:29-30` ✓). | — |
| INFO | B8 | **Validation + mass-assignment** : `diffusionPlateformeMajSchema` (`validation.ts:61`) via `validerCorps` → 400 `{ error }` (`route.ts:22-24`) ; zod **strip** → `id`/`createdAt`/`version` (si ajoutée) non écrasables par le corps : `.set(validation.donnees)` (`:28`) ne reçoit que les 4 champs du schéma ✓. **FK → 409** : `diffusion.plateformeId → diffusionPlateformes.id` (`schema-metier.ts:182-184`) → suppression d'une plateforme déjà utilisée = violation `23503` interceptée par `supprimerAvecAudit` (`ecriture-auditee.ts:151-152`) → **409 `{ error }`** (`api.ts:31-37`) ✓ **non** un 500. | — |
| INFO | B9 | **Méthodes/ exposure** : PATCH + DELETE seuls exportés → **405** sur GET/POST/PUT ; réponses = ligne de réglage (aucune PII/secret) ; 0 `Cache-Control` utile (pas de GET) ; **0 test** (cf. F1). | — |

---

## C. `src/app/api/budget/route.ts` (35 l., GET + POST) — RETENUE (audit dédié nouveau)

| Sév. | Réf. | Constat (fichier:ligne) | Recommandation |
|---|---|---|---|
| **P2-6** | C1 | **`request.json()` non canonné sur le POST** : `route.ts:20` → identique A1/B3 : JSON absent/malformé → **500** avant `validerCorps` (`:20-23`). Déjà signalé par v0hf `:423` (« même motif `route.ts:20` ») **mais sur la route jumelle, pas sur ce handler** → ouvert ici. | `request.json().catch(() => null)` → 400. Lot transverse (Q-C6). |
| **P3-8** | C2 | **GET non borné** : `route.ts:12` → `db.select().from(budget)` sans `.limit()` ni filtre `annee` → **toutes** les prévisions de tous les renvois systématiquement (table annuelle à faible volume, comme noté v0hf `:423`, donc risque faible). | `.limit(100)` ou filtre d'année par défaut côté serveur ; documenter l'exception si volume voulu. |
| **P3-9** | C3 | **Pas de `Cache-Control: no-store` sur le GET** (`route.ts:13`) : lignes de prévisions financières (montants) stockables en cache. | En-tête `Cache-Control: no-store`. |
| **P3-10** | C4 | **Aucun `try/catch` DB** (`route.ts:8-35`) : panne Postgres ou contrainte non mappée → **500 non-JSON** (conventions AGENTS.md). | Helper `essayer(fn)` partagé (v0hf P3-4). |
| INFO | C5 | **Auth/RBAC + écriture auditable conformes** : `verifierDroit(…,"budget","lecture")` en tête du GET (`route.ts:9-10`), `…"ecriture"` en tête du POST (`:17-18`) ; **POST = `creerAvecAudit`** (`:26-32`) → insert + `audit_log` dans la **même transaction** (`ecriture-auditee.ts:40-51`) ✓ **contrairement à A2** ; whitelist explicite des champs écrits (`:27-31`), `montantPrevu.toString()` pour la colonne `numeric` ; pas de `version` sur insert (colonne `version default 1`, `schema-metier.ts:411` → conforme, le verrou n'est exigé qu'en PATCH) ; **pas de `id`/pas de `[id]` → validation UUID et comptage 404 non applicables**. | — |
| INFO | C6 | **Validation** : `budgetSchema` (`validation.ts:226-232`) → `annee` bornée **2000..2100** ✓, `poste`/`sens` trim + max, zod strip (mass-assignment exclue) ; **0 champ date** → `dateSchema`/`AAAA-MM-JJ` **non applicable** (0 `dateSchema` dans le schéma) ; **aucune FK sur `budget`** (`schema-metier.ts:403-412`) → **jamais de 409** possible sur cette route. | — |
| INFO | C7 | **Défauts de `budgetSchema` = dette v0hf déjà tracée** : `sens` texte libre (`validation.ts:229`) fausse les agrégats `pilotage` si ≠ `"entree"`, `montantPrevu` sans borne/arrondi (`:230`), `alerte ?? false` destructif — **tous classés v0hf P3-1/P3-2/P3-3** sur `budget/[id]` mais **le même schéma sert ce POST** (v0hf `:423` : « corriger `budgetSchema` couvre les deux routes d'un seul geste ») → **non re-comptés ici**, reportés pour arbitrage unique (Q-C3). | Un seul correctif `budgetSchema` dans `validation.ts` pour les 4 handlers. |
| INFO | C8 | **Exposition GET** : renvoie toutes les lignes `{id, annee, poste, sens, montantPrevu, alerte, rangAlerte, version}` — **montants prévus de l'association = donnée financière** mais **0 PII, 0 secret, 0 variable d'env** ; lecture limitée MATRICE `budget` (`autorisation.ts:90-95` : admin/gestionnaire/`mc`/`pilotage`). **Méthodes** : GET/POST seuls → 405 sur PATCH/PUT/DELETE ; 0 scope API publique. | — |

---

## D. `src/app/api/budget/[id]/route.ts` (60 l., GET/PATCH/DELETE) — **EXCLU du re-comptage : couvert par l'audit v0hf**

`docs/coord-20261230-015455-v0hf-report.md:349-423` : **0 P1 / 2 P2 / 6 P3** sur ce fichier — **dédupliqué, 0 nouveau constat propre**. Points **réutilisés** dans les sections ci-dessus (sans double comptage) :

| Sév. | Réf. | Constat (v0hf) | Lien ici |
|---|---|---|---|
| (v0hf P2-1) | D1 | `mc: ["lecture"]` sur `budget` alors que `autorisation.ts:9-11` et `:96-99` disent « données financières, pas MC » → **question Q-A ouverte** (arbitrage GO droits) | S'applique aussi au GET de C (MATRICE commune) — **reporté, non re-compté** |
| (v0hf P2-2) | D2 | `id` non UUID (3 handlers) + `request.json()` non gardé (`route.ts:30`) → 500 | Mêmes racines que **B1/B3** et **C1** → **correctif helper unique** (Q-C2) |
| (v0hf P3-1…P3-6) | D3 | `alerte ?? false` destructif, `montantPrevu` sans borne, `sens` libre, 0 try/catch, DELETE sans `verifierDroit` littéral, 0 test | Reportés en **C7/B6/F1** pour lot unique |
| (v0hf INFO) | D4 | `PREFIXES_RBAC` **contient** `/api/budget` (`rbac-middleware.ts:21`) ✓, PATCH avec `champVersion` + `modifierAvecAudit` + 409 `reponseConflitVersion` ✓, DELETE → `supprimerParId` → audit + 409 FK | **Conforme** : seul fichier du périmètre avec double filet RBAC complet |

---

## E. Constats transverses / exposition (périmètre 6 handlers retenus)

| Sév. | Réf. | Constat | Recommandation |
|---|---|---|---|
| **P2-7** | E1 | **`/api/diffusion-plateformes` absent de `PREFIXES_RBAC`** : `rbac-middleware.ts:17-46` ne contient **aucune** entrée pour ce préfixe (grep : 0 occurrence) alors que `/api/budget` y est (`:21`) → le « filet indépendant et redondant » promis `rbac-middleware.ts:4-8` **n'existe pas** sur la famille diffusion : si un `verifierDroit` disparaît ou est mal paramétré, seul le proxy (401 session) rattrape — un `artiste` authentifié y passerait (`rbac-middleware.ts:97-99` → `return null` fail-open). **Déjà signalé 4× sans correction** : `w4n7-report:113` (T021-P2-1, 17 tables sans préfixe dont `diffusionPlateformes`), `r9en-report:19,192`, `7k2m-report:112`, `ff3b-autorisation.ts.md:40` → **confirmé et toujours ouvert**. | Ajouter `{ prefix: "/api/diffusion-plateformes", table: "diffusionPlateformes" }` : mapping méthode→droit compatible (`GET`→lecture, `POST`/`PATCH`→ecriture, `DELETE`→suppression, `rbac-middleware.ts:77-90`) avec MATRICE `autorisation.ts:31-34` (gestionnaire sans `suppression` → DELETE centralisé 403 ✓ cohérent). **Fichier partagé/sensible → GO COORD1** (périmètre `rbac-middleware.ts`, déjà en arbitrage Q-C1 du rapport jumeau + test de non-régression de couverture). |
| **P2-8** | E2 | **Dette transverse `request.json()` non canonné : 3/3 écritures du périmètre** (`diffusion-plateformes:30`, `diffusion-plateformes/[id]:20`, `budget:20`) → 500 au lieu de 400 sur JSON invalide. Même motif ouvert sur `parametres-financiers:24`, `connecteurs-prospection:30`, `budget/[id]:30` (v0hf) — **~6+ occurrences documentées** (do0t `:78`, e9ad/7k2m, r9en). | **Un helper unique** `lireCorps<T>(request)` renvoyant `{ok:false}` → 400, appliqué en 1er passage sur les 3 routes ci-dessus ; correction globale = tâche transverse dédiée (Q-C6 du rapport jumeau). |
| INFO | E3 | **Double filet réel** : `/api/budget` = route **+** `PREFIXES_RBAC:21` **+** session proxy → 3 couches ; `/api/diffusion-plateformes` = route **+** session proxy seulement (E1) ; aucun des 2 chemins dans `CHEMINS_PUBLICS` (`proxy.ts:8-63`) → **401 minimum partout**, 0 accès anonyme, 0 écriture publique (grep `budget\|diffusion` dans `api-publique-scopes.ts` → 0). | — |
| INFO | E4 | **Aucune fuite PII/secret** sur les 6 handlers : 0 `process.env`, 0 `fetch`, 0 `console.log`, 0 `dangerouslySetInnerHTML`, 0 stack renvoyée volontairement ; réponses = lignes de réglage/ prévisions, erreurs `{ error }` en 400/401/403/404/409. Seul risque = les **500 non-JSON** des P2 (bruit monitoring, pas de donnée exposée). | — |
| INFO | E5 | **Conventions AGENTS.md** : commentaires FR sur les 2 tables (`schema-metier.ts:150-155,170-174`), noms métier FR, mapping camelCase→snake_case explicite, `supprimerParId` utilisé pour les 2 DELETE, 0 migration touchée (0 commande exécutée). | — |
| INFO | E6 | **`lock-t041` non conflictuel** (preuve) : grep `previsionnel-tresorerie` dans `src/` → 4 fichiers, **aucun** du périmètre (budget importe `ecriture-auditee`, diffusion n'importe que `schema-metier`/`autorisation`/`validation`/`api`) → le lock `locké` sur la lib n'a **aucun effet** sur ces routes. | — |

---

## F. Tests & qualité

| Sév. | Réf. | Constat | Recommandation |
|---|---|---|---|
| **P3-11** | F1 | **0 test sur tout le périmètre** : glob `src/app/api/diffusion-plateformes/**/*.test.ts` → **0**, `src/app/api/budget/**/*.test.ts` → **0** ; grep `diffusionPlateforme|api/budget` dans `src/**/*.test.ts` → **0** alors que **14 `route.test.ts`** existent (pattern `NextRequest` + stub de session : `cles-api`, `questionnaires`, `store/commandes`, `chatter/mentions`). `diffusion-calcul.test.ts` (5 cas) ne couvre que la **lib pure** de calcul, pas les routes. Aucune garantie 401/403/400/404/409/`mc` refusé n'est vérifiée sur ces 6 handlers. | Extraire la logique testable (pattern AGENTS.md) et/ou ajouter `route.test.ts` sur les 2 familles : anonyme→401, gestionnaire en POST diffusion→403, JSON invalide→400 (après P2-8), id non UUID→400 (après B1), doublon `nom`→400 (après P3-1), version périmée→409 (si B2 GO). |
| INFO | F2 | **Non applicable (lecture seule)** : aucun fichier `src/` modifié → `lint` / `test` / `tsc` / `build` non exécutés (0 commande npm, conformément à la consigne). Preuves Drizzle lues dans `node_modules` (F3) plutôt qu'exécutées. | — |
| INFO | F3 | **Preuve mécanique du P2-5** : `drizzle-orm/utils.js:91-93` → `if (entries.length === 0) throw new Error("No values to set")`, appelé par `PgUpdateBuilder.set` (`pg-core/query-builders/update.js:28-36`) ; le PATCH `{}` de B4 n'est donc pas une hypothèse. Preuve du P2-4 inverse : `pg-core/dialect.js:100-115` montre que seuls les champs présents dans `set` sont écrits → la whitelist zod de B8 tient. | — |

---

## Questions pour COORD1 (arbitrages, aucune exécution ici)

- **Q-C1 — `PREFIXES_RBAC` (E1)** : ajouter le préfixe `diffusion-plateformes` **maintenant** (1 ligne + test de couverture) ou le regrouper dans le lot transverse déjà en arbitrage (w4n7 T021-P2-1, Q-C1 du rapport `parametres-financiers`) ? Fichier partagé `rbac-middleware.ts` = **1 seul agent** (R1).
- **Q-C2 — Helpers d'entrée (B1/B3/C1/E2)** : créer **un** helper `lireCorps` + **un** `idSchema` partagés (recommandé, touche ~40 routes `[id]`) ou corriger route par route (3 fichiers ici) ? Couplage avec la dette v0hf P2-2.
- **Q-C3 — `budgetSchema` (C7)** : GO pour un **seul** correctif `sens: z.enum(["entree","sortie"])` + `montantPrevu` borné/arrondi dans `validation.ts` couvrant `budget/route.ts` **et** `budget/[id]` (question Q-A v0hf `mc` ↔ données financières à trancher en parallèle : **GO droits ou correction de commentaire `autorisation.ts:96-99`**) ?
- **Q-C4 — Audit diffusion (A2/B2)** : GO pour `creerAvecAudit` sur le POST (A2, **1 fichier, 0 migration**) et pour migration additive `version` + `modifierAvecAudit` sur `diffusion_plateformes` (B2, **migration = GO T-025 obligatoire**, `drizzle/` verrouillé) ? Prioriser A2 (sans migration) ?
- **Q-C5 — DELETE `verifierDroit` littéral (B6 + v0hf P3-5)** : trancher une fois pour toutes — remonter l'appel dans chaque handler **ou** amendement d'AGENTS.md reconnaissant `supprimerParId` conforme (affecte `budget/[id]`, `diffusion-plateformes/[id]`, `echeances/[id]`, `financements/[id]`) ?
- **Q-C6 — Dette transverse 500 (E2)** : lot unique avec les routes déjà auditées (`parametres-financiers`, `connecteurs-prospection`, `budget/[id]`) ou remontée en dette projet ? (écho direct Q-C6 du rapport jumeau)
- **Q-C7 — Décompte v0hf** : confirmer l'exclusion de `budget/[id]/route.ts` (3 handlers) du présent lot (statu quo du §D) — toute ré-ouverture exigerait un ré-audit dédié distinct.

---

## Chiffres exacts globaux

| Indicateur | Valeur |
|---|---|
| Fichiers `docs/lock-*.md` scannés (4 scans : initial → milieu → 3 → **final**) | **17 → 20 → 40 → 49** (créations massives pendant l'audit) |
| Occurrences périmètre `diffusion-plateformes\|api/budget` dans TOUS les locks (4 scans) | **0 → 0 → 0 → 0** |
| Locks **actifs** couvrant le périmètre | **0** → pas de STOP |
| Locks connexes évalués | **2** : `4b17-diffusion-calcul` = **fichier lock absent** (lib `diffusion-calcul.ts`, jamais de routes) ; `lock-t041` = `locké` sur `previsionnel-tresorerie.ts` mais **0 import** depuis le périmètre (E6) ; bonus `lock-t042-diffusion` = `libéré`, cible `src/lib/diffusion.ts` (lib, pas route) |
| `docs/coord-audit-diffusion-plateformes-20261230.md` présent avant audit ? | **Non** (vérifié 3× → pas de STOP) |
| STOP global (tout locké) | **Non** |
| Fichiers de route du périmètre / lignes | **4 / 187** (47+45+35+60) |
| Handlers du périmètre / **retenus** / exclus | **9 / 6 / 3** (`budget/[id]` = couvert v0hf, §D) |
| Handlers avec `verifierDroit` en tête **littéral** | **5 / 6** = **83 %** (DELETE `[id]` délégué à `supprimerParId` = B6) ; contrôle **effectif** avant toute DB : **6 / 6 = 100 %** |
| Préfixes `PREFIXES_RBAC` couvrant les familles retenues | **1 / 2** (`/api/budget` ✓ `rbac-middleware.ts:21` ; `/api/diffusion-plateformes` ✗ E1) |
| Écritures retenues / avec audit transactionnel | **3 / 1** (`budget` POST `creerAvecAudit` ✓ ; diffusion POST insert nu ✗ A2, diffusion PATCH update nu ✗ B2) |
| PATCH sous verrou optimiste `champVersion` | **1 / 1 possible** (`budget/[id]` ✓ exclu §D ; `diffusion-plateformes/[id]` ✗ sans colonne `version` = B2) |
| Écritures avec comptage → 404 | **3 / 3** (`diffusion/[id]:32-34` ✓, `supprimerParId` ×2 → `api.ts:29-30` ✓) |
| DELETE → FK **409** gérée | **2 / 2** (`api.ts:31-37` + `ecriture-auditee.ts:151-152` ; FK réelle uniquement sur `diffusion` : `schema-metier.ts:182-184`) |
| `request.json()` **non canonné** | **3 / 3** écritures à corps (A1, B3, C1) — dette E2 |
| `id` non validé UUID (handlers retenus) | **2** (PATCH + DELETE `diffusion-plateformes/[id]` = B1) ; +3 sur `budget/[id]` = v0hf P2-2 |
| GET retenus / **bornés** (`.limit`) | **2 / 0** (A4, C2) ; `budget/[id]` GET = `.limit(1)` ✓ (exclu) |
| `Cache-Control: no-store` sur GET retenus | **0 / 2** (A5, C3) |
| Validation `dateSchema`/`AAAA-MM-JJ` applicable | **0 champ date** dans les 2 schémas → non applicable (C6, A9) |
| Intégrations réseau/secrets/timeouts dans le périmètre | **0** (A10) — point briefing « post-réseaux » **non applicable** |
| Rate-limit sur le périmètre | **0** (A11) — non requis (entrées session uniquement) |
| Écritures publiques / scopes API publique | **0 / 0** |
| Constats **P1** | **0** |
| Constats **P2** | **8** (A1, A2, B1, B2, B3, C1, E1, E2) |
| Constats **P3** | **12** (A3, A4, A5, A6, B4, B5, B6, B7, C2, C3, C4, F1) |
| Constats **INFO** | **22** (A7-A11, B7-B9, C5-C8, D1-D4, E3-E6, F2, F3) |
| Constats **totaux** | **0 + 8 + 12 + 22 = 42** (dont **4 lignes D dédupliquées non recomptées** : D1-D3 renvoient v0hf ; C7 renvoie v0hf P3-1/2/3) |
| Handlers générant un 500 aujourd'hui sur entrée invalide | **5 / 6** (JSON malformé : A1, B3, C1 ; id non UUID : B1 ; PATCH `{}` : B4 ; seuls GET A et C y échappent — hors panne DB, cf. B7/C4) |
| Tests couvrant les routes du périmètre | **0** (14 `route.test.ts` existent ailleurs) |
| Fichiers modifiés / commits | **0 / 0** (seul ce rapport créé) |

*Fin du rapport — lecture seule respectée, aucune question utilisateur, aucun fichier source touché.*