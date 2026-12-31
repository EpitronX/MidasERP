# REDO — Audit 27 : `src/app/api/cotisations/route.ts`

- **ID** : audit 27 (redo)
- **ISO** : 2026-12-30T20:39:00+01:00
- **Coord** : coord-20261230-004111-3ouu
- **Cible** : `src/app/api/cotisations/route.ts` (périmètre fichier seul ; contexte lecture seule)
- **Résultat** : **1 P1 / 1 P2 / 5 P3**

## Anti-conflit (re-scan `docs/lock-*.md` statut ≠ libéré)

- Lock couvrant la cible : `docs/lock-audit-3ouu-cotisations-route.md` → **statut : libéré** (18:45, audit 27 livré) → non bloquant.
- Grep `cotisation` dans `docs/lock-*.md` : 4 fichiers cités — `lock-rapport-bus-horodatages-20261230` (table de synthèse, statut libéré pour la cible), `lock-audit-3ouu-materiel-route` (libéré), `lock-audit-3ouu-cotisations-route` (libéré), `lock-audit-c411-mouvements-route` (libéré, zone finance). **Aucun lock actif (≠ libéré) ne couvre `src/app/api/cotisations/route.ts`** → cible ouverte, audit conduit.

## P1

### P1-1 — Absence d'unicité `(adherent_id, annee)` : double cotisation possible (1 POST = 1 ligne)

- **Preuve DB** : `drizzle/0000_neat_darkstar.sql:124-130` crée `cotisations` avec PK `id` uniquement ; FK `cotisations_adherent_id_adherents_id_fk` (l.236) ; **aucune contrainte/index unique** sur `(adherent_id, annee)`.
- **Preuve grep** : `grep -ri "cotisations.*(unique|index)|unique.*cotisations|CREATE INDEX.*cotisations" drizzle/` → **0 occurrence** (migrations 0000→0031 vérifiées : 0031 ajoute seulement `version`).
- **Preuve applicative** : `route.ts:16-33` — le POST insère sans préalable `select` de contrôle ni `onConflictDoNothing` ; deux requêtes (double-clic, retry, deux onglets) produisent deux lignes pour le même adhérent/année.
- **Impact** : trésorerie et rapprochement bancaire faussés (deux cotisations rapprochables pour un seul paiement, `releves_bancaires_lignes.cotisation_id` — `drizzle/0025_ajoute_dons_et_rapprochement_bancaire.sql:27,38`). Concu connue : coord l79q / g2xx.
- **Correctif** : migration additive `ALTER TABLE cotisations ADD CONSTRAINT cotisations_adherent_id_annee_unique UNIQUE ("adherent_id","annee")` (+ gestion 409 côté route).

## P2

### P2-1 — `request.json()` non gardé : corps invalide → 500 au lieu de 400

- **Preuve** : `route.ts:20` — `validerCorps(cotisationSchema, await request.json())` est hors `try` : un corps non-JSON (ou vide) fait lever `SyntaxError` → exception Next.js → **500**, alors que la convention projet (AGENTS.md) impose `400 { error }` via `validerCorps`.
- **Correctif** : `try { ... } catch { return 400 }` ou helper de lecture de corps sûr.

## P3

### P3-1 — FK `adherent_id` inexistant → 500

- `route.ts:26-31` : aucun contrôle d'existence de l'adhérent ; la FK (`0000:236`) lève une erreur Postgres non interceptée (`estViolationContrainteFk` n'est utilisé que dans `supprimer/modifier` de `ecriture-auditee.ts:152`, pas dans `creerAvecAudit:34-52`) → 500 au lieu de 400/404.

### P3-2 — Montant non plafonné, `0` accepté

- `validation.ts:190` — `montant: z.number().nonnegative(...)` : **0 accepté**, aucun `max()` ; une cotisation à 0 € ou un montant aberrant passe la validation et part en base (`route.ts:29`).

### P3-3 — GET non paginé

- `route.ts:12` — `db.select().from(cotisations)` : table entière sans `limit`/`offset` ni filtre année/adhérent → réponse non bornée avec la croissance du fichier.

### P3-4 — Exceptions DB non interceptées → 500 générique

- `route.ts:8-34` : ni GET ni POST n'ont de `try/catch` : toute erreur Drizzle/Postgres (contrainte, connexion) remonte en 500 sans `{ error }` exploitable, contrairement au pattern `refus`/`400` du reste du projet.

### P3-5 — Aucun test sur la route

- `grep -l "cotisation" src/**/*.test.ts` → seulement `src/lib/rapprochement-bancaire.test.ts` (logique de proposition) et `src/lib/donnees-demo.test.ts` (données de démo) ; **0 test** de `route.ts` (validation, RBAC, unicité).

## Points conformes (vérifiés, non comptés)

- **RBAC double couche** : `rbac-middleware.ts:24` (`/api/cotisations` → table `cotisations`) + `verifierDroit` en tête de GET (`route.ts:9`) et POST (`route.ts:17`) → OK.
- **MATRICE** : `autorisation.ts:80-84` — `cotisations` présente (administrateur/gestionnaire/pilotage), deny-by-default respecté.
- **`creerAvecAudit` transactionnel** : `ecriture-auditee.ts:40` (`db.transaction` : insertion + audit atomiques) — utilisé en POST (`route.ts:26`).

## Divergence vs. attente du coordonnateur

- Conforme : **P1 connu** = unicité absente = double cotisation (conc. l79q/g2xx) → retrouvé tel quel ; **P2** = `request.json` → retrouvé ; **P3** = 5 → retrouvé (FK→500, montant, pagination, exceptions, tests). Aucune divergence.

## Comptage

| Niveau | Nombre |
|---|---|
| P1 | 1 |
| P2 | 1 |
| P3 | 5 |
