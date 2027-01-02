# W3E-1 — Audit RSI clés API (routes)

**Périmètre (autorisé)**
- `src/app/api/cles-api/route.ts`
- `src/app/api/cles-api/[id]/route.ts`
- `src/app/api/cles-api/jeton/route.ts`

**Hors périmètre (lecture seule contexte)** : `src/lib/cles-api-registre.ts`, `src/lib/jeton-api-publique.ts`, `src/lib/autorisation.ts`, `src/lib/cle-interne.ts`, `src/lib/api-publique-scopes.ts`, `src/lib/validation.ts`, `src/proxy.ts`, `src/lib/rbac-middleware.ts`, tests existants.

**Date** : 2027-01-01  
**Agent** : sous-agent W3E-1 (iceman-contributor-free)

---

## 1) Résumé exécutif

| Critère | Statut | Détail |
|---|---|---|
| Conventions FR / mapping Drizzle | ✅ | Noms FR, schéma `clesApi` mappé snake_case via Drizzle (`src/db/schema.ts`). Pas de modification de schéma. |
| Routes attendues | ✅ (corrigé) | GET/POST `/api/cles-api` ✅, POST `/api/cles-api/jeton` ✅, PATCH `/api/cles-api/[id]` ✅, **DELETE `/api/cles-api/[id]` manquant → ajouté** (alias du même handler de révocation). |
| `verifierDroit` en tête de route | ✅ (corrigé) | `route.ts` (GET/POST) et `[id]/route.ts` (PATCH/DELETE) : `verifierDroit` était présent mais placé **après** `refuserSiCleInterneInvalide` → réordonné en tête. `jeton/route.ts` : exception documentée (endpoint public authentifié par secret, sans session) — voir §4. |
| Validation zod via `validerCorps` | ✅ | GET (query `clientId`), POST (création), PATCH/DELETE (révocation), POST jeton : tous valident via `validerCorps`. |
| Lecture corps bornée (`lireCorps` T-063) | ✅ (corrigé) | `jeton/route.ts` utilisait déjà `lireCorps`. `route.ts` POST et `[id]/route.ts` utilisaient `request.json()` manuel → migrés vers `lireCorps`. |
| Proxy registre `cles-api-registre.ts` | ✅ | Liste/création/révocation/émission jeton via `REGISTRE_URL + CLIENT_ID + x-cle-interne`, timeout 5s, retour `undefined/false` sur erreur (D13). Utilisé par les routes client `src/app/api/parametres-api/cles/*`. |
| Émission jeton `jeton-api-publique.ts` | ✅ | `POST /api/cles-api/jeton` vérifie le secret (hash constant-time via `verifierMotDePasse`), refuse clé révoquée, met à jour `derniereUtilisation`, signe via `signerJetonApiPublique(clientId, scopes, cleId)`. |
| Fail-open D13 (registre non bloquant) | ✅ côté client | `cles-api-registre.ts` : try/catch + timeout + retour dégradé (pas de throw). Routes proxy `parametres-api/cles` renvoient 503 propre quand registre injoignable. |
| TypeScript strict / ESLint | ✅ | `npx tsc --noEmit` : 0 erreur. `npx eslint <3 fichiers>` : 0 erreur. |

---

## 2) Correctifs appliqués (auto)

