# REDO Audit 17 — `src/app/api/configuration-initiale/taux-tva/route.ts`

- **ID** : coord-20261230-004111-3ouu
- **ISO** : 2026-12-30T20:34:46+01:00
- **cible** : `src/app/api/configuration-initiale/taux-tva/route.ts` (29 lignes, GET + POST — lu intégralement)
- **type** : audit P1 **lecture seule** (repli bootstrap, aucune question posée, aucun ACK/GO)
- **lock** : re-scan `docs/lock-*.md` → seule occurrence famille = `docs/lock-audit-hdz4-configuration-initiale.md` (périmètre `src/app/api/configuration-initiale/**/route.ts`, inclut la cible) → **statut : libéré** (libéré le 2026-12-30T20:17:15+01:00) → **cible abordable**, audit mené. Aucun autre lock ≠ libéré ne mentionne `taux-tva` / `tauxTva` / `configuration-initiale`.
- **contexte minimal audité** : `src/lib/autorisation.ts:262-275` (MATRICE), `src/lib/validation.ts:691-696` (`tauxTvaSchema`) et `:739-751` (`validerCorps`), `src/db/schema-metier.ts:933-939` (table `taux_tva`), `drizzle/0029_mise_en_marche_onboarding_devises_i18n.sql:45-51` (DDL), `src/lib/audit.ts:17-24` + `src/lib/ecriture-auditee.ts:34` (helpers), `src/proxy.ts:8-73` (`CHEMINS_PUBLICS`), `src/lib/onboarding-validation.test.ts:22-29`, `src/app/api/configuration-initiale/taux-tva/[id]/route.ts` (route sœur, non auditée ici).
- **contraintes tenues** : lecture seule, **0 fichier hors `docs/` modifié**, aucun npm, aucun git, aucune question.

## Constats P1

**Aucun P1 (0 P1).** Points de contrôle passés :

- **RBAC / admin seul** : `verifierDroit(request, "tauxTva", "lecture")` (GET `route.ts:8`) et `("tauxTva", "ecriture")` (POST `:16`) en tête des 2 handlers, avant `request.json()`/DB ; refus 401/403 retourné tel quel. MATRICE **présente et restrictive** : `tauxTva` = **`administrateur` seul** en lecture/écriture/suppression (`src/lib/autorisation.ts:269-271`) → deny-by-default conforme AGENTS, aucun contrôle de rôle ad hoc. Proxy : `configuration-initiale` **absent** de `CHEMINS_PUBLICS` (`src/proxy.ts:8-73`, 0 occurrence « configuration ») → session HMAC exigée en amont. Aucun identifiant en entrée → pas d'IDOR (single-tenant, isolation par infrastructure).
- **Bornes du taux** : `tauxTvaSchema.taux = z.number().min(0).max(100)` (`validation.ts:693`) → **négatifs refusés** (min 0), **> 100 refusés** (max 100), **`Infinity` refusé** par `.max(100)`, **`NaN` refusé** par `z.number()` (zod). Borne basse 0 = TVA 0 % (exonéré, cas réel) ; borne haute 100 pertinente. Conversion en `numeric` via `taux.toString()` (`route.ts:26`) → pas de flottant JS envoyé tel quel.
- **Journal d'audit (le point était sous P2, pas P1)** : convention `audit.ts:17-22` (« une ligne `audit_log` pour toute écriture critique ») non respectée ici — cf. P2-1 ci-dessous. Non comptaqué en P1 : la route est réservée à l'admin, sans effet externe (pas d'appel réseau, pas de quota, pas d'e-mail), et `taux_tva` n'a aucun consommateur aujourd'hui (P3-2) → aucune violation de sécurité ni de contrainte d'authentification.
- **Injection / divulgation** : 100 % requêtes Drizzle paramétrées (`select().from(tauxTva)`, `insert().values(...)`) → aucune injection SQL possible ; réponse JSON ; aucun secret ni variable d'env lu ; le GET renvoie la table entière mais elle ne contient que libellé/taux/booléens (config fiscale, exposée au seul admin).
- **Conventions AGENTS** : `verifierDroit` en tête des 2 handlers ✓ ; schéma zod `src/lib/validation.ts` via `validerCorps` → 400 `{ error }` ✓ ; noms FR ✓ ; pas de filtre `client_id` ✓.

## Constats P2 / P3

**Nouveaux constats : 3 P2, 5 P3.**

