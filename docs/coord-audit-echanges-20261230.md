# Audit P1 lecture seule — Routes `src/app/api/echanges/**` + `src/app/api/export-fec/**` (2026-12-30)

- **Périmètre assigné** : les routes API sous `src/app/api/echanges/**` (+ `src/app/api/export-fec/**` si non couvert) — enjeux : auth/RBAC, validation zod/dates/`request.json()`, verrou `version`, audit transactionnel, exposure PII, FK → 409, tests.
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, **aucun lock posé ni libéré**, aucun commit, aucune commande npm/npx, aucune question à l'utilisateur. **Seul fichier créé : `docs/coord-audit-echanges-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée `git branch --show-current`).
- **Modèle** : `docs/coord-audit-utilisateurs-20261230.md` (grilles P1/P2/P3/INFO, `fichier:ligne`, constat + recommandation, chiffres exacts en fin).
- **Non-duplication** : l'audit e9ad sur `echanges/[id]` est **livré** (`docs/coord-20261230-014917-e9ad-audit-echanges-id.md`, 133 l., lock libéré 14:57:20Z) et l'audit e9ad sur `export-fec` aussi (`…-audit-export-fec-route.md`, 0 P1 / 2 P2 / 7 P3 / 1 INFO, lock libéré 17:22:00Z) ; `echanges/route.ts` a aussi été traité en repli par `coord-coord-20261230-135708-9swh-report.md:446-476` (1 P1 / 2 P2 / 3 P3). Je **confirme à date** chaque constat antérieur avec sa source au lieu de le refaire ; **3 constats sont nouveaux** (A5, A6, C1 — signalés « NOUVEAU »).

---

## Étape 0 — Arbre exact des routes et contrôle des locks

### Arbre (glob `src/app/api/echanges/**` → **2 fichiers, 5 handlers** ; + `export-fec` → **3 fichiers, 6 handlers**)

```
src/app/api/
├── echanges/
│   ├── route.ts               GET L9-15 (7 l.) + POST L17-34 (18 l.)   34 lignes
│   └── [id]/
│       └── route.ts           GET L10-22 + PATCH L24-50 + DELETE L52-58  58 lignes
└── export-fec/
    └── route.ts               GET L14-63 (50 l.)                        63 lignes
```

- **6 handlers** : `GET/POST /api/echanges`, `GET/PATCH/DELETE /api/echanges/[id]`, `GET /api/export-fec`. Aucun `PUT` → 405 natif Next (hors format `{ error }`, cf. A8). **0 `route.test.ts`** dans la famille (glob `src/app/api/echanges/**/*.test.ts` → 0 ; seul `src/lib/export-fec.test.ts` couvre la logique pure FEC).
- **Aucune autre route** sous `echanges/` (pas de sous-collection, pas de `repondre`, etc.).
- **État git** : périmètre propre au début (`git status --porcelain -- src/app/api/echanges/ src/app/api/export-fec/` → vide) ; **2 fichiers `src/` modifiés hors périmètre** à date (`src/lib/openreplay.ts`, `openreplay.test.ts` — travail d'un autre agent, non touché). `git log -- src/app/api/echanges/` = **3 commits** : `8f198f4`, `b05d3bd`, `b4096d3` (2026-12-28 00:25) — **aucun commit postérieur aux audits du 30/12** → **tous les constats e9ad et 9swh sont ouverts à date** (preuves relues : `[id]/route.ts:30` exige toujours `version`, `echange-form.tsx:35-39` ne l'envoie toujours pas ; `ecriture-auditee.ts:41` toujours sans `try/catch` FK).

### Contrôle des locks (population volatile — 3 scans pendant l'audit)

