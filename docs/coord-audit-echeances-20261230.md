# Audit P1 lecture seule — Périmètre « échéances/financements » : `src/app/api/echeances/**` + `src/app/api/financements/**` (2026-12-30)

- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question utilisateur. **Seul fichier créé : `docs/coord-audit-echeances-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current` ; `git status --porcelain` sur les 4 routes du périmètre → vide, routes non modifiées).
- **Modèle** : `docs/coord-audit-statistiques-20261230.md` (sévérités P1/P2/P3/INFO, `fichier:ligne`, constat + preuve, recommandation, chiffres exacts en fin).
- **Légende** : **P1** = exploitable sans condition rare · **P2** = faille réelle sous conditions précises · **P3** = robustesse/convention/sécurité défensive · **INFO** = conforme ou comportement assumé.

---

## Étape 0 — Arbre exact, locks, antériorité

### Arbre du périmètre (globs `src/app/api/echeances/**` et `src/app/api/financements/**`)

Arbre exact retenu (**4 fichiers `route.ts`, 202 lignes, 10 handlers**) :

```
src/app/api/
├── echeances/
│   ├── route.ts              44 l.   GET (L10-16)  + POST (L18-44)      2 handlers
│   └── [id]/
│       └── route.ts          59 l.   GET (L10-22) + PATCH (L24-51) + DELETE (L53-58)   3 handlers
└── financements/
    ├── route.ts              35 l.   GET (L8-14)   + POST (L16-35)      2 handlers
    └── [id]/
        └── route.ts          64 l.   GET (L10-26) + PATCH (L28-56) + DELETE (L58-64)   3 handlers
```

- **0 `.test.ts`** dans les 2 chemins (glob `src/**/*echeance*test*` → 0 ; glob `src/**/route.test.ts` → 13 fichiers, **aucun** sur `echeances`/`financements` ; `src/lib/validation.test.ts` → 0 occurrence `echeance`/`financement`).
- Périmètre primaire **présent** (4/4 fichiers) → aucun repli à chercher ; `src/app/api/financements/**` **inclus** et non couvert par un autre rapport dédié (cf. antériorité).

### Contrôle des locks — scan FINAL (volatils)

- **Scan final : 84 fichiers `docs/lock-*.md`** (81 au glob initial → 84 au scan PowerShell final : locks volatils en direct).
- **3 locks actifs** au scan final (`statut` ≠ libéré) : `lock-audit-3ouu-evenements-route`, `lock-t025-migration-doublon-0022`, `lock-t035-modules-client` — **81 libérés**. **Aucun** ne cite `echeances` ni `financements`.
- **Grep du périmètre (`echeances|financements`) dans TOUS les 84 locks** → **1 seul fichier** : `docs/lock-audit-hdz4-echeances-financements-id.md` (L1, L4).
- **Vérification du lock signalé `hdz4-echeances-financements-id` — statut réel = LIBÉRÉ** (et non actif) :
  - `lock-audit-hdz4-echeances-financements-id.md:7` → `**Statut** : libéré (nettoyé automatiquement, lock orphelin — owner coord-20261230-153132-hdz4 sans heartbeat actif < 15 min — 2026-12-30T15:06:42.382Z)`
  - `:8` → `Libéré: 2026-12-30T15:44:01Z — constats consolidés dans docs/coord-coord-20261230-153132-hdz4-report.md`
  - Il couvre bien `src/app/api/echeances/[id]/route.ts` **et** `src/app/api/financements/[id]/route.ts`, mais **il n'est PAS ACTIF** → la règle d'exclusion (« exclure seulement si ACTIF ») **ne s'applique pas** → **aucune route exclue**, les 4 routes sont auditées, les constats hdz4 étant **vérifiés** et non redoublés (table d'antériorité ci-dessous).
- **`docs/coord-audit-echeances-20261230.md` absent** au lancement (`Test-Path` → `False`) → **STOP non déclenché**, rapport créable.
- **Recouvrements dimensionnels non bloquants** : `lock-audit-hdz4-couverture-rbac` (toutes routes api) = libéré ; locks `validation.ts` / `autorisation.ts` / `ecriture-auditee.ts` / `api.ts` tous libérés au scan → les libs partagées sont **consultables sans lock concurrent**.
- **Résultat : 4 fichiers retenus, 0 fichier exclu pour lock, STOP non déclenché.**

### Antériorité (à ne pas redoubler) — et état « encore ouvert ? »

