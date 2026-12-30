# Redo Audit 22 — `src/app/api/evenements/route.ts`

- **ID** : redo-audit-22-evenements
- **ISO** : 2026-12-30T19:37:45Z
- **Coordonnateur** : coord-20261230-004111-3ouu
- **Cible** : `src/app/api/evenements/route.ts` (GET + POST)
- **Type** : audit P1 lecture seule (refait from scratch — section « Audit 22 » détruite)
- **Locks** : aucun lock actif (`statut ≠ libéré`) couvrant la cible. Vérifié :
  `grep "evenements" docs/lock-*.md` → seule occurrence : `lock-audit-c411-diffusion.md`
  (périmètre `src/lib/diffusion.ts` + routes consommatrices `diffusion/[id]` et
  `evenements/[id]/diffusion` — périmètre différent de `evenements/route.ts`, et ce
  lock est `libéré` cf. `docs/lock-rapport-bus-horodatages-20261230.md` L52).
  Locks sur `evenements/[id]/diffusion` : hors cible, libérés ou hors périmètre → OK.
- **Verdict** : cible auditable, 0 P1.

---

## P1 (bloquant) — AUCUN

Points contrôlés, tous conformes :

1. **RBAC deny-by-default + middleware** : `route.ts:14` et `route.ts:27` appellent
   `verifierDroit(request, "evenements", "lecture" | "ecriture")` et retourne `refus`
   tel quel. Double couche : `src/lib/rbac-middleware.ts:29` mappe `/api/evenements`
   → table `evenements` (matrice deny-by-default), invoqué par `src/proxy.ts:97`
   (`verifierRbacCentralise`) — redondant par construction avec la route.
2. **RLS `clauseResponsable` sur GET** : `route.ts:20` —
   `.where(clauseResponsable(obtenirSession(request), evenements.responsableId))`.
   `src/lib/rls.ts:31-37` : rôles filtrés `gestionnaire`/`mc` bornés à
   `responsableId IS NULL OR = session.userId`, rôles globaux non filtrés (vue
   intentionnelle). Absence de session → `undefined` mais `verifierDroit` a déjà
   refusé (401/403) avant.
3. **zod strip** : `validerCorps(evenementSchema, await request.json())`
   (`route.ts:30`) → `schema.safeParse` (`src/lib/validation.ts:743`) ; `z.object`
   zod strippe par défaut les clés inconnues, le body n'est jamais re-injecté tel quel.
4. **`creerAvecAudit` présent sur l'écriture** : `route.ts:35-40` →
   `src/lib/ecriture-auditee.ts:34-52` : INSERT + `consignerAudit` dans **une même
   transaction** (`db.transaction`) — écriture et trace d'audit atomiques.
5. **Aucune fuite d'erreur SQL non interceptée** attendue côté RBAC/validation
   (voir P2 pour les deux chemins d'erreur restants, explicitement hors P1).

## P2 (sérieux, connus — non régressés)

1. **`request.json()` non gardé** (`route.ts:30`) : un corps non-JSON (ou vide)
   lève une exception non catchée → 500 au lieu d'une 400 `{ error }`. Conforme à la
   divergence connue « P2 : request.json ».
2. **FK uuid inexistant → 23503 → 500** : `lieuId` / `responsableId` sont validés
   en format uuid (`validation.ts:38,41`) mais **l'existence** de la ligne référencée
   n'est pas vérifiée avant INSERT ; `creerAvecAudit` ne rattrape pas
   `estViolationContrainteFk` (contrairement à `supprimerAvecAudit`,
   `ecriture-auditee.ts:149-156`) → `23503` remonte en 500. Conforme à la
   divergence connue « P2 : FK 23503 ».

## P3 (mineur)

1. **POST non idempotent** : pas d'en-tête/paramètre d'idempotence ni de clé
   métier (nom+date) dédupliquée ; un retry réseau crée un second évènement.
   `notifier` / `declencherWebhook` rejouent donc aussi.
2. **Effets de bord hors transaction** : `creerLignesDiffusionPourEvenement`
   (`route.ts:42`), `notifier` (`:44`), `declencherWebhook` (`:50`) s'exécutent
   **après** la transaction `creerAvecAudit` : si l'un échoue, l'évènement existe
   déjà sans diffusion/notifications (pas de compensation ni de retry).
   À noter : si `notifier` ou le webhook lève, la route renvoie un 500 alors que
   l'écriture est déjà commitée — incohérence 500/état créé.
3. **`responsableId` sans contrôle de rôle** : `route.ts:39` accepte n'importe quel
   uuid valide sans vérifier (a) que l'utilisateur existe, (b) qu'il a bien le rôle
   `gestionnaire`/`mc` attendu d'un responsable. Un `administrateur` peut assigner
   un `artiste` comme responsable d'évènement ; le filtre RLS `clauseResponsable`
   sur ce rôle (`ROLES_FILTRES`) ne le protège alors plus comme prévu. Même schéma
   sur `artisteSchema.responsableId` et `contactSchema.responsableId` (contexte).
4. **GET non paginé** : `route.ts:17-23` sans `limit`/`offset`/cursor → liste
   complète, coût croissant avec le volume (pas de borne haute).
5. **Tests** : aucun test unitaire ciblé sur cette route (pattern du projet :
   logique pure testée dans `src/lib/`) ; couverture indirecte uniquement via
   `src/lib/rbac-middleware.test.ts:11,15,50,55` (chemin `/api/evenements`,
   GET/POST/OPTIONS, rôle inconnu → 403). La logique de route (pagination,
   effets de bord) n'est pas extraite ni testée.

## Info

- `evenementMajSchema` (`validation.ts:44`) étend `evenementSchema` — le PATCH
  `evenements/[id]/route.ts` (hors cible) hérite des mêmes caractéristiques P2/P3.
- Imports de la route : tous depuis `src/lib/` ou `@/db` — pas de logique métier
  inline.

---

## Divergence vs audit connu

| Sévérité | Attendu (P1 connu : AUCUN ; P2 : request.json + FK 23503) | Constaté | Écart |
|---|---|---|---|
| P1 | AUCUN | **0 P1** | aucun |
| P2 | `request.json()` non gardé ; FK 23503 → 500 | identiques (P2-1, P2-2) | aucun |
| P3 | — | 5 (idempotence, effets hors tx, responsableId, GET non paginé, tests) | nouveau détaillé, non bloquant |

**P1 ?** non (0 P1).
