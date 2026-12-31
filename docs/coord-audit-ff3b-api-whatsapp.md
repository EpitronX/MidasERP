# Audit lecture seule — `src/app/api/whatsapp-groupes/**` (ff3b)

- Owner lock : `coord-20261230-160427-ff3b` — lock `docs/lock-audit-ff3b-api-whatsapp.md` (`locké`)
- Date : 2026-12-31T04:17:45+01:00 (création lock) — audit réalisé juste après
- Branche : `phase-2-conception-design` — **lecture seule, aucune écriture de code, aucun npm/test**
- Mémoire disponible au lancement : `FreePhysicalMemory=8310984` (≈ 7,9 Go)

## 1. Périmètre

**Audité (routes)** : `src/app/api/whatsapp-groupes/route.ts` (GET, POST) +
`src/app/api/whatsapp-groupes/[id]/route.ts` (PATCH, DELETE) — glob `**` = 2 fichiers
(`git status --porcelain` sur le périmètre : propre ; seul `?? src/app/whatsapp-groupes/nouveau-groupe-form.tsx`
est non tracké, WIP d'autrui hors périmètre, déjà signalé par `lock-t084v1-whatsapp`).

**Contexte lecture seule** : `src/lib/autorisation.ts`, `src/lib/rbac-middleware.ts`, `src/proxy.ts`,
`src/lib/validation.ts`, `src/lib/api.ts`, `src/lib/ecriture-auditee.ts`, `src/app/whatsapp-groupes/nouveau/page.tsx`,
`src/components/barre-navigation.tsx`, `src/db/schema-metier.ts`.

**Non touché (interdits respectés)** : zones `contacts|documents|prospection|support|sav|webhooks|vitrine|store|finance`,
`src/lib/auth.ts`, aucun correctif, aucun `npm`/test exécuté.

**Étape 0 (lock)** : grep `whatsapp` dans `docs/lock-*.md` → 3 fichiers, tous inactifs :
`lock-t084v1-whatsapp` (`libéré`, commit `0827e1f`), `lock-t083g-secrets-garde` (`libéré`, commit `17e1b38`,
exclut explicitement `src/app/api/**`), `lock-t089-gardes-nouveau` (`annulé` par COORD1, requalification 2026-031).
Aucun lock `locké`/`locke` ne couvre `src/app/api/whatsapp-groupes/**` → lock ff3b créé.

## 2. Verdict par route

| Route                               | Droit appelé                                                                                                     | Cohérence MATRICE (admin seul) | Corps                                                                                         | `id` uuid                                                                                             | Erreurs JSON                    | Audit                                 | Verdict                                          |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------ | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------- | ------------------------------------------------ |
| `GET /api/whatsapp-groupes`         | `verifierDroit(…, "lecture")` (`route.ts:12`)                                                                    | ✓ admin seul                   | n/a                                                                                           | n/a                                                                                                   | ✓ (401/403 `{error}`)           | n/a                                   | **Conforme** (sans pagination — P3)              |
| `POST /api/whatsapp-groupes`        | `verifierDroit(…, "ecriture")` (`route.ts:20`)                                                                   | ✓                              | `lireCorps` (64 Ko) + `validerCorps(whatsappGroupeSchema)` → 400 `{error}` (`route.ts:23-34`) | n/a (colonne `id` absente du schéma zod → strip, pas d'injection)                                     | ✓                               | ✗ insert brut (`route.ts:36-39`)      | **Conforme sécurité / P2 audit**                 |
| `PATCH /api/whatsapp-groupes/[id]`  | `verifierDroit(…, "ecriture")` (`[id]/route.ts:18`)                                                              | ✓                              | `lireCorps` + `whatsappGroupeSchema.partial()` → 400 (`[id]/route.ts:27-38`)                  | ✓ `idSchema.safeParse` → 400 avant toute requête SQL (`[id]/route.ts:22-25`) → **aucun risque 22P02** | ✓ 400/401/403/404 `{error}`     | ✗ update brut (`[id]/route.ts:40-44`) | **Conforme sécurité / P2 audit + P3 corps vide** |
| `DELETE /api/whatsapp-groupes/[id]` | `verifierDroit(…, "suppression")` (`[id]/route.ts:57`) + re-contrôle dans `supprimerParId` (`src/lib/api.ts:23`) | ✓                              | n/a                                                                                           | ✓ `idSchema` → 400 (`[id]/route.ts:61-64`)                                                            | ✓ 400/401/403/404/409, 204 vide | ✓ `supprimerAvecAudit` (`api.ts:26`)  | **Conforme**                                     |

**IDOR** : la table `whatsapp_groupes` (`schema-metier.ts:694-719`) n'a aucune colonne propriétaire
(pas de `user_id`/`artiste_id`) : c'est une table de configuration globale, single-tenant, déjà restreinte
`administrateur` seul par la MATRICE (`autorisation.ts:124-126`). Le filtrage par ligne n'est pas
applicable ; le contrôle table-wide suffit. Pas d'IDOR possible.

**RBAC central (`rbac-middleware.ts:44`)** : préfixe `/api/whatsapp-groupes` → table `whatsappGroupes`
présent ✓ ; `droitPourMethode` (`GET→lecture`, `POST/PATCH→ecriture`, `DELETE→suppression`, lignes 77-90)
**strictement cohérent** avec les droits appelés par les routes ; appliqué par `proxy.ts:96-99` **avant**
la route (filet redondant, jamais substitutif — `verifierDroit` reste en place dans chaque handler).
Le form `nouveau` et les pages RSC passent par `proxy` (session obligatoire, hors `CHEMINS_PUBLICS`).

## 3. Constats

### P1

**Aucun P1.** Réponse à l'attente (étape 4) : **aucun rôle non-admin ne peut créer, lister, modifier ou
supprimer un groupe via l'API**. Pour `gestionnaire`, `mc`, `artiste`, `pilotage`, `editeur` :
double refus `403 {error:"Non autorisé"}` — d'abord `verifierRbacCentralise` dans `proxy.ts:97` (préfixe
présent, `estAutorise` = `false` hors administrateur), puis `verifierDroit` dans la route. `GET` liste
aussi bloqué → le formulaire `nouveau` (`"use client"`, `page.tsx:1`) peut s'afficher via URL directe
pour tout rôle authentifié (le lien de nav est filtré par rôle, `barre-navigation.tsx:56-58`), mais sa
soumission échoue : `fetch POST` → 403 → message générique « Impossible de créer le groupe. »
(`nouveau/page.tsx:31-33`). Aucune donnée lue, aucune écriture possible. L'annulation de T-089 ne crée
donc **pas** de faille d'écriture ; seule reste l'exposition cosmétique du formulaire (P3-1).

### P2

- **P2-1 — Création et modification non journalisées à l'audit, alors que la suppression l'est.**
  `src/app/api/whatsapp-groupes/route.ts:36-39` (insert brut) et
  `src/app/api/whatsapp-groupes/[id]/route.ts:40-44` (update brut) ne passent ni par `creerAvecAudit`
  ni par `modifierAvecAudit` (`src/lib/ecriture-auditee.ts:34,70`), alors que `DELETE` passe par
  `supprimerParId` → `supprimerAvecAudit` (`src/lib/api.ts:26`) et que les routes métier voisines
  (`evenements`, `paiements`, `budget`, `mouvements`, `financements`, `echeances`) utilisent les helpers
  d'audit. Conséquence : trace d'audit incomplète sur une table qui pilote des notifications externes
  (paiements sans facture, tickets support) — impossible de savoir _qui_ a créé/activé un déclencheur.
  _Justification P2 (pas P1)_ : aucune fuite ni escalation ; défaillance de traçabilité.
  **Recommandation** : basculer POST sur `creerAvecAudit` (compatible : table a une colonne `id`) ;
  pour PATCH, la table n'a pas de colonne `version` (`schema-metier.ts:694-719`) → migration additive
  `version` (comme 0031) puis `modifierAvecAudit`, ou à défaut `consignerAudit` manuel « avant/après ».

### P3

- **P3-1 — Formulaire `nouveau` visible par tout rôle authentifié (sans garde RSC).**
  `src/app/whatsapp-groupes/nouveau/page.tsx:1` (`"use client"`, aucun `estAutorise`/`redirect`) —
  cohérent avec l'annulation T-089 (requalification : conversion RSC = nouveau chantier sous GO).
  Impact : un `mc`/`artiste`/… atteint le formulaire par URL directe et reçoit une erreur générique
  (403 masqué, `page.tsx:31-33`). Aucune donnée ni écriture exposées (cf. P1).
  **Recommandation** : reprise T-089 en chantier dédié (layout serveur ou conversion Server Component) ;
  à défaut, afficher un message distinct « Accès réservé aux administrateurs » sur 403.
- **P3-2 — Aucun test de routes API pour ce module.**
  `src/app/api/whatsapp-groupes/**` : 0 `route.test.ts` (le pattern existe ailleurs, ex.
  `src/app/api/support/tickets/[id]/route.test.ts`). `src/lib/rbac-middleware.test.ts` ne contient
  **aucun cas** couvrant le préfixe `/api/whatsapp-groupes` (grep `whatsapp` : 0 match) alors que la
  règle est pourtant inscrite `rbac-middleware.ts:44`. `src/lib/whatsapp.test.ts` ne couvre que la lib
  d'envoi Meta, pas les routes.
  **Recommandation** : 1 test `route.test.ts` (401 sans session, 403 pour `gestionnaire`, 201 pour
  `administrateur`) + 1 cas dans `rbac-middleware.test.ts` (POST `/api/whatsapp-groupes` en `mc` → 403).
- **P3-3 — `PATCH` accepte un corps vide `{}` → risque de 500 non JSON.**
  `src/app/api/whatsapp-groupes/[id]/route.ts:32-38` : `whatsappGroupeSchema.partial()` réussit sur `{}`,
  puis `.set({})` (`[id]/route.ts:42`) produit une clause `SET` vide (comportement Drizzle non
  vérifiable ici — audit sans exécution) → erreur 500 plutôt qu'un 400 `{error}` conforme à la
  convention. **Recommandation** : exiger au moins une clé (`.refine(obj => Object.keys(obj).length > 0)`
  ou test `Object.keys` avant update) → 400 `{ error: "Aucune modification fournie" }`.
- **P3-4 — `GET` liste sans pagination.**
  `src/app/api/whatsapp-groupes/route.ts:15-16` : `select().from(whatsappGroupes)` sans `limit/offset`.
  Sans risque aujourd'hui (table de configuration, faible cardinalité, admin seul), mais non conforme
  aux pratiques de pagination ailleurs et croît sans borne si des groupes s'accumulent.
  **Recommandation** : `limit` par défaut (ex. 100) + paramètre `?limit=`.

### Info

- **Info-1 — Double contrôle du droit `suppression`** : la route l'appelle (`[id]/route.ts:57`) puis
  `supprimerParId` le re-vérifie (`src/lib/api.ts:23`). Redondance sûre (deny-by-default), rien à corriger.
- **Info-2 — Pas de `GET /api/whatsapp-groupes/[id]`** : la page `[id]` lit côté serveur (RSC, garde
  `17e1b38`). Absence de route cohérente avec l'architecture ; aucune action.
- **Info-3 — IDOR non applicable** : table de configuration globale sans colonne propriétaire
  (`schema-metier.ts:694-719`) + MATRICE admin seul (`autorisation.ts:124-126`) ; le contrôle
  table-wide est le bon niveau (rappel pour les futurs audits).
- **Info-4 — Incohérence commentaire schéma / route `DELETE`** : `schema-metier.ts:692-693` affirme
  « Pas de suppression physique … un groupe désactivé reste visible, `actif = false` », alors que
  `DELETE` supprime physiquement (`api.ts:26` → `supprimerAvecAudit`) et que le bouton de suppression
  a été conditionné au droit (T-084V1, commit `0827e1f`). Le commentaire semble dépassé.
  **Recommandation** : mettre à jour le commentaire (ou désactiver `DELETE` si l'intention est
  l'archivage logique uniquement) — clarifier avant toute évolution.
- **Info-5 — WIP non tracké hors périmètre** : `?? src/app/whatsapp-groupes/nouveau-groupe-form.tsx`
  (`git status --porcelain`) — fichier d'autrui, non édité ni verrouillé ici, signalé seulement.

## 4. Points forts

1. **Double couche RBAC réellement redondante** : `proxy.ts:96-99` (filet central, `rbac-middleware.ts:44`)
   - `verifierDroit` en tête de chaque handler — cohérents sur les 4 handlers (mêmes droits, mêmes tables).
2. **`id` validé en `idSchema` uuid avant toute requête SQL** dans PATCH et DELETE
   (`[id]/route.ts:22-25,61-64`) → pas de 22P02, 400 JSON propre.
3. **Validation de corps systématique** : `lireCorps` borné à 64 Ko (anti-DoS, T-063) +
   `validerCorps(whatsappGroupeSchema)` avec messages zod en français, tous en 400 `{error}`
   (`route.ts:23-34`, `[id]/route.ts:27-38`).
4. **Pas de fuite de secrets** : la réponse GET expose `id/nom/groupeId/actif/notifie*/createdAt`
   — `groupeId` est un identifiant de groupe Meta, pas une credential ; aucun token WhatsApp dans la table.
5. **Z-dérobage zod** : `whatsappGroupeSchema` est un `z.object` strict par défaut → `id`/`createdAt`
   injectés dans le corps sont stripés (pas de mass-assignment sur POST).
6. **401/403/404/409 en JSON `{error}`** partout, y compris le 409 FK de `supprimerParId` (`api.ts:31-37`).

## 5. Recommandations (ordre de priorité)

1. **P2-1** : journaliser POST/PATCH via `creerAvecAudit` (+ migration additive `version` pour
   `modifierAvecAudit`), en cohérence avec `DELETE` déjà audité et les routes métier voisines.
2. **P3-2** : ajouter `route.test.ts` du module + cas `/api/whatsapp-groupes` dans
   `rbac-middleware.test.ts` (le verrou est en place mais non testé).
3. **P3-3** : refuser un corps `PATCH` vide en 400 `{error}` (éviter le 500 Drizzle).
4. **P3-1** : traiter l'exposition du formulaire `nouveau` dans le chantier de requalification T-089
   (aucune urgence sécurité : l'API protège réellement l'écriture).
5. **P3-4 / Info-4** : pagination du GET ; clarification du commentaire « pas de suppression physique »
   vs `DELETE` réel.

---

**0 P1 / 1 P2 / 4 P3 / 5 Info**