| Cible | Audits antérieurs | État sur le code actuel (revérifié) |
|---|---|---|
| `api/echeances/[id]` + `api/financements/[id]` | `docs/coord-coord-20261230-153132-hdz4-report.md` §2 (L59-64) : **2 P1 fonctionnels / 4 P2 / 5 P3** | **Tous encore ouverts** — P1-1 (`version` absent des 2 formulaires) confirmé `echeance-form.tsx:34-42` / `financement-form.tsx:40-46` ; P1-2 (`echeanceSchema` ignore `sens`/`recurrence`/`actif`) confirmé `validation.ts:166-171` vs `schema-metier.ts:310-312` ; les 4 P2 confirmés (reset `:39-40`/`:42-45`, JSON, id, montants) |
| `api/financements/[id]` (re-couverture) | `docs/coord-coord-20261230-135708-9swh-report.md:758-759` → **couverture hdz4 « exacte », P1-1 et 4 P2 « TOUJOURS ACTIF »** | Confirmé, identique |
| Les 4 routes | `docs/constats-securite-routes-25-…-2026-12-28.md` §3-§6 + rec. P1/P2 (L69-73) | **Tous les constats lot 25 encore ouverts** (JSON, id, montants, GET sans pagination, non-idempotence POST, PATCH reset, statut libre, notifier post-commit) |
| `echeances` (politique `mc`) | `docs/coord-20261230-015455-v0hf-report.md:374-376,451` (**Q-A**) + `:408` (DELETE sans `verifierDroit` en tête = `echeances/[id]:57`, `financements/[id]:62`) | **Q-A non tranché** ; convention DELETE toujours violée |
| `echeances/route.ts:36` (notifier) | `docs/coord-20261230-024941-lcln-report.md:155` (**P2**) | **Ouvert** (`push.ts:28` peut lever, aucun `try/catch`) |
| PATCH strip / previsionnel | `docs/coord-coord-20261229-233403-do0t-report.md:321` (`echeanceSchema` ignore `sens`…) ; `coord-audit-ff3b-validation.ts.md:46` (montants sans bornes = **P3-2**) ; `coord-audit-ff3b-ecriture-auditee.ts.md:26` (appelants sans `try/catch` = **P2**, cite `echeances/[id]`, `financements/[id]`) | **Ouverts** |
| **`PREFIXES_RBAC`** | `docs/coord-20261229-153000-q7z2-report.md:19` (**P2.3** : `/api/echeances`, `/api/financements` absents du filet) | **CORRIGÉ entre-temps** : `rbac-middleware.ts:27` et `:31` présents → **INFO constaté** (le seul constat antérieur résolu) |
| **Audit « e9ad sur `echeances/[id]` » cité par la consigne** | `docs/lock-audit-e9ad-echanges-id-route.md:4` → cible = **`src/app/api/echanges/[id]/route.ts`** (« échanges », **autre route**) ; glob `docs/*echeance*` → 2 fichiers seulement (lot 25 + lock hdz4) ; les 6 rapports e9ad du 30/12 portent sur `echanges`, `mouvements`, `lieux`, `export-fec`, `anonymisation`, `questions` | **Divergence de consigne signalée** : **aucun audit e9ad dédié à `echeances/[id]`** n'existe dans `docs/` — les couvertures réelles sont hdz4 (§2), lot 25, 9swh (financements), v0hf, lcln, do0t. e9ad n'a touché `echeances` qu'en note (`e9ad-audit-mouvements-id.md:152` : vérifier `echeance-form.tsx` pour `version`) |

---

## Synthèse des 4 questions du brief

| Question | Réponse | Références |
|---|---|---|
| **1. Auth/RBAC** | **10/10 handlers contrôlés** : `verifierDroit` en **1re instruction** sur les 6 handlers GET/POST/PATCH (`echeances/route.ts:11,19`, `echeances/[id]/route.ts:11,25`, `financements/route.ts:9,17`, `financements/[id]/route.ts:11,29`) ; les **2 DELETE** passent le contrôle **dans** `supprimerParId` (`api.ts:23-24` → `verifierDroit(…,"suppression")`) **sans `verifierDroit` en tête dans la route** (`echeances/[id]/route.ts:53-58`, `financements/[id]/route.ts:58-64`) → **P3 convention** (aucune faille : helper + filet central redondants). **`PREFIXES_RBAC` présent** pour les 2 familles (`rbac-middleware.ts:27`, `:31`) avec mapping méthode→droit identique aux droits appelés — **le P2.3 de q7z2 est corrigé**. **Écritures : comptage lignes → 404** (`ecriture-auditee.ts:83-85`, `:94-105` re-SELECT en cas de course) **et verrou optimiste `version` actif sur 2/2 PATCH** (`champVersion` `validation.ts:15-17` exigé → 409 `reponseConflitVersion` `:119-128`) — **mais l'UI n'envoie jamais `version` → 400 systématique (P1, cf. B2/D2)**. MATRICE : `echeances` L64-69 et `financements` L70-74 → écriture = admin/gestionnaire **seuls**, `pilotage` lecture seule, `artiste`/`editeur` deny-by-default. | — |
| **2. Finance** | **Montants côté serveur** : aucun calcul, la valeur saisie est stockée telle quelle (`.toString()` → `numeric`) ; **aucun montant n'est accepté sans passer zod**, mais **sans bornes** (P2 T3). **Transitions d'échéance (ouverte/payée/en retard) : INEXISTANTES** — la table `echeances` **n'a aucune colonne `statut`** (`schema-metier.ts:304-315`) : ni machine à états, ni transition à idempotiser (constat **INFO**, modèle métier à clarifier avec la métier) ; `financements.statut` = **texte libre** (`schema-metier.ts:322` default `"demande"`, zod `z.string().max(50)` sans enum, `financement-form.tsx:88` input libre) → **aucune transition contrôlée ni idempotente** (P3 C5). **PATCH = idempotent sous verrou de version** (écriture conditionnée à `eq(version,…)` `ecriture-auditee.ts:91-98`) ; **POST non idempotent** (insert UUID, aucune clé de rejeu) et **`notifier` post-commit sans `try/catch`** sur `echeances/route.ts:35-41` → **500 après création persistée = doublon au rejeu** (P2 A5). **Pas de montant rejeté côté client par le serveur** : le seul garde-fou est zod (borne absente). | — |
| **3. Validation** | **zod 4/4** entrées (POST/PATCH via `validerCorps` `validation.ts:739-751` → 400 `{error}` FR). **Dates `AAAA-MM-JJ`** : `dateEcheance` = `dateSchema` (`validation.ts:7-9`) — **format garanti mais pas le calendrier** (`2026-02-31` accepté, regex seule) ; aucun autre champ date. **`request.json()` canonné : 0/4** (`echeances/route.ts:22`, `echeances/[id]:30`, `financements/route.ts:20`, `financements/[id]:34`) → corps malformé = **500 non-JSON au lieu de 400**. **`id` UUID : 0/4** (4 usages `eq(…, id)` sans validation → `22P02` → **500**). **GET bornés : 2/2 unitaires** (`.limit(1)` `echeances/[id]:15`, `financements/[id]:19`) **mais 0/2 listes** (sans `limit` ni pagination ; `financements/route.ts:12` **sans `orderBy`** non plus). | — |
| **4. Exposure** | **Aucune PII nominative** (pas de contact/e-mail/utilisateur dans ces tables) ; **données financières oui** : montants, libellés, statuts exposés via API à `mc` (lecture `echeances`, MATRICE L67 — arbitrage Q-A v0hf ouvert) et `pilotage`, **et via les 4 pages RSC à TOUT rôle authentifié dont `artiste`/`editeur` deny-by-default (P1 T1)**. **Méthodes** : GET, POST, PATCH, DELETE (PUT/HEAD → 405 Next ; pas de route publique, ni dans `CHEMINS_PUBLICS`). **`console.*`/secret/`Host` : 0** ; requêtes Drizzle **100 % paramétrées**. **Tests : 0** sur les 10 handlers (P2 T2). **Rate-limit : 0** sur ces écritures (INFO : cohérent avec le repo, `limiteur.ts` réservé à auth/brevo/communaute). | — |

