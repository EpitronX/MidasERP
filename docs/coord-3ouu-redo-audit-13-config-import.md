# REDO Audit 13 — `src/app/api/configuration-initiale/import/route.ts`

- **id** : coord-20261230-004111-3ouu
- **date ISO** : 2026-12-30T20:27:22+01:00
- **cible** : `src/app/api/configuration-initiale/import/route.ts` (137 lignes)
- **type** : audit sécurité P1 lecture seule (redo — section initiale détruite)
- **lock** : `docs/lock-audit-hdz4-configuration-initiale.md` → **statut : libéré** (périmètre `configuration-initiale/**`, libéré le 2026-12-30T20:17:15+01:00) → cible abordable, audit mené.

## Résumé

**0 P1 / 3 P2 / 4 P3 / 2 Info.** RBAC, zod borné, transaction + dryRun et injection sont sains. Les trois écarts connus sont confirmés : journal d'audit absent sur les 4 tables écrites, `request.json()` non gardé (500 sur corps malformé), idempotence absente (second POST = doublons).

## P1 — Aucun

- **RBAC** : `verifierDroit(request, "importsSoldeOuverture", "ecriture")` (route.ts:29). MATRICE `autorisation.ts:272-274` n'accorde `["lecture", "ecriture"]` qu'à `administrateur` — deny-by-default, aucun autre rôle. **Pas de proxy public** : la route est sous `/api/configuration-initiale/*` (session cookie), absente de `/api/public/*` et de tout proxy `/api/parametres-api/*` (grep : aucune autre référence à `configuration-initiale` dans `src/app/api`). ✔
- **zod borné** : `lignes: z.array(z.record(z.string(), z.unknown())).max(5000)` (validation.ts:736) ; chaque schéma de ligne borne ses chaînes (`.max(200)`, `.max(50)`, `dateSchema`). Aucun champ non borné. ✔
- **dryRun réel** : `dryRun: true` sort avant toute écriture (route.ts:61-69) ; `dryRun: false` passe par `db.transaction` unique (route.ts:78-128) — rollback atomique. ✔
- **Injection** : inserts Drizzle paramétrés (`.values(...)`), aucun SQL brut, aucun `order by`/`where` construit par concaténation ; messages d'erreur zod renvoyés en JSON. ✔
- **500 vs 400** : échecs de validation → 400 (route.ts:37-39, 71-76) ; erreurs DB → 500 (standard). Seul le corps malformé déroge (voir P2-2). ✔

## P2 — Constats

### P2-1 — Journal d'audit absent sur les 4 tables écrites (confirmé, connu)
La route insère en `tx.insert(...)` nu : `contacts` (route.ts:92-100), `adherents` (102-105), `materiel` (109-114), `mouvements` (117-123). Aucun appel à `creerAvecAudit`/`consignerAudit` (`src/lib/ecriture-auditee.ts`), alors que toutes les routes homologues (`/api/contacts`, `/api/adherents`, `/api/materiel`, `/api/mouvements`, `/api/contacts/import`) journalisent leurs créations dans la même transaction. Résultat : une reprise de soldes d'ouverture (écritures comptables initiales) laisse **zéro trace** dans le journal d'audit — alors que `imports_solde_ouverture` n'enregistre que le lot, pas les valeurs « après ». Impact : irréversibilité non traçable sur des écritures engageantes. Correction : appeler `consignerAudit(tx, request, { action: "creation", table, entiteId, apres })` par ligne insérée dans la transaction (ou `creerAvecAudit` par ligne).

### P2-2 — `request.json()` non gardé (confirmé, connu)
route.ts:35 : `await request.json()` est évalué **avant** tout `try/catch` (il n'y en a aucun). Un corps non-JSON (ou vide) fait lever une exception → réponse **500** au lieu de **400** `{ error }` exigé par la convention AGENTS.md (« Erreurs JSON : `{ error }` »). Correctif : envelopper le parse dans un `try/catch` renvoyant 400, ou lire via un helper qui renvoie `null` sur parse invalide.

### P2-3 — Idempotence absente (confirmé, connu)
Rien n'empêche d'envoyer deux fois le même payload en `dryRun: false` : chaque POST crée un **nouveau lot** (route.ts:79-87) et ré-insère toutes les lignes. Conséquence : **doublon de soldes d'ouverture** (contacts adhérents, matériel, mouvements de trésorerie — un second mouvement « Solde d'ouverture » au montant identique fausse la balance). Le commentaire « ré-exécutable » (route.ts:26-27) est donc trompeur : ré-exécutable ≠ idempotent. `origineImportId` trace le lot mais ne détecte aucun doublon (pas de contrainte d'unicité ni de garde `déjà importé`). Correctif : déduplication par hash du payload de lignes (ou contrainte unique partielle), ou refus 409 si un lot identique existe déjà.

## P3

1. **Aucun test de route** : seul `src/lib/onboarding-validation.test.ts` teste les schémas (bornes lignes). Aucun test de la logique route (dryRun sans écriture, rollback transaction, 400 sur 0 ligne valide, idempotence) — or la logique testable (validation ligne par ligne, tri valide/erreur) est encastrée dans la fonction POST et non extraite dans `src/lib/` (pattern attendu par AGENTS.md).
2. **Transaction longue sans garde-fou** : jusqu'à 5000 lignes insérées en boucle séquentielle dans une seule transaction (route.ts:89-125) — aucun plafond effectif au-delà de 5000, aucun contrôle de durée/timeout, pas de verrou contre deux imports concurrents. Risque de verrouillage prolongé des tables `contacts`/`mouvements`.
3. **Le lot lui-même n'est pas journalisé** : l'insert `imports_soldeOuverture` (route.ts:79-87) n'appelle pas non plus `consignerAudit` — même en corrigeant P2-1, l'opération d'import globale resterait sans entrée d'audit « creation ».
4. **Messages d'erreur agrégés sans chemin de champ** : `validerCorps` joint les messages par `", "` (validation.ts:747) sans le `path` zod, contrairement à `/api/contacts/import` qui préfixe `${path}: ${message}` — sur5000 lignes, les erreurs retournées sont difficilement localisables (le tableau `erreurs` porte l'index, mais pas le champ en faute).

## Info

- `obtenirSession(request)!` (route.ts:31) : non-null assertion sûre *in situ* car `refus` est rendu si la session est absente — mais l'ordre est implicite (aucun `if (!session)`), fragile si l'ordre des vérifications change.
- Réponse de succès (route.ts:130-136) : renvoie `importId`, compteurs et erreurs — structure cohérente avec le pattern `apercu` du dryRun. ✔

## Divergence avec le briefing connu

| Attendu | Constaté |
|---|---|
| P1 connu : **AUCUN** | **Aucun P1** ✔ |
| P2 : audit manquant | **Confirmé** (P2-1, 4 tables nu `tx.insert`) |
| P2 : `request.json()` | **Confirmé** (P2-2, non gardé → 500) |
| P2 : idempotence | **Confirmé** (P2-3, second POST = doublons) |

Aucune divergence, aucun P1 nouveau. Fichier **non modifié** (lecture seule).
