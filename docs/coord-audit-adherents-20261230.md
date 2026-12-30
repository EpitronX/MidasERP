# Audit P1 LECTURE SEULE — Route API `adherents` collection (2026-12-30)

- **Agent** : subagent reconnaissance (COORD1) — 0 fichier code modifié, 0 commande npm, 0 commit. **Seul fichier créé : ce rapport.**
- **Branche** : `phase-2-conception-design`.
- **Modèle** : `docs/coord-audit-materiel-20261230.md` (grille Auth/RBAC · Validation/robustesse · Exposure).
- **Périmètre retenu** : `src/app/api/adherents/route.ts` (33 lignes, GET L8-14 + POST L16-33), lu intégralement. **`adherents/[id]` NON redoublé** (audit `coord-audit-consentements-20261230.md` §C, P1-5/P2-8..10/P3-4..5) ; aucune autre route dans l'arbre.
- **Contexte lecture seule** : `src/lib/autorisation.ts` (MATRICE), `src/lib/rbac-middleware.ts`, `src/lib/validation.ts`, `src/lib/ecriture-auditee.ts`, `src/lib/rls.ts`, `src/lib/api.ts`, `src/db/schema-metier.ts`, `src/proxy.ts`, `drizzle/`, UI `src/app/adherents/**`, `src/app/api/contacts/route.ts` (contre-preuve RLS), rapports antérieurs (c411, 3ouu audit 28, consentements).
- **Chiffres globaux** : **1 fichier / 2 handlers audités — 1 P1 / 5 P2 / 5 P3 / 9 INFO**.

---

## (a) Étape 0 — Arbre exact + locks

### Arbre exact du périmètre

```
src/app/api/adherents/route.ts        33 l.  (GET, POST)   ← RETENUE (lock c411 puis 3ouu purgés/libérés)
src/app/api/adherents/[id]/route.ts   58 l.  (GET, PATCH, DELETE)  ← EXCLUE (audit consentements §C)
```

**2 fichiers / 91 lignes / 5 handlers** au total ; **retenus : 1 fichier / 2 handlers** ; exclus : 1 fichier / 3 handlers (déjà couvert). Aucune autre route `adherents/**` n'existe (glob `src/app/api/adherents/**` → 2 résultats) → aucune « autre route non couverte » à ajouter.

### Re-scan final `docs/lock-*.md`

