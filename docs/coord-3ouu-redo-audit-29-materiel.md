# REDO Audit 29 — `src/app/api/materiel/route.ts`

- **ID coordonnateur** : `coord-20261230-004111-3ouu`
- **Horodatage (ISO)** : `2026-12-30T20:41:00+01:00`
- **Cible** : `src/app/api/materiel/route.ts` (28 lignes, GET/POST — lu intégralement)
- **Type** : AUDIT P1 LECTURE SEULE — 0 modification de code, 0 git, 0 npm ; écriture uniquement dans ce fichier + `docs/coord-log.md`
- **Motif** : re-création « from scratch » de la section « Audit 29 » détruite du rapport `docs/coord-20261230-004111-3ouu-report.md` (constatée encore présente aux lignes 1830-1888 au moment du scan, mais traitée comme perdue par le coordinateur → refaute complète)
- **Résultat** : **0 P1 / 2 P2 / 5 P3**

## 1. Re-scan locks (`docs/lock-*.md` statut ≠ libéré)

- Glob `docs/lock-*.md` + grep `materiel` : deux locks citent la cible —
  `docs/lock-audit-3ouu-materiel-route.md` → **`statut : libéré`** (2026-12-30T19:00:00+01:00, audit 29 livré) ;
  `docs/lock-audit-c411-materiel-route.md` → **`libéré`** (2026-12-30T18:35:00+01:00).
- Lock `lock-audit-4b17-materiel-id-route` = libéré et vise `materiel/[id]/route.ts` (fichier différent, hors périmètre).
- Aucun lock actif ne couvre `src/app/api/materiel/route.ts` → **cible non abordée, audit mené**.

## 2. Périmètre (contexte minimal)

Fichier cible + : `src/lib/autorisation.ts` (MATRICE `materiel` :104-108, `estAutorise` :277-279, `verifierDroit` :286-302), `src/lib/rbac-middleware.ts` (`PREFIXES_RBAC` :17-46 dont :33, `droitPourMethode` :77-90, `verifierRbacCentralise` :92-113), `src/lib/validation.ts` (`materielSchema` :234-239, `validerCorps` :739-751), `src/lib/ecriture-auditee.ts` :34-52, `src/db/schema-metier.ts` :418-428, `src/app/materiel/{page,materiel-form}.tsx` (appelants), `src/proxy.ts` (grep `materiel` → 0 dans `CHEMINS_PUBLICS`), greps `materiel` dans `drizzle/`, `src/**/*.test.ts`, `src/db/seed-demo.ts`. Contextes non audités.

## 3. P1

**NON — 0 P1.**

- **RBAC double couche** : `verifierDroit(request, "materiel", "lecture"|"ecriture")` en première instruction des 2 handlers (`route.ts:9,17` → 401 sans session / 403 hors MATRICE, deny-by-default) **et** filet middleware `{ prefix: "/api/materiel", table: "materiel" }` (`rbac-middleware.ts:33`) avec `droitPourMethode` GET→lecture / POST→ecriture cohérent avec les droits appelés (motif « middleware plus permissif que le helper » non avéré). Chemin absent de `CHEMINS_PUBLICS` (`proxy.ts`) → session exigée par le proxy. Route sans identifiant → pas d'IDOR ; aucun filtre `client_id` (isolation par conteneur, conforme AGENTS).
- **MATRICE** : `materiel` présente (`autorisation.ts:104-108`) — administrateur L/E/S, gestionnaire L/E, mc L/E ; `pilotage`/`artiste`/`editeur` absents → 403 (cf. P3-5).
- **zod strip** : `validerCorps(materielSchema, ...)` renvoie `validation.donnees` parsé (4 champs) → clés inconnues stripées → **pas de mass assignment** (`id`, `version`, `rangAlerte`, `origineImportId` non injectables). Échec → 400 `{ error }` (`route.ts:20-23`).
- **`creerAvecAudit` transactionnel** : `route.ts:25` → insertion + `consignerAudit` **atomiques dans la même transaction** (`ecriture-auditee.ts:40-52`). Aucune autre écriture dans ce fichier.
- **Injection** : Drizzle entièrement paramétré, aucune concaténation SQL, aucun paramètre de requête lu côté GET, réponses JSON pures.
- Candidat unicité `nom` calibré **P3** ci-dessous (table non financière, aucun `UNIQUE`, aucune intention documentée) → n'atteint pas le seuil P1.

## 4. P2 (2)

**P2-1 — `await request.json()` non gardé → 500 au lieu de 400 sur corps vide/non JSON.**
`route.ts:20` : aucun `try/catch` → `SyntaxError` sort du handler → 500 Next générique hors format `{ error }`, alors que la faute est côté client. Contraste : `src/app/api/auth/login/route.ts:36`, `src/app/api/contacts/route.ts:40`, `src/app/api/cles-api/route.ts:80` → 400 `{ error: "Corps JSON invalide" }`. Motif identique au chantier global `lireCorps()` (Question 25 c411).
**Preuves** : `route.ts:20` ; grep `try|catch` dans `src/app/api/materiel/**` → 0.

