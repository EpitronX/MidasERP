# REDO Audit 18 — `src/app/api/configuration-initiale/taux-tva/[id]/route.ts`

- **id** : coord-20261230-004111-3ouu
- **date ISO** : 2026-12-30T20:34:51+01:00
- **cible** : `src/app/api/configuration-initiale/taux-tva/[id]/route.ts` (57 lignes, 2 handlers : PATCH + DELETE)
- **type** : audit sécurité P1 lecture seule (redo — section initiale détruite)
- **lock** : `docs/lock-audit-hdz4-configuration-initiale.md` → **statut : libéré** (périmètre `src/app/api/configuration-initiale/**`, libéré le 2026-12-30T20:17:15+01:00) → cible abordable, audit mené. Aucun autre `docs/lock-*.md` ne couvre la cible (grep `taux-tva|tauxTva` : seul match dans ce lock).

## Résumé

**0 P1 / 3 P2 / 4 P3.** RBAC strictement administrateur, zod borné et requêtes Drizzle paramétrées : aucune faille d'autorisation, d'injection ou d'IDOR. Les trois écarts P2 connus sont confirmés : journal d'audit absent sur PATCH et DELETE, `request.json()` non gardé (500 sur corps malformé), PATCH partiel vide accepté → clause SET vide → erreur SQL 500.

## P1 — Aucun

