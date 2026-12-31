# REDO — Audit 25 : `src/app/api/parametres-financiers/route.ts`

- **ID** : `coord-20261230-004111-3ouu`
- **ISO** : 2026-12-30T20:38:47+01:00
- **Cible** : `src/app/api/parametres-financiers/route.ts` (lecture seule — aucun code modifié)
- **Nature** : refonte from scratch de la section « Audit 25 » détruite ; constats re-vérifiés sur le code actuel
- **Verrou** : `docs/lock-audit-hdz4-parametres-financiers.md` → **statut `libéré`** (2026-12-30T19:16:04+01:00) → cible **OK**, audit mené
- **Bilan** : **1 P1 / 2 P2 / 5 P3** — « P1 ? » = **OUI (1)**

---

## P1

### P1-1 — Écritures financières sans `audit_log` (insert/update nus)

- **Preuve** : `src/lib/previsionnel-tresorerie.ts:324-357` — `enregistrerParametresFinanciers` fait un `insert(...).returning()` (`:335-343`) puis un `update(...).returning()` (`:346-355`) **sans aucune journalisation** : ni `consignerAudit` (`src/lib/audit.ts:38`), ni `modifierAvecAudit` (`src/lib/ecriture-auditee.ts:70`, qui transactionne écriture + audit dans la même transaction). Appelée depuis la route `PUT` (`route.ts:29-33`).
- **Pourquoi P1** : la route modifie des **taux de réserve URSSAF/TVA et le profil d'organisation** (données explicitement financières, `schema-metier.ts:951-959`, `validation.ts:698-702` bornes 0..1) ; convention projet = « toute écriture critique » journalisée. La famille financière sœur (`budget`, `mouvements`, `paiements`, `cotisations`, `financements`) passe par `modifierAvecAudit` — ici **zéro trace d'auteur, rôle, IP ni valeurs avant/après** : une modification frauduleuse ou erronée des taux est indétectable après coup (le journal `audit_log` est immuable, `drizzle/0031_ajoute_audit_log_et_versions.sql:41-49`).
- **Correctif** (sous GO) : ajouter la colonne `version` (migration additive) + passer par `modifierAvecAudit`/`creerAvecAudit`, à **regrouper avec le GO `eaa3` Q11 déjà ouvert** (`docs/conflits.md` ligne 58 : « GO colonne `version` + `modifierAvecAudit` sur `parametres-financiers` ? — Écritures sans audit ni verrou optimiste »).
- **Divergence** : P1 **connu** (conflits.md #58, audit 25 d'origine) — non régressé, toujours présent à date ; ce redo le confirme, il n'est pas redoublé ailleurs.

## P2

### P2-1 — `request.json()` non gardé → 500 au lieu de 400

- **Preuve** : `route.ts:24` — `validerCorps(parametresFinanciersSchema, await request.json())` : le `await request.json()` est **hors garde** ; un corps absent, vide ou non-JSON (`SyntaxError`) lève avant le 400 structuré → réponse **500** générique par Next.js au lieu d'un `{ error }` 400 (convention : erreurs JSON `{ error: string }`, AGENTS.md).
- **Correctif** : `let corps; try { corps = await request.json() } catch { return 400 {error:"Corps JSON invalide"} }` (ou `request.text()` + parse).

### P2-2 — Filet RBAC central absent : `PREFIXES_RBAC` sans entrée pour le préfixe (fail-open documenté T-021)

- **Preuve** : `src/lib/rbac-middleware.ts:17-46` — aucune entrée `{ prefix: "/api/parametres-financiers", table: "parametresFinanciers" }` → `regles.length === 0` → `return null` (`:97-98`), **aucun blocage** alors que le commentaire `:4-8` promet des contrôles « indépendants et redondants par construction ». La route repose donc **seule** sur son propre `verifierDroit` (`route.ts:13,21`).
- **Fail-open documenté ?** **OUI** — déjà tracé **T-021/P2-1** (`w4n7`, rapport `docs/coord-coord-20261230-014900-w4n7-report.md`) et `ff3b` P2-3 ; **divergence notée** : `r9en` avait classé ce même constat **P1** sur cette route — ici **P2** retenu (défense en profondeur absente, **pas d'exploitation actuelle** : route protégée, MATRICE deny-by-default `autorisation.ts:99-103` — administrateur/gestionnaire lecture+écriture, pilotage lecture seule, `mc`/`artiste`/`editeur` absents ; chemin hors `CHEMINS_PUBLICS` → session exigée par le proxy). Déjà documenté → **ne pas recompter** comme nouveau.
- **Correctif** (périmètre partagé `rbac-middleware.ts`, sous GO) : entrée `{ prefix: "/api/parametres-financiers", table: "parametresFinanciers" }` + test de non-régression de couverture.

## P3

### P3-1 — Upsert non atomique sans contrainte de ligne unique + `limit(1)` non déterministe

- **Preuve** : `previsionnel-tresorerie.ts:329-344` — `select id … limit(1)` puis branche insert **ou** update (TOCTOU) : deux PUT concurrents peuvent insérer **deux lignes** « uniques » ; `obtenirParametresFinanciers` (`:307`) lira alors une ligne **arbitraire**. Aucune contrainte ne garantit l'unicité : `drizzle/0032_…sql:21-27` crée la table sans `UNIQUE`/index partiel — le commentaire route (`route.ts:9-11`) promet « table à une seule ligne » **non garantie en base**. `limit(1)` sans `ORDER BY` = non déterministe (`:307`, `:330-332`).

### P3-2 — Last-write-wins sans colonne `version` (pas de verrou optimiste)

- **Preuve** : `schema-metier.ts:951-959` — colonnes `id`, `profilOrganisation`, `tauxReserveUrssaf`, `tauxReserveTva`, `updatedAt` : **aucune `version`** ; l'UPDATE (`previsionnel-tresorerie.ts:346-355`) écrase silencieusement toute écriture concurrente (contrairement à `modifierAvecAudit`, `ecriture-auditee.ts:87-105`, qui renvoie `conflit`). → à fusionner avec le GO `eaa3` (conflits.md #58) et le P1-1.

### P3-3 — Réponse GET/PUT exposant `id`/`updatedAt` et taux `numeric` sérialisés en chaînes

- **Preuve** : `route.ts:17` et `:35` renvoient l'objet brut ; Drizzle/`numeric` postgres → **string** (`"0.12"`), `id` uuid et `updatedAt` (`updatedAt: null` par défaut si ligne absente, `previsionnel-tresorerie.ts:308-316`) exposés sans besoin côté client. Schéma de réponse non déclaré.

### P3-4 — Exceptions DB non interceptées → 500 non formatés

- **Preuve** : `route.ts:12-36` — aucun `try/catch` sur les appels `db` (`obtenirParametresFinanciers`, `enregistrerParametresFinanciers`) ; toute erreur Postgres (connexion, contrainte) remonte en **500 HTML/JSON générique** hors convention `{ error: string }` (AGENTS.md).

### P3-5 — Aucun test

- **Preuve** : grep `parametres-financiers|parametresFinanciers` sur `src/**/*.test.ts` → **0 match**. Ni validation zod, ni droits (401/403 pilotage), ni défauts GET, ni branche insert/update de l'upsert. Pattern projet attendu : logique pure dans `src/lib/` + stubs d'env (`vi.stubEnv`).

---

## Points conformes

- `verifierDroit(request, "parametresFinanciers", "lecture"|"ecriture")` en tête de GET et PUT (`route.ts:13,21`), retour du `refus` tel quel (401/403).
- `MATRICE.parametresFinanciers` deny-by-default (`autorisation.ts:99-103`).
- Corps validé par schéma zod (`validation.ts:698-702`) via `validerCorps` → 400 `{ error }`, bornes `0..1` sur les taux, enum de profil fermé.
- Chemin absent de `CHEMINS_PUBLICS` (`proxy.ts`) → session exigée dès le proxy.
- Aucune écriture `audit_log` à ardoise : le défaut est d'absence d'audit, pas d'audit falsifiable.

## Divergences (vs audit 25 d'origine / autres rapporteurs)

- **P1 connu** : écritures financières sans `audit_log` (conflits.md #58, `eaa3`) — **confirmé toujours ouvert**, pas de nouveau P1.
- **P2** : `request.json()` non gardé + filet `PREFIXES_RBAC` absent — **déjà documentés T-021/P2-1** (`w4n7`) et `ff3b` P2-3 ; divergence de niveaux : `r9en` classait le filet RBAC en **P1**, reclassé **P2** ici (justification en P2-2), conformément à l'audit 25 d'origine.
- Aucun autre écart : 1 P1 / 2 P2 / 5 P3 alignés sur la section détruite.