- **Scan initial : 91 fichiers `docs/lock-*.md`** ; scans intermédiaires 93 ; **re-scan final : 94 fichiers** (nouvel apparus pendant l'audit : `lock-audit-4b17-billetterie-anti-surreservation`, `lock-audit-c411-pages-gardes`, entre autres — aucun ne touche `src/app/api/echanges/**` ni `export-fec`).
- **Grep du périmètre (`echanges|export-fec`) dans TOUS les locks, au scan final** → **exactement 2 fichiers** : `lock-audit-e9ad-echanges-id-route.md` et `lock-audit-e9ad-export-fec-route.md`. **Statuts réels vérifiés en lecture du fichier** :
  - `docs/lock-audit-e9ad-echanges-id-route.md:5` → **`Statut : libéré`** (L7 : fermé 2026-12-30T14:57:20Z, livrable présent et lu) → **route `[id]` NON exclue** ;
  - `docs/lock-audit-e9ad-export-fec-route.md:5` → **`Statut : libéré — 2026-12-30T17:22:00Z — audit P1 livré`** (livrable présent et lu) → **route `export-fec` NON exclue**.
- **7 locks actifs** (`statut: locké/locke`) au re-scan final : `4b17-billetterie-anti-surreservation`, `23vr-promouvoir-moderateur`, `3ouu-billets-route`, `efje-rapprochement-bancaire`, `v0hf-chatter-mentions-lu`, `t024-limiteur-multi-instance`, `t035-modules-client`. (`t025-migration-doublon-0022` était locké au scan initial et **a été libéré par COORD1** pendant l'audit à 18:09:30+01:00.) **Aucun des 7 ne mentionne le périmètre.**
- **Rapport cible absent au début et à la fin** : `Test-Path docs/coord-audit-echanges-20261230.md` → `False` (scan initial + final) → **pas d'arrêt**.
- **Résultat : 0 route exclue, 3/3 routes (6/6 handlers) auditables** ; `[id]` et `export-fec` traités en **confirmation à date** (audits livrés, non redoublés), la **collection `route.ts` est la cible neuve**.

---

## Points solides (non retenus comme constat)

- **Auth triple barrière sur la collection** : `proxy.ts:81-99` (session obligatoire — `/api/echanges` absent de `CHEMINS_PUBLICS`, `proxy.ts:8-63`) **+** filet central `{ prefix: "/api/echanges", table: "echanges" }` (`rbac-middleware.ts:26`, mapping GET→`lecture` / POST→`ecriture`, `:77-90`) **+** `verifierDroit` en tête de chaque handler (`route.ts:10,18`), retour du `refus` tel quel.
- **MATRICE deny-by-default** : `autorisation.ts:109-112` — `echanges` = `administrateur` (lecture+écriture+suppression) et `gestionnaire` (lecture+écriture) **seulement** → `mc`, `artiste`, `pilotage`, `editeur` refusés (403), aucun contrôle de rôle ad hoc dans la route.
- **Écriture journalisée transactionnellement** : `POST` → `creerAvecAudit` (`route.ts:27` ; `ecriture-auditee.ts:40-52`) : insert + ligne `audit_log` **dans la même transaction** ; `[id]` via `modifierAvecAudit`/`supprimerParId` (confirmé e9ad). Aucun `console.*` ni TODO/FIXME/HACK dans les 3 fichiers (grep → 0).
- **Validation zod + whitelist** : `validerCorps(echangeSchema, …)` → 400 `{ error }` (`route.ts:21-24`) ; zod strip les clés inconnues → **pas de mass assignment** ; objet littéral fermé côté insert (`route.ts:28-30`) ; requêtes 100 % Drizzle paramétrées (aucune injection).
- **Dates** : aucun champ date en entrée (cf. A10) — la colonne `date` est `defaultNow()` serveur (`schema-metier.ts:429`) → historique non falsifiable côté client, `dateSchema` sans objet ici.
- **Verrou `version`** : colonne `version notNull default 1` (`schema-metier.ts:432`) ; exigé sur PATCH (`champVersion`, `[id]/route.ts:30`), non requis à la création (défaut serveur) — cohérent.
- **D13 / registre** : aucune dépendance registre dans le périmètre (grep `registre|REGISTRE` → 0).

---

## Grille d'analyse — Route A : `GET/POST /api/echanges`

`src/app/api/echanges/route.ts` (34 lignes) · appelée par `src/app/echanges/page.tsx` (liste) et `echange-form.tsx:29-40` (création).

### 1. Auth / RBAC · 2. Validation · 3. Exposure

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| **A1** | **P2** (confirmé — 9swh P3-2 « sœur :21 », e9ad P2-1) | `route.ts:21` (`await request.json()` nu) vs `consentements/[id]/route.ts:47-55` | **Corps JSON malformé → 500 au lieu du 400 `{ error }` conventionnel** (confirmé à date : aucun commit postérieur à `b4096d3`) : la `SyntaxError` remonte hors handler → page Next 500, violation AGENTS.md « Erreurs JSON : `{ error }` ». Même racine que le P2-1 de l'audit e9ad sur `[id]:30` (grade aligné sur e9ad : P2, 9swh classait P3). | try/catch → 400 `{ error: "Corps de requête invalide (JSON attendu)." }` (motif `consentements/[id]:47-55`). |
| **A2** | **P2** (confirmé — 9swh P2-2, e9ad P2-3 « (et POST) ») | `route.ts:27-31` + `ecriture-auditee.ts:41` (insert **sans** `try/catch` FK) vs `schema-metier.ts:428` (`contactId references contacts.id`) | **`contactId` UUID valide mais inexistant → violation FK non catchée → 500** sur POST (confirmé à date) : seul `supprimerAvecAudit` utilise `estViolationContrainteFk` (`ecriture-auditee.ts:149-156`). Sélection dans le `<select>` après suppression d'un contact (`echange-form.tsx:55-61`) ou appel API direct déclenche le bug. | Pré-vérifier l'existence du contact (400/409 `{ error }`) ou attraper `estViolationContrainteFk` autour de `creerAvecAudit` → 409 (motif `api.ts:31-37`). |
| **A3** | **P2** (confirmé — 9swh P1, e9ad P2-4) | `route.ts:13` (GET liste **sans** `clauseResponsable`) ; `route.ts:28` (POST réattache à tout `contactId`) vs `rls.ts:18` (`ROLES_FILTRES` gestionnaire/mc), `contacts/route.ts:26` (filtré), `schema-metier.ts:426-433` (`echanges` sans `responsableId`) | **RLS « portefeuille » contourné sur la collection** (confirmé à date) : un `gestionnaire` limité à ses contacts lit **l'intégralité** de l'historique (`resume` jusqu'à 2000 car. = notes PII, `contactId`) et **réattache** des échanges à n'importe quel contact — y compris hors portefeuille. Le GET liste est le **vecteur de masse** du contournement (9swh l'a classé P1). | Jointure `contacts.responsableId` dans le WHERE du GET + contrôle d'appartenance sur le `contactId` du POST (ou `responsableId` en migration additive) ; à défaut, documenter comme choix explicite (question Q40 de 9swh, toujours ouverte). |
| A4 | **P3** (confirmé — e9ad P3-2, 9swh P3-3) | `route.ts:13-14` (`select().from(echanges).orderBy(desc(date))`, aucun `limit`) | **GET liste non borné** : renvoie la table entière sans pagination ni `limit`, payload et temps de réponse croissent sans plafond ; agrège A3 (divulgation en masse). | `limit(...)` + tri déterministe + pagination (curseur `date,id`). |
| **A5** | **P3 (NOUVEAU)** | `route.ts:21-33` + `validation.ts:241-245` (`echangeSchema` : les 3 champs `.nullable().optional()`) | **POST sans aucun champ requis → ligne fantôme créée en 201** : `POST {}` (ou `{"contactId":null}`) passe `validerCorps` et insère une ligne tout à NULL (seule la date serveur la remplit) — aucun champ n'est exigé, contrairement aux schémas sœurs (`consentementSchema` exige `contactId`+`type`, `validation.ts:247-251`). Bruit dans le journal d'échanges et dans l'audit (`audit_log` trace une création vide). | Exiger au moins un champ sur la création : `echangeSchemaPOST = echangeSchema.refine(d => d.contactId !== null \|\| d.canal !== null \|\| d.resume !== null, …)` ou `contactId` requis en POST (`.extend` dédié). |
| **A6** | **P3 (NOUVEAU)** | `route.ts:13-14` (aucun en-tête `Cache-Control`) ; aucun `Cache-Control` global (`next.config.ts` → grep `Cache-Control` → 0) ; unique précédent : `documents/[id]/fichier/route.ts:70` (`"private, no-store"`) | **Liste PII sans `Cache-Control: no-store`** : la réponse contient `resume` (notes libres, jusqu'à 2000 car. par ligne) + `contactId` ; rien n'interdit à un cache intermédiaire (navigateur, proxy, APM) de la conserver, alors que la session est le seul garde. | `NextResponse.json(liste, { headers: { "Cache-Control": "private, no-store" } })` sur le GET liste (et idem sur le GET détail `[id]:21`). |
| A7 | **P3** (confirmé — e9ad P3-1) | glob `src/app/api/echanges/**/*.test.ts` → **0** ; seul `src/lib/export-fec.test.ts` existe (lib, pas route) | **0 test de route sur les 5 handlers `echanges`** : ni le 400 corps malformé (A1), ni le 500 FK (A2), ni la non-régression du RLS (A3) ne sont verrouillés — les correctifs à venir passeront invisibles en CI. | Tests unitaires avec `db`/`creerAvecAudit` mockés (motif `store/commandes/route.test.ts:30`) : 401/403/400/201 + cas `{}` (A5). |
| A8 | INFO | `route.ts` (seuls `GET`/`POST` exportés) | Méthodes non gérées (PUT, DELETE, HEAD) → **405/200 natifs Next**, hors format `{ error }` (constat T8/A8 des modèles précédents, accepté). | Accepté ; `HEAD` reste couvert par le GET handler. |
| A9 | INFO | `route.ts:17-34` (aucune clé d'idempotence) ; appelant `echange-form.tsx:47` (redirection après succès) | **POST non idempotent** : un double-envoi (retry réseau, double clic avant redirection) crée **2 lignes** dans le journal. Risque faible (table de faible volumétrie, UI redirige), pas de dégradation financière. | Si besoin : clé d'idempotence côté client ou déduplication `contactId+canal+resume+date` à fenêtre courte. |
| A10 | INFO | `validation.ts:241-245` (aucun champ date) ; `schema-metier.ts:429` (`date timestamp defaultNow()`) | **Aucun champ date en entrée** → `dateSchema` (`AAAA-MM-JJ`) **sans objet** sur cette route, aucun risque de date invalide ni de falsification d'historique (la date est figée par le serveur). | — |

---

## Grille — Route B : `GET/PATCH/DELETE /api/echanges/[id]` — **non redoublée**

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B1 | INFO | `docs/lock-audit-e9ad-echanges-id-route.md:5,7` (libéré 14:57:20Z) ; `docs/coord-20261230-014917-e9ad-audit-echanges-id.md` (133 l., lu intégralement) | **Audit e9ad livré et complet sur les 3 verbes** (1 P1 / 5 P2 / 4 P3) : P1-1 (`version` jamais envoyée par `echange-form.tsx:35-39` → 400 systématique), P2-1 corps non canonné, P2-2 `id` non uuid → 500, P2-3 FK `contactId` → 500, P2-4 RLS, P2-5 PATCH écrase les champs omis, P3-1..4. **Vérification à date : les 10 constats sont toujours ouverts** (dernier commit du périmètre `b4096d3` du 28/12 < audit du 30/12 ; `[id]/route.ts:30,14-15,36-40` et `echange-form.tsx:35-39` relus à l'identique). Je ne redouble aucun de ces constats. | Suivre les 7 recommandations de l'e9ad (dont envoyer `version` depuis le formulaire, uuid sur `id`, try/catch JSON, PATCH réellement partiel). |

---

## Grille — Route C : `GET /api/export-fec` — **audit e9ad livré, 1 constat nouveau**

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| **C1** | **P2 (NOUVEAU)** | `src/app/api/export-fec/route.ts:14-63` (aucun appel d'audit) ; grep `consignerAudit` sur `src/app/api/**/route.ts` → **0** ; `src/lib/audit.ts:6` (`ActionAudit = "creation" \| "modification" \| "suppression"`) ; `src/db/schema-audit.ts:8` (`pgEnum audit_action` = 3 valeurs) | **Journalisation obligatoire absente pour l'export comptable FEC** (constat **absent** de l'audit e9ad, qui ne proposait « journaliser la durée/taille » qu'en sous-point de son P2-2) : le téléchargement du Fichier des Écritures Comptables (art. A47 A-1 LPF, données financières sur période arbitraire) ne laisse **aucune trace** — ni `audit_log`, ni log applicatif : on ne peut pas établir **qui** a exporté **quelle période**, **combien** de lignes, **quand**. L'enum `audit_action` et `ActionAudit` ne prévoient d'ailleurs aucune action d'exportation → l'obstacle est structurel, pas un oubli ponctuel de route. Même famille que le P1 B2 de l'audit utilisateurs (« écritures sensibles sans trace »), mais en lecture massive. | Étendre `audit_action` + `ActionAudit` d'une valeur `exportation` (migration additive `ALTER TYPE … ADD VALUE`), puis tracer via `consignerAudit(db, request, { action: "exportation", table: "mouvements", entiteId: "periode:debut:fin", … })` (ou trace dédiée si `entiteId` non pertinent) avec `utilisateurId`, période, nombre de lignes, mode aperçu/fichier. **Grade P2** (lecture seule, rôle restreint) — à élever en **P1** si COORD1 considère l'extraction comptable comme un acte à trace obligatoire. |
| C2 | INFO | `docs/lock-audit-e9ad-export-fec-route.md:5` (libéré 17:22:00Z) ; `docs/coord-20261230-014917-e9ad-audit-export-fec-route.md` (lu) | **Audit e9ad livré sur la route** (0 P1 / 2 P2 / 7 P3 / 1 INFO : dates calendaires → 500, période non bornée, `debut>fin`, en-tête `ASSOCIATION_SIREN`, injection de formule, 0 test de route…) — **non redoublé** ; seule la journalisation (C1) restait non couverte. | Suivre le rapport e9ad. |

---

## Transverse

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| T1 | INFO | scans `docs/lock-*.md` : **91 → 93 → 94** fichiers ; 7 actifs au final ; grep périmètre → 2 fichiers, **les 2 libérés** ; `Test-Path docs/coord-audit-echanges-20261230.md` → `False` (début **et** fin) | **Étape 0 saine** : population de locks **a cru de 91 à 94** pendant l'audit (volatilité confirmée), lock `t025` libéré par COORD1 en cours de session, **0 lock actif ne couvre le périmètre** → **0 route exclue** ; le lock signalé `e9ad-echanges-id-route` est **libéré** (audit livré) et le rapport cible est resté absent → pas d'arrêt. | Re-scanner avant toute reprise (population volatile). |

---

## Interactions demandées

1. **Locks** : aucun lock actif ne couvre `src/app/api/echanges/**` ni `export-fec` → **0 route exclue**, 3/3 routes traitées (étape 0). Locks signalés `e9ad-echanges-id-route` et `e9ad-export-fec-route` : **libérés**, audits livrés → confirmés, non redoublés.
2. **Non-duplication** : 6 constats **confirmés à date** avec source citée (e9ad : P2-1, P2-3, P2-4, P3-1, P3-2 ; 9swh : P1 RLS, P2 FK, P3 corps/GET borné) — **tous toujours ouverts** (preuve : `git log` sans commit postérieur au 28/12 sur le périmètre). **3 constats nouveaux** : A5 (POST `{}` → ligne fantôme), A6 (liste PII sans `no-store`), C1 (export FEC sans journalisation).
3. **Enjeux assignés** : *auth/RBAC* → **conforme** (triple barrière, MATRICE deny-by-default, `PREFIXES_RBAC` présent) ; *écritures* → **audit transactionnel conforme** (`creerAvecAudit`), verrou `version` conforme, comptage→404 sans objet sur la collection ; *validation* → zod conforme mais `request.json()` non canonné (A1) et POST sans champ requis (A5), dates sans objet (A10) ; *exposure* → PII `resume` sans `no-store` (A6), RLS contourné (A3), FK→500 pas 409 (A2), **0 test** (A7) ; *export comptable* → **journalisation obligatoire absente** (C1).
4. **GO demandé** : aucun — audit strictement lecture seule.

---

## Bilan global

| Sév. | Route (grille) | **Total** |
|------|----------------|-----------|
| **P1** | — | **0** |
| **P2** | A1, A2, A3, C1 | **4** |
| **P3** | A4, A5, A6, A7 | **4** |
| **INFO** | A8, A9, A10, B1, C2, T1 | **6** |
| **Total** | 14 | **14** |

**Chiffres exacts : 0 P1 / 4 P2 / 4 P3 / 6 INFO = 14 constats** (6 confirmés d'audits antérieurs avec source citée + 3 nouveaux : A5, A6, C1 + 5 INFO de contexte/vérification).
Répartition par route : **A** `GET/POST` collection `0/3/4/3` (10) · **B** `[id]` (non redoublée) `0/0/0/1` (1) · **C** `export-fec` `0/1/0/1` (2) · **Transverse** `0/0/0/1` (1).
Étape 0 : **3 scans** de locks → **91 → 94** fichiers, **7 actifs** au final (0 couvrant le périmètre), **0 route exclue** ; arbre = **3 fichiers / 6 handlers / 155 lignes / 0 test de route** ; **0 fichier `src/` modifié, 0 lock posé/libéré, 0 commit, 0 question utilisateur, 1 fichier créé** (ce rapport).

### Les 4 P2 (aucun GO demandé, audit lecture seule)

1. **A1 — corps non JSON → 500** (`echanges/route.ts:21`) : `await request.json()` sans `try/catch` sur le POST, même racine que le P2-1 e9ad sur `[id]:30` ; correctif unique : motif `consentements/[id]:47-55`.
2. **A2 — FK `contactId` → 500 sur POST** (`route.ts:27-31` + `ecriture-auditee.ts:41`) : `creerAvecAudit` sans `try/catch` FK ; correctif : pré-vérification ou `estViolationContrainteFk` → 409.
3. **A3 — RLS « portefeuille » contourné sur la collection** (`route.ts:13,28`) : GET liste = divulgation en masse de `resume` (PII) pour tout `gestionnaire`, POST = réattachment libre ; jointure `contacts.responsableId` ou choix documenté (Q40 toujours ouverte).
4. **C1 — export FEC sans aucune trace** (`export-fec/route.ts:14-63`) : journalisation obligatoire absente pour un export comptable légal ; `audit_action`/`ActionAudit` ne prévoient pas l'exportation → migration additive + `consignerAudit`.

### Interdictions respectées

- Aucun fichier hors `docs/coord-audit-echanges-20261230.md` créé/édité ; aucun fichier `src/` modifié ; **aucun lock posé ni libéré** (les 94 `docs/lock-*.md` n'ont été que lus) ; aucun commit ; aucune commande npm/npx (uniquement `git branch/status/log`, lectures, greps, globs, PowerShell en lecture) ; **aucune question posée à l'utilisateur**.
