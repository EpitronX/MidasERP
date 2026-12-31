# REDO Audit 16 — `src/app/api/configuration-initiale/entite/route.ts`

- **id** : coord-20261230-004111-3ouu
- **date ISO** : 2026-12-30T20:35:00+01:00
- **cible** : `src/app/api/configuration-initiale/entite/route.ts` (83 lignes)
- **type** : audit sécurité P1 lecture seule (redo — section initiale détruite)
- **lock** : `docs/lock-audit-hdz4-configuration-initiale.md` → **statut : libéré** (périmètre `configuration-initiale/**` dont `entite/route.ts`, libéré le 2026-12-30T20:17:15+01:00, constats consolidés) → cible abordable, audit mené. Re-scan `docs/lock-*.md` : aucune autre occurrence famille (`parametresEntite`, `configuration-initiale`, `*entite*`) à statut ≠ libéré.

## Résumé

**0 P1 / 3 P2 / 5 P3.** RBAC admin-only strict sur les 3 handlers, singleton sans identifiant (pas d'IDOR), zod borné, requêtes Drizzle paramétrées (aucune injection). Les trois écarts connus sont confirmés : écritures engageantes (SIRET, entité facturante, fin d'onboarding) sans journal d'audit, upsert select-then-insert non atomique sur table singleton sans contrainte en base, `request.json()` non gardé (500 sur corps malformé).

## P1 — Aucun

- **RBAC** : `verifierDroit(request, "parametresEntite", "lecture" | "ecriture")` en tête des 3 handlers (route.ts:13, 24, 65), refus retourné tel quel (401/403). MATRICE `autorisation.ts:262-268` : `parametresEntite` = **`administrateur` seul** en `lecture`/`ecriture` (« réservé à l'administrateur… engageant pour toute l'association (SIRET, TVA, écritures comptables initiales) ») — deny-by-default, aucun contrôle de rôle ad hoc, aucun autre rôle (ni `editeur`). ✔
- **Singleton sans IDOR** : aucun paramètre d'URL ni `id` en entrée, aucune écriture conditionnée par un identifiant client → pas de surface d'IDOR horizontal/vertical. Single-tenant (pas de filtre `client_id`, conforme AGENTS.md). ✔
- **Proxy** : route sous `/api/configuration-initiale/*`, hors `/api/public/*` → session cookie HMAC exigée (`CHEMINS_PUBLICS` de `proxy.ts:8` ne contient aucune entrée « configuration »). ✔
- **Validation zod** : PATCH via `validerCorps(parametresEntiteSchema, …)` → 400 `{ error }` (route.ts:27-30) ; schéma borné partout (`validation.ts:668-689` : `nom` min 1/max 200, tous les champs `.max()`, `email().email()`, `siteWeb().url()`, `deviseReference.length(3)`) ; zod strip les clés inconnues → **pas de mass assignment** (`route.ts:34-49` ne lit que `validation.donnees`, `id`/`onboardingTermineLe`/`misAJourLe` non injectables depuis le corps). ✔
- **Injection** : 100 % Drizzle paramétré (`select().from().limit(1)`, `insert().values()`, `update().set().where(eq(...))`), aucun SQL brut, aucune concaténation ; réponses JSON (pas de HTML). ✔
- **Divulgation** : aucun secret ni variable d'env lu ; le GET renvoie l'identité publique de l'association (nom, SIRET, adresse, devise), pas de donnée secrète. ✔
- **Cohérence fonctionnelle** : le PATCH n'écrit que `valeurs` + `misAJourLe` → `onboardingTermineLe` jamais écrasé (route.ts:34-49, commentaire :20-22 respecté) ; POST sans entité → 409 `{ error }` propre (route.ts:69-74) ; défauts `pays: "France"` / `deviseReference: "EUR"` alignés sur les défauts de colonnes (`schema-metier.ts:920,928`). ✔

## P2 — Constats

