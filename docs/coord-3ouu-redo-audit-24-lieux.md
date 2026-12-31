# REDO Audit 24 — `src/app/api/lieux/route.ts` (GET / POST lieux)

- **id** : coord-20261230-004111-3ouu
- **date ISO** : 2026-12-30T20:42:51+01:00
- **cible** : `src/app/api/lieux/route.ts` (28 lignes — `GET` liste complète des lieux + `POST` création, tables métier client)
- **type** : audit sécurité P1 **lecture seule** (redo — la section « Audit 24 » du rapport coord a été détruite ; cette section la **remplace**)
- **contraintes respectées** : aucun git, aucun npm, **aucune modification de code** ; écriture limitée à ce fichier + `docs/coord-log.md` ; aucune question posée.
- **lock** : re-scan `docs/lock-*.md` avant rédaction (glob `lock-*.md` + grep `lieu` sur tous les locks) → **aucun lock actif ne couvre la cible** :
  - **`docs/lock-audit-m3d7-public-lieux-route.md`** — seul lock citant « lieux » : fichier cible **`src/app/api/public/lieux/route.ts`** (`:5`), périmètre **`src/app/api/public/lieux/route.ts` uniquement** (`:9`) → **périmètre distinct** de la cible (`/api/public/*` ≠ `/api/lieux`) ; **`statut : libéré`** (`:7`, libéré 2026-12-30T16:14:00+01:00 `:8`).
  - Grep `lieu` dans les `lock-*.md` → **5 occurrences seulement** : celles-ci + `docs/lock-rapport-bus-horodatages-20261230.md:92` (table de synthèse listant le lock m3d7 comme **libéré**) et `:193` (question Q3 sans rapport). Grep `api/lieux` (sans `public`) dans les locks → **0 occurrence**.
  - **Locks voisins `lieux/[id]`** : **aucun lock ne mentionne `lieux/[id]`** (grep `lieu` complet ci-dessus) — le périmètre voisin `src/app/api/lieux/[id]/route.ts` n'est verrouillé par personne ; lu ici uniquement comme **témoin de cohérence** (PATCH/DELETE sœurs), non modifié.
  - Locks ≠ libéré relevés au scan global (périmètres hors cible : stripe, questionnaires, billets, materiel, cotisations, mouvements, adherents, sentry, diffusion, etc.) — **aucun ne cite `/api/lieux`**.
  - **→ cible abordable, audit mené en lecture seule.** Aucun lock créé (reprise d'audit = lecture seule).

## Résumé

**0 P1 / 1 P2 / 5 P3.** Les cinq points P1 attendus passent : **RBAC à double couche** complet (`verifierDroit` dans la route **+** filet centralisé `PREFIXES_RBAC` sur `/api/lieux`), **MATRICE deny-by-default** (entrée `lieux` déclarée, `estAutorise` → `?? false`), **validation zod strip** (`lieuSchema` via `validerCorps`, champs inconnus retirés avant insertion), **`creerAvecAudit` présent** (écriture + trace `audit_log` atomiques) et **corps `request.json()` non gardé** (aucune variable intermédiaire, aucune réutilisation). Écarts restants : `await request.json()` **sans `try/catch`** → corps vide ou non-JSON = **500 au lieu de 400** (P2 unique, confirmé), exceptions DB non capturées → 500 hors format `{ error }`, **POST non idempotent** (`lieux.nom` sans contrainte d'unicité → doublon garanti sur retry), **`capacite` non bornée en haut** (≥ 2 147 483 488 → `22003` integer out of range → 500), **GET non trié ni paginé**, et **0 test de route**.

## P1 — Points de contrôle passés (aucun constat)

### P1-1 — RBAC double couche : `verifierDroit` en route + `PREFIXES_RBAC` en proxy ✔
- **Couche 1 (route)** : `route.ts:9-10` (`GET` → `verifierDroit(request, "lieux", "lecture")`, refus retourné tel quel) et `route.ts:17-18` (`POST` → `"ecriture"`). `verifierDroit` = 401 sans session (`autorisation.ts:293-295`) puis 403 si refusé (`:297-299`).
- **Couche 2 (middleware centralisé)** : `rbac-middleware.ts:32` déclare `{ prefix: "/api/lieux", table: "lieux" }` → `verifierRbacCentralise` (`:92-113`) est invoqué par `proxy.ts:96-98` sur **tout** chemin `/api/*` authentifié, avec `droitPourMethode` (`GET`→lecture, `POST`/`PATCH`/`PUT`→ecriture, `DELETE`→suppression, `rbac-middleware.ts:77-90`) et `estAutorise` (`:108`) → 403 `Non autorisé`.
- `/api/lieux` n'est **pas** dans `CHEMINS_PUBLICS` (`proxy.ts:8-63`) : ni la lecture de session (`:81-87`), ni le filet RBAC (`:96-99`) ne sont neutralisés. Les deux couches sont **indépendantes et redondantes** (`rbac-middleware.ts:4-8`) : si la route oubliait son contrôle, le proxy bloquerait quand même.

### P1-2 — MATRICE deny-by-default ✔
- Entrée `lieux` déclarée : `autorisation.ts:35-39` — `administrateur` (lecture/écriture/suppression), `gestionnaire` (lecture/écriture), `mc` (lecture). Rôles `artiste`, `pilotage`, `editeur` **absents** de l'entrée → refusés.
- `estAutorise` : `autorisation.ts:277-279` → `MATRICE[table]?.[role]?.includes(droit) ?? false` : table inconnue, rôle inconnu ou droit non listé = **refus** (aucun défaut d'accès). Aucune vérification de rôle ad hoc dans la route (conforme AGENTS).

### P1-3 — Validation zod, strip par défaut ✔
- `lieuSchema` (`validation.ts:68-74`) : `nom` requis (trim, min 1, max 200), `adresse`/`ville`/`contact` bornés + nullables, `capacite` int positif nullable (bornage haut = P3-3).
- `validerCorps` (`validation.ts:739-751`) : `safeParse` → échec = 400 `{ error }` (`route.ts:21-23`) ; succès = `resultat.data`. zod **v4** (`package.json:54`, `^4.6.7`) : `z.object` est **strip** par défaut → champs inconnus du corps sont **retirés** avant d'atteindre `creerAvecAudit` → pas d'insertion de colonnes arbitraires.

### P1-4 — `creerAvecAudit` présent ✔
- `route.ts:5` import, `route.ts:25` appel : `creerAvecAudit(request, lieux, "lieux", validation.donnees)` → `db.transaction` unique (`ecriture-auditee.ts:40-52`) : `insert … returning()` **+** `consignerAudit(action: "creation", table: "lieux", entiteId, apres)` dans la **même** transaction → écriture et trace audit non divergentes. Retour 201 (`route.ts:27`).

### P1-5 — `request.json()` non gardé ✔
- `route.ts:20` : `validerCorps(lieuSchema, await request.json())` — le corps est lu **une fois**, passé directement au validateur, **sans variable intermédiaire**, ni réutilisation, ni mutation, ni écriture log. La donnée persistée est exclusivement `validation.donnees` (stripped). *(Le P2-1 porte sur l'**absence de garde** autour de ce même `await`, pas sur un stockage.)*

## P2 — Constats

### P2-1 — `await request.json()` sans `try/catch` : corps vide ou non-JSON → 500 au lieu de 400 (confirmé connu « request.json »)
`route.ts:20` : `await request.json()` lève une `SyntaxError` (corps vide, non-JSON, ou `Content-Type` non JSON) **avant** même que `validerCorps` ne soit appelé ; aucun `try/catch` dans le handler (`route.ts:16-27`) → Next renvoie un **500 générique** au lieu du `400 { error }` imposé par AGENTS.md (« Erreurs JSON : `{ error: string }` »). Fuite de stack en prod : non (Next masque le détail), mais contrat cassé et diagnostic opérateur obscurci. Même motif que les audits 7/8/11/13/14/16/17/18/19. Correctif : envelopper la lecture du corps dans un `try/catch` renvoyant `400 { error: "Corps JSON invalide" }` (ou `validerCorps` sur une chaîne préalable).

## P3

1. **Exceptions DB non capturées → 500 hors format `{ error }`.** `route.ts:12` (`GET` : `db.select().from(lieux)`) et `route.ts:25` (`POST` : `creerAvecAudit`) sans `try/catch` : coupure de connexion, table indisponible ou contrainte violée sort en **500 Next générique** (texte/HTML, pas `{ error: string }`), au mépris de la convention AGENTS. À rattacher au même correctif que P2-1.
2. **POST non idempotent — `lieux.nom` sans unicité → doublon garanti sur retry.** `schema-metier.ts:64` : `nom: text("nom").notNull()` — **pas de `.unique()``** (contrairement à `schema-metier.ts:162`, autre table, qui impose `.unique()`). Aucune contrainte ni vérification dans `route.ts:16-27` : un double POST (retry réseau, double-clic) renvoie **201 deux fois** avec deux lignes identiques ; aucune clé d'idempotence, aucune recherche préalable. Impact fonctionnel : lieux dupliqués dans les sélecteurs d'événements/billetterie (`evenements.lieuId`, `schema-metier.ts:131`).
3. **`capacite` non bornée en haut → `22003` integer out of range.** `validation.ts:72` : `z.number().int().positive().nullable().optional()` — **aucun `.max()`** ; la colonne est `integer("capacite")` (`schema-metier.ts:67`, PG int4, max 2 147 483 487). Un corps `{ "capacite": 3000000000 }` passe la validation zod, puis fait échouer l'`insert` avec SQLSTATE **`22003`** → non capturé (P3-1) → **500** au lieu d'un 400 de validation. Correctif : `.max(2147483647)` (ou borne métier bien plus basse, ex. 1 000 000).
4. **GET non trié ni paginé.** `route.ts:12` : `db.select().from(lieux)` — **ni `orderBy`, ni `limit`/`offset`** : ordre de retour non déterministe (incohérent d'un appel à l'autre) et réponse de taille illimitée (table non bornée, aucun filtre) ; aucun query param accepté. Correctif : `orderBy(asc(lieux.nom))` minimum, pagination si la table peut grandir.
5. **Aucun test de route.** Glob `src/app/api/lieux/**/*.test.ts` → **0 fichier** ; grep `lieu` dans `src/**/*.test.ts` → **3 occurrences seulement**, toutes dans `src/lib/validation.test.ts:4,38-39` (un seul test : « rejette un lieu sans nom » sur `lieuSchema`). Aucune régression possible à détecter sur le RBAC, l'audit ou le 400/201/500 de cette route.

## Preuves (audit 24 — redo)

- `src/app/api/lieux/route.ts:1-28` (fichier complet : imports `:1-6`, `GET` `:8-14`, `POST` `:16-27`), `:9-10,17-18` (`verifierDroit` lecture/écriture), `:12` (`select()` nu), `:20` (`await request.json()` sans garde), `:21-23` (400 formaté), `:25` (`creerAvecAudit`), `:27` (201)
- `src/lib/autorisation.ts:35-39` (entrée MATRICE `lieux`), `:277-279` (`estAutorise` deny-by-default `?? false`), `:286-302` (`verifierDroit` 401/403)
- `src/lib/rbac-middleware.ts:17-46` (`PREFIXES_RBAC`, `:32` = `/api/lieux` → `lieux`), `:77-90` (`droitPourMethode`), `:92-113` (`verifierRbacCentralise` → 403) ; `src/proxy.ts:8-63` (`CHEMINS_PUBLICS` sans `/api/lieux`), `:73-75,81-99` (session 401 + RBAC centralisé atteints sur ce chemin)
- `src/lib/validation.ts:68-74` (`lieuSchema`, `capacite` sans `max`), `:739-751` (`validerCorps` safeParse) ; `package.json:54` (`zod: ^4.6.7` → `z.object` strip par défaut)
- `src/lib/ecriture-auditee.ts:34-52` (`creerAvecAudit` : insert + `consignerAudit` en transaction unique)
- `src/db/schema-metier.ts:62-71` (table `lieux` : `nom` **sans `.unique()`** `:64`, `capacite` int4 nullable `:67`), `:131` (`evenements.lieuId` FK consommatrice)
- Grep `lieu` dans `src/**/*.test.ts` → `validation.test.ts:4,38-39` uniquement ; glob `src/app/api/lieux/**/*.test.ts` → **0** (P3-5)
- Re-scan locks : `lock-audit-m3d7-public-lieux-route.md:5,7,8,9` (cible `public/lieux`, **libéré**), `lock-rapport-bus-horodatages-20261230.md:92` (synthèse : libéré), grep `api/lieux` dans les locks → **0**, aucun lock sur `lieux/[id]`
- Antériorité (constat non corrigé, concordant) : `docs/coord-log.md:113` (audit d'origine 18:14:13Z : « 0 constat(s) P1 »), `docs/coord-log.md:151` (perte des sections Audits 9-29 consignée)

## Divergence avec le briefing connu

| Attendu (briefing) | Constaté |
|---|---|
| P1 connu : **AUCUN** | **0 P1** — conforme : les 5 points P1 passent (RBAC double couche `route.ts:9,17` + `rbac-middleware.ts:32` ; MATRICE `:35-39` + `?? false` :277-279 ; zod v4 strip ; `creerAvecAudit` :5,25 ; `request.json()` non gardé :20) |
| P2 : **request.json** | **1 P2 — confirmé** : `await request.json()` sans `try/catch` (`route.ts:20`) → corps vide/non-JSON = 500 au lieu de 400 (P2-1) |
| P3 : **5** | **5 P3 — identique** : exceptions DB → 500 (`:12,25`), POST non idempotent/`nom` non unique (`schema-metier.ts:64`), `capacite` sans `max` → `22003` (`validation.ts:72`), GET non trié/paginé (`:12`), 0 test de route |

**Aucune divergence** : le constat connu est répliqué (0 P1 / 1 P2 / 5 P3), aucun P1 nouveau. Écart de contexte vs la version perdue : aucun lock n'a été posé sur la cible depuis (le seul lock « lieux » du dépôt, `m3d7-public-lieux-route`, est **libéré** et couvre `public/lieux`, périmètre voisin mais distinct). **Fichier non modifié** (lecture seule) ; seuls `docs/coord-3ouu-redo-audit-24-lieux.md` et `docs/coord-log.md` ont été écrits.
