# Audit P1 READ-ONLY — Routes `configuration-initiale` + `modules-actifs/executer` (2026-12-30)

- **Agent** : sous-agent reconnaissance (COORD1), branche `phase-2-conception-design` (vérifiée : `git branch --show-current`).
- **Mode** : lecture seule stricte — 0 modification de code, 0 commande npm, 0 commit, 0 question utilisateur. **Seul fichier créé : ce rapport.**
- **Modèle** : `docs/coord-audit-diffusion-plateformes-20261230.md` (structure Étape 0 + sections par route + transverse + arbitrages + chiffres).
- **Périmètre transmis** : `src/app/api/configuration-initiale/**` + `src/app/api/modules-actifs/**` **si** son lock `t035-modules-client` est libéré au re-scan (statut réel : libéré aux scans 1-3, réapparu locké au scan 4 **mais périmètre = `src/lib/modules-client.ts`, ≠ route** → chevauchement 0, route retenue, cf. Étape 0) ; lock annoncé `3ouu-configuration-initiale-taux-tva` = **absent/libéré** ; vérification d'antériorité faite : **toute la famille est déjà auditée** (3ouu ×4, do0t, r9en, coord-- ×4, lcln) → dédupliquée, non recomptée.

---

## Étape 0 — Inventaire exact + re-scan locks (volatile, 4 scans) + antériorité

### Arbre exact du périmètre (glob final)

```
src/app/api/configuration-initiale/taux-tva/route.ts              29 l.  (GET, POST)
src/app/api/configuration-initiale/taux-tva/[id]/route.ts         57 l.  (PATCH, DELETE)
src/app/api/configuration-initiale/entite/route.ts                83 l.  (GET, PATCH, POST)
src/app/api/configuration-initiale/import/route.ts               137 l.  (POST)
src/app/api/modules-actifs/[slug]/executer/route.ts              43 l.  (POST)
```

**5 fichiers, 349 lignes, 9 handlers** (8 sous `configuration-initiale` + 1 `executer`). Aucune route racine `configuration-initiale/route.ts` (confirmé, glob → 4 routes seulement). **0 fichier exclu par lock → 9/9 handlers retenus.**

Contexte lu (lecture seule, hors périmètre strict) : `src/lib/autorisation.ts:12-14,262-275,277-302` (MATRICE + `verifierDroit`), `src/lib/rbac-middleware.ts` (113 l., `PREFIXES_RBAC:17-46`, `correspond:73-75`), `src/lib/validation.ts:5-18,668-751` (`dateSchema`, schémas setup), `src/proxy.ts:8-106` (`CHEMINS_PUBLICS`, session, filet RBAC), `src/db/schema-metier.ts:905-969` (3 tables), `src/lib/onboarding-validation.test.ts`, `src/lib/api-publique-scopes.ts` (grep → 0 occurrence), `git log -1` par fichier + `git status --porcelain`.

### Scans `docs/lock-*.md` (volatilité extrême confirmée 3×)

- **Scan 1 (glob initial)** : **11** fichiers ; **scan 2** (shell) : **15** ; **scan 3 (immédiatement avant rédaction)** : **20** ; **scan 4 (post-écriture, correction)** : **91** — créations massives pendant l'audit (`3ouu-mouvements`, `t047-compose-413`, `hdz4-mes-abonnements`, `env-postfix`, `validation-postfix`, `23vr-init-diffusion`, puis explosion 20 → 91 en quelques minutes).
- Occurrences `configuration-initiale|modules-actifs|taux-tva|onboarding|parametresEntite` dans **TOUS** les locks : **0 → 0 → 0 → 1** (scan 4 : `lock-t035-modules-client.md:19`, **mention contextuelle**, cf. ci-dessous).
- **Locks annoncés par COORD1, statut réel** :
  - **`3ouu-configuration-initiale-taux-tva`** : fichier **ABSENT** du working tree (glob `docs/*taux-tva*` → 0 lock) → **LIBÉRÉ** ; preuve : `docs/coord-20261230-004111-3ouu-report.md:1128` « Lock créé puis libéré : `docs/lock-audit-3ouu-configuration-initiale-taux-tva.md` ». **Aucune route exclue.**
  - **`t035-modules-client`** : **ABSENT aux scans 1-3** (glob `docs/*t035*` → 0 ; mention `lock-audit-3ouu-questionnaires-route.md:24` « Locks libérés : … `lock-t035-modules-client` ») ; **réapparu au scan 4** sous `docs/lock-t035-modules-client.md` (owner `2983`, **`statut : locké`**, `:9`) — **périmètre déclaré : `src/lib/modules-client.ts` uniquement** (`:5`), la mention `:19` de `/api/modules-actifs/[slug]/executer` est **contextuelle** (format du slug) et **ne déclare pas la route comme cible** → chevauchement fichier avec `src/app/api/modules-actifs/[slug]/executer/route.ts` = **0** → **pas d'exclusion, route retenue** (la lib elle-même n'est pas auditéée ici : périmètre = routes, et son fix est couvert par RIAT/m3r9/2983).
  - **`efje-modeles-questionnaires`** : **ABSENT** (grep → 0 lock `efje-*` ; `lock-audit-3ouu-questionnaires-route.md:29-30`) ; périmètre = questionnaires, hors sujet ici.
  - **Locks connexes évalués** : `lock-audit-3ouu-mouvements-route` (**locké**) → cible `src/app/api/mouvements/route.ts` (`lock…:6`), **fichier distinct** de `configuration-initiale/import/route.ts` (qui *écrit* dans la table `mouvements`) → chevauchement fichier **0**, pas d'exclusion ; `lock-audit-hdz4-mes-abonnements` = **libéré**, cible `store/modules/mes-abonnements` (autre famille).