**P2-1 — Création d'une donnée fiscale (taux de TVA) sans aucun journal d'audit.**
`route.ts:24-27` : insert nu `db.insert(tauxTva)`, sans `creerAvecAudit` (`ecriture-auditee.ts:34`) ni `consignerAudit` (`audit.ts:24`) — alors que les helpers existent et sont utilisés ailleurs (`artistes`, `adherents`, `billets`, `mouvements`…). Conséquence : **impossible de tracer qui a créé le taux 20 % ni qui a posé `parDefaut = true`** (champ pilotant futurs calculs de TVA). Motif récurrent des audits 1/2/8/11/13/15/16. **Correctif sous GO** : `creerAvecAudit(request, tauxTva, "taux_tva", valeurs)` — la table a une colonne `id` uuid → helper applicable tel quel.

**P2-2 — POST non idempotent : insert simple sans `ON CONFLICT`/contrainte d'unicité → doublons ; `parDefaut` non exclusif (plusieurs taux par défaut simultanés).**
`route.ts:24-27` : ni transaction, ni verrou, ni `onConflictDoNothing` ; le DDL ne pose **aucune contrainte** sur `taux_tva` (`drizzle/0029_*.sql:45-51` : PK `id` seule, 0 unicité sur `(libelle, taux)`, 0 partial unique sur `par_defaut`, 0 CHECK ; `schema-metier.ts:933-939` idem). Double soumission (double-clic onboarding, retry réseau) → 2 lignes « Taux normal 20 % » ; deux POST `parDefaut: true` → **2 taux par défaut** — la route ne désactive jamais l'ancien (grep `parDefaut` : 2 occurrences `schema-metier.ts:937`, `validation.ts:694`, **jamais lu ni mis à jour**) → le futur consommateur tranchera au hasard. Atténuants d'où P2 : admin seul, opération humaine rare, aucun consommateur (P3-2), aucun enjeu de sécurité. **Correctif sous GO** : `db.transaction` (nouveau `parDefaut` + remontée ancien à `false`) + migration additive (unique index clé naturelle, partial unique `par_defaut`).

**P2-3 — `await request.json()` non gardé → 500 au lieu de 400 sur corps vide ou malformé.**
`route.ts:19` : aucun `try/catch` autour de `request.json()` ; un corps vide/malformé lève `SyntaxError` qui sort du handler → **500 Next générique**, hors format `{ error }` imposé par AGENTS, alors que la faute est côté client. Contraste : `src/app/api/auth/login/route.ts:32-37` et `src/app/api/cles-api/route.ts:72-81` renvoient bien `400 { error: "Corps JSON invalide" }`. Maintenu en P2 par cohérence avec les audits 1/8/13/16 de ce rapport (noté P3 ailleurs au titre de la « convention systémique » ~60 routes).

**P3-1 — Aucun test de route.**
Grep `configuration-initiale` dans `src/**/*.test.ts` : **0 test** ; seules `onboarding-validation.test.ts:22-29` vérifient la feuille de style `tauxTvaSchema` (taux 20 OK, 150 refusé → 2 assertions). Non couverts : 401/403 (matrice admin), 400 `libelle` vide, création/doublons/`parDefaut`, GET. Pattern AGENTS attendu : logique testable extraite dans `src/lib/` + stubs.

**P3-2 — Table `taux_tva` jamais consommée : 0 appelant, effet zéro aujourd'hui.**
Grep `configuration-initiale/taux-tva` et `taux-tva` dans tout `src/` : **0 occurrence** hors la route elle-même (ni page, ni `fetch`, ni composant). Grep `tauxTva`/`taux_tva` : table importée **uniquement** par les 2 routes de la famille (`route.ts:3`, `[id]/route.ts:4`) ; aucun calcul de TVA, aucun PDF, aucune facture ne lit `taux_tva`. Surface d'API **morte mais active** : un admin peut l'appeler à la main (RBAC correct). À trancher : brancher documents/comptabilité sur la table, ou retirer la saisie.

**P3-3 — GET sans tri ni pagination, renvoie aussi les taux désactivés.**
`route.ts:11` : `db.select().from(tauxTva)` sans `orderBy` ni `limit` → ordre non déterministe (surtout avec les doublons P2-2), liste non paginée ; inclure `actif = false` est défendable (historique, cohérent avec le soft-delete `[id]/route.ts:35-37`) mais rien n'est documenté côté consommateur.

**P3-4 — Exceptions DB non capturées → 500 hors format `{ error }`.**
`route.ts:11,24-27` : aucun `try/catch` ; une coupure DB sort en 500 Next générique (masqué en prod, pas de fuite de stack) mais hors `{ error: string }` imposé par AGENTS. Même motif que les P3 des audits 11/13/14/16.

**P3-5 — Précision du taux non bornée (décimales illimitées).**
`validation.ts:693` : `z.number().min(0).max(100)` sans `multipleOf` → `12.345678` accepté et stocké tel quel (`numeric` illimité, `0029:48`). Les taux réels ont ≤ 2 décimales (ex. 8,5 %) ; au-delà, arrondis fautifs propagés dans tout calcul futur. Correctif : `.multipleOf(0.01)` ou arrondi à 2 décimales avant insert, sous GO.