---

## Route A — `GET` / `POST /api/echeances` (`src/app/api/echeances/route.ts`, 44 lignes)

### Points solides

- `verifierDroit(request, "echeances", …)` en **première instruction** des 2 handlers (`:11` lecture, `:19` écriture) → 401/403 JSON (`autorisation.ts:294,298`), + double filet `rbac-middleware.ts:27` et session exigée (`proxy.ts:81-99`, `echeances` hors `CHEMINS_PUBLICS`).
- **Écriture audité et transactionnelle** (`creerAvecAudit`, `ecriture-auditee.ts:34-52`), zod **strip** → aucun `id`/`version`/`rangAlerte` injectable (pas de mass assignment), 201 avec la ligne créée.
- GET **trié** par `dateEcheance` desc (`:14`) → ordre déterministe (contrairement à la liste financements).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A1 | INFO | `route.ts:11,19` ; `autorisation.ts:64-69` ; `rbac-middleware.ts:27` ; `proxy.ts:81-99` | RBAC **conforme en 3 niveaux** : `mc`/`pilotage` lecture seule, `artiste`/`editeur` deny-by-default, écriture admin/gestionnaire ; **`/api/echeances` bien présent dans `PREFIXES_RBAC`** → le P2.3 de q7z2 est **corrigé** (contrairement au 29/12). | — |
| A2 | **P3** | `route.ts:14` (`db.select().from(echeances)` sans `limit`/`offset`) | **GET liste non borné** : toutes les lignes, **toutes les colonnes** (dont `montant`, `version`, `rangAlerte` — `schema-metier.ts:304-315`), seul le tri est garanti. Table financière à faible volume aujourd'hui, mais scan non borné + payload maximal. **Déjà lot 25 §3 (« Info ») et rec. P2 (pagination).** | `.limit(500)` + pagination/filtres `?de=&a=` (via `dateSchema`) ; projection minimale `{id,libelle,dateEcheance,montant,alerte,version}`. |
| A3 | **P3** | `route.ts:22` (`await request.json()` hors `try`) | **Corps JSON non protégé sur POST** : corps absent/malformé → `SyntaxError` → **500 Next non-JSON** au lieu du **400 `{error}`** exigé par AGENTS.md. **Déjà lot 25 §3.** | `const corps = await request.json().catch(() => null);` → 400 si `null` (patron `cles-api/route.ts:73-81`). |
| A4 | **P3** | `route.ts:14,28,36` (0 `try`/`catch` dans les 44 lignes) | **Erreurs DB/audit non capturées** (connexion, contrainte, échec `consignerAudit` fail-closed `ecriture-auditee.ts:18`) → **500 non-JSON**. **Déjà ff3b `ecriture-auditee` P2 + lot 25.** | `try/catch` → 500 `{error:"Erreur serveur"}` (helper partagé, cf. tâche transverse ~23 routes). |
| A5 | **P2** | `route.ts:35-41` (`await notifier(...)` **après** `creerAvecAudit` commité, sans `try/catch`) ; `push.ts:28` (`webpush.setVapidDetails` **peut lever** sur clé VAPID malformée), `push.ts:50` (SELECT DB) | **Notification post-commit non protégée** : si `notifier` lève (clé VAPID corrompue, panne DB pendant la lecture des abonnements), le client reçoit **500 alors que l'échéance est déjà persistée** → l'utilisateur re-soumet → **doublon** (POST non idempotent, A6). Violation du contrat documenté `push.ts:12-14` (« ne jamais faire échouer une action métier »). **Confirmé lcln P2 (lignes `billets:36, echeances:36`), encore ouvert.** | Envelopper dans `try { await notifier(...) } catch {}` (dégradation silencieuse conforme AGENTS) **ou** `notifier().catch(() => {})` + test de non-régression. |
| A6 | **P3** | `route.ts:28-33` (insert UUID, aucun `WHERE` de dédoublonnage, aucune clé de rejeu) | **POST non idempotent** : double clic / rejeu après A5 → **double échéance** (même libellé/montant/date), aucune contrainte `UNIQUE` métier. **Déjà lot 25 §3 (« Faible ») + rec. P2 n°5.** | Clé d'idempotence (`Idempotency-Key` header ou hash métier) ou contrainte `UNIQUE(libelle, date_echeance, montant)` + 409. |
| A7 | **P3** | `route.ts:22` → `validation.ts:168` (`dateEcheance: dateSchema`) ; `dateSchema` `validation.ts:7-9` (regex seule) | **Date calendaire non validée** : `2026-02-31` ou `2026-13-01` passent le regex → stockées en `date` PG → **500 `22008`** (ou valeur aberrante selon le mode SQL). **Déjà lot 25 §3 (« format-only »).** | Valider la cohérence calendrier (zod `.refine` sur `Date`/`parse` strict) dans `dateSchema` — **correctif central, touche les 11 champs `dateSchema` → GO requis**. |

