# Audit P1 READ-ONLY — Route `parametres-financiers` (2026-12-30)

- **Agent** : sous-agent reconnaissance (COORD1), branche `phase-2-conception-design`.
- **Mode** : lecture seule stricte — 0 modification de code, 0 commande npm, 0 commit. **Seul fichier créé : ce rapport.**
- **Modèle** : `docs/coord-audit-consentements-20261230.md` (structure A/B/C/D/E/F + questions + chiffres).
- **Contexte transmis par T-025** : incohérence `parametres_financiers.updated_at` (SQL) vs `mis_a_jour_le` (`schema-metier.ts:949`) — **confirmée et aggravée** (P1-1 ci-dessous). Motif e9ad « PATCH exigé `version` vs UI qui ne l'envoie pas » : **vérifié, NON applicable ici** (INFO-8).

---

## Étape 0 — Inventaire exact + locks (volatile, rescanné 3×)

### Arbre exact du périmètre

```
src/app/api/parametres-financiers/route.ts    36 l.  (GET, PUT)   ← SEUL fichier du périmètre API
```

**1 fichier, 36 lignes, 2 handlers** — aucun sous-dossier `[id]`, aucun autre verbe. Aucun lock n'exclut ce fichier → **2 handlers retenus sur 2**.

Contexte lu (lecture seule, hors périmètre strict) : `src/lib/previsionnel-tresorerie.ts` (303 l., 2 helpers appelés par la route), `src/app/parametres-financiers/page.tsx` (38 l.), `src/app/parametres-financiers/parametres-financiers-form.tsx` (104 l.), `src/db/schema-metier.ts:937-949`, `src/lib/validation.ts:15-17,698-702,739-751`, `src/lib/autorisation.ts:96-103,286-302`, `src/lib/rbac-middleware.ts` (113 l.), `src/proxy.ts:73-99`, `src/components/barre-navigation.tsx:30-34,139`, `drizzle/0033_*.sql`, `drizzle/meta/_journal.json`, `src/lib/previsionnel-tresorerie.test.ts`.

### Scans `docs/lock-*.md` (résilience : volatils — volatilité extrême constatée)