### P2-1 — Écritures engageantes (SIRET, entité facturante, fin d'onboarding) sans aucun journal d'audit (confirmé, connu)
`route.ts:51-57` (insert/update du PATCH) et `:76-81` (update du POST) passent par `db.insert`/`db.update` nus : **0 import** de `creerAvecAudit`/`consignerAudit` dans le fichier. Or les 19+ routes métier homologues (`contacts`, `adherents`, `budget`, `evenements`…) journalisent dans la même transaction (`ecriture-auditee.ts:34-52`), et la convention `audit.ts` impose une trace pour toute écriture critique. Conséquence : **impossible de tracer qui a modifié le SIRET, l'adresse ou l'entité facturante affichée sur les PDF, ni qui a marqué l'onboarding terminé** (champ d'impact comptable/fiscal). Réserve technique : la table n'a **pas** de colonne `version` (`schema-metier.ts:911-931`) → `modifierAvecAudit` inapplicable tel quel ; correctif possible : `creerAvecAudit` sur l'insert du PATCH + `db.transaction` + `consignerAudit` pour les deux updates.

### P2-2 — Upsert select-then-insert non atomique sur table singleton sans contrainte en base + `limit(1)` sans `ORDER BY` non déterministe (confirmé, connu)
`route.ts:32` (SELECT `limit(1)`) puis `:51-57` (INSERT si absent) **sans transaction, sans verrou, sans `ON CONFLICT`** : deux PATCH simultanés (double soumission, deux onglets) lisent « aucune ligne » tous les deux et insèrent → **2 lignes** dans `parametres_entite`. Rien ne l'empêche : le schéma (`schema-metier.ts:911-931`) et le DDL (`drizzle/0029_*.sql:18-35`) n'ont que la PK `id` — **aucun CHECK, aucune contrainte d'unicité, aucun trigger** malgré le commentaire « une seule ligne (singleton) ». Ensuite `GET` (`route.ts:16`) et les SELECT du PATCH/POST (`:32, :68`) font `limit(1)` **sans `ORDER BY`** → Postgres renvoie une ligne au hasard ; l'autre ligne reste périmée, jamais réconciliée → **deux « entités facturantes » concurrentes sur les PDF générés** (incohérence documentée D2). Atténuants (P2 et non P1) : admin seul, opération humaine rare, aucun risque de sécurité/contournement — c'est un risque d'**intégrité de configuration**. Correctif : contrainte singleton (migration additive) ou transaction avec verrou `FOR UPDATE`, + `ORDER BY mis_a_jour_le DESC` (ou `id`) sur les `limit(1)`.

### P2-3 — `await request.json()` non gardé → 500 au lieu de 400 sur corps vide ou non JSON (confirmé, connu)
`route.ts:27` : aucun `try/catch` autour de `request.json()` ; un corps vide/malformé lève `SyntaxError` qui sort du handler → 500 Next générique, hors format `{ error }` imposé par AGENTS.md (la faute est côté client). Contraste : `auth/login/route.ts` et `cles-api/route.ts` renvoient 400 `{ error: "Corps JSON invalide" }`. Correctif : `try/catch` → 400, ou helper de lecture sûr.

## P3 — Constats

### P3-1 — Aucun test pour la route
Grep `configuration-initiale/entite` dans `src/**/*.test.ts` : 0 test. Seules les feuilles de style zod sont couvertes (`onboarding-validation.test.ts:12-18` : `nom` requis, `nom` vide refusé — 2 assertions sur les 20+ champs). Non couverts : 401/403 (matrice admin), 400 sur champ invalide, upsert (création puis mise à jour sans écraser `onboardingTermineLe`), 409 du POST. Pattern AGENTS : logique extraite dans `src/lib/` + stubs d'env.

### P3-2 — Endpoint sans aucun appelant front
Grep `configuration-initiale/entite` dans `src/` : **0 occurrence** en dehors de la route elle-même (ni page assistant, ni `fetch`) — surface d'API active mais inutilisée (un admin peut l'appeler à la main, sans danger, RBAC correct).

### P3-3 — SIRET validé pour la longueur seule, `deviseReference` sans normalisation
`validation.ts:671` : `z.string().trim().max(20)` — un SIRET est **14 chiffres** (éventuellement espacé) : n'importe quelle chaîne ≤ 20 caractères est acceptée et stockée telle quelle dans l'identité affichée sur les PDF. `:688` : `deviseReference = length(3)` sans casse ni liste de devises → `"eur"` ou `"ZZZ"` passent (alors que `schema-metier.ts:925-928` en fait la devise de consolidation unique). Aucun helper de normalisation n'existe dans le codebase (grep `normaliserSiret` : 0). Correctif : regex `^\d{14}$` (nettoyée) + `toUpperCase`/enum de devises.

