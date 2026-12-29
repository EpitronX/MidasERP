# Constats sécurité — Routes lot 36 (releves bancaires ligne + jeton API publique) — 2026-12-29

Périmètre (lecture seule, aucun correctif appliqué) :
- `src/app/api/releves-bancaires/lignes/[id]/route.ts`
- `src/app/api/cles-api/jeton/route.ts`

Contexte COORD2 : inventaire complet des routes API montre que les autres routes candidates restantes (configuration-initiale/*, connecteurs-prospection/*) sont déjà couvertes par le lot 23 commité ; elles ne sont pas dupliquées ici.

## Synthèse lot
- 2 routes sensibles (finance/rapprochement bancaire, émission de jeton API publique).
- Points positifs : RBAC `verifierDroit` en tête sur la route de rapprochement ; validation Zod sur les deux routes ; schéma de rapprochement borne le statut et impose un lien unique quand `rapproche` ; émission de jeton par secret hashé (`verifierMotDePasse`) + réponse 401 générique ; scopes signés côté serveur depuis la clé DB.
- Risques principaux : pas de transaction/compensation sur rapprochement cotisation (incohérence d'état) ; pas de rate limiting / anti-bruteforce sur émission de jeton (endpoint public) ; parsing JSON/UUID non gardé => 500 ; coûts scrypt non bornés.

## 1) `PATCH /api/releves-bancaires/lignes/[id]`
- **Auth/RBAC** : `verifierDroit(request, "relevesBancaires", "ecriture")` puis `obtenirSession` pour `rapprocheParId`. Matrice: admin/gestionnaire écriture (pilotage lecture). Session cookie HMAC.
- **Validation** : `rapprochementLigneSchema` (`a_rapprocher|rapproche|ignoree`, UUID optionnels pour `cotisationId/donId`, `referenceFacture` max 200). Raffinement: si `rapproche`, exactement 1 lien. `id` route non validé UUID.
- **Exposition/erreurs** : 400 validation, 401/403 auth, 404 introuvable, 200 ligne complète (`returning()`). Exceptions non gérées: JSON invalide, UUID invalide, FK cotisation/don inexistante => 500.
- **Idempotence/état** : non idempotent (réécrit la ligne ; réécrit aussi `cotisations.datePaiement` à chaque rapprochement). Pas de verrouillage optimiste/version. Transitions d'état libres (pas de machine d'états). Deux écritures séparées (ligne puis cotisation) sans transaction.
- **Risques** :
  - **Moyen** — non-atomicité ligne/cotisation : ligne rapprochée mais update cotisation échouée (ou inverse) possible, sans rollback.
  - **Moyen** — dé-rapprochement/re-ciblage ne restaure pas `cotisations.datePaiement` de l'ancienne cotisation ; ancien paiement peut rester marqué payé.
  - **Moyen** — `datePaiement` écrasée même si déjà renseignée (le commentaire indique "si elle ne l'est pas déjà" mais le code ne conditionne pas).
  - **Faible** — `id` non UUID / JSON invalide / FK inexistante => 500 non maîtrisé.
  - **Faible** — concurrence last-write-wins (pas de version).
  - **Info** — réponse renvoie la ligne complète (données financières internes).
- **Recommandations** : transaction DB pour ligne+cotisation ; règle explicite de réversion/re-ciblage ; valider UUID/JSON en 400 ; vérifier existence des cibles ; garde de concurrence ; audit des rapprochements.

## 2) `POST /api/cles-api/jeton`
- **Auth/RBAC** : pas de session/RBAC (endpoint public registre, échange secret). Auth par possession du secret: charge clés actives du `clientId` (`revoqueeLe IS NULL`) puis `verifierMotDePasse` (scrypt). 401 générique "Clé invalide ou révoquée".
- **Validation** : `cleApiJetonSchema` (`clientId` UUID, `secret` min 1). Pas de borne max sur `secret`.
- **Exposition/erreurs** : 400 validation, 401 générique, 200 `{jeton, expiresAt, scopes}`. JSON invalide / hash corrompu / `API_PUBLIQUE_CLE_PRIVEE` absente => exception/500 non maîtrisée. `derniereUtilisation` mise à jour avant signature (incohérence si signature échoue).
- **Idempotence/état** : non idempotent (nouveau jeton à chaque appel valide, durée 1h) ; pas de révocation des jetons précédents (cohérent modèle). Pas d'audit d'émission.
- **Risques** :
  - **Élevé** — brute-force en ligne sans rate limiting/verrouillage/délai sur endpoint public d'échange de secret.
  - **Moyen** — oracle temporel partiel (coût scrypt variable selon nb/position des candidats).
  - **Moyen** — DoS CPU via `secret` très long (scrypt sans borne max).
  - **Moyen** — 500 non maîtrisé (JSON invalide, hash malformé, clé privée absente) ; `derniereUtilisation` marquée même si signature échoue.
  - **Faible** — scopes DB signés sans revalidation défense en profondeur.
  - **Faible** — pas de limite sur nombre de candidats clés actives par client.
  - **Info** — commentaire référence `src/proxy.ts` (absent) pouvant induire fausse hypothèse de protection.
- **Recommandations** : rate limiting/backoff par IP+clientId ; borne max secret ; garde JSON/erreurs 4xx/5xx contrôlées ; coût de vérification plus constant ; marquer usage après signature réussie ; re-filtrer scopes contre liste fermée ; audit émission sans logger secret.

_Audit réalisé en lecture seule. Aucune modification de code appliquée (GO requis)._