- **Scan initial** (glob) : **91** fichiers lock ; **scan milieu** : **105** fichiers (dont `lock-t041.md`, créé pendant l'audit) ; **scan final** (immédiatement avant rédaction) : **2** fichiers — nettoyage massif en cours (`lock-t025` libéré à 18:09, disparition de `lock-t040/042/043/044` entre deux commandes).
- Occurrences `parametres-financiers|parametres_financiers|parametresFinanciers|previsionnel-tresorerie` dans TOUS les locks :
  - scan initial : **0** ;
  - scan milieu : **1** → `docs/lock-t041.md:6` (périmètre `src/lib/previsionnel-tresorerie.ts`, `owner=libre`, **`statut=disponible`** = non actif → pas d'exclusion, mais tâche T-041 P1 « Fix signe inversé + champs stripés » réservée sur ce fichier) ;
  - scan final : **0** (fichier `lock-t041.md` lui-même supprimé).
- **Lock actif couvrant le périmètre : 1**, mais **pas la route API** → `docs/lock-audit-c411-pages-gardes.md:4-6` (owner `coord-20261230-160431-c411`, périmètre « gardes d'authentification des Server Components `src/app/**/page.tsx` », **statut `locké`**) couvre `src/app/parametres-financiers/page.tsx` → **cette page est EXCLUE de toute recommandation de correction ici** (constats reportés en contexte, §D). Ses propres exclusions mentionnent « finance/lot25 » (ambiguë : lot 25 = budget/cotisations/échéances/financements/paiements, pas `parametres-financiers`) → **limite à trancher par COORD1** (Q-C3).
- Locks couvrant `src/app/api/parametres-financiers/**` ou `parametres-financiers-form.tsx` : **0** → périmètre **non entièrement locké → pas de STOP**.
- **`docs/coord-audit-parametres-financiers-20261230.md` absent** (vérifié 3× : glob + 2 × `Test-Path = False`) → pas de STOP ; c'est le seul fichier créé ici.
- `docs/lock-t025-migration-doublon-0022.md` : **statut `libéré`** (owner vague 1 disparu) mais conserve la règle « AUCUNE modification de migration sans GO COORD1 » → toute correction passant par `drizzle/*.sql` ou `drizzle/meta/_journal.json` exige ce GO (cf. P1-1).

### Antériorité (ne pas re-doubler)

- `docs/coord-20261230-160415-eaa3-report.md:315-338` (**Audit #6**) : a audité **la page** `parametres-financiers/page.tsx` — **0 P1 / 1 P2 (PF1) / 6 P3 (PF2-PF7) / 5 Info**. PF1 (écritures sans audit ni `version`), PF2 (garde codée en dur), PF3 (`pilotage` → 403), PF5 (`fetch` sans try/catch), PF6 (upsert non transactionnel), PF7 (`request.json()` non protégé) sont **confirmés ouverts** ci-dessous, avec la précision que **la route elle-même était « hors cible » pour PF7** (`:330`) → **audit de la route = nouveau ici**.
- `docs/coord-20261229-233403-do0t-report.md:58,78` : comptage 0/2/3/7 sur la route + `request.json()` non gardé (`parametres-financiers:24`) — confirmé.
- `docs/coord-20261230-160415-eaa3-report.md:234` (Q11) : **GO déjà prononcé** pour ajouter colonne `version` + `modifierAvecAudit` sur la table (migration additive) — **non exécuté** (P2-3).
- `docs/coord-20261229-233403-do0t-report.md:459` : lock sur ce fichier **libéré** avant l'audit présent.
- **Le constat colonne (T-025) n'apparaît dans aucun rapport de route** : eaa3 a conclu « 0 P1 » sur la famille → **nouveau P1-1**.

---

## A. `src/app/api/parametres-financiers/route.ts` (36 l., GET + PUT) — RETENUE

| Sév. | Réf. | Constat (fichier:ligne) | Recommandation |
|---|---|---|---|
| **P1-1** | A1 | **Colonne fantôme `mis_a_jour_le` : la route est en 500 sur ses 2 handlers.** Deux sources de vérité divergentes : `src/db/schema-metier.ts:948` → `updatedAt: timestamp("mis_a_jour_le")` (introduit par `eb1a717`, blame) alors que la migration appliquée `drizzle/0033_ajoute_previsionnel_billetterie_anti_surreservation.sql:8` crée `"updated_at"`. **Aucune migration** ne crée/renomme `mis_a_jour_le` sur `parametres_financiers` (grep `drizzle/` : 3 occurrences = tables `store`, `pages_publiques`, `parametres_entite`). Conséquences mécaniques vérifiées : (1) `obtenirParametresFinanciers` (`previsionnel-tresorerie.ts:256`, `db.select()` = **toutes** colonnes) → Postgres **42703** → **GET 500** (`route.ts:16-17`) **et page RSC 500** (`page.tsx:22`) ; (2) `INSERT` : Drizzle liste **toutes** les colonnes du tableau et met `default` pour les valeurs absentes (`node_modules/drizzle-orm/pg-core/dialect.js:359-388`) → référence `mis_a_jour_le` → 42703 ; (3) `UPDATE` fixe `updatedAt` (`previsionnel-tresorerie.ts:298`) → 42703 → **PUT 500**. Seul chemin qui passe : `select({ id })` (`:278`). **Deuxième mode de panne cumulable** : `drizzle/meta/_journal.json` s'arrête à `idx 31` (`0031_ajoute_audit_log_et_versions`) alors que `0033` existe en fichier → **`drizzle-kit migrate` n'applique pas 0033** → table absente → **42P01** → 500 aussi ; en outre `parametres_financiers` est **absente de tous les snapshots** `drizzle/meta/*.json` (0 occurrence) → `db:generate` régénérerait `CREATE TABLE … mis_a_jour_le`, en conflit avec 0033. Le KPI `/pilotage` n'est **pas** impacté (projection 3 colonnes explicite, `previsionnel-tresorerie.ts:216-224`). | Aligner le schéma sur le SQL **appliqué** : `src/db/schema-metier.ts:948` → `timestamp("updated_at")` (1 ligne, **aucune migration**). **Ne jamais modifier `drizzle/0033*` ni `_journal.json` sans GO COORD1** (règle T-025 conservée). Variantes à arbitrer : migration additive `ALTER TABLE … RENAME COLUMN updated_at TO mis_a_jour_le` (GO COORD1 requis, aligne sur la convention `mis_a_jour_le` des autres tables `schema-metier.ts:621,926`) ; réintégrer 0033 dans le journal = périmètre verrouillé T-025. |
| **P2-1** | A2 | **`request.json()` non protégé** : `route.ts:24` → corps absent/malformé fait lever `SyntaxError` **avant** `validerCorps` (`validation.ts:739-751` jamais atteint) → exception non capturée → **500** au lieu du **400 `{ error }`** exigé par AGENTS.md. Dette déjà notée do0t `:78` + eaa3 PF7 (`:330`, « route hors cible ») — **toujours ouverte**. | `const corps = await request.json().catch(() => null);` puis `validerCorps(schema, corps)` → 400 `{ error: "Corps de requête invalide (JSON attendu)." }` (patron `consentements/[id]:47-55`). |
| **P2-2** | A3 | **Absent de `PREFIXES_RBAC`** : `rbac-middleware.ts:17-46` ne contient aucune entrée `/api/parametres-financiers` (grep : 0 occurrence) alors que la route appelle bien `verifierDroit` (`route.ts:13,21`) → **le « filet » redondant promis par `rbac-middleware.ts:4-8` n'existe pas** pour ce chemin : si le contrôle de route disparaît ou est mal paramétré, aucun contrôle central ne le rattrape. Déjà documenté T021-P2-1 + eaa3 `:336` (« ne pas recompter ») — **confirmé et ouvert**. | Ajouter `{ prefix: "/api/parametres-financiers", table: "parametresFinanciers" }` : mapping méthode→droit compatible (`GET`→`lecture`, `PUT`→`ecriture`, `rbac-middleware.ts:77-90`) avec MATRICE `autorisation.ts:99-103`. |
| **P2-3** | A4 | **Écritures financières sans audit ni verrou** : `route.ts:29-33` → `enregistrerParametresFinanciers` (`previsionnel-tresorerie.ts:280-302`) fait un `insert`/`update` nu : **ni `creerAvecAudit` ni `modifierAvecAudit`** (`ecriture-auditee.ts`) → **aucune ligne `audit_log`** pour un changement de taux URSSAF/TVA ou de profil d'organisation ; la table n'a **aucune colonne `version`** (`schema-metier.ts:937-949`) → pas de verrou optimiste, **last-write-wins** entre 2 administrateurs. Antériorité eaa3 **PF1 (P2)** — confirmé, GO Q11 (`eaa3:234`) **jamais exécuté**. | Migration additive `version integer not null default 0` (GO COORD1, cf. P1-1) + `modifierAvecAudit`/`creerAvecAudit` dans l'upsert ; à défaut, `consignerAudit` minimal dans la même transaction. ⚠ **Le correctif porte sur `src/lib/previsionnel-tresorerie.ts`** : fichier ciblé par la tâche **T-041** (lock `lock-t041.md`, statut `disponible` au moment du scan) → affecter en coordination (R1 : 1 fichier = 1 agent). |
| **P3-1** | A5 | **Singleton non garanti** : upsert read-then-write non transactionnel (`previsionnel-tresorerie.ts:278-302`) + **aucune contrainte d'unicité** sur la table (`0033:3-9` : PK `id` seulement) → 2 PUT initiaux concurrents = **2 lignes**, puis `db.select().limit(1)` **sans `orderBy`** (`:256`) → GET/PUT et prévisionnel peuvent lire des lignes différentes. (Antériorité PF6.) | Contrainte partielle / vue singleton, ou transaction `select … for update` + contrainte unique ; `orderBy(id)` pour un choix déterministe. |
| **P3-2** | A6 | **PUT full-replace silencieux** : `route.ts:31-32` force `?? null` sur `tauxReserveUrssaf`/`tauxReserveTva` déclarés `.nullable().optional()` (`validation.ts:700-701`) → un corps partiel (3e client, script) **éteint les taux** sans erreur. Cohérent avec PUT (remplacement total) mais **non documenté** et dangereux sur des paramètres financiers. | Documenter le contrat « remplacement total » dans le commentaire de route, ou exiger les champs (`.nullable()` sans `.optional()`) / passer en PATCH partiel. |
| **P3-3** | A7 | **Pas de `Cache-Control: no-store` sur le GET** (`route.ts:16-17`) : ligne de paramètres financiers stockable en cache navigateur/proxy. | En-tête `Cache-Control: no-store` (déjà recommandé sur les GET de ce type d'audit). |
| **P3-4** | A8 | **0 test** : grep `parametresFinanciers|parametres-financiers|obtenir/enregistrerParametresFinanciers` dans `src/**/*.test.ts` → **0 occurrence** ; `previsionnel-tresorerie.test.ts:2-7` ne teste que 3 fonctions pures (`projeterOccurrences`, `calculerPrevisionnel`, `calculerJaugeReserve`) — les 2 helpers DB de la route et les droits ne sont couverts nulle part. *Nuance : convention projet = tests unitaires `src/lib/` uniquement → pas un écart de convention, mais zéro filet sur 2 handlers (y compris sur P1-1, invisible sans base).* | Extraire et tester (pattern AGENTS.md) : projection du SELECT, comportement du repli singleton, garde de droits sur le schéma. |
| **P3-5** | A9 | **Aucun `try/catch` DB dans les 2 handlers** (`route.ts:12-36`) : tout échec Postgres (42703/42P01/22P02…) ressort en **500 corps non-JSON**, contre la convention « Erreurs JSON : `{ error: string }` » — c'est la raison pour laquelle P1-1 est un 500 muet. | try/catch + mapping `{ error }` (ou handler d'erreur route) ; corriger d'abord P1-1. |
| INFO | A10 | **Auth/RBAC conforme côté route** : `verifierDroit(request,"parametresFinanciers","lecture")` **en 1re instruction** du GET (`route.ts:13-14`) et `…"ecriture"` **en tête du PUT** (`:21-22`), **avant** `request.json()`/DB ; 401 non authentifié / 403 non autorisé (`autorisation.ts:286-302`) ; MATRICE `parametresFinanciers` (`autorisation.ts:96-103`) = admin **L/E**, gestionnaire **L/E**, `pilotage` **lecture seule**, `mc`/`artiste`/`editeur` **deny-by-default** (écriture = admin/gestionnaire **seuls** ✓) ; navigation filtrée par `estAutorise` (`barre-navigation.tsx:30-34` + `:139`) ; session exigée par `proxy.ts:81-91` (chemin hors `CHEMINS_PUBLICS`). | — |
| INFO | A11 | **Validation zod saine** : `validerCorps(parametresFinanciersSchema, …)` (`route.ts:24`) → 400 `{ error }` (`:25-27`) ; bornes serveur **0..1 sur les taux** (`validation.ts:700-701`) — montants/taux/tva **côté serveur** ✓ ; `profil_organisation` en **enum strict** (`:699`) aligné sur `schema-metier.ts:939-945` ; zod **strip** → aucun champ hors schéma écrit (pas de mass-assignment, `version`/`id`/`updatedAt` non injectables). | — |
| INFO | A12 | **Conventions « ressources » non applicables, vérifiées** : aucun `id`/paramètre → **pas de validation UUID** nécessaire (0 route `[id]`) ; **aucun champ date** → `dateSchema`/`AAAA-MM-JJ` non applicable (0 `dateSchema` dans le schéma) ; **aucune FK** sur `parametres_financiers` → **jamais de 409** possible ; ressource **singleton** → **pas de comptage 404** : repli documenté `id: null` si jamais créée (`previsionnel-tresorerie.ts:250-265`) — choix assumé et commenté. | — |
| INFO | A13 | **Méthodes HTTP** : seuls `GET`/`PUT` exportés → Next renvoie **405** sur POST/PATCH/DELETE/HEAD ; **0 écriture publique** : 0 occurrence `parametres` dans `src/lib/api-publique-scopes.ts`, jeton Bearer non concerné. **Exposition GET** : ligne `{id, profilOrganisation, tauxReserveUrssaf, tauxReserveTva, updatedAt}` — **aucune PII, aucun montant de trésorerie**, données limitées aux taux de réserve (lecture = admin/gestionnaire/pilotage). | — |
| INFO | A14 | **Motif e9ad « `version` exigé vs UI qui ne l'envoie pas » : NON applicable — édition non cassée par ce motif.** Preuves : la route exporte **`PUT`** et non `PATCH` (`route.ts:20`) ; **aucun `.extend(champVersion)`** (`route.ts:3`, `champVersion` = `validation.ts:15-17` non référencé ici) ; la table **n'a pas de colonne `version`** (`schema-metier.ts:937-949`) ; corps UI (`parametres-financiers-form.tsx:45-49`) = `{profilOrganisation, tauxReserveUrssaf, tauxReserveTva}` **exactement** le schéma zod (grep `version` dans le form : **0 occurrence**) → **0 risque de 400 « version requis »**. Le défaut P1 de cette famille est **structurellement différent** ici : c'est la **colonne** qui casse l'édition (P1-1), pas le verrou optimiste — d'où l'intérêt du GO Q11 (`eaa3:234`) qui, lui, **introduirait** le risque de régresser vers le motif e9ad si l'UI n'est pas mise à jour en même temps. | Si GO version+audit : **envoyer `version` depuis `parametres-financiers-form.tsx`** dans le même changement (réf. conforme `lieu-form.tsx:29`). |

---

## B. `src/lib/previsionnel-tresorerie.ts` — helpers appelés par la route (contexte, NON locké au scan final)

| Sév. | Réf. | Constat (fichier:ligne) | Recommandation |
|---|---|---|---|
| **P2-4** | B1 | **Deuxième voie d'écriture identique** : `enregistrerParametresFinanciers` (`:273-303`) est le **seul** écrivain de la table (grep : 1 seul appelant = la route) mais il est aussi le seul chemin **sans audit** (cf. A4) et il est appelable depuis tout module futur sans filet. | Même correctif que A4, porté ici (coordination T-041). |
| INFO | B2 | **Lecture du prévisionnel non impactée par P1-1** : `obtenirPrevisionnelTresorerie` (`:216-224`) projette **3 colonnes explicites** (`profilOrganisation`, `tauxReserveUrssaf`, `tauxReserveTva`) → le KPI `/pilotage` et la jauge de réserve restent fonctionnels **même avec la colonne fantôme** ; `calculerJaugeReserve` (`:156-181`) n'invente aucun taux (null → 0). | — |
| INFO | B3 | **GET lu par 2 consommateurs** (conforme au briefing) : `route.ts:16` (API) et `page.tsx:22` (RSC) partagent `obtenirParametresFinanciers` (`:255-266`) → **le P1-1 fait tomber l'API ET la page en même temps** (pas de divergence possible). | — |

---

## C. Interactions UI (`src/app/parametres-financiers/**` — composant NON locké)

| Sév. | Réf. | Constat (fichier:ligne) | Recommandation |
|---|---|---|---|
| **P3-6** | C1 | **`fetch` sans `try/catch`** : `parametres-financiers-form.tsx:42-50` → coupure réseau/rejet non géré, **aucun retour utilisateur** (seul `!response.ok` est traité `:52-56`). Antériorité eaa3 **PF5** — ouvert. | `try { … } catch { setErreur(…) }` (message FR conforme conventions). |
| **P3-7** | C2 | **Saisie hors borne serveur** : champ en **%** (`min=0 max=100 step=0.1`, `:80-87,89-96`) converti `/100` (`:47-48`) mais borné côté serveur à **0..1** (`validation.ts:700-701`) → saisie `100,1` (le `max` HTML n'empêche pas la frappe) = **400** avec message zod brut affiché (`:54`). Échec **sûr**, pas de donnée fausse. | `Math.min(100, …)`/validation client avant envoi ou `max` géré par `setErreur` avec message FR. |
| INFO | C3 | **Cohérence UI↔serveur** : conversion % ↔ fraction commentée et juste (`:12-19` arrondi 1 décimale), profil en `<select>` limité aux 3 valeurs enum (`:65-76`), erreur affichée en `role="alert"` (`:100`), `router.refresh()` après succès (`:58`). | — |

---

## D. `src/app/parametres-financiers/page.tsx` — **COUVERTE PAR LOCK ACTIF `lock-audit-c411-pages-gardes.md` (exclue des corrections)**

Constats portés pour information, **à traiter par le lock owner c411** (cf. Q-C3) :

| Sév. | Réf. | Constat (fichier:ligne) | Recommandation |
|---|---|---|---|
| INFO | D1 | **Garde de rôle présente et correcte** : `page.tsx:15-20` exige `["administrateur","gestionnaire","pilotage"]` **avant** la lecture DB (`:22`) → **pas** de contournement type eaa3/7k2m/`T1` (artiste/mc/editeur renvoyés `/`), liste **strictement identique** à la MATRICE (`autorisation.ts:99-103`) → aucun droit ouvert. | — |
| **P3-8** *(contexte, cf. Q-C3)* | D2 | **Garde codée en dur** : `page.tsx:15-20` au lieu de `estAutorise(session.role,"parametresFinanciers","lecture")` → **fail-open** si la MATRICE se resserre (antériorité eaa3 **PF2**, ouvert). | Remplacer par `estAutorise` (pattern projet), décision c411. |
| **P3-9** *(contexte, cf. Q-C3)* | D3 | **`pilotage` (lecture seule) reçoit le formulaire d'écriture** : `page.tsx:17` autorise `pilotage`, `:35` rend le `<ParametresFinanciersForm>` → soumission = **403** (`route.ts:21-22`, MATRICE `pilotage:["lecture"]`). Antériorité eaa3 **PF3** — ouvert. | Rendre le form lecture seule pour `pilotage` (`estAutorise(…,"ecriture")`) ou masquer la page. |
| **P3-10** *(contexte, cf. Q-C3)* | D4 | `db.select()` sans projection (`previsionnel-tresorerie.ts:256`) → ligne complète dans le RSC alors que le form n'utilise 3 champs ; repli `id: null as string|null` (`:259`) **contredit le type `uuid`** (antériorité eaa3 **PF4**, ouvert — fichier B, non locké). | Projection des 3 champs utiles + `id: undefined`/type adéquat. |

---

## E. Constats transverses / exposition

| Sév. | Réf. | Constat | Recommandation |
|---|---|---|---|
| INFO | E1 | **Double filet partiel** : `proxy.ts:81-91` impose une session sur tout chemin hors `CHEMINS_PUBLICS` (`/api/parametres-financiers` n'y est pas) + `verifierRbacCentralise` (`:97`) → mais ce 2e filet est **inopérant ici** (P2-3) : seule la route protège réellement. | Voir A3. |
| INFO | E2 | **Aucune fuite** : 0 `dangerouslySetInnerHTML`, 0 variable d'env, 0 stack, 0 en-tête `Host` dans les 3 fichiers de la famille ; réponse GET = objet plat de 5 champs. | — |
| INFO | E3 | **Conventions AGENTS.md respectées** : commentaire FR explicite sur la table singleton (`route.ts:9-11`), noms métier FR, mapping camelCase→snake_case explicite dans le schéma, aucune modification de migration. | — |

---

## F. Tests & qualité

| Sév. | Réf. | Constat | Recommandation |
|---|---|---|---|
| **P3-4** | F1 | Voir A8 : **0 test** sur les 2 handlers et sur les 2 helpers DB. | Voir A8. |
| INFO | F2 | **Non applicable (lecture seule)** : aucun fichier `src/` modifié → `lint` / `test` / `tsc` / `build` non exécutés (conformément à la consigne, 0 commande npm). | — |
| INFO | F3 | **Vérification de cohérence faite sur Drizzle** : `drizzle-orm/pg-core/dialect.js:359-388` prouve que l'`INSERT` liste toutes les colonnes du tableau (y compris `mis_a_jour_le`) → P1-1 n'est pas une hypothèse : **les 2 écritures échouent aussi**. | — |

---

## Questions pour COORD1 (arbitrages, aucune exécution ici)

- **Q-C1** — **P1-1 colonne** : (a) aligner `schema-metier.ts:948` sur le SQL appliqué → `timestamp("updated_at")` (**recommandé**, 1 ligne, 0 migration) ; (b) migration additive `RENAME COLUMN updated_at → mis_a_jour_le` (GO COORD1 + T-025, aligne la convention des autres tables). Impact : (a) = 1 fichier ; (b) = 1 fichier + migration + snapshot/journal **verrouillés**.
- **Q-C2** — **Journal/snapshot** : `0033` hors `_journal.json` (dernier `idx 31`) et `parametres_financiers` absente de tous les snapshots → `db:generate`/`db:migrate` incohérents. Traiter avec **T-025 (lock libéré, GO migration requis)** ouvrir une tâche dédiée ? (Aucune écriture ici.)
- **Q-C3** — **Chevauchement lock c411** : `src/app/**/page.tsx` locké = notre page D1-D4. (a) exclure la page → je ne recommande que la route (statu quo du rapport) ; (b) le lock « finance/lot25 » exclut déjà cette page du c411 → elle reste à nous. **À trancher avant tout correctif PF2/PF3.**
- **Q-C4** — **GO Q11 (version + `modifierAvecAudit`, `eaa3:234`)** : exécuter maintenant (avec migration additive, donc GO COORD1) ou après le fix P1-1 ? Si oui, **coupler avec l'envoi de `version` par le formulaire** pour ne pas créer un motif e9ad (INFO-8).
- **Q-C5** — **Coordination T-041** : `src/lib/previsionnel-tresorerie.ts` est la cible de T-041 (fix signe/champs stripés) — affecter A4/B1/P3-1 au **même agent** (R1 : 1 fichier = 1 agent) ou séquencer ?
- **Q-C6** — **Dette transverse 500** : lot unique avec les autres routes auditées (JSON non protégé : `route.ts:24`) ou remontée en dette projet ?

---

## Chiffres exacts globaux

| Indicateur | Valeur |
|---|---|
| Fichiers `docs/lock-*.md` scannés (initial → milieu → final) | **91 → 105 → 2** (nettoyage massif en cours pendant l'audit) |
| Occurrences de périmètre dans tous les locks (initial → milieu → final) | **0 → 1 → 0** (`lock-t041.md`, `statut=disponible` = non actif) |
| Locks **actifs** couvrant le périmètre | **1** : `lock-audit-c411-pages-gardes.md` (statut `locké`) → `src/app/**/page.tsx` = **notre page D** ; **0 sur la route API** |
| Locks couvrant `src/app/api/parametres-financiers/**` | **0** |
| `docs/coord-audit-parametres-financiers-20261230.md` présent avant audit ? | **Non** (vérifié 3× → pas de STOP) |
| STOP global (tout locké) | **Non** — périmètre API non locké : **1 fichier / 2 handlers retenus sur 1 / 2** (0 exclu) |
| Fichiers de route du périmètre / lignes | **1 / 36** |
| Fichiers retenus / handlers retenus | **1 / 2** (GET, PUT) ; exclus : 1 **page RSC** (lock c411, contexte §D) |
| Handlers avec `verifierDroit` en tête littéral | **2 / 2** (`route.ts:13`, `:21`) = **100 %** |
| Préfixes `PREFIXES_RBAC` couvrant le périmètre | **0 / 1** (`rbac-middleware.ts:17-46`) |
| Écritures publiques / scopes API publique | **0 / 0** |
| Écritures avec audit transactionnel | **0 / 2** (insert + update nus, `previsionnel-tresorerie.ts:280-302`) |
| Verrou optimiste `champVersion` | **0** (non applicable : PUT, table sans colonne `version`) — motif e9ad **non reproduit** |
| Constats **P1** | **1** (A1) |
| Constats **P2** | **4** (A2, A3, A4, B1) |
| Constats **P3** | **10** (A5, A6, A7, A8, A9, C1, C2, D2, D3, D4) |
| Constats **INFO** | **14** (A10-A14, B2, B3, C3, D1, E1, E2, E3, F2, F3) |
| Constats **totaux** | **29** |
| Handlers générant un 500 aujourd'hui | **2 / 2** (GET : colonne `mis_a_jour_le` 42703 ou table absente 42P01 ; PUT : idem + `request.json()` non gardé) |
| Tests couvrant les routes du périmètre | **0** (seules 3 fonctions pures de la lib sont testées) |
| Fichiers modifiés / commits | **0 / 0** (seul ce rapport créé) |

*Fin du rapport — lecture seule respectée, aucune question utilisateur, aucun fichier source touché.*