- **RBAC (admin seul)** : `verifierDroit(request, "tauxTva", "ecriture")` (route.ts:12) et `verifierDroit(request, "tauxTva", "suppression")` (route.ts:42), appelés en **tête** de chaque handler, `refus` retourné tel quel (401/403). MATRICE `src/lib/autorisation.ts:269-271` : `tauxTva` n'accorde `["lecture", "ecriture", "suppression"]` qu'à `administrateur` — deny-by-default, aucun autre rôle. **Pas de proxy public** : route sous `/api/configuration-initiale/*` (session cookie), absente de `/api/public/*` et des proxies `/api/parametres-api/*` (grep : aucune autre référence à `configuration-initiale` dans `src/app/api`). ✔
- **Injection** : `taux` validé `z.number().min(0).max(100)` puis `.toString()` (route.ts:24) ; `libelle` borné `.max(100)` (validation.ts:692) ; écritures Drizzle `.set({...}).where(eq(...))` entièrement paramétrées, aucun SQL brut, aucun `id` concaténé. Corps passé par `validerCorps` (safeParse zod, clés inconnues strippées par l'objet zod). ✔
- **`parDefaut` / `actif` en PATCH** : booléens zod bornés, aucun arbitraire. (Exclusivité de `parDefaut` : voir P3-2.) ✔
- **Aucune fuite d'information** : 404 `{ error: "Introuvable" }` identique pour id inexistant et (via UPDATE sans ligne retournée) id hors périmètre ; messages d'erreur zod renvoyés en JSON. ✔

## P2 — Constats

### P2-1 — Journal d'audit absent sur PATCH et DELETE (confirmé, connu)
Aucun appel à `consignerAudit` ni aux helpers `src/lib/ecriture-auditee.ts` : le PATCH est un `db.update(tauxTva).set(...)` nu (route.ts:22-26) et le DELETE un `db.update(...).set({ actif: false })` nu (route.ts:46-50). Toutes les routes homologues (`/api/artistes/[id]`, `/api/contacts/[id]`, `/api/lieux/[id]`, `/api/materiel/[id]`…) journalisent leurs écritures dans la même transaction.

**Applicabilité de `modifierAvecAudit` : NON applicable en l'état.** La table `taux_tva` (`src/db/schema-metier.ts:933-939`) ne déclare que `id, libelle, taux, parDefaut, actif` — **pas de colonne `version`** (ajoutée par la migration 0031 aux autres tables) alors que `modifierAvecAudit` exige le type `TableVersionnee` (`ecriture-auditee.ts:9`, `extraireVersion` ligne 22-28) et incrémente `version` (ligne 96). L'appel ne compile pas / échouerait sur `Ligne sans numéro de version exploitable`. `supprimerAvecAudit` (ligne 138) non plus : il fait un `delete` physique, or ce DELETE est une **désactivation** (`actif = false`, commentaire route.ts:35-37).
**Correctif** : soit ajouter `version` à `taux_tva` (migration additive) et migrer la route vers `modifierAvecAudit`, soit journaliser manuellement via `consignerAudit(tx, request, { action: "modification", table: "tauxTva", entiteId, avant, apres })` dans une `db.transaction` (requête SELECT avant + UPDATE dans la même transaction, motif `creerAvecAudit`/`ecriture-auditee.ts:34-52`). Impact : un changement de taux de TVA ou une désactivation laisse **zéro trace** dans le journal d'audit — données comptables engageantes.

### P2-2 — `request.json()` non gardé (confirmé, connu)
route.ts:15 : `await request.json()` évalué sans `try/catch`. Corps vide, non JSON ou `Content-Type` absent → exception → **500** au lieu de **400** `{ error }` (convention AGENTS.md). Pattern correct déjà présent dans le projet : `src/app/api/documents/[id]/route.ts:56-61` (try/catch → 400 `"Corps JSON invalide"`). Correctif : envelopper le parse, ou helper partagé renvoyant `null` sur parse invalide → 400.

### P2-3 — PATCH partiel vide accepté → clause SET vide → 500 (confirmé, connu)
`tauxTvaSchema.partial()` (route.ts:15) accepte `{}` (tous les champs deviennent optionnels). Destructuration route.ts:21 : `taux === undefined` → le spread conditionnel n'apporte rien, `reste` vide → `.set({})` (route.ts:24). Côté Drizzle, `buildUpdateSet` (`node_modules/drizzle-orm/pg-core/dialect.js:100-115`) filtre les colonnes sur `set[colName] !== void 0` → **0 colonne** → `sql.join([])` vide → SQL `update "taux_tva" set  where "id" = $1 …` → **erreur de syntaxe Postgres → 500** (et non 400). Idem pour un corps `{ "cleInconnue": 1 }` (strippé par zod → `{}`).
Correctif : après validation, `if (Object.keys(validation.donnees).length === 0) return 400` — pattern déjà en place dans `src/app/api/documents/[id]/route.ts:66-71` et `src/app/api/webhooks/abonnements/[id]/route.ts:19`.

## P3

1. **Id non uuid → 500** : `eq(tauxTva.id, id)` avec un `id` non UUID (ex. `/api/configuration-initiale/taux-tva/abc`) fait lever Postgres `invalid input syntax for type uuid` → exception non capturée → **500** au lieu de **404**. Pas de validation du paramètre d'URL (contrairement à `contacts/[id]/anonymiser/route.ts:10` qui impose `z.string().uuid()`). Correctif : `idSchema.safeParse(id)` → 404/400 avant la requête.
2. **`parDefaut` non exclusif en PATCH** : un PATCH `{ "parDefaut": true }` met la ligne à `true` **sans remettre à `false` les autres lignes** (route.ts:22-26), et aucune contrainte d'unicité n'existe (grep `par_defaut` dans `drizzle/` : seule la colonne `0029_…sql:49`, pas d'index unique partiel ; grep `parDefaut` dans `src/` : seulement le schéma et la validation — aucune règle métier ailleurs). Résultat : plusieurs taux « par défaut » simultanés → ambiguïté dans les formulaires/comparaisons. Correctif : dans la même transaction, `update tauxTva set parDefaut = false where parDefaut = true and id != $id` avant l'écriture (ou index unique partiel `where par_defaut`).
3. **DELETE en 200 avec corps, convention 204** : route.ts:56 renvoie `NextResponse.json(resultat)` (200 + ligne entière) alors qu'AGENTS.md impose `supprimerParId` → **204** pour les suppressions. Nuance : c'est une désactivation (le corps « après » peut être justifié), mais la réponse diffère de la convention — soit passer en 204, soit documenter l'écart. Idem PATCH : 200 avec corps, cohérent avec le reste du projet ✔.
4. **Aucun test** : aucun `*.test.ts` ne mentionne `taux-tva` (grep sur `src/**/*.test.ts` : 0 match) ni `/configuration-initiale`. Logique pourtant testable extraite dans `src/lib/` (validation `partial`, garde PATCH vide, conversion `taux` numeric) absente — pattern attendu par AGENTS.md.

## Info

- **DELETE idempotent** : un second DELETE sur une ligne déjà `actif = false` renvoie 200 (la ligne existe toujours) — comportement cohérent avec la désactivation, pas de 404/409 artificiel. ✔
- **Pas de verrouillage optimiste** : sans colonne `version`, deux PATCH concurrents se écrasent silencieusement (dernier gagne). Conséquence de P2-1 (même remédiation : migration `version`).
- **`taux` numeric ↔ number** : conversion aller (`taux.toString()`, route.ts:24) et retour (Drizzle `numeric` → string dans le JSON) symétriques ; le client reçoit `taux` en **string**, à confirmer côté UI (hors périmètre de cet audit).

## Divergence avec le briefing connu

| Attendu | Constaté |
|---|---|
| P1 connu : **AUCUN** | **Aucun P1** ✔ |
| P2 : audit manquant | **Confirmé** (P2-1, PATCH + DELETE sans `consignerAudit`) |
| P2 : `request.json()` | **Confirmé** (P2-2, non gardé → 500) |
| P2 : PATCH vide | **Confirmé** (P2-3, `set({})` → SQL invalide → 500) |

Aucune divergence, aucun P1 nouveau. Fichier **non modifié** (lecture seule).