**Route A : 0 P1 / 1 P2 / 5 P3 / 1 INFO.**

---

## Route B — `GET` / `PATCH` / `DELETE /api/echeances/[id]` (`src/app/api/echeances/[id]/route.ts`, 59 lignes)

### Points solides

- `verifierDroit(…,"lecture")` `:11` et `verifierDroit(…,"ecriture")` `:25` en tête, **avant** `params`/JSON/DB.
- **404 compté** : GET unitaire `:17-19` (avec `.limit(1)` `:15`), PATCH via `modifierAvecAudit` → `introuvable` `ecriture-auditee.ts:83-85` → 404 `:43-45`.
- **Verrou optimiste actif** : `champVersion` exigé (`:30`) → 409 + état actuel si version périmée (`ecriture-auditee.ts:87-89`), re-`SELECT` de contrôle en cas de course (`:100-105`) ; écriture conditionnée `eq(version,…)` (`:91-98`) → **PATCH idempotent sous verrou**.
- Écriture + audit **atomiques** (transaction `ecriture-auditee.ts:79-116`) ; DELETE audité, 404 si absent (`api.ts:29-30`), 204 (`:39`).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B1 | INFO | `route.ts:11,25` → `ecriture-auditee.ts:83-105` ; `route.ts:53-58` → `api.ts:23-24` | RBAC, 404, 409, audit transactionnel **conformes** ; tables **sans FK** (`schema-metier.ts:304-315`) → le 409 FK de `supprimerParId` est structurellement inatteignable ici (204/404 seulement, comportement correct). | — |
| B2 | **P1** *(antériorité hdz4 P1-1, **confirmé ouvert**)* | `route.ts:30` (`echeanceSchema.extend(champVersion)`) ; `validation.ts:15-17` (`version` **obligatoire**, non optionnel) ; `src/app/echeances/echeance-form.tsx:34-42` (corps = `libelle,dateEcheance,montant,alerte,sens,recurrence,actif` — **0 occurrence de `version`**, grep confirmé) | **Édition 100 % cassée** : tout `PATCH` depuis l'UI échoue en **400** (« version requis ») alors que l'utilisateur a pourtant le droit `echeances:ecriture`. **Aucune voie de mise à jour depuis l'interface** (seule la suppression reste possible). **Déjà hdz4 §2 P1-1 + e9ad `mouvements-id:152` (« vérifier echeance-form ») — jamais corrigé.** | Ajouter `version: echeance.version` au corps (`echeance-form.tsx`, référence `contacts/[id]/contact-form.tsx:99`) **ou** rendre `version` optionnel avec repli fail-closed ; **GO code métier (Q2 hdz4) requis**. |
| B3 | **P1** *(antériorité hdz4 P1-2, **confirmé ouvert**)* | `validation.ts:166-171` (`echeanceSchema` = `libelle/dateEcheance/montant/alerte` **uniquement**) vs `schema-metier.ts:310-312` (`sens`, `recurrence`, `actif` **existent en colonnes**) vs `echeance-form.tsx:39-41` (le formulaire **envoie** bien les 3 champs) ; `validerCorps` `validation.ts:743` (zod **strip** par défaut) | **Perte silencieuse de saisie** : `sens` / `recurrence` / `actif` sont **strippés par zod** → jamais persistés en POST ni PATCH → la case « Charge récurrente active » et le choix « Entrée (facture émise) » sont **sans effet**, le **prévisionnel de trésorerie ne projette ni entrées ni charges récurrentes** (signe inversé par défaut `sortie`, `schema-metier.ts:310`). **Confirmé hdz4 §2 P1-2 + do0t:321 + phase-3 TSC (colonnes depuis présentes) — jamais corrigé.** | Ajouter `sens: z.enum(["entree","sortie"])`, `recurrence: z.enum([...]).nullable().optional()`, `actif: z.boolean()` à `echeanceSchema` (+ persistance dans les 2 routes) ; **GO code métier (Q2 hdz4)**. |
| B4 | **P2** *(antériorité hdz4 P2, confirmé)* | `route.ts:39` (`montant: d.montant?.toString() ?? null`) et `:40` (`alerte: d.alerte ?? false`) | **PATCH non partiel → écrasement silencieux** : un payload qui omet `montant`/`alerte` **remet `montant = NULL` et `alerte = false`** (pertes de données financières sans erreur). `libelle`/`dateEcheance` sont obligatoires donc non concernés. **Confirmé hdz4 §2 P2 + lot 25 §4 + v0hf:389.** | Fusion réelle : n'inclure dans `.set()` que les clés **présentes** dans le corps (`Object.hasOwn`), ou exiger tous les champs. |
| B5 | **P3** | `route.ts:14,28` (`eq(echeances.id, id)` avec `params.id` brute) | **`id` non validé UUID** → erreur PG `22P02` hors `try` → **500 non-JSON** sur `GET/PATCH/DELETE /api/echeances/abc` (fail-closed, aucune donnée exposée). **Déjà hdz4 §2 P2 (gré P3 ici), lot 25, v0hf Q-B.** | Valider `id` en UUID en tête des 3 handlers ; **helper unique pour ~40 routes `[id]` (GO transverse v0hf Q-B)**. |
| B6 | **P3** | `route.ts:30` (`await request.json()` hors `try`) | **Corps JSON non protégé sur PATCH** → **500** au lieu de 400 (idem A3). **Déjà hdz4 §2 P2 (gré P3 ici), lot 25.** | Même fix que A3. |
| B7 | **P3** | `route.ts` (0 `try`/`catch`) ; `ecriture-auditee.ts:18,40-51` (helpers fail-closed) | **Erreurs DB/audit non capturées** → 500 non-JSON (idem A4). **Déjà ff3b `ecriture-auditee` P2 (cite `echeances/[id]`).** | Même fix que A4. |
| B8 | **P3** | `route.ts:53-58` vs AGENTS.md (« chaque route commence par `verifierDroit` en tête ») | **DELETE sans `verifierDroit` en tête** : contrôle délégué à `supprimerParId` (`api.ts:23`) — **aucune faille** (helper + filet central `rbac-middleware.ts:85-86` redondants, `pilotage`/`mc` → 403), mais violation de la convention d'écriture. **Confirmé v0hf:408.** | Ajouter le triplet `verifierDroit(…,"suppression")` avant l'appel (ou commentaire renvoyant à `api.ts:23`) + test `DELETE 403 pilotage`. |
| B9 | INFO | `ecriture-auditee.ts:119-128` (`reponseConflitVersion` renvoie `actuel` = ligne complète) ; `route.ts:46-48` | La **409 renvoie l'état complet** de l'échéance (libellé, montant, `version`) — divulgation **bornée à un appelant déjà autorisé** en `echeances:ecriture` (2 rôles). **Déjà lot 25 §4 (« Info »).** | Restreindre `actuel` aux champs de résolution (`version`, `dateEcheance`) si minimisation souhaitée. |