### P3-4 — Exceptions DB non capturées → 500 hors format `{ error }` sur les 3 handlers
`route.ts:16, 32, 51-57, 68, 76-81` : aucun `try/catch` ; coupure DB ou contrainte violée → 500 Next générique (masqué, pas de fuite de stack, mais hors `{ error: string }`). Même motif que les autres routes de la famille.

### P3-5 — `onboardingTermineLe` écrit mais jamais lu, et POST sans vérification des taux TVA
Grep `onboardingTermineLe` dans `src/` : 4 occurrences, toutes `schema-metier.ts` (définition + commentaires) et cette route — la colonne n'est lue **nulle part** : la « fin d'onboarding » tracée par le POST (`route.ts:76-81`) n'a aucun effet observable. Par ailleurs le commentaire (`route.ts:62-63`) annonce « étape finale, **après entité + TVA** » alors que le POST ne vérifie que l'existence de l'entité (`:68-74`), pas la présence de lignes `taux_tva` → l'onboarding peut être « terminé » sans aucun taux saisi. À trancher : soit lire la colonne (page assistant / garde), soit ne pas l'écrire, soit exiger `taux_tva` non vide.

## Points de contrôle sans constat (récapitulatif)

MATRICE `parametresEntite` admin seul + proxy session HMAC → auth conforme ; zod borné via `validerCorps` → 400 formaté, strip anti mass-assignment ; upsert préservant `onboardingTermineLe` → conforme au commentaire ; 409 de précondition propre ; Drizzle paramétré → aucune injection ; aucun secret/env lu ; réponses JSON sans divulgation ; commentaires/noms FR ; pas de filtre `client_id` (isolation infrastructure) ; écritures sans effet de bord externe (pas de quota, pas d'appel réseau) ; PATCH/POST idempotents en valeurs (seul `misAJourLe` bouge).

## Divergence vs attendu

- **P1 connu : AUCUN** → **confirmé, aucune divergence** (0 P1 relevé).
- **P2 connus : audit manquant + upsert non atomique + `request.json()`** → **les 3 confirmés tels quels** (P2-1, P2-2, P2-3), aucun P2 nouveau, aucun connu non retrouvé.
- **P3** : 5 relevés, tous de nature identique à la couverture connue de la famille (tests, appelant absent, format SIRET/devise, 500 DB, `onboardingTermineLe` orphelin) — pas de divergence.

## Preuves (chemin:ligne)

- `src/app/api/configuration-initiale/entite/route.ts:13,24,65` (`verifierDroit` ×3), `:27-30` (`validerCorps` → 400), `:27` (`request.json()` nu — P2-3), `:32,51-57` (select-then-insert sans transaction — P2-2), `:16,32,68` (`limit(1)` sans `ORDER BY`), `:51-57,76-81` (écritures sans `consignerAudit` — P2-1), `:68-74` (409 POST sans contrôle `taux_tva` — P3-5), `:78` (seule écriture de `onboardingTermineLe`)
- `src/lib/autorisation.ts:262-271` : MATRICE `parametresEntite` = administrateur seul
- `src/lib/validation.ts:668-689` (`parametresEntiteSchema` : `max(20)` SIRET `:671`, `length(3)` devise `:688`), `:739-751` (`validerCorps`)
- `src/db/schema-metier.ts:905-931` : singleton commenté, PK `id` seule, pas de colonne `version`, défauts `pays`/`deviseReference` ; `drizzle/0029_mise_en_marche_onboarding_devises_i18n.sql:18-35` : DDL sans contrainte d'unicité/CHECK
- `src/lib/ecriture-auditee.ts:34-52,70-117` (`creerAvecAudit`/`modifierAvecAudit`) — 0 import dans la cible
- `src/app/api/auth/login/route.ts` / `src/app/api/cles-api/route.ts` : `request.json()` → 400 (pattern absent de la cible)
- Grep `configuration-initiale/entite` dans `src/` → 0 appelant (P3-2) ; grep `onboardingTermineLe` → 4 occurrences, jamais lu (P3-5) ; grep `normaliserSiret` → 0 (P3-3)
- `src/lib/onboarding-validation.test.ts:12-18` : 2 assertions schéma, 0 test de route (P3-1)
- `src/proxy.ts:8` (`CHEMINS_PUBLICS` sans entrée configuration) ; re-scan `docs/lock-*.md` : seul lock couvrant = `lock-audit-hdz4-configuration-initiale.md` → **libéré**