## Points de contrôle sans constat (récapitulatif)

MATRICE admin seule + proxy session HMAC → auth conforme ; bornes zod `0..100` (négatifs/NaN/Infinity refusés) → logique fiscale conforme ; `taux.toString()` → pas de flottant en base ; zod strip les clés inconnues → pas de mass assignment (pas d'`id` injectable) ; Drizzle paramétré → aucune injection ; aucun secret/env lu ; `{ error }` sur 400/401/403 ; commentaires/noms FR ; pas de `client_id` (single-tenant) ; écriture sans effet de bord externe.

## Divergence vs antériorité

| Point | Attendu (mémoire coord) | REDO constaté | Écart |
|---|---|---|---|
| **P1** | **AUCUN** | **0 P1** — RBAC admin seul, bornes 0..100 (NaN/Infinity refusés), audit absent mais sans impact sécu, injection nulle | **conforme, 0 écart** |
| **P2** | audit manquant + idempotence + `request.json()` | **3 P2** : P2-1 audit manquant (`route.ts:24-27`), P2-2 idempotence/`parDefaut` non exclusif (`route.ts:24-27`, DDL sans contrainte), P2-3 `request.json()` non gardé → 500 (`route.ts:19`) | **conforme, 0 écart** (mêmes 3 P2) |
| P3 | (non mémorisés) | 5 P3 : 0 test, 0 appelant/table non consommée, GET sans tri, exceptions DB → 500, décimales non bornées | — |

Antériorité croisée (non recomptée) : `docs/coord--report.md:835-838` (§66, « risque FAIBLE », mêmes 3 vigilances), `docs/coord-coord-20261230-020354-r9en-report.md:480-488` (famille, bornes + `request.json()`), `docs/coord-audit-configuration-initiale-20261230.md` §A (famille complète, 0 P1). Le REDO re-vérifie chaque point sur le code actuel.

## Preuves (chemin:ligne)

- `src/app/api/configuration-initiale/taux-tva/route.ts:8,16` (`verifierDroit` ×2), `:19` (`request.json()` nu — P2-3), `:24-27` (insert nu : sans audit — P2-1, sans `onConflict` — P2-2), `:11` (GET sans `orderBy`/`limit` — P3-3), `:26` (`taux.toString()`)
- `src/lib/autorisation.ts:269-271` : MATRICE `tauxTva` = `administrateur` seul (L/E/S)
- `src/lib/validation.ts:691-696` (`tauxTvaSchema` : `min(0).max(100)` `:693`, sans `multipleOf` — P3-5), `:739-751` (`validerCorps` → 400)
- `src/db/schema-metier.ts:933-939` (table `taux_tva`, PK `id` seule) ; `drizzle/0029_mise_en_marche_onboarding_devises_i18n.sql:45-51` (DDL : 0 contrainte d'unicité — P2-2)
- `src/lib/audit.ts:17-24` (convention journal) ; `src/lib/ecriture-auditee.ts:34` (`creerAvecAudit`, applicable : colonne `id` présente) — 0 import dans la cible
- `src/app/api/auth/login/route.ts:32-37` + `src/app/api/cles-api/route.ts:72-81` : `request.json()` → 400 (pattern absent de la cible)
- Grep `configuration-initiale/taux-tva` dans `src/` → **0 appelant** (P3-2) ; grep `parDefaut` → 2 occurrences, jamais lu (P2-2/P3-2) ; grep `tauxTva` → seulement 2 routes + schéma + MATRICE + test
- `src/lib/onboarding-validation.test.ts:22-29` : 2 assertions de feuille de style, 0 test de route (P3-1)
- `src/proxy.ts:8-73` : `configuration-initiale` hors `CHEMINS_PUBLICS` ; re-scan `docs/lock-*.md` : unique occurrence famille `lock-audit-hdz4-configuration-initiale.md` = **libéré** (libéré 2026-12-30T20:17:15+01:00) → 0 lock actif sur la cible

## Conclusion (REDO audit 17)

**NON, aucun P1.** RBAC le plus restrictif possible (administrateur seul, 2 handlers gardés, proxy session), bornes fiscales correctes (0..100 ; négatifs/NaN/Infinity refusés), zod sans mass assignment, requêtes Drizzle paramétrées, aucun secret ni effet de bord externe. **3 P2** (insert sans journal d'audit ; POST non idempotent + `parDefaut` non exclusif → doublons et défauts multiples ; `request.json()` non gardé → 500) et **5 P3** (0 test, table jamais consommée/0 appelant, GET sans tri ni pagination, exceptions DB → 500 non formaté, décimales du taux non bornées). Correctifs sous GO COORD1.
