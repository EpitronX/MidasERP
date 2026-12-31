# REDO — Audit 14 (P1 lecture seule) — `src/app/api/moi/paiements/route.ts`

- **id** : coord-20261230-004111-3ouu / audit 14 (redo)
- **ISO** : 2026-12-30T19:28:49Z
- **cible** : `src/app/api/moi/paiements/route.ts`
- **mode** : AUDIT P1 LECTURE SEULE — 0 modification de code, 0 commande npm, 0 git ; écriture limitée à ce fichier + `docs/coord-log.md`

## Re-scan anti-conflit (`docs/lock-*.md` statut ≠ libéré)

- Aucun lock (actif ou libéré) ne mentionne `moi/paiements` ni `src/app/api/moi/**` (grep `moi/` → 0 occurrence).
- Locks actifs recensés et cibles vérifiées : `lock-t050` (`src/lib/universign.ts`), `lock-t049` (`store/commandes/[id]`), `lock-t048g` (`openreplay.ts`), `lock-t048f-webhooks-universign-route`, `lock-t048e-limiteur-api-publique`, `lock-t048b` (`.env*`/compose), `lock-t047-documents-stockage-p2`, `lock-t046a`, `lock-t045`, `lock-audit-3ouu-adherents-route`, `lock-audit-3ouu-billets-route`, `lock-audit-4035-stripe-lib`, `lock-audit-efje-feature-flags`, `lock-audit-hdz4-chatter-mentions-lu`, `lock-audit-k3m9-webhooks-dispatch`, `lock-audit-hdz4-store-revue`, `lock-audit-hdz4-store-signalements-id`, `lock-t025`, `lock-audit-4b17-page-billets-id` — **aucun ne couvre la cible**.
- Verdict : **cible OK, audit conduit**.

## Constat détaillé

Route `GET` uniquement (aucun POST/PATCH/DELETE exporté). Chaîne : `obtenirSession` (cookie HMAC `session`, cf. `src/lib/autorisation.ts:281`) → contrôle `session.role !== "artiste"` → relecture en base de `utilisateurs.artisteId` via `session.userId` → filtre `paiements.artisteId = utilisateur.artisteId`.

### P1 — bloquants sécurité

**Aucun.**

- **Scoping anti-IDOR : OK.** `artisteId` n'est jamais pris du client : il est relu en base depuis `session.userId` (lignes 18-22) avant d'être appliqué au `where` (ligne 39). Aucun paramètre de requête n'influence le filtre → pas de contournement par `?artisteId=`.
- **Double couche auth : OK.** Couche 1 : `src/proxy.ts:81-84` refuse tout chemin non public sans jeton de session valide (HMAC + expiration + révocation). Couche 2 : la route re-vérifie la session et exige `role === "artiste"` (lignes 10-16). Le middleware RBAC centralisé (`src/lib/rbac-middleware.ts:13-16`) exclut volontairement `/api/moi/*` (accès scopé auto-géré) — conception documentée, non régressée ici.
- **GET pur : OK.** Aucune écriture, aucun effet de bord, aucun state-changing via GET.
- **Projection financière minimale : OK.** Projection limitée à `id`, `montantSaisi`, `montantCalcule`, `factureRecue`, `dateVersement`, `evenement.nom` (lignes 30-35). Les champs sensibles non nécessaires (`referenceFacture`, `devise`, `tauxChangeId`, `tauxApplique`, `role`, `version`) ne sont pas sélectionnés ; aucune fuite de données d'un autre artiste.

### P2

1. **Rôle/`actif` non revalidés dans la fenêtre des 12 h** (conforme à la divergence connue). Le contrôle `session.role !== "artiste"` (ligne 14) lit le rôle **dans le jeton HMAC**, jamais en base ; `utilisateurs.actif` n'est pas relu du tout. Un utilisateur désactivé ou changé de rôle conserve l'accès à ses paiements jusqu'à expiration du jeton (12 h max, `SESSION_DUREE_MS`, `src/lib/auth.ts:9`). La requête en base des lignes 18-22 ne sélectionne que `artisteId` — elle aurait pu servir de revalidation (`actif`, `role`) à coût quasi nul. Même modèle que `src/app/api/moi/evenements/route.ts` et `src/app/api/moi/documents/route.ts` (sœur à corriger en même temps si correction).

### P3

1. **GET non borné.** Aucun `.limit()` ni pagination sur la requête paiements (lignes 28-41) : un artiste avec un très gros historique reçoit une réponse non plafonnée. Volume aujourd'hui faible (paiements d'un artiste) → correctif optionnel : `.limit(500)` ou paramètre `?limite=`.
2. **Doublon avec `/mes-paiements`.** `src/app/mes-paiements/page.tsx:26-47` reproduit à l'identique la même relecture `artisteId` + la même projection/filtre/tri ; divergence possible si l'un des deux évolue sans l'autre. Extraire la logique dans une fonction partagée de `src/lib/` (et la tester) supprimerait aussi le constat P3-3.
3. **Aucun test.** Aucun fichier `src/app/api/moi/**/*.test.ts` ; la logique (scoping par `artisteId` dérivé de la session, absence de `artisteId` → `[]`) n'est pas extraite dans une fonction pure testable — pattern attendu par AGENTS.md (tests unitaires `src/lib/*.test.ts`).
4. **Exceptions DB → 500 non normalisé.** Aucun `try/catch` : une erreur Postgres propage jusqu'au handler Next.js qui renvoie un 500 générique, hors convention projet `{ error: string }` JSON (cf. « Erreurs JSON » AGENTS.md). Dégradation acceptable mais à harmoniser avec les autres routes.

### Info

- `!utilisateur?.artisteId` → `200 []` (ligne 24-26) : réponse vide plutôt qu'403 pour un compte sans artiste rattaché — cohérent avec les routes sœurs, pas une fuite (aucune donnée).
- Le rôle `artiste` n'a aucun droit dans la `MATRICE` (`src/lib/autorisation.ts`) : la route ne passe pas par `verifierDroit` **par conception** (self-service scopé), pas un oubli.
- Aucune modification de code proposée : audit lecture seule.

## Divergence vs. attentes du coordinateur

- **P1 connu : AUCUN** → **confirmé (0 P1)**.
- **P2 connu : rôle non revalidé 12 h** → **confirmé (P2-1 ci-dessus)**, étendu au champ `actif` non relu.
- Aucun écart supplémentaire en P1/P2 ; les P3 (4) sont des dettes de robustesse/maintenance sans impact de sécurité direct.

## Comptes

| Niveau | Nombre |
|--------|--------|
| P1     | 0      |
| P2     | 1      |
| P3     | 4      |