- Scan initial (glob) : **16 fichiers** ; re-scan final (shell `Get-ChildItem`) : **19 fichiers** (créations pendant la session : `lock-audit-23vr-init-diffusion`, `lock-t007-correction-auth`, `lock-t042-diffusion`, `lock-t047-compose-413`).
- **Locks `statut : locké` au re-scan** (10) : `c411-schema-webhooks`, `c411-barre-navigation`, `c411-seed-demo`, `hdz4-dons`, `t048b-brevo-secret`, `t048c-panier-commander-r3x9`, `t048f-universign-webhook`, `t048f-webhooks-universign-route`, `t048g-openreplay`, `3ouu-materiel-route` — **aucun ne vise `adherents/**`** (statuts des 4 nouveaux locks non portés sur notre périmètre : grep `adherents` → 0 occurrence dedans).
- Occurrences `adherents` dans **tous** les locks : **5, dans 3 fichiers** :
  - `lock-audit-3ouu-adherents-route.md:1,5,13` → périmètre `src/app/api/adherents/route.ts` mais **`statut : libéré — 2026-12-30T18:53:30+01:00 — audit P1 livré (0 P1 / 4 P2 / 5 P3, « Audit 28 »)** (`:6`) ;
  - `lock-audit-3ouu-cotisations-route.md:27` et `lock-audit-3ouu-materiel-route.md:19` : **notes historiques** (« grep → 0 occurrence », « adherents … libérés ») — aucune prise de périmètre.
- **Conclusion Étape 0 : 0 lock ACTIF ne couvre `src/app/api/adherents/**` → pas de STOP.**
- **`docs/coord-audit-adherents-20261230.md` absent** (`Test-Path = False`, glob `docs/coord-audit-*.md` = 56 fichiers sans le nôtre) → **pas de STOP**. C'est le seul fichier créé ici.
- *Point d'attention (non bloquant)* : le lock `3ouu-adherents-route` porte la trace d'un **audit déjà livré sur ce même fichier** (audit 28, `coord-20261230-004111-3ouu-report.md:1753-1817`) → dédup explicitée en section (d) ci-dessous ; COORD1 avait signalé cette purge, l'audit est conduit ici à nouveau avec recalage sur les antériorités.

### Antériorité (ne pas redoubler)

- **`coord-20261230-004111-3ouu-report.md:1753-1817` (audit 28)** : `adherents/route.ts` = **0 P1 / 4 P2 / 5 P3** (P2-1 unicité/idempotence, P2-2 request.json, P2-3 GET non borné, P2-4 contactId hors périmètre ; P3-1 FK, P3-2 exceptions DB, P3-3 lectures non journalisées, P3-4 0 test, P3-5 select complet) — **recoupements totaux avec mes P2-1..P2-5 / P3-2..P3-5** ; je m'aligne ou note mes divergences.
- **c411** (`coord-20261230-160431-c411-report.md:271-279`, Audit B, AD1-AD10) : **0 P1 / 3 P2 / 3 P3 / 4 Info** sur ce fichier (AD5 GET non borné P2, AD6 RLS lecture P2, AD7 FK/RLS P2, AD8 unicité P3, AD9 request.json P3, AD10 audit lecture P3).
- **`coord-audit-consentements-20261230.md`** : couvre `adherents/[id]` (P1-5 IDOR, P2-8 écrasement, P2-9 JSON, P2-10 FK, P3-4 uuid, P3-5 `dateAdhesion`) — **non redoublé** ; son P1-1 (A1, GET `consentements` sans scoping) est la **base de calibration de mon P1-1**.
- **`coord-coord-20261230-135708-9swh-report.md:175-205`** : `adherents/[id]` (P1 IDOR Q12) — hors périmètre ici.
- **`coord--report.md:714-716` (§44)** : « risque FAIBLE », FK contactId → 500.

---

## (b) Constats — `src/app/api/adherents/route.ts` (GET L8-14, POST L16-33)

### 1. Auth / RBAC

- **`verifierDroit` en tête, refus retourné tel quel** : GET `route.ts:9-10` (`"adherents","lecture"`), POST `route.ts:17-18` (`"adherents","ecriture"`) — **première instruction**, avant toute lecture DB ou parsing de corps. **2/2 handlers couverts.** ✅
- **MATRICE deny-by-default** : `autorisation.ts:75-79` = `administrateur [lecture,ecriture,suppression]`, `gestionnaire [lecture,ecriture]`, `pilotage [lecture]` — **aucune entrée `mc`, `artiste`, `editeur`** → 403, 401 sans session (`autorisation.ts:277-279,286-302`). ✅ `mc`/`artiste`/`editeur` ne peuvent ni lire ni écrire les adhérents (données perso). ⚠️ `pilotage` = lecture seule conforme AGENTS, mais divergence `consentements` refusé → **Q-C5 déjà ouverte** (INFO-2).
- **Filet central `PREFIXES_RBAC`** : `/api/adherents` présent (`rbac-middleware.ts:18`) ; `droitPourMethode` GET→lecture, POST→ecriture (`:77-90`) — **cohérent** avec les droits appelés (motif « middleware plus permissif » non avéré) ; double couche active via `proxy.ts` (session HMAC exigée : `adherents` absent de `CHEMINS_PUBLICS`, `proxy.ts:8`). ✅
- **Scopage / filtre portefeuille : ABSENT — c'est le P1-1.** La route liste et crée **sans aucun `clauseResponsable`/`conditionAcces`** (grep `clauseResponsable|obtenirSession` dans `src/app/api/adherents/**` → **0**) alors que : (i) `gestionnaire` est un rôle **filtré** (`rls.ts:18` `ROLES_FILTRES`), (ii) `contacts` **est filtré** pour lui (`contacts/route.ts:26` `clauseResponsable(...)` + `.limit(500)`), (iii) `adherents` n'a **aucune colonne périmètre** (`schema-metier.ts:328-335` : `id, contactId, dateAdhesion, alerte, rangAlerte, version`) → scoping possible uniquement par **jointure `contacts.responsable_id`**. Écriture également non scopée : n'importe quel `contactId` uuid est inséré tel quel (`route.ts:27`).
- **IDOR** : **sans objet sur cette route** (pas de segment `[id]`, aucune ligne ciblée) ; single-tenant : **aucun filtre `client_id`** ajouté — conforme AGENTS (isolation par conteneur, jamais de filtre applicatif).

### 2. Validation / robustesse

- **Zod + `request.json()`** : POST `route.ts:20` `validerCorps(adherentSchema, await request.json())` → 400 JSON `{ error }` (`validation.ts:739-751`). `adherentSchema` (`validation.ts:181-185`) : `contactId` **uuid** nullable/optional, `dateAdhesion` **requis** `dateSchema` (`AAAA-MM-JJ`, `validation.ts:7-9`), `alerte` booléen optionnel. ⚠️ **`request.json()` nu sans try/catch** → corps vide/non-JSON = `SyntaxError` → **500 non-JSON** au lieu du 400 (contraire : `contacts/route.ts:37-41` renvoie 400 « Corps JSON invalide ») → **P2-2**.
- **`id` UUID** : **N/A** — la collection ne reçoit aucun `id` (PK `uuid defaultRandom` serveur, `schema-metier.ts:329`) → aucun `eq(…, id)` → pas de chemin `22P02` ici. (Le seul uuid en entrée, `contactId`, est validé par zod → 400 propre.) ✅
- **GET borné** : ❌ `route.ts:12` `db.select().from(adherents)` — **ni `.limit()`, ni `orderBy`, ni pagination** (le homologue `contacts/route.ts:28` impose `.limit(500)` + tri) → **P2-3**.
- **Idempotence (double POST)** : ❌ aucun contrôle d'existence, aucune contrainte `unique`, aucun hash d'idempotence, aucun `Idempotency-Key` ; grep `adherents` dans `drizzle/` → **0 `UNIQUE` / 0 index unique** (`0000_neat_darkstar.sql:69-75` création, `:232` FK, `0031:17` `version`) alors que l'intention d'unicité est prouvée en code (`seed-demo.ts:155-168` select par `contactId` **avant** insert) et que l'UI n'exclut ni les déjà-adhérents ni le double-clic (`adherent-form.tsx:27-51`, sans état `enCours`) → **P2-1**.
- **Audit transactionnel** : ✅ `creerAvecAudit` (`route.ts:26`, `ecriture-auditee.ts:34-52` : insert + `consignerAudit` dans la **même transaction**) — seule écriture du fichier. Échec DB/audit non intercepté → 500 non-JSON (INFO-9, dette ff3b non recomptée).
- **Dates** : `dateSchema` = **regex seule**, pas de contrôle calendaire (`validation.ts:7-9`) → `"2026-99-99"` passe zod, colonne `date` PG (`schema-metier.ts:331`) rejette → **500** → **P3-1** (déjà `consentements` C6 sur le même champ).

### 3. Exposure

- **PII** : **0 PII directe dans la réponse** de la collection — le GET renvoie `id, contactId, dateAdhesion, alerte, rangAlerte, version` (**aucun nom/email/adresse**, pas de jointure `contacts`). Le **rattachement `contactId`** est tout de même une donnée personnelle re-identifiable via l'annuaire → exposé **sans filtre portefeuille** (→ P1-1) et **sans journalisation de lecture** (→ P3-3). Côté UI, `/adherents/page.tsx:14,17` joint `contacts.nom` **sans garde de rôle** (hors périmètre API, cf. INFO-6, antériorité eaa3 L-ADH-P1-1).
- **Méthodes HTTP** : GET/POST exportés uniquement → 405 Next sur tout autre verbe (aucun PUT/DELETE sur la collection). ✅ Écriture **publique : 0** (session cookie uniquement) ; scopes API publique : **0** occurrence `adherents` dans `src/lib/api-publique-scopes.ts`.
- **FK → 409** : **1 FK entrante** : `adherents.contactId → contacts.id` (`schema-metier.ts:330`, `0000:232`). Elle est **NON mappée** : `creerAvecAudit` n'a aucun `catch` (`ecriture-auditee.ts:40-52`, seul `supprimerAvecAudit:151-152` appelle `estViolationContrainteFk`) → uuid contact inexistant = `23503` → **500 non-JSON** au lieu d'un 400/409 → **P2-5**. (FK **sortante** `cotisations.adherent_id` : concerne le DELETE de `[id]`, garanti 409 — hors périmètre, INFO-8.)
- **Tests** : **0** (grep `adherents` dans `src/**/*.test.ts` → **0 occurrence** ; glob `src/app/api/adherents/**/*.test.ts` → 0) → **P3-4**.
- **Injection / requêtes** : Drizzle entièrement paramétré (`.values()`, `eq()`), aucune concaténation SQL, aucune query string lue, réponses JSON pures, aucun secret/env/intégration touché. ✅

---

## Constats P1 / P2 / P3 / INFO — **1 P1 / 5 P2 / 5 P3 / 9 INFO**

### P1 (1)

| # | Réf. | Constat (fichier:ligne) | Recommandation |
|---|---|---|---|
| **P1-1** | A1 | **GET liste sans scoping portefeuille = contournement du RLS sur les adhérents** : `route.ts:12` `db.select().from(adherents)` renvoie **tous** les adhérents (`contactId` + `dateAdhesion` + `alerte`) alors que `gestionnaire` est un rôle **filtré** (`rls.ts:18`) et que `contacts` **est filtré pour lui** (`contacts/route.ts:26` `clauseResponsable`) → il lit le portefeuille de membres de toute l'organisation, y compris des contacts qu'il ne voit pas dans l'annuaire, et ré-identifie via l'UI join (`adherents/page.tsx:14,17`). Table sans colonne périmètre (`schema-metier.ts:328-335`) → scoping uniquement par jointure `contacts.responsable_id`. **Même classe que `consentements` P1-1/A1** (audit modèle du jour, `coord-audit-consentements-20261230.md:46`). *Divergence notée : c411 AD6 = **P2**, 3ouu audit 28 = antériorité AD6 P2 non reprise en P1 ; calibration « P1 » retenue par cohérence avec l'audit consentements du même périmètre.* | Arbitrage **Q-C1 déjà ouverte** (consentements) : (a) acter « portefeuille partagé » → requalification P1→INFO, **aucune écriture**, ou (b) jointure `contacts.responsable_id` dans le `where` (404/403 hors périmètre) — même correctif que `consentements` + `adherents/[id]` si (b) retenu. |

### P2 (5)

| # | Réf. | Constat (fichier:ligne) | Recommandation |
|---|---|---|---|
| **P2-1** | A2 | **POST non idempotent + aucune unicité `contact_id`** : `route.ts:26-30` insert via `creerAvecAudit` sans select-then-insert, sans clé de rejeu, sans capture `23505` ; `schema-metier.ts:328-335` = PK seule ; grep `drizzle/` → **0 UNIQUE/index unique** ; l'intention d'unicité est prouvée (`seed-demo.ts:155-168` select avant insert) et l'UI n'a aucune garde double-clic (`adherent-form.tsx:27-51`) → double-clic/onglet/retry = **adhérents en doublon** (stats faussées, cotisation rattachée à la mauvaise ligne → relance d'impayé à tort, export contact à 2 adhésions). *3ouu P2-1 (arbitrage P1 possible ouvert) / c411 AD8 P3 / §44 « risque FAIBLE ».* | Migration **additive** `CREATE UNIQUE INDEX … ON adherents (contact_id)` (NULL PG distincts → adhérents anonymes toujours possibles) + `estViolationUnicite` → **409**, et/ou garde d'existence serveur ; désactiver le bouton pendant l'envoi. **Arbitrage COORD1** : remontée en P1 au motif « référentiel métier sans unicité » (calibration audit 27 cotisations). |
| **P2-2** | A3 | **`await request.json()` non gardé → 500 au lieu de 400** : `route.ts:20`, aucun try/catch → corps vide/malformé = `SyntaxError` hors handler = **500 Next non-JSON** (violation convention `{ error }`). Référence du bon motif sur le même fichier : `contacts/route.ts:37-41`. *consentements A3 = P2, 3ouu P2-2, c411 AD9 = P3 (divergence notée, P2 retenu par cohérence famille).* | try/catch → `400 { error: "Corps JSON invalide" }` (motif global `lireCorps()` sous GO, cf. Q-C7 consentements). |
| **P2-3** | A4 | **GET liste non borné + aucun appelant UI identifié** : `route.ts:12` sans `.limit()`/tri/pagination (le homologue `contacts:28` plafonne à 500) ; grep `"/api/adherents"` dans `src/` → uniquement `rbac-middleware.ts:18` et le **POST** du formulaire (`adherent-form.tsx:31`) : **aucun appelant du GET** (les pages RSC lisent la DB) → surface API exposée sans usage. *c411 AD5 P2 concordant (Q24 « convention bornage GET »), 3ouu P2-3.* | `.limit(500)` + `orderBy` déterministe + projection, **ou** retirer le GET de la route (0 appelant) ; trancher la convention transverse. |
| **P2-4** | A5 | **`contactId` inséré sans pré-vérification d'existence ni de périmètre (écriture hors RLS)** : `route.ts:27` accepte tout uuid `contactId` valide et l'insère tel quel alors que `contacts` est scopé pour `gestionnaire` (`rls.ts:31-37`) → un gestionnaire **rattache un nouvel adhérent à un contact hors de son portefeuille**, écriture non détectée (l'audit `audit_log` trace l'insert, pas le hors-périmètre). *3ouu P2-4 / c411 AD7 P2 (Q26).* | Pré-vérification `contacts` avec `clauseResponsable(session, contacts.responsableId)` → 404/403 hors périmètre, **ou** acter « adhésions non scopées » (recaler avec Q-C1). |
| **P2-5** | A6 | **FK `contactId` non mappée → 500 au lieu de 400/409** : `route.ts:26-30` + `ecriture-auditee.ts:40-52` — `creerAvecAudit` **n'a aucun `catch`** (seul `supprimerAvecAudit:151-152` rattrape `estViolationContrainteFk`) → uuid valide mais contact supprimé entre rendu et envoi (cas réel : liste des contacts figée au rendu `nouveau/page.tsx`) = `23503 adherents_contact_id_contacts_id_fk` → **500 non-JSON**. *consentements A4 = P2, 3ouu P3-1 (divergence notée, P2 retenu aligné sur l'audit modèle) ; §44 coord--report :716.* | Pré-vérification d'existence du contact, **ou** rattrapage `estViolationContrainteFk` dans `creerAvecAudit` → **409 `{ error }`** (chantier transverse à traiter avec `consentements`/`echanges`). |

### P3 (5)

| # | Réf. | Constat |
|---|---|---|
| **P3-1** | A7 | **`dateAdhesion` regex-only** : `validation.ts:7-9` + `:183` accepte `"2026-99-99"` → colonne `date` PG (`schema-metier.ts:331`) rejette (`22007`) → **500** ; aucun contrôle de cohérence (date future/absurde). *consentements C6 P3 — même champ, même constat (non redoublé côté `[id]`, mais le POST de la collection est un 2e chemin d'écriture).* Fix central `dateSchema` (Q r9en 220 / ff3b P2-1), pas par route. |
| **P3-2** | A8 | **Exceptions DB non mappées → 500 Next hors format `{ error }`** (GET `:12`, POST `:26-30`) : ni `select` ni `insert` encadrés (panne de base…) → corps non-JSON. Dette structurelle ff3b (`coord-audit-ff3b-ecriture-auditee.ts.md:26`), motif récurrent audits 16-28. |
| **P3-3** | A9 | **Lecture de liste non journalisée (RGPD « qui a accès »)** : `route.ts:12-13` sort tous les rattachements de membres sans passer par `consignerAudit` — seules les écritures sont tracées. Structurel, identique partout. *c411 AD10 P3.* |
| **P3-4** | A10 | **0 test** : grep `adherents` dans `src/**/*.test.ts` → **0 occurrence** ; aucun `route.test.ts`. Manquent : 401/403 par rôle (`pilotage` lecture seule ; `mc`/`artiste`/`editeur` 403), 400 corps malformé, 409 doublon `contactId`, 400/409 FK. Modèle : `questionnaires/[id]/route.test.ts` + logique extraite dans `src/lib/` (pattern AGENTS). |
| **P3-5** | A11 | **`select()` complet sans projection** : `route.ts:12` expose `rangAlerte`, `version` (métadonnées internes, non sensibles) sur la collection ; projection ciblée recommandée si `rang_alerte` doit rester interne. *c411 MT4 / 3ouu P3-5.* |

### INFO (9)

| # | Réf. | Constat |
|---|---|---|
| **I-1** | B1 | **Double filet RBAC conforme** : `verifierDroit` en 1ʳᵉ ligne des 2 handlers (`route.ts:9,17`) + `PREFIXES_RBAC:18` + `droitPourMethode:77-90` cohérent (GET→lecture, POST→ecriture) + `proxy.ts` session HMAC (`adherents` hors `CHEMINS_PUBLICS`) → 401/403 sans oracle pré-auth. |
| **I-2** | B2 | **MATRICE `adherents`** (`autorisation.ts:75-79`) : admin L/E/S, gestionnaire L/E (**pas** de suppression), `pilotage` lecture seule conforme AGENTS ; `mc`/`artiste`/`editeur` deny-by-default. `pilotage` lit `adherents` mais refuse `consentements` → **Q-C5 déjà ouverte** (cohérence à trancher). |
| **I-3** | B3 | **Pas d'IDOR sur la collection** (aucun identifiant en entrée, aucun `eq(…, id)` → aucun chemin `22P02`) ; single-tenant **sans `client_id`** = conforme AGENTS (jamais de filtre applicatif). |
| **I-4** | B4 | **Écriture auditée et transactionnelle** : POST unique du fichier via `creerAvecAudit` (`route.ts:26`) → insert + `audit_log` atomiques (`ecriture-auditee.ts:40-51`, `audit.ts:17-24`) ; zod strip + 3 champs repris explicitement (`route.ts:27-30`) → **pas de mass assignment** (`id`/`version`/`rangAlerte` ininjectables). |
| **I-5** | B5 | **Méthodes & public** : seuls GET/POST exportés → 405 natif Next sur tout autre verbe ; **0 écriture publique**, **0 scope API publique** `adherents` ; requêtes Drizzle paramétrées, aucune query string lue, aucun secret/env touché. |
| **I-6** | B6 | **PII** : 0 PII directe dans les réponses API (uuid `contactId` seul, pas de jointure `contacts`) — le risque est le **rattachement re-identifiable sans filtre** (P1-1) et l'UI `/adherents/page.tsx:8-17` qui joint `contacts.nom` **sans garde de rôle** (hors périmètre ici ; antériorité eaa3 `L-ADH-P1-1`, à traiter avec les correctifs UI). |
| **I-7** | B7 | **FK sortante protégée** : `cotisations.adherent_id` (`0000:236`) → le DELETE de `[id]` renvoie 409 via `supprimerAvecAudit` (hors périmètre, cf. consentements INFO C11) ; sur **POST**, seule la FK entrante `contacts` compte → **non mappée = P2-5**. |
| **I-8** | B8 | **Échec DB/audit → 500 non-JSON** (fail-closed assumé, sans try/catch) : déjà classé P2 transverse par ff3b, **non recompté** ici (recouvre P3-2). |
| **I-9** | B9 | **Mapping des conventions** : commentaires/noms français, camelCase→snake_case explicite dans l'appel (`route.ts:27-30`), 201 + ligne complète en réponse, `dateSchema` `AAAA-MM-JJ` sur `dateAdhesion` (format ✓, calendrier = P3-1). |

---

## (d) Antériorité / déduplication

- **3ouu, audit 28** (`coord-20261230-004111-3ouu-report.md:1753-1817`, lock `libéré`) : **0 P1 / 4 P2 / 5 P3** sur ce fichier. Mes **5 P2 recoupent ses 4 P2** (P2-1↔P2-1, P2-2↔P2-2, P2-3↔P2-3, P2-4↔P2-4) + j'ajoute **P2-5 = sa P3-1 remontée en P2** (aligné consentements A4) ; mes **P3-2..P3-5 = ses P3-2..P3-5** ; **P3-1 (`dateAdhesion`) = consentements C6** (3ouu ne l'avait pas coté sur ce fichier). **Écart principal : 0 P1 pour 3ouu/c411 vs mon P1-1** — calibration alignée sur `consentements` A1 (même jour, même modèle, même mécanique de preuve) ; arbitrage **Q-C1 déjà ouverte**.
- **c411, Audit B** (`coord-20261230-160431-c411-report.md:271-279`) : 0 P1 / 3 P2 (AD5, AD6, AD7) / 3 P3 (AD8, AD9, AD10) / 4 Info — **tous recoupés**, divergences de sévérité notées ligne par ligne (AD6 P2→P1 ici, AD8 P3→P2, AD9 P3→P2).
- **`coord-audit-consentements-20261230.md`** : couvre `adherents/[id]` (P1-5 IDOR, P2-8 écrasement, P2-9 JSON, P2-10 FK, P3-4 uuid, P3-5 date) + UI/D/E/F — **aucun constat redoublé ici** : `[id]` exclu, seules ses **calibrations** (A1 P1, A3 P2, A4 P2) sont réutilisées.
- **Aucun P1 antérieur ouvert sur `adherents/route.ts`** (c411 et 3ouu = 0 P1) → mon **P1-1 est un nouveau constat** au sens calibration, couvert par la question existante Q-C1.

## Méthode / preuves

- Étape 0 : glob `src/app/api/adherents/**` (2 fichiers) ; 2 scans `docs/lock-*.md` (**16 → 19** fichiers) + grep `statut` sur chaque fichier (10 `locké`, dont aucun `adherents`) + grep `adherents` dans les locks (**5 occurrences / 3 fichiers**, 1 lock `libéré` ciblant notre route, 2 notes historiques) + `Test-Path docs/coord-audit-adherents-20261230.md` → **False**.
- Lecture intégrale des 2 fichiers de route (33 + 58 lignes, `[id]` consulté uniquement pour la dédup) ; contexte : `autorisation.ts:75-79,277-302`, `validation.ts:7-9,181-185,739-751`, `rbac-middleware.ts:18,77-90`, `schema-metier.ts:328-346`, `rls.ts:12-51`, `ecriture-auditee.ts:34-52,138-167`, `api.ts:17-41`, `proxy.ts:8`, `contacts/route.ts:19-30` (contre-preuve RLS + `limit(500)`), `adherents/page.tsx` + `adherent-form.tsx` (appelants), `seed-demo.ts:155-168`, `drizzle/0000:69-75,232,236` + `0031:17`.
- Greps : `clauseResponsable|obtenirSession` dans `api/adherents/**` → **0** ; `adherents` dans `src/**/*.test.ts` → **0** ; `UNIQUE`/index sur `adherents` dans `drizzle/` → **0** ; `/api/adherents` dans `src/` → 3 occurrences (middleware + POST UI, **0 appelant GET**) ; `adherents` dans `src/lib/api-publique-scopes.ts` → 0.
- 0 fichier hors `docs/` modifié, 0 commande npm, 0 git.

## Chiffres exacts globaux

| Indicateur | Valeur |
|---|---|
| Fichiers `docs/lock-*.md` scannés (initial → final) | **16 → 19** |
| Locks **actifs** couvrant `adherents/**` | **0** (le lock `3ouu-adherents-route` ciblant notre route = **libéré** 18:53) |
| `docs/coord-audit-adherents-20261230.md` présent avant audit ? | **Non** (→ pas de STOP) |
| STOP global | **Non** |
| Arbre du périmètre : fichiers / lignes / handlers | **2 / 91 / 5** |
| Retenus : fichiers / handlers | **1 / 33 l. / 2** ; exclus : `adherents/[id]` (3 handlers, audit consentements) |
| Handlers avec `verifierDroit` en tête littéral | **2 / 2** |
| Préfixes `PREFIXES_RBAC` couvrant le périmètre | **1 / 1** (`rbac-middleware.ts:18`) |
| Contrôles RLS (`clauseResponsable`/`conditionAcces`) sur la route | **0** (vs `contacts/route.ts:26` : actif) |
| `request.json()` canonné | **0 / 1** (POST `:20` non gardé) |
| `id` UUID validé | **N/A** (0 identifiant en entrée sur la collection) |
| GET bornés | **0 / 1** (liste sans `limit`/tri/pagination) |
| Idempotence double POST | **0 / 1** (0 `UNIQUE` en migration) |
| Écritures auditées transactionnellement | **1 / 1** (`creerAvecAudit`) |
| FK entrantes → code d'erreur réel | **1** (`contacts` → **500**, non 409) |
| Écritures publiques / scopes API publique | **0 / 0** |
| Constats **P1** | **1** (P1-1) |
| Constats **P2** | **5** (P2-1..P2-5) |
| Constats **P3** | **5** (P3-1..P3-5) |
| Constats **INFO** | **9** (I-1..I-9) |
| Chemins générant un 500 aujourd'hui | **4** (JSON non protégé, FK `contactId`, date calendaire, exception DB) |
| Tests couvrant la route | **0** |
| Fichiers modifiés / commits | **0 / 0** (seul ce rapport créé) |

*Fin du rapport — lecture seule respectée, aucune question utilisateur, aucun fichier source touché.*