### `src/app/api/cles-api/route.ts`
- Réordonnancement : `verifierDroit` placé **en tête** de GET et POST (avant `refuserSiCleInterneInvalide`), conformément au critère et au contrat des tests existants.
- POST : remplacement du `request.json()` manuel + try/catch par `lireCorps(request)` (borne T-063, format d'erreur homogène 400/413).
- Import : ajout de `lireCorps`.

### `src/app/api/cles-api/[id]/route.ts`
- Réordonnancement : `verifierDroit` en tête, `refuserSiCleInterneInvalide` ensuite.
- Corps : migration vers `lireCorps` (borne T-063).
- Ajout export `DELETE` (même handler que `PATCH`) pour couvrir le contrat « PATCH/DELETE `/api/cles-api/[id]` ». Le handler interne `gererRevocation` est partagé ; `PATCH` reste exporté (compat tests existants).
- Import : ajout de `lireCorps`.

### `src/app/api/cles-api/jeton/route.ts`
- Ajout try/catch global autour des accès DB/signature pour retourner un 500 JSON contrôlé (`{ error }`) au lieu d'une exception non formatée.
- Aucun `verifierDroit` ajouté (endpoint public par conception, auth par secret de clé API) — voir §4.

---

## 3) Vérifications exécutées

- `npx.cmd eslint "src/app/api/cles-api/route.ts" "src/app/api/cles-api/[id]/route.ts" "src/app/api/cles-api/jeton/route.ts"` → **0 erreur**.
- `npx.cmd tsc --noEmit` → **0 erreur**.
- `npx.cmd vitest run "src/app/api/cles-api/route.test.ts" "src/app/api/cles-api/[id]/route.test.ts"` → **2 fichiers / 11 tests PASS**.

Tests non modifiés (hors périmètre).

---

## 4) Constatations & points d'attention (architecture / pending)

1. **[P1-ARCHI] Tension auth S2S vs `verifierDroit` session sur les routes registre `/api/cles-api` (GET/POST/PATCH/DELETE).**
   - Les routes sont exposées comme S2S registre (commentaire « pas de session », proxy `/api/cles-api` dans `CHEMINS_PUBLICS` de `src/proxy.ts`, appelant `src/lib/cles-api-registre.ts` sans cookie de session, seulement `x-cle-interne`).
   - `verifierDroit` vérifie une session cookie (`session`) et renvoie 401 sans session. En l'état, un appel S2S pur (sans session navigateur) serait refusé par `verifierDroit` avant même la vérification de la clé interne. Les tests existants codifient ce contrat (attendent 401/403 de `verifierDroit`).
   - **Action prise** : aucun changement de contrat (conservation de `verifierDroit` en tête + clé interne) pour ne pas casser les tests/contrat existant. **Recommandation (pending validation humaine)** : clarifier le modèle d'auth — soit (A) route S2S pure = clé interne uniquement (comme `POST /api/sav/tickets`), soit (B) double mode comme `GET /api/sav/tickets` (S2S si clé interne + clientId, sinon session RBAC), soit (C) conserver double garde mais documenter que l'appelant S2S doit aussi porter une session (peu cohérent). À arbitrer.

2. **[P2-ARCHI] `POST /api/cles-api/jeton` sans `verifierDroit` ni clé interne.**
   - Par conception : endpoint public (registre) authentifié par le secret de la clé API (preuve de possession). Cohérent avec le commentaire et le proxy (`emettreJetonCleApi` poste `clientId + secret`). `verifierDroit` session serait bloquant et inadapté. **Exception assumée au critère « verifierDroit en tête ».**

3. **[P2] `nettoyerJetonsExpires()` (src/lib/jeton-api-publique.ts`, hors périmètre) semble stub/non fonctionnel.**
   - La fonction compare `expiresAt == maintenant` (égalité stricte) et contient un commentaire « Simplifié pour l'instant » ; le nettoyage réel des `jetons_revokes` n'est pas implémenté. Risque d'accumulation de lignes. **Non modifié (hors périmètre)** — à traiter en vague dédiée jetons.

4. **[P3] Encodage des commentaires FR.**
   - L'affichage PowerShell montre du mojibake sur les accents dans les commentaires existants ; le contenu source est traité en UTF-8. Aucune réécriture de commentaires réalisée pour éviter un churn/diff bruité sur fichiers sensibles auth.

5. **[INFO] Contrôle d'accès inter-tenant sur révocation.**
   - `[id]/route.ts` filtre bien par `id` ET `clientId` (`and(eq(clesApi.id, id), eq(clesApi.clientId, validation.donnees.clientId))`) avant révocation — OK (pas d'IDOR cross-tenant).

6. **[INFO] Secret clé API.**
   - Secret généré `randomBytes(32).base64url()`, stocké uniquement hashé (`hasherMotDePasse`), renvoyé une seule fois au POST — conforme.

---

## 5) Fichiers modifiés

- `src/app/api/cles-api/route.ts`
- `src/app/api/cles-api/[id]/route.ts`
- `src/app/api/cles-api/jeton/route.ts`

## 6) Fichiers NON modifiés (contrainte périmètre)

- `src/app/api/cles-api/route.test.ts` (existant, 7 tests) — non touché.
- `src/app/api/cles-api/[id]/route.test.ts` (existant, 4 tests) — non touché.
- `src/lib/cles-api-registre.ts`, `src/lib/jeton-api-publique.ts`, `src/lib/validation.ts`, `src/lib/autorisation.ts`, `src/lib/cle-interne.ts` — hors périmètre.

---

## 7) Verdict

**PASS (avec 2 points d'architecture à arbitrer humainement).** Les 3 routes cibles respectent les critères vérifiables (verifierDroit en tête sur routes sessionnées, validation zod/validerCorps, lireCorps borné, gestion erreurs `{ error }`, fail-open D13 côté registre-client, ESLint/TS propres). Le point bloquant à trancher côté architecture est la cohérence du double garde `verifierDroit` (session) + clé interne sur des endpoints déclarés S2S sans session. Aucune modification destructive, aucun fichier hors périmètre touché.
