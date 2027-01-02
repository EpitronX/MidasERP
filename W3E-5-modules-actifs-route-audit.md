# W3E-5 — Audit RSI `src/app/api/modules-actifs/route.ts`

**Date** : 2026-12-31 (session audit)  
**Périmètre autorisé** : `src/app/api/modules-actifs/route.ts` uniquement  
**Fichiers modifiés** : `src/app/api/modules-actifs/route.ts` (créé — fichier absent)

## 1) Constat initial

- `src/app/api/modules-actifs/route.ts` **n'existait pas** (seul `src/app/api/modules-actifs/[slug]/executer/route.ts` était présent).
- La page `src/app/modules-actifs/page.tsx` consomme directement `listerModulesSouscritsDistant()` (Server Component) et applique déjà une garde de rôle `abonnementsModules:lecture` côté serveur.
- L'absence de la route GET `/api/modules-actifs` créait un trou d'API (pas d'endpoint REST listant les modules actifs/souscrits côté conteneur client).

## 2) Critères vérifiés

| Critère | Statut | Détail |
|---|---|---|
| Conventions FR, mapping Drizzle | ✅ | Commentaires FR, nommage cohérent avec le codebase (`resultat`, `refus`, `modules`). Aucun accès Drizzle direct (proxy registre). |
| Route GET `/api/modules-actifs` (liste modules) | ✅ | `export async function GET` ajouté. Retourne `NextResponse.json(resultat.modules)` (tableau) en succès. |
| Proxy vers registre central via `modules-client.ts` | ✅ | Utilise `listerModulesSouscritsDistant()` (aucun fetch direct, aucune duplication de logique). |
| `verifierDroit` en tête | ✅ | `verifierDroit(request, "abonnementsModules", "lecture")` en première instruction, retour immédiat de `refus` (401/403). Table alignée sur la MATRICE et sur la garde de la page (`abonnementsModules`). |
| Validation zod | ✅ N/A entrée | GET sans corps ni paramètre query : aucune donnée utilisateur à valider. La validation de la réponse registre est assurée dans `modules-client.ts` (`listeModulesSouscritsSchema` zod strict, déjà en place). |
| Repli non bloquant D13 | ✅ | En cas d'indisponibilité registre (`resultat.disponible === false`), retour `503` JSON `{ error: raison }` explicite (pas d'exception). Raisons bornées côté client (`non_configure`, `url_non_https`, `registre_injoignable`, `erreur_inconnue`). |
| TypeScript strict | ✅ | `npx.cmd tsc --noEmit --pretty false` → exit code 0 (aucune erreur). |
| ESLint | ✅ | `npx.cmd eslint "src/app/api/modules-actifs/route.ts"` → 0 erreur. (Note : `npm run lint` échoue sur des scripts racine préexistants `check-*.mjs/js`, hors périmètre.) |

## 3) Correctifs appliqués (auto)

1. **Création de `src/app/api/modules-actifs/route.ts`** :
   - GET protégé par `verifierDroit` (`abonnementsModules`, `lecture`).
   - Proxy via `listerModulesSouscritsDistant()` (`src/lib/modules-client.ts`).
   - Repli D13 non bloquant : 503 + `{ error: raison }` quand le registre est indisponible/non configuré/non HTTPS.
   - Réponse succès : tableau JSON des modules souscrits.

## 4) Constat hors périmètre (non modifié, à tracer)

- `src/app/api/modules-actifs/[slug]/executer/route.ts` (hors périmètre autorisé) :
  - **Pas de `verifierDroit`** : utilise `obtenirSession()` manuel + 401 seulement ; aucun contrôle RBAC table (AGENTS.md : « Chaque route API commence par `verifierDroit`... »). La page `/modules-actifs` filtre déjà par rôle, mais l'API directe reste accessible à tout utilisateur authentifié.
  - **Mojibake** dans commentaires/messages (`CA'tAc`, `A�`, `authentifiAc`).
  - **Pas de validation zod du segment `slug`** (le slug est passé tel quel à `executerModuleDistant` qui l'encode dans l'URL ; le registre valide côté serveur, mais une validation locale du format slug serait défensive).
  - **Validation zod partielle du body** présente (`executionSchema`), mais pas via un schéma partagé `src/lib/validation.ts` (cohérence mineure).
- `src/app/modules-actifs/page.tsx` / `module-actif.tsx` : mojibake visible dans les chaînes UI/commentaires (hors périmètre).
- **Sémantique "approuvés" vs "souscrits/actifs"** : la mission mentionne « liste modules approuvés » ; l'implémentation réelle/codebase expose les modules *souscrits/activés* pour le client (`listerModulesSouscritsDistant` → `/api/store/modules/mes-abonnements`). Le endpoint créé suit la sémantique codebase existante (source de vérité). À confirmer fonctionnellement si un endpoint "catalogue modules approuvés" distinct est attendu.

## 5) Risque résiduel / décision architecture (pending)

- **Aucun correctif architecture appliqué** (périmètre restreint). Point d'attention à arbitrer :
  1. Aligner `[slug]/executer/route.ts` sur le pattern `verifierDroit(request, "abonnementsModules", "ecriture"|"lecture")` (ou table dédiée) + valider `slug` (`z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(100)`) — changement de contrat d'accès (actuellement tout utilisateur connecté). **Validation humaine requise** (impact RBAC).
  2. Confirmer le contrat de réponse du GET (`[]` vs `{ modules: [] }`) selon consommateurs API publics/externes attendus.

## 6) Preuves

- `npm.cmd run lint -- "src/app/api/modules-actifs/route.ts"` : échec global dû à 17 erreurs préexistantes dans `check-all-import*.mjs/js` (racine, hors périmètre) ; la cible n'y figure pas.
- `npx.cmd eslint "src/app/api/modules-actifs/route.ts"` : **OK (exit 0, aucune sortie)**.
- `npx.cmd tsc --noEmit --pretty false` : **OK (exit 0, aucune erreur)**.