**P2-2 — GET liste non borné et sans appelant UI identifié.**
`route.ts:12` : `db.select().from(materiel)` sans `.limit()` ni filtre. Grep `/api/materiel` dans `src/` → uniquement `rbac-middleware.ts:33` et les appels **POST/PATCH** du formulaire (`materiel-form.tsx:23,75`) → **aucun appelant du GET** : la page RSC lit la DB directement (`src/app/materiel/page.tsx:8`). Surface API exposée inutilement (restreinte aux 3 rôles de la MATRICE).
**Preuves** : `route.ts:12` ; `materiel-form.tsx:23,75` ; `materiel/page.tsx:8`.

## 5. P3 (5)

**P3-1 — POST non idempotent, aucune unicité `nom` : double-clic/retry = doublon d'inventaire.**
`route.ts:25-27` : insert sans contrôle d'existence, sans `Idempotency-Key`, sans capture 23505 ; `schema-metier.ts:418-428` : PK seule, **aucune colonne/constrainte d'unicité** ; grep `materiel|UNIQUE` dans `drizzle/` → `0000:185` (création), `0029:65` (`origine_import_id`), `0031:29` (`version`) → **0 UNIQUE / 0 index unique sur `materiel`**. UI sans garde : `materiel-form.tsx` n'a **aucun état `enCours`/`disabled`** (grep → 0). Calibration : **P3** (table non financière, doublon supprimable, trace `audit_log`) — ni P1 (cotisations, trésorerie) ni P2 (adherents, intention d'unicité prouvée) ; `grep materiel src/db/seed-demo.ts` → 0 (aucune intention documentée).

**P3-2 — Exceptions DB non mappées → 500 hors format `{ error }` (GET et POST).**
`route.ts:12,25-27` : ni le `select` ni l'`insert` n'encadrent les erreurs Postgres (panne de base) → 500 générique sans `{ error }`. Table sans FK (`etat`/`localisation` en `text`, `origineImportId` sans `.references()`, `schema-metier.ts:418-428`) → pas de cas 23505/23503 propre ici. Motif récurrent P3 (audits 16-18, 22-28).

**P3-3 — `select()` complet du GET sans projection : expose `origineImportId`, `rangAlerte`, `version`.**
`route.ts:12` : métadonnées d'import interne et de verrouillage optimiste renvoyées telles quelles — aucune donnée sensible ; `version` est de toute façon nécessaire au PATCH optimiste côté client. Constat d'hygiène, pas de fuite.

**P3-4 — Zéro test pour la route.**
Grep `materielSchema|api/materiel` dans `src/**/*.test.ts` → 0 occurrence (seul `type: "materiel"` dans `onboarding-validation.test.ts:81`, hors sujet). Manquent : 401/403 par rôle, 400 corps malformé (chemin 500 du P2-1), 400 zod (`nom` vide), non-régression du journal d'audit. Helpers couverts ailleurs (`ecriture-auditee.test.ts`, `validation.test.ts`), pas les 2 handlers (motif T2 récurrent, tests unitaires seulement cf. AGENTS).

**P3-5 — `pilotage` n'a AUCUN droit sur `materiel` (incohérence MATRICE).**
`autorisation.ts:104-108` : seuls `administrateur`/`gestionnaire`/`mc` — `pilotage` (lecture seule KPI ailleurs : `budget:94`, `cotisations:83`, `mouvements:62`) reçoit 403 sur `/api/materiel`, alors que l'inventaire est un suivi non sensible et que la page `/pilotage` n'agrège pas `materiel` (grep → 0). Constat de cohérence : oubli ou choix ? → Question 28 restée ouverte chez c411 (MT6 Info, requalifié ici P3).

## 6. Points de contrôle sans constat

Validation (nom requis 1..200, etat/localisation ≤200 nullable, alerte booléen) ; requêtes paramétrées ; méthodes : seul GET/POST exportés → 405 natif sur PUT/DELETE de collection ; aucun secret/env lu, aucun effet de bord réseau ; noms/commentaires français, mapping camelCase→snake_case (conforme AGENTS) ; scoping : route sans identifiant, aucune ligne ciblée ; single-tenant sans filtre `client_id` (conforme) ; table sans colonne FK → motif « écriture hors RLS » des adherents non applicable ; journal conforme via `creerAvecAudit` ; zod strip → pas de mass assignment.

## 7. Divergences

- **P1 connu : AUCUN** — aucun écart avec l'audit d'origine ni avec l'antériorité c411 (Audit C : 0 P1).
- **P2 connus : `request.json()` non gardé + GET non borné** — identiques à l'audit 29 initial et concordants avec c411 (MT5 GET non borné = P2 ; MT8 `request.json` classé P3 par c411 → **requalifié P2** ici, par cohérence avec ma série).
- MT6 `pilotage` = Info chez c411 → **P3-5** ici (requalification, divergence notée).
- P3-1 (idempotence/unicité `nom`) : ajout non traité par c411, calibration P3 explicite (vs P1 cotisations / P2 adherents).

## 8. Conclusion

**P1 ? NON — 0 P1** sur `src/app/api/materiel/route.ts`. Modèle d'autorisation tient (double couche + MATRICE deny-by-default + zod strip + journal transactionnel). **2 P2** (corps JSON non gardé ; GET non borné sans appelant UI) et **5 P3** (unicité `nom`/idempotence, exceptions DB → 500, `select()` complet, 0 test, `pilotage` sans droit). Correctifs sous GO COORD1 : regrouper P2-1 avec le chantier `lireCorps()` ; Question 24 (bornage GET) ; Question 28 (`pilotage`).