- **Locks actifs couvrant le périmètre : 0** (re-vérifié au scan 4 : l'unique occurrence est la mention contextuelle du lock `t035` sur la **lib**, fichier distinct) → **pas de STOP**.
- **`docs/coord-audit-configuration-initiale-20261230.md` absent** avant audit (glob → `No files found` + `Test-Path → False`, vérifié 2×) → **pas de STOP** ; c'est le seul fichier créé.

### Antériorité (ne pas redoubler — vérifiée, comptages non recomptés)

| Source | Périmètre | Comptage / contenu |
|---|---|---|
| `docs/coord-coord-20261229-233403-do0t-report.md:95,104` | famille 4 routes config-initiale | **0 P1 / 3 P2 / 8 P3 / 9 INFO** ; « 12 handlers conformes, singleton non contraint, import non idempotent, pas d'audit » |
| `docs/coord--report.md:813-816` (§62 entité), `:835-838` (§66 taux-tva), `:847-850` (§68 import), `:869-872` (§72 `[id]`) | 4 routes | balayage « risque FAIBLE/MODÉRÉ » concordant (audit, json, upsert, id non validé, corps `{}`) |
| `docs/coord-coord-20261230-020354-r9en-report.md:479-495` | famille entière | P1-1..P1-8 : RBAC par handler, SIRET/TVA non formatés, bornes taux/montant (`validation.ts:693,728-730`), `request.json()` ×4, `id` non UUID, `!` session, 0 test |
| `docs/coord-20261230-004111-3ouu-report.md:857-923` (**audit 13**) | `import/route.ts` | **0 P1 / 3 P2 / 4 P3** (audit absent 4 tables, json non gardé, non idempotent ; 0 test, 0 appelant, transaction sans try/catch, `!`) |
| `…3ouu-report.md:1049-1118` (**audit 16**) | `entite/route.ts` | **0 P1 / 3 P2 / 5 P3** (audit absent, upsert select-then-insert non atomique, json non gardé ; 0 test, 0 appelant, SIRET/devise, `limit(1)` sans tri, 409 sans contrôle TVA, `onboardingTermineLe` jamais lu) |
| `…3ouu-report.md:1120-1188` (**audit 17**) | `taux-tva/route.ts` | **0 P1 / 3 P2 / 5 P3** (audit absent, doublons/`parDefaut` non exclusif, json non gardé ; 0 test, 0 appelant, GET sans tri/pagination, 500 DB, précision taux) |
| `…3ouu-report.md:1190-1253` (**audit 18**) | `taux-tva/[id]/route.ts` | **0 P1 / 3 P2 / 5 P3** (audit absent PATCH+DELETE, json non gardé, `set({})` → 500 ; 0 test, `id` non UUID → 500, `parDefaut`/`actif`, 200 vs 204) |
| `docs/coord-20261230-024941-lcln-report.md:174-179` (**audit #12**) | `modules-actifs/executer` | **0 P1** ; P2-3 json → 500 ; P3 : 404 registre → 503 + message cru, `entree` non bornée, 0 test ; conformes : session, `encodeURIComponent` slug, D13 |
| `…lcln-report.md:196-201` (**audit #15**) | `import` | « conforme (zod par ligne, dryRun, 5000) » ; P2-1 dates calendaires = relevés (autre route) |
| `docs/coord-coord-20261230-024925-m3r9-report.md:109-158` + `docs/coord-coord-20261229-235032-RIAT-report.md:57-59` | `modules-client.ts` (+ appelants) | **P1 RIAT** : `x-registre-secret` absent → 401 registre → 503 systématique ; P3 : slug non validé/encodé côté client, options fetch |
| `docs/coord-audit-ff3b-validation.ts.md:34` (P2-1) | `dateSchema` regex seule | couvre explicitement `validation.ts:718,728` = les 2 champs date de l'import → **confirmé transverse, non recompté** |
| `docs/coord-audit-ff3b-autorisation.ts.md:40`, `w4n7-report:113`, `lcln:141`, `22s8:141` | `PREFIXES_RBAC` | **dette ouverte ×4 rapports** : `configuration-initiale` (3 tables) + `modules-actifs` absents → confirmé, non recompté |

**Pérennité des antériorités (preuve)** : dernier commit de chaque fichier du périmètre = `0e18c40` (2026-12-27 16:34:49) pour les 4 routes `configuration-initiale` et `5653b46` (2026-12-26 17:42:39) pour `executer` → **aucune modification depuis les audits du 2026-12-30** ; `git status --porcelain` sur les 2 périmètres → **vide** (0 travail non commité). Les comptages antérieurs restent donc exacts à ce jour.

---

## A. `src/app/api/configuration-initiale/taux-tva/route.ts` (29 l., GET + POST) — RETENUE

| Axe | Vérification fraîche (fichier:ligne) | Verdict |
|---|---|---|
| 1. Auth/RBAC | `verifierDroit(request,"tauxTva","lecture")` en **1re instruction** du GET (`:8-9`) et `…"ecriture"` en tête du POST (`:16-17`), avant `request.json()`/DB ; MATRICE `tauxTva` = **administrateur seul** L/E/S (`autorisation.ts:269-271`) ; session HMAC exigée (`proxy.ts:81-91`, absent de `CHEMINS_PUBLICS` `:8-63`) ; **`/api/configuration-initiale` absent de `PREFIXES_RBAC`** (`rbac-middleware.ts:17-46`) → filet unique = la route. Non « one-shot » : aucune garde « setup terminé », la route reste appelable en permanence (design : assistant relançable). | **Conforme route ; filet central absent (dette ouverte, non recomptée)** |
| 2. Validation zod | `tauxTvaSchema` : `taux = z.number().min(0).max(100)` (`validation.ts:693`) = **0..100 en %**, négatifs/NaN refusés, `Infinity` refusé par `.max(100)` ; `libelle` trim 1..100 ; zod strip → pas de mass-assignment (`:24-27` n'insère que `validation.donnees`) ; **`request.json()` non canonné `:19` → 500** au lieu de 400 (confirmé 3ouu P2-3/r9en P1-4) ; pas d'`id` en entrée (N/A UUID) ; **GET non borné** `:11` (ni `limit`, ni `orderBy`). | Bornes fiscales **OK** ; json/GET = confirmés |
| 3. Écritures | POST `insert` nu `:24-27` : **sans `consignerAudit`** (confirmé 3ouu P2-1), **sans `onConflict`/unicité** (table sans contrainte, `schema-metier.ts:929-935` + `drizzle/0029:45-51`) → **double POST = 2 lignes, `parDefaut` non exclusif** (confirmé 3ouu P2-2) ; création → 201 (pas de comptage 404 applicable) ; **idempotence NON**. | 2 P2 confirmés, non recomptés |
| 4. Exposure | grep `process.env\|fetch(\|console\.\|dangerouslySetInnerHTML` sur la famille → **0** ; réponse = lignes fiscales admin-only (0 PII tiers, 0 secret) ; méthodes : GET/POST exportés → **405** Next sur PATCH/PUT/DELETE ; 0 scope API publique (`api-publique-scopes.ts` : 0 occurrence) ; **0 test de route** (seules les assertions schéma `onboarding-validation.test.ts:22-29`). | Sain ; 0 test |

**Constats confirmés (non recomptés)** : (3ouu audit 17) P2 audit absent `:24-27`, P2 doublons `:24-27`, P2 json `:19`, P3 0 test, P3 0 appelant, P3 GET sans tri/pagination `:11`, P3 500 DB `:11,24-27`, P3 précision du taux (`validation.ts:693` sans `multipleOf`) ; (r9en P1-3, do0t :104) mêmes racines.

**Nouveaux constats ici** :

| Sév. | Réf. | Constat (fichier:ligne) | Recommandation |
|---|---|---|---|
| **P3-N1** | A1 | **GET sans `Cache-Control: no-store`** (`route.ts:11-12`) : liste de taux de TVA (donnée fiscale de config) stockable en cache navigateur/proxy. **Non relevé sur cette route** par l'antériorité (§66 `coord--report.md:837` ne cite que « GET sans pagination » ; do0t `:95,104` non plus) ; en revanche `entite` l'a été (§62 `coord--report.md:815`) et le motif est ouvert sur d'autres GET (`coord-audit-parametres-financiers-20261230.md:54`, `echanges` A6). Atténuant : Next 16.5.3 ne met pas les route handlers en cache par défaut. | En-tête `"Cache-Control": "private, no-store"` sur le GET (patron `documents/[id]/fichier/route.ts:70`) — à lotir avec le GET `entite` déjà signalé. |
| INFO-N1 | A2 | **Incohérence d'unités entre deux schémas « taux »** : `tauxTvaSchema.taux` = `0..100` en **pourcentage** (`validation.ts:693`) vs `parametresFinanciersSchema.tauxReserveTva` = `0..1` en **fraction** (`:701`, cf. `parametresFinanciers` `schema-metier.ts:946-947`). Aucune des deux valeurs n'est encore consommée par un calcul (table `taux_tva` jamais lue hors ses 2 routes) → risque d'erreur d'intégration **future** au branchement des calculs de TVA. | Documenter l'unité en commentaire sur les 2 schémas (ou normaliser en fraction partout) lors du branchement futur. |

---

## B. `src/app/api/configuration-initiale/taux-tva/[id]/route.ts` (57 l., PATCH + DELETE) — RETENUE

| Axe | Vérification fraîche (fichier:ligne) | Verdict |
|---|---|---|
| 1. Auth/RBAC | `verifierDroit(…,"tauxTva","ecriture")` en tête du PATCH (`:12-13`) et `…,"suppression"` en tête du DELETE (`:42-43`) ; MATRICE admin seul (L/E/S) ; proxy session ; absent de `PREFIXES_RBAC` (dette). | **Conforme** |
| 2. Validation | `tauxTvaSchema.partial()` via `validerCorps` → 400 (`:15-18`), bornes `0..100` identiques ; zod strip → `const {taux, ...reste}` (`:21`) ne porte que des colonnes connues (pas de mass-assignment) ; **`request.json()` non canonné `:15` → 500** (confirmé 3ouu P2-2) ; **`id` non validé UUID** `:20,45` → cast `22P02` → 500 au lieu de 400/404 (confirmé 3ouu P3-2/r9en P1-5) ; **PATCH `{}` → `.set({})` → 500** (confirmé 3ouu P2-3/r9en P1-6) ; pas de GET. | 3 confirmés, 0 nouveau |
| 3. Écritures | **Comptage → 404 présent sur les 2 handlers** (`:28-30`, `:52-54` ✓) ; PATCH idempotent en valeurs ; DELETE = soft-delete `actif=false` `:46-50` **structurellement idempotent** (2e DELETE = même état) et commenté `:35-37` (pas de FK cassée) ; **updates nus sans `consignerAudit`** `:22-26,46-50` (confirmé 3ouu P2-1 — donnée fiscale non traçable : qui a passé 20 % → 10 %) ; table sans colonne `version` → pas de verrou optimiste. | 404/idempotence **OK** ; audit = P2 confirmé |
| 4. Exposure | 0 `process.env`/`fetch`/`console` ; réponse = ligne de configuration (admin seul) ; méthodes : PATCH/DELETE exportés → **405** sur GET/POST/PUT ; **0 test de route**. | Sain ; 0 test |

**Constats confirmés (non recomptés)** : 3ouu audit 18 (P2-1 audit, P2-2 json, P2-3 `set({})`, P3-1 test, P3-2 id UUID, P3-3 `parDefaut`/`actif` non exclusifs `:21,47-48`, P3-5 200 au lieu de 204 `:56`) ; r9en P1-5/P1-6 ; coord-- §72. **Nouveaux constats : 0.**

---

## C. `src/app/api/configuration-initiale/entite/route.ts` (83 l., GET + PATCH + POST) — RETENUE

| Axe | Vérification fraîche (fichier:ligne) | Verdict |
|---|---|---|
| 1. Auth/RBAC | `verifierDroit(…,"parametresEntite","lecture"/"ecriture")` en tête des **3 handlers** (`:13-14`, `:24-25`, `:65-66`) ; MATRICE `parametresEntite` = **administrateur seul** L/E, commentaire « réservé à l'administrateur… engageant pour toute l'association » (`autorisation.ts:262-268`) ; proxy session ; absent de `PREFIXES_RBAC` (dette). Singleton sans identifiant → **pas d'IDOR**. | **Conforme** |
| 2. Validation | `parametresEntiteSchema` via `validerCorps` → 400 (`:27-30`) ; bornes longueurs (SIRET `max(20)` **sans format 14 chiffres**, devise `length(3)` sans ISO — confirmé r9en P1-2) ; **`request.json()` non canonné `:27` → 500** (confirmé 3ouu P2-3) ; **GET borné** `limit(1)` `:16` ✓ (mais sans `ORDER BY` sur une table à doublons possibles — confirmé 3ouu P3) ; pas d'`id` en entrée ; le POST ne lit **aucun corps** (pas de `request.json()` → pas de 500 possible côté POST). | json/ formats = confirmés ; GET borné **OK** |
| 3. Écritures | PATCH = upsert select-then-insert **non atomique** `:32,51-57` (course → **lignes doublonnes** sur singleton sans contrainte d'unicité, `schema-metier.ts:907-927` PK seule) — confirmé 3ouu P2-2/do0t ; **écrigures sans `consignerAudit`** `:51-57,76-81` (confirmé 3ouu P2-1 — SIRET/facturation non tracé) ; `:27` json ; POST de fin d'onboarding : **409 de précondition** propre si aucune entité (`:68-74` ✓) puis update `:76-80` — **idempotent** (réécrit le même horodatage, bénin, noté 3ouu P3-4) ; comptage 404 N/A (singleton), 409 > 404 ici (cohérent). | 2 P2 + json confirmés ; 409/idempotence POST **OK** |
| 4. Exposure | 0 `process.env`/`fetch`/`console` ; GET renvoie SIRET/téléphone/e-mail **admin-only** (MATRICE lecture admin) ; méthodes : GET/PATCH/POST → **405** sur DELETE/PUT (le singleton ne peut pas être supprimé) ; **0 test de route** (2 assertions schéma : `onboarding-validation.test.ts:14,18`). | Sain ; 0 test |

**Constats confirmés (non recomptés)** : 3ouu audit 16 (P2-1 audit, P2-2 upsert, P2-3 json ; P3 test, 0 appelant, SIRET/devise, `limit(1)` sans tri, exceptions DB, `onboardingTermineLe` jamais lu + POST sans contrôle TVA `:68-74`) ; coord-- §62 (dont **`GET sans no-store` déjà signalé ici** → non recompté) ; r9en P1-2. **Nouveaux constats : 0.**

---

## D. `src/app/api/configuration-initiale/import/route.ts` (137 l., POST) — RETENUE

| Axe | Vérification fraîche (fichier:ligne) | Verdict |
|---|---|---|
| 1. Auth/RBAC | `verifierDroit(…,"importsSoldeOuverture","ecriture")` en tête (`:29-30`) ; MATRICE = **administrateur seul** (`autorisation.ts:272-274`) ; `obtenirSession(request)!` `:31` **sûr** car `verifierDroit` retourne 401 si pas de session (`autorisation.ts:291-295`) — mais assertion `!` fragile si l'ordre change (confirmé 3ouu P3-4/r9en P1-7) ; proxy session ; absent de `PREFIXES_RBAC` ; **MATRICE accorde `lecture` alors qu'aucune route GET n'existe** (r9en R7, confirmé). Non one-shot : « ré-exécutable » par design (`:25-27`). | **Conforme** ; 2 confirmés |
| 2. Validation | `importSoldeOuvertureRequestSchema` : enum `type`, `dryRun` booléen, `lignes` `.max(5000)` (`validation.ts:733-737`) → 400 (`:33-39`) ; **re-validation ligne par ligne** `:42-53` (pas de confiance vers le tableau) ; dates = `dateSchema` **regex seule** (`validation.ts:7-9`, champs `:718,728`) → date calendaire invalide (2025-02-31) → `22P02` → 500 + rollback complet — **motif transverse déjà classé P2 par ff3b** (`coord-audit-ff3b-validation.ts.md:34`, qui cite `validation.ts:718,728` = ces 2 champs) → **confirmé, non recompté** ; **`request.json()` non canonné `:33-36` → 500** (confirmé 3ouu P2-2) ; pas d'`id` (N/A) ; pas de GET (N/A bornage). | 2 confirmés, 0 nouveau |
| 3. Écritures | **Transaction unique** `:78-128` (lot + lignes, tout-ou-rien ✓) ; **dryRun sort avant toute écriture** `:61-69` ✓ ; traçage partiel : lot `effectueParId` `:79-87` + `origineImportId` par ligne ✓ ; **mais 0 `consignerAudit` sur `contacts`/`adherents`/`materiel`/`mouvements`** `:89-125` (confirmé 3ouu P2-1 + `coord-audit-consentements-20261230.md:111`) ; **NON idempotent : double POST = contacts/adhérents/mouvements en double et solde d'ouverture compté 2×** (aucune clé d'unicité, `mouvements` PK seule) — confirmé 3ouu P2-3/do0t ; transaction sans `try/catch` `:78` → 500 non-JSON (confirmé 3ouu P3-3) ; comptage 404 N/A (création de lot → 200). | 3 confirmés, 0 nouveau |
| 4. Exposure | 0 `process.env`/`fetch`/`console` ; réponse = `{apercu, importId, compteurs, erreurs}` (index + messages zod, **pas de données renvoyées en écho**) ; écrit dans `contacts` (zone interdite **au niveau données**, réserves déjà posées par coord-- `:850`/3ouu `:864` — aucune lecture du dossier `contacts/**`) ; méthodes : POST seul → **405** sur GET/PUT/DELETE ; **0 test de route** (schémas couverts `onboarding-validation.test.ts:53-83`, dont refus > 5000). | Sain ; 0 test |

**Constats confirmés (non recomptés)** : 3ouu audit 13 (3 P2 + 4 P3) ; do0t `:849` (import partiel silencieux des lignes invalides, précision flottante `Math.abs(montant).toString()`, date d'adhésion par défaut UTC `:104`) ; r9en P1-3 (`montant z.number()` non fini — `validation.ts:729`), P1-4, P1-7, P1-8 ; lcln #15 « conforme » ; ff3b P2-1 (dates). **Nouveaux constats : 0.**

---

## E. `src/app/api/modules-actifs/[slug]/executer/route.ts` (43 l., POST) — RETENUE (lock `t035` réapparu mais cible = lib `modules-client.ts`, chevauchement 0)

| Axe | Vérification fraîche (fichier:ligne) | Verdict |
|---|---|---|
| 1. Auth/RBAC | **Pas de `verifierDroit`** : session seule via `obtenirSession` → 401 sans session (`:20-23`) ; **conception délibérée et documentée** (`:12-15` : « ouvert à tout utilisateur connecté ») ; MATRICE non applicable (aucune table — relais vers le registre) ; **`/api/modules-actifs` absent de `PREFIXES_RBAC`** — vérifié que le préfixe `/api/modules` (`rbac-middleware.ts:34`) **ne matche pas** ce chemin : `correspond` exige `pathname === prefix || startsWith(prefix + "/")` (`:73-75`) et `"/api/modules-actifs/…"` ≠ `"/api/modules/…"` → **0 filet central** (confirmé lcln P2-2 / 22s8 :141) ; proxy session exigée (hors `CHEMINS_PUBLICS`). Conséquence : **tout rôle authentifié** (y compris `artiste`, `mc`, `pilotage`) peut déclencher l'exécution — 401/403 : 401 seul. | Session **OK** ; aucun contrôle de rôle (INFO-N2) ; filet central absent (confirmé) |
| 2. Validation | `executionSchema` local `:7-10` : `fonctionExportee` trim 1..200, `entree: z.unknown().optional()` **non bornée en taille/profondeur** (confirmé lcln P3) ; **`request.json()` non canonné `:27` → 500** (confirmé lcln P2-3) ; `slug` lu brut `:25` mais **encodé par la lib** avant URL (`encodeURIComponent`, lcln conform → pas de path traversal) ; pas de GET (N/A). | 2 confirmés, 0 nouveau |
| 3. Écritures | **0 écriture locale** (aucun `db.*` dans le fichier) → idempotence/audit/comptage **sans objet** ; dégradation : `!disponible` → **503 `{error: raison}`** `:38-40` (D13 conforme, confirmé lcln) — mais la cause actuelle est le **P1 RIAT** (`x-registre-secret` absent de `modules-client.ts` → 401 registre → 503 permanent côté conteneur client, RIAT `:57`) → **surface aujourd'hui morte**. | Relais propre ; 503 = antériorité RIAT |
| 4. Exposure | 0 `process.env`/`fetch`/`console.` dans la route (grep → 0) ; **`sortie` relaie le JSON brut du registre** `:42` et **`error` = `raison` brute** `:39` (confirmé lcln P3 / m3r9 P3-4 : contenu arbitraire du registre propagé) ; méthodes : POST seul → **405** sur GET/PUT/DELETE ; 0 scope API publique ; **0 test de route** (lcln P3 ; seul `modules-client.test.ts` couvre la lib). | 2 confirmés, 0 nouveau |

**Constats confirmés (non recomptés)** : lcln audit #12 (P2-3 json ; P3 message cru, `entree` non bornée, 0 test) ; m3r9 P3-3 (slug non validé/encodé **côté client**, `module-actif.tsx:45`) ; RIAT P1 (lib, hors fichier route mais causant le 503) ; do0t `:526` (modules-client : pas de rate-limit, fetch sans bornes). **Nouveaux constats : 0.**

---

## F. Constats transverses (périmètre 9 handlers)

| Sév. | Réf. | Constat | Statut antériorité |
|---|---|---|---|
| P2 (confirmé) | F1 | **`PREFIXES_RBAC` = 0/2 familles** : `configuration-initiale` (3 tables) et `modules-actifs` absents de `rbac-middleware.ts:17-46` → sur ces chemins, seul le contrôle de route subsiste (le filet « indépendant et redondant » promis `:4-8` n'existe pas ; un oubli futur ne serait rattrapé que par le 401 session). | **Ouvert ×4** : `ff3b-autorisation.ts.md:40`, `w4n7-report:113`, `lcln:141`, `22s8:141` — non recompté |
| P2 (confirmé) | F2 | **`request.json()` non canonné : 5/5 handlers à corps** (`taux-tva:19`, `[id]:15`, `entite:27`, `import:33-36`, `executer:27`) → corps vide/malformé = **500** au lieu du 400 `{ error }` d'AGENTS (motif transverse ~60 routes). | 3ouu ×4, r9en P1-4, lcln P2-3 — non recompté |
| P2 (confirmé) | F3 | **Audit transactionnel : 0/6 écritures locales** (taux POST, `[id]` PATCH/DELETE, entite PATCH/POST, import) sans `consignerAudit` — tables fiscales/juridiques/comptables non traçables dans `audit_log` (l'import a un traçage partiel lot + `origineImportId`). | 3ouu audits 13/16/17/18, do0t, ff3b-ecriture-auditee.ts.md:33 — non recompté |
| **P3-N1** | F4 | **`Cache-Control: no-store` : 0/2 GET** du périmètre — `entite` déjà signalé (coord-- §62), **`taux-tva` = nouveau ici (A1)**. | 1 confirmé + 1 nouveau |
| confirmé | F5 | **Dates regex-only** sur les 2 champs date de l'import (`validation.ts:718,728`) → 500 + rollback si date calendaire invalide. | ff3b-validation P2-1 (transverse) — non recompté |
| confirmé | F6 | **0 test de route sur les 5 fichiers** (grep `*.test.ts` : 0) ; seules les feuilles zod sont couvertes (`onboarding-validation.test.ts:12-29,53-83`), alors que 14 `route.test.ts` existent ailleurs. | 3ouu ×4 P3-1, lcln P3, r9en P1-8 — non recompté |
| INFO | F7 | **Aucune fuite config/secrets** : grep `process.env\|fetch(\|console\.\|dangerouslySetInnerHTML` sur les 5 fichiers → **0 occurrence** ; 0 en-tête `WWW-Authenticate`/stack ; réponses `{ error }` en 400/401/403/404/409/503 ; seuls les 500 non-JSON des P2 transverses sortent du format. | — |
| INFO | F8 | **Méthodes HTTP** : 9 handlers exportés → Next renvoie **405** (page générique) sur les autres méthodes ; 0 handler `PUT`, 0 écriture publique, 0 scope API publique sur ces familles. | — |
| INFO | F9 | **0 appelant front** sur toute la famille `configuration-initiale` (grep `configuration-initiale` dans `src/` → 0 occurrence hors routes) : surface d'API morte mais active — un admin peut l'appeler à la main (RBAC correct). | 3ouu P3-2 ×4 — non recompté |

---

## Arbitrages suggérés pour COORD1 (aucune question posée, aucune exécution ici)

- **Q-A — Lot transverse `request.json()` (F2)** : intégrer les 5 occurrences de ce périmètre au lot unique déjà en arbitrage (Q-C6 du rapport jumeau `diffusion-plateformes`) plutôt que d'ouvrir une tâche isolée.
- **Q-B — `PREFIXES_RBAC` (F1)** : regrouper `configuration-initiale` + `modules-actifs` dans la correction unique `rbac-middleware.ts` déjà ouverte (w4n7 T021-P2-1, ff3b-autorisation P2-3) — 1 seul agent sur ce fichier (R1) ; vérifier au passage que le mapping POST→`ecriture` reste cohérent pour `modules-actifs/executer` (aucune table MATRICE → exclure du mapping ou créer une règle dédiée).
- **Q-C — Audit des écritures fiscales (F3)** : sous GO, `consignerAudit` dans la boucle de l'import (transaction déjà en place, 1 fichier) et sur les 4 écritures de `taux_tva`/`parametres_entite` (tables sans colonne `version` → helper `modifierAvecAudit` inapplicable, motif connu).
- **Q-D — `no-store` (N1/F4)** : 1 en-tête sur le GET `taux-tva` (et rappel du GET `entite` déjà signalé) — correctif de confort, aucun impact métier.
- **Q-E — Décompte** : confirmer la non-réouverture des audits 13/16/17/18 (3ouu), do0t, r9en et lcln #12 sur ce périmètre (statu quo : re-comptage interdit, cf. section antériorité).

---

## Chiffres exacts globaux

| Indicateur | Valeur |
|---|---|
| Fichiers `docs/lock-*.md` scannés (4 scans : initial → milieu → 3 → **final post-écriture**) | **11 → 15 → 20 → 91** (créations massives pendant l'audit) |
| Occurrences périmètre `configuration-initiale\|modules-actifs\|taux-tva\|onboarding\|parametresEntite` dans TOUS les locks (4 scans) | **0 → 0 → 0 → 1** (scan 4 : `lock-t035-modules-client.md:19`, mention contextuelle sur la **lib**, périmètre déclaré `src/lib/modules-client.ts` `:5` ≠ route → chevauchement 0) |
| Locks annoncés par COORD1, statut réel | **3 évalués, 0 actifs sur le périmètre** : `3ouu-configuration-initiale-taux-tva` = **absent/libéré** (preuve 3ouu-report:1128) ; `t035-modules-client` = **libéré aux scans 1-3, réapparu locké au scan 4 mais périmètre = `src/lib/modules-client.ts`** (≠ route, chevauchement 0) ; `efje-modeles-questionnaires` = **absent/libéré** (hors sujet) |
| Locks connexes évalués | **2** : `lock-audit-3ouu-mouvements-route` = **locké** sur `api/mouvements/route.ts` (**fichier distinct**, chevauchement 0) ; `lock-audit-hdz4-mes-abonnements` = libéré (autre famille) |
| Locks **actifs** couvrant le périmètre (4 scans) | **0 → 0 → 0 → 0** → **pas de STOP** |
| `docs/coord-audit-configuration-initiale-20261230.md` présent avant audit ? | **Non** (glob + `Test-Path`, 2 vérifications → pas de STOP) |
| STOP global (tout locké) | **Non** |
| Fichiers de route / lignes / handlers | **5 / 349 / 9** (29+57+83+137+43 ; 8 config-initiale + 1 executer) |
| Handlers retenus / exclus | **9 / 0** (0 exclusion : locks famille libérés) |
| Handlers avec `verifierDroit` en tête **littéral** | **8 / 9 = 89 %** (exception : `executer` = session seule `:20`, conception documentée) ; protection **effective** avant toute DB : **9 / 9 = 100 %** (401/403) |
| Écriture « admin/gestionnaire seul » vérifiée | **6/6 écritures locales = administrateur seul** (MATRICE `autorisation.ts:266-274`) ; `executer` = aucun contrôle de rôle (INFO-N2) |
| Préfixes `PREFIXES_RBAC` couvrant les 2 familles | **0 / 2** (F1 — dette ouverte ×4 rapports) |
| Écritures locales / avec audit transactionnel | **6 / 0** (F3) |
| Écritures idempotentes / non idempotentes | **4 / 2** (idempotents : PATCH `[id]`, DELETE soft-delete, PATCH upsert entité, POST onboarding ; **non** : POST taux-tva (doublons), import (cumul)) |
| Comptage → 404 attendu / présent | **2 / 2** (`[id]:28-30,52-54` ✓) ; 409 précondition `entite` POST ✓ ; pas de 409 doublon taux-tva/import (lacune = P2 confirmés) |
| `request.json()` **non canonné** | **5 / 5** handlers à corps (F2) |
| `id` non validé UUID | **2** handlers (`taux-tva/[id]` PATCH `:20`, DELETE `:45`) |
| GET retenus / **bornés** | **2 / 1** (`entite:16` `limit(1)` ✓ ; `taux-tva:11` ✗) |
| `Cache-Control: no-store` sur GET | **0 / 2** (1 confirmé entité + **1 nouveau** A1) |
| Bornes du taux TVA (cohérence) | **0..100 en %** (`validation.ts:693`) — conforme ; unité divergente du schéma réserve TVA 0..1 (INFO-N1) |
| Dates `AAAA-MM-JJ` : contrôle calendaire | **0/2** champs de l'import (regex seule — ff3b P2-1 confirmé) |
| Intégrations réseau/secrets/`process.env` dans les 5 fichiers | **0** (grep → 0) |
| Écritures publiques / scopes API publique | **0 / 0** |
| Handlers générant un 500 aujourd'hui sur entrée invalide | **7 / 9** (json malformé : 5 ; id non UUID : 2 sur `[id]` ; PATCH `{}` : 1 déjà compté ; hors panne DB, 7 handlers concernés) |
| Antériorité : audits P1 dédiés sur le périmètre | **10 sources** : 3ouu ×4 (**0 P1 / 12 P2 / 19 P3** cumulés), do0t (0/3/8/9), r9en (8 constats), coord-- ×4 §§, lcln #12 (0 P1/1 P2/3 P3), lcln #15, m3r9, RIAT (lib), ff3b ×2 |
| Constats **nouveaux** ici (non couverts par l'antériorité) | **P1 : 0 · P2 : 0 · P3 : 1** (A1 `no-store` GET taux-tva) **· INFO : 2** (N1 unités taux, N2 `executer` sans contrôle de rôle) |
| Constats **confirmés non recomptés** | **~45** (répartis 3ouu ×4, do0t, r9en, coord-- ×4, lcln, m3r9, RIAT, ff3b ×2, w4n7, 22s8) |
| Constats **totaux** (confirmés + nouveaux) | **0 P1 / 14 P2 confirmés / ~26 P3 confirmés + 1 nouveau / ~20 INFO confirmés + 2 nouveaux** (détail : 12 P2 + 4 F2/F3 transverses = 14 ; P3 = 19 (3ouu) + 3 (lcln #12) + F5/F6 partiellement inclus) |
| Tests de route sur les 5 fichiers | **0** (14 `route.test.ts` existent ailleurs ; feuilles zod seulement) |
| Pérennité code vs audits | **Aucun commit postérieur** : `0e18c40` (2026-12-27) pour config-initiale, `5653b46` (2026-12-26) pour `executer` ; `git status --porcelain` périmètres = **vide** |
| Fichiers modifiés / commits / questions utilisateur | **0 / 0 / 0** (seul ce rapport créé) |

*Fin du rapport — lecture seule respectée, aucun fichier source touché, aucune question utilisateur.*