**Route B : 2 P1 / 1 P2 / 4 P3 / 2 INFO** *(le P1 B2 couvre aussi `financements/[id]`, compté une fois ici, cf. D2)*.

---

## Route C — `GET` / `POST /api/financements` (`src/app/api/financements/route.ts`, 35 lignes)

### Points solides

- `verifierDroit` en tête des 2 handlers (`:9` lecture, `:17` écriture) ; `financements` **hors `mc`** (MATRICE `autorisation.ts:70-74` : admin/gestionnaire + `pilotage` lecture) → **pas de `mc` sur cette table** (contrairement à `echeances`, cf. T4).
- `creerAvecAudit` transactionnel (`:26-32`), zod strip, 201, requêtes paramétrées, préfixe RBAC présent (`rbac-middleware.ts:31`).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| C1 | INFO | `route.ts:9,17` ; `autorisation.ts:70-74` ; `rbac-middleware.ts:31` | RBAC 3 niveaux conforme, `pilotage` lecture seule, `artiste`/`editeur`/`mc` deny-by-default, écriture admin/gestionnaire, filet central couvert. | — |
| C2 | **P3** | `route.ts:12` (`db.select().from(financements)` **sans `limit` ni `orderBy`**) | **GET liste non bornée ET non triée** : toutes les lignes/colonnes (`montantDemande`, `montantObtenu`, `statut`, `version`, `rangAlerte`), ordre **indéfini** entre deux appels (pagination future instable). Pire que le GET echeances (qui a au moins `orderBy`). **Déjà lot 25 §5 (« Info ») + rec. P2 n°6.** | `.orderBy(financements.organisme)` + `.limit(500)` ; projection minimale. |
| C3 | **P3** | `route.ts:20` (`await request.json()` hors `try`) | **Corps JSON non protégé sur POST** → **500** au lieu de 400 (idem A3). **Déjà lot 25 §5.** | Même fix que A3. |
| C4 | **P3** | `route.ts` (0 `try`/`catch`) | **Erreurs DB/audit non capturées** → 500 non-JSON (idem A4). **Déjà ff3b `ecriture-auditee`.** | Même fix que A4. |
| C5 | **P3** | `validation.ts:177` (`statut: z.string().trim().max(50).optional()`) ; `schema-metier.ts:322` (`text NOT NULL DEFAULT 'demande'`) ; `financement-form.tsx:88` (`<input value={statut}>` **libre**) | **Aucune machine à états sur un suivi financier** : `statut` est un **texte libre** — ni enum, ni transition contrôlée, ni idempotence de transition (« demande → obtenu → refusé » = simple saisie), typo ou valeur inconnue → **suivi de financement faussé silencieusement** (pas d'impact RBAC : écriture réservée à 2 rôles). **Déjà lot 25 §5 (« Faible »/statuts libres, rec. P3 n°3 « statuts enum »).** | `z.enum(["demande","accorde","refuse","retire",…])` (liste métier à définir) dans `financementSchema` + `enum` PG en migration **additive** ; input en `<select>`. |
| C6 | INFO | `route.ts:28-29` (`.toString()` sur la valeur zod) ; `validation.ts:175-176` | **Montants : pas de calcul serveur** (valeur saisie stockée telle quelle, cohérent avec une saisie manuelle), **aucun montant accepté hors zod**, conversion `→ numeric` propre — mais **sans bornes** → voir **T3** (P2 transverse, déjà hdz4/ff3b). | — |

**Route C : 0 P1 / 0 P2 / 4 P3 / 2 INFO.**

---

## Route D — `GET` / `PATCH` / `DELETE /api/financements/[id]` (`src/app/api/financements/[id]/route.ts`, 64 lignes)

### Points solides

- `verifierDroit` en tête GET `:11` / PATCH `:29` ; **404 compté** (GET `:21-23`, PATCH `ecriture-auditee.ts:85` → `:48-50`) ; **verrou optimiste** `champVersion` `:34` → 409 `:51-53` ; écriture + audit transactionnels ; DELETE audité via `supprimerParId` (`:63`).
- GET unitaire `.limit(1)` (`:19`) → requête bornée.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| D1 | INFO | `route.ts:11,29` → `ecriture-auditee.ts:83-105` ; `:58-64` → `api.ts:23-24` | RBAC, 404, 409, audit conformes ; table sans FK (`schema-metier.ts:317-326`) → 409 FK inatteignable. | — |
| D2 | **P1** *(antériorité hdz4 P1-1, compté une fois en B2, **confirmé ouvert ici aussi**)* | `route.ts:34` (`financementSchema.extend(champVersion)`) ; `src/app/financements/financement-form.tsx:40-46` (corps = `organisme,montants,statut,alerte` — **0 occurrence de `version`**, grep confirmé) | **Édition de financement 100 % cassée** : tout PATCH UI → **400**. **Confirmé hdz4 §2 + 9swh:759 (« toujours actif, jamais corrigé ») — ouvert.** | Idem B2 : envoyer `version` depuis le formulaire (**GO code métier Q2**). |
| D3 | **P2** *(antériorité hdz4 P2, confirmé)* | `route.ts:42-43` (`montantDemande/montantObtenu → null` si omis) ; `:44` (`statut ?? "demande"`) ; `:45` (`alerte ?? false`) | **PATCH non partiel → écrasement** : un payload partiel **remet les montants à NULL et le statut à `demande`** (retour en arrière du suivi financier, perte de `montantObtenu` obtenu), sans erreur. `organisme` obligatoire non concerné. **Confirmé hdz4 §2 P2 + 9swh:759 + lot 25 §6.** | Fusion réelle (clés présentes seulement) — **mêmes racines que B4 → correctif commun**. |
| D4 | **P3** | `route.ts:32,62` (`eq(financements.id, id)` avec `params.id` brute) | **`id` non validé UUID** → `22P02` → **500 non-JSON** (3 handlers : GET/PATCH/DELETE). **Déjà hdz4 §2 P2 (gré P3 ici), lot 25, v0hf Q-B.** | Idem B5 (helper unique transverse). |
| D5 | **P3** | `route.ts:34` (`await request.json()` hors `try`) | **Corps JSON non protégé sur PATCH** → **500** au lieu de 400. **Déjà hdz4 §2 P2 (gré P3 ici), lot 25.** | Idem A3. |
| D6 | **P3** | `route.ts` (0 `try`/`catch`) | **Erreurs DB/audit non capturées** → 500 non-JSON. **Déjà ff3b `ecriture-auditee` (cite `financements/[id]`).** | Idem A4. |
| D7 | **P3** | `route.ts:58-63` vs AGENTS.md | **DELETE sans `verifierDroit` en tête** (contrôle dans `supprimerParId` `api.ts:23`) — convention violée, **aucune faille**. **Confirmé v0hf:408.** | Idem B8. |
| D8 | INFO | `ecriture-auditee.ts:119-128` ; `route.ts:51-53` | 409 renvoyant l'état complet (dont montants) — divulgation bornée à un appelant déjà autorisé en `financements:ecriture`. **Déjà lot 25 §6 (« Info »).** | Idem B9. |

**Route D : 0 P1 (P1 compté en B2) / 1 P2 / 4 P3 / 2 INFO.**

---

## Constats transversaux (famille + UI de la même famille)

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| T1 | **P1** *(nouveau — jamais signalé)* | `src/app/echeances/page.tsx:8-12` (liste = `db.select()` **sans lecture de session**), `src/app/echeances/[id]/page.tsx:9-25` (fiche complète sérialisée dans le flight RSC), `src/app/financements/page.tsx:7-8`, `src/app/financements/[id]/page.tsx:9-25`, `src/app/echeances/nouveau/page.tsx:3-8` vs `autorisation.ts:64-74` (`artiste`/`editeur` **absents** des 2 tables → deny-by-default `:277-279`) et `proxy.ts:81-91` (ne vérifie que la **présence** d'une session, jamais le rôle, hors `/api/`) | **Bypass du déni de lecture sur des données financières** : tout utilisateur authentifié — **y compris `artiste` et `editeur`** (rôle équipe MIDAS) — ouvre `/echeances`, `/echeances/{uuid}`, `/financements`, `/financements/{uuid}` **par URL directe** et lit la **liste et les fiches complètes (montants demandés/obtenus, statuts, alertes)**. Seul garde-fou : la navigation masque les liens (`barre-navigation.tsx:19-20` filtré par `estAutorise`). `mc`/`pilotage` sont légitimes sur `echeances` mais **pas sur `financements`** (`mc` absent de la MATRICE) → ils y accèdent aussi par URL. **Même motif que T1 du rapport modèle (lieux, gradé P1) et `eaa3` V-P1-1 ; aucune mention de ces 4 pages dans les 84 locks ni dans les rapports `docs/*echeance*` (grep `app/echeances|app/financements` → 0).** | Garde serveur en tête des 4 pages : `const session = await obtenirSession(); if (!session \|\| !estAutorise(session.role, "<table>", "lecture")) redirect("/login");` + projection minimale `{id, libelle/organisme, dateEcheance, montant*, statut, version}` ; **arbitrage COORD1** (4 fichiers `page.tsx`, 1 agent par fichier — R1/R4). |
| T2 | **P2** | glob `src/**/route.test.ts` → **13 fichiers, 0 sur le périmètre** ; glob `src/**/*echeance*test*` → 0 ; `validation.test.ts` → 0 occurrence `echeance`/`financement` | **0 test sur les 10 handlers** : une régression retirant `verifierDroit` (`route.ts:11/19`, `[id]:11/25`, `financements/route:9/17`, `[id]:11/29`), le 404, le verrou `version` ou le strip zod passerait lint/typecheck/build sans échec. Pattern existant = `cles-api/[id]/route.test.ts`. **Gré modèle (statistiques T2) = P2.** | 1 `route.test.ts` par route : 401/403 par rôle (dont `pilotage` 403 en écriture), 400 (corps invalide / `version` manquant), 404, 409 version, 201/204 ; cas `sens`/`recurrence`/`actif` persistés (régression B3) et cas `mc` 403 sur `financements`. |
| T3 | **P2** *(antériorité hdz4 P2-4 / ff3b P3-2, confirmé)* | `validation.ts:169` (`echeanceSchema.montant` : `z.number().nullable().optional()` **sans `.min`/`.max`/`.finite`**), `:175-176` (`montantDemande`/`montantObtenu` idem) ; appelants `echeances/route.ts:31`, `financements/route.ts:28-29`, `[id]:39`/`:42-43` | **Montants financiers non bornés** : `-1e308`, `1e308`, `0` acceptés et convertis en `numeric` → **données aberrantes dans le prévisionnel de trésorerie** (négatif = solde inversé) ; zod v4 rejette NaN/Infinity (pas d'ouverture là) mais aucun plafond. **Confirmé hdz4 §2 P2 (« négatif / Infinity »), ff3b `validation.ts` P3-2, lot 25.** | `.min(0).max(1e9)` (ou `.multipleOf(0.01)`) sur les 3 montants — **correctif central dans `validation.ts` → GO + revue des routes voisines** (`budget`, `mouvements`, `paiements` partagent le motif). |
| T4 | **P2** *(antériorité v0hf Q-A, non tranché)* | `autorisation.ts:64-69` (`echeances` → `mc: ["lecture"]` `:67`) vs `:9-11` (« MC est exclu des tables qui touchent aux données personnelles ou financières ») et `:96-98` (commentaire `parametresFinanciers` : « Même périmètre que budget/échéances : données financières, **pas MC** ») | **Ambiguïté de politique ouverte** : `mc` lit la **liste et le détail des échéances financières** (`GET /api/echeances`, `GET /api/echeances/[id]`) via une route qui, elle, applique correctement `verifierDroit` — soit les sur-grants `budget`/`echeances` sont fautifs, soit le commentaire l'est. **Déjà v0hf:374-376 + Q-A:451 (arbitrage GO requis, jamais tranché).** | Arbitrer COORD1 : (a) retirer `mc:lecture` de `echeances` (+ `budget`) **ou** (b) corriger les commentaires `:9-11`/`:96-98`. **Sans GO : aucun des deux n'est modifié.** |
| T5 | INFO | Étape 0 (84 locks, 3 actifs, greps) ; table d'antériorité | **Aucun lock actif ne couvre le périmètre** (0 exclusion, 0 STOP) ; **6 rapports antérieurs** couvrent la famille (hdz4, lot 25, 9swh, v0hf, lcln, do0t) — **tous leurs P1/P2 encore ouverts** sauf le P2.3 `PREFIXES_RBAC` de q7z2 (**corrigé**) ; **1 collision de nom signalée** : la consigne cite un « audit e9ad sur `echeances/[id]` » alors que le lock e9ad porte sur **`echanges/[id]`** (autre route). | Séquencer tout correctif avec les locks actifs (R1/R4) : B2/B3/T3 = `validation.ts` + 2 formulaires (partagés avec d'autres audits), T1 = 4 `page.tsx`. |
| T6 | INFO | Étape 0 + greps `console`, `Host`, `redirect` sur le périmètre | **Contrats sains** : méthodes GET/POST/PATCH/DELETE seulement (405 Next pour PUT/HEAD), **aucun endpoint public** (`echeances`/`financements` hors `CHEMINS_PUBLICS`), **aucun secret / `console.*` / redirection `Host`** renvoyé, requêtes Drizzle **100 % paramétrées**, 400 `{error}` FR sur toutes les validations zod, audit transactionnel sur **6/6 écritures** (2 `creerAvecAudit`, 2 `modifierAvecAudit`, 2 `supprimerParId`). | — |

---

## Divergences de sévérité avec les audits antérieurs (pour arbitrage COORD1)

| Constat | Ici | Avant | Écart / justification |
|---|---|---|---|
| `request.json()` non protégé (A3, B6, C3, D5) | **P3** | hdz4 = **P2** ; lot 25 = « Moyen/Faible » ; e9ad = P2 | Conformité au **modèle assigné** (`statistiques` A3/B3 = P3 : convention d'erreur, route authentifiée) |
| `id` non UUID (B5, D4) | **P3** | hdz4 = **P2** ; lot 25 = « Moyen » ; v0hf Q-B = P2 | Idem — fail-closed, 500 sans donnée exposée ; modèle = P3 |
| 409 renvoyant la ligne complète (B9, D8) | **INFO** | lot 25 = « Info » ; modèle B5 = P3 | Aligné lot 25 : divulgation bornée à un appelant déjà autorisé |
| 0 test de route (T2) | **P2** | lot 25 : absent ; modèle T2 = **P2** | Gré du modèle assigné |
| Montants non bornés (T3) | **P2** | ff3b `validation.ts` = P3-2 ; hdz4 = P2 ; lot 25 = « Moyen » | Aligné **hdz4** (P2) : le modèle ne graduait pas ce point ; arbitrage possible |
| `statut` financement libre (C5) | **P3** | lot 25 = « Faible » (rec. « statuts enum » = rec. P1 du lot) | Gré bas aligné lot 25 : écriture réservée à 2 rôles, aucun contournement RBAC |

---

## Bilan global (chiffres exacts)

- **Périmètre retenu** : **4 fichiers `route.ts`**, **202 lignes** (44 + 59 + 35 + 64), **10 handlers** (GET, POST, GET, PATCH, DELETE × 2) ; **0 fichier exclu pour lock, STOP non déclenché** ; périmètre primaire **présent** (aucun repli nécessaire).
- **Locks** : **84 fichiers `docs/lock-*.md`** scannés (81 → 84 pendant l'audit, volatils), **3 actifs / 81 libérés** (`3ouu-evenements-route`, `t025`, `t035` — hors périmètre) ; **grep périmètre → 1 lock seulement, `hdz4-echeances-financements-id` = LIBÉRÉ** (vérifié L7-L8, constats consolidés dans `coord-coord-20261230-153132-hdz4-report.md`) → **le lock signalé n'est PAS actif → aucune route exclue**.
- **`docs/coord-audit-echeances-20261230.md`** : **absent** au lancement (`Test-Path` → False) → création autorisée, **seul fichier créé**.
- **Antériorité** : **6 sources** (hdz4 §2 : 2 P1/4 P2/5 P3 ; lot 25 §3-§6 ; 9swh sur `financements/[id]` ; v0hf Q-A + convention DELETE ; lcln P2 notifier ; do0t strip) — **tous leurs P1/P2 encore ouverts** sauf le P2.3 `PREFIXES_RBAC` de q7z2 (**corrigé**, `rbac-middleware.ts:27,31`) ; **1 divergence de consigne** : l'« audit e9ad sur `echeances/[id]` » cité n'existe pas (e9ad a audité **`echanges/[id]`**, autre route).
- **Constats du présent audit : 35 au total → 3 P1 · 6 P2 · 17 P3 · 9 INFO.**
  - **P1 (3)** : **B2/D2** (antériorité hdz4 P1-1, confirmé ouvert) — édition UI **100 % cassée** : `champVersion` exigé mais `version` jamais envoyé par `echeance-form.tsx:34-42` ni `financement-form.tsx:40-46` → 400 systématique sur les 2 formulaires ; **B3** (antériorité hdz4 P1-2, confirmé ouvert) — `echeanceSchema` ignore `sens`/`recurrence`/`actif` (strip zod) alors que le formulaire les envoie et que les colonnes existent → saisie perdue, prévisionnel trésorerie faussé ; **T1 (nouveau)** — les **4 pages RSC** `/echeances*` et `/financements*` sans aucune garde de rôle : `artiste`/`editeur` (deny-by-default) + `mc` (sur `financements`) lisent montants et statuts financiers par URL directe.
  - **P2 (6)** : A5 (`notifier` post-commit sans `try/catch` → 500 + création persistée = doublon au rejeu, lcln), B4 + D3 (PATCH non partiel remontant `montant → null`, `statut → "demande"`, `alerte → false`, hdz4), T2 (0 test sur les 10 handlers), T3 (montants non bornés sur les 3 champs, hdz4/ff3b), T4 (`mc:lecture` sur `echeances` vs commentaire « données financières, pas MC », v0hf Q-A non tranché).
  - **P3 (17)** : `request.json()` non protégé ×4 (A3, B6, C3, D5) ; `id` non validé UUID ×2 (B5, D4) ; erreurs DB/audit non capturées ×4 (A4, B7, C4, D6) ; GET listes non bornés ×2 (A2, C2) ; DELETE sans `verifierDroit` en tête ×2 (B8, D7) ; POST non idempotent (A6) ; date calendaire non validée (A7) ; `statut` texte libre sans enum (C5).
  - **INFO (9)** : A1, B1, B9, C1, C6, D1, D8, T5, T6.
  - **Contrôle** : Route A 0/1/5/1 (=7) + Route B 2/1/4/2 (=9) + Route C 0/0/4/2 (=6) + Route D 0/1/4/2 (=7) + transversaux 1/3/0/2 (=6) = **3 P1 / 6 P2 / 17 P3 / 9 INFO = 35 constats**.
- **Réponse au brief** : **Auth/RBAC 10/10 handlers contrôlés**, préfixes RBAC présents (q7z2 corrigé), **404 par comptage + verrou `version` actif sur 2/2 PATCH** (mais **inutilisable depuis l'UI** = P1) ; **Finance** : montants stockés côté serveur sans calcul, **aucune transition d'échéance modélisée** (pas de colonne `statut`) et **statut financement en texte libre** (aucune idempotence de transition possible), **POST non idempotent + notification post-commit non protégée** ; **Validation** : zod **4/4**, dates `AAAA-MM-JJ` (regex seule), **`request.json()` canonné 0/4**, **`id` UUID 0/4**, **GET bornés 2/2 unitaires / 0/2 listes** ; **Exposure** : 0 PII nominative mais **données financières exposées à `mc` (API) et à tout rôle (UI = P1 T1)**, méthodes GET/POST/PATCH/DELETE, **0 test**.
- **GO requis avant tout code** : B2/B3/D2/D3/T3 (formulaires + `validation.ts`, **Q2 hdz4 toujours sans réponse**), T1 (4 `page.tsx`, arbitrage R1/R4), T4 (politique `mc`, Q-A v0hf).
- **Aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question utilisateur.**
