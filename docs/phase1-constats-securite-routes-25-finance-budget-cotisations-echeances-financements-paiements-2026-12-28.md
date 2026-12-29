# Constats sécurité — Routes lot 25 (finance: budget, cotisations, échéances, financements, paiements) — 2026-12-28

Périmètre (lecture seule, aucun correctif appliqué) :
- `src/app/api/budget/[id]/route.ts`
- `src/app/api/cotisations/[id]/paiement/route.ts`
- `src/app/api/echeances/route.ts`
- `src/app/api/echeances/[id]/route.ts`
- `src/app/api/financements/route.ts`
- `src/app/api/financements/[id]/route.ts`
- `src/app/api/paiements/[id]/route.ts`

## Synthèse lot
- **Points positifs** : RBAC `verifierDroit` présent en tête de handlers (deny-by-default) ; validation Zod via `validerCorps` sur les mutations ; `supprimerParId`/écritures auditées utilisées (`budget`, `echeances/[id]`, `financements/[id]`, `paiements/[id]`) avec verrouillage optimiste (`version`) et audit ; pas d'exposition de secrets évidente.
- **Risques transverses** : `id` route non validé UUID (500 DB possible) sur plusieurs `[id]` ; `request.json()` non gardé (JSON malformé => 500) sur plusieurs PATCH/POST ; validations métier incomplètes (montants négatifs/Infinity, statuts libres, dates format-only) ; GET listes sans pagination (`echeances`, `financements`) ; pas d'idempotence sur créations (POST échéance/financement) ; schémas PATCH avec reset implicite de champs optionnels omis (risque d'écrasement).

## Détail par route

### 1) `GET|PATCH|DELETE /api/budget/[id]`
- Auth/RBAC : lecture/écriture/suppression sur table `budget` (admin/gestionnaire écriture+suppression, mc/pilotage lecture selon matrice). DELETE via `supprimerParId`.
- Validation : PATCH `budgetSchema.extend(champVersion)` ; whitelist champs (`annee, poste, sens, montantPrevu, alerte`). `id` non validé UUID.
- Exposition/erreurs : 200/204/400/401/403/404/409 ; JSON malformé PATCH non capturé => 500 ; `id` invalide => 500 DB possible.
- Idempotence/état : PATCH non idempotent strict (version incrémentée) mais protégé concurrence optimiste ; DELETE idempotent en effet (2e appel 404).
- Risques : **Faible** `id` non UUID => 500 ; **Faible** JSON invalide PATCH => 500 ; **Faible** validation domaine lâche (`sens` libre, `montantPrevu` accepte valeurs extrêmes/Infinity) ; **Info** pas de portée par ligne (cohérent matrice table-wide) ; **Info** exposition objet complet.

### 2) `POST /api/cotisations/[id]/paiement`
- Auth/RBAC : `cotisations` écriture (admin/gestionnaire) ; pas d'API publique Bearer.
- Validation : pas de corps ; `id` non validé UUID ; préconditions: Stripe configuré, cotisation existante, non déjà payée (`datePaiement` null).
- Exposition/erreurs : 500 expose nom env manquant (`STRIPE_SECRET_KEY absent`) ; 404/409/200 `{url}` ; erreurs Stripe non capturées.
- Idempotence/état : aucune idempotence (chaque POST crée une session Checkout) ; garde partielle `datePaiement` seulement ; confirmation réelle déléguée webhook Stripe (hors périmètre). SEPA proposé.
- Risques : **Élevé** injection d'hôte via `request.headers.get("host")` utilisé pour `success_url`/`cancel_url` Stripe (phishing/redirection domaine contrôlé) ; **Moyen** double session/double encaissement possible (pas d'idempotency key, concurrence avant paiement) ; **Moyen** adéquation SEPA/statut "payée" à confirmer côté webhook ; **Faible** `id` non validé + montant converti via flottant (`Number*100`) sans garde 0/NaN/arrondi ; **Faible** message 500 révèle config ; **Info** pas de traçabilité/audit de création de lien.

### 3) `GET|POST /api/echeances`
- Auth/RBAC : lecture/écriture `echeances` (admin/gestionnaire écriture ; mc/pilotage lecture). Pas d'API publique.
- Validation : POST `echeanceSchema` (`libelle` 1..200, `dateEcheance` format `AAAA-MM-JJ` regex only, `montant` number nullable/optionnel sans borne/finite, `alerte` bool).
- Exposition/erreurs : GET renvoie toutes les lignes/colonnes sans pagination ; POST 201 objet complet ; JSON invalide POST => 500 non géré.
- Idempotence/état : POST non idempotent (insert UUID) ; création+audit transactionnels ; notification push après commit si `alerte` vraie (échec notifier peut donner création persistée + erreur réponse).
- Risques : **Faible** JSON invalide => 500 ; **Faible** montant sans borne/finite/négatif possible ; **Faible** date validée format-only ; **Faible** non-idempotence + notification post-commit ; **Info** GET sans pagination/filtre ; **Info** CSRF non explicite (dépend global).

### 4) `GET|PATCH|DELETE /api/echeances/[id]`
- Auth/RBAC : lecture/écriture/suppression `echeances` ; DELETE via `supprimerParId`.
- Validation : PATCH `echeanceSchema.extend(champVersion)` ; `id` non validé UUID ; JSON non gardé.
- Exposition/erreurs : 400/401/403/404/409/200/204 ; conflit version renvoie état actuel complet ; JSON invalide / id invalide => 500.
- Idempotence/état : PATCH verrouillage optimiste (version) ; mais sémantique PATCH réinitialise champs optionnels omis (`montant` -> null, `alerte` -> false si absents) ; DELETE 204 puis 404.
- Risques : **Moyen** `id` non UUID => 500 ; **Moyen** JSON invalide PATCH => 500 ; **Faible** montant sans finite/min métier ; **Faible** reset implicite de champs optionnels ; **Info** conflit renvoie ligne complète.

### 5) `GET|POST /api/financements`
- Auth/RBAC : lecture/écriture `financements` (admin/gestionnaire écriture ; pilotage lecture).
- Validation : POST `financementSchema` (`organisme` requis 1..200, montants number nullable/optionnel sans finite/min, `statut` string libre max 50, `alerte` bool).
- Exposition/erreurs : GET liste complète sans pagination (inclut montants/`version`/`rangAlerte`) ; POST 201 ; JSON invalide => 500 non géré.
- Idempotence/état : POST non idempotent, aucune unicité métier ; `creerAvecAudit` transactionnel.
- Risques : **Moyenne** validation numérique insuffisante pour montants financiers (négatifs/Infinity possibles) ; **Faible** statut libre (états métier non bornés) ; **Faible** JSON malformé => 500 ; **Faible** GET sans pagination ; **Info** doublons possibles (rejeu).

### 6) `GET|PATCH|DELETE /api/financements/[id]`
- Auth/RBAC : lecture/écriture/suppression `financements` ; DELETE via `supprimerParId`.
- Validation : PATCH `financementSchema.extend(champVersion)` ; `id` non validé UUID ; pas de garde JSON.
- Exposition/erreurs : 400/401/403/404/409/200/204 ; conflit version renvoie `{error, actuel}` complet.
- Idempotence/état : PATCH non idempotent (version++) avec verrouillage optimiste/audit ; écrase champs omis (`montant*` -> null, `statut` -> `"demande"`, `alerte` -> false).
- Risques : **Moyen** JSON invalide => 500 ; **Moyen** `id` non UUID => 500 ; **Faible** sémantique PATCH destructive pour champs omis ; **Faible** montants/statut sans bornes/enum ; **Info** exposition état complet en conflit.

### 7) `GET|PATCH|DELETE /api/paiements/[id]`
- Auth/RBAC : lecture/écriture/suppression `paiements` (admin/gestionnaire écriture ; pilotage lecture).
- Validation : PATCH `paiementSchema.extend(champVersion)` ; `id` non validé UUID.
- Exposition/erreurs : GET renvoie ligne complète ; PATCH 409 conflit renvoie état actuel complet ; DELETE 204/404/409 FK ; JSON invalide / UUID invalide / FK update non mappée => 500 possibles.
- Idempotence/état : PATCH non idempotent (version++) ; reconstruit objet complet avec défauts (`role/montants/ref/date -> null`, `factureRecue ?? false`) => écrasement si payload partiel ; DELETE réel audité.
- Risques : **Moyenne** écrasement silencieux champs par payload partiel (intégrité financière) ; **Moyenne** erreurs DB non maîtrisées (id non UUID, JSON invalide, FK PATCH non interceptée => 500) ; **Faible** validation montants/champs financiers insuffisante ; **Faible** exposition paiements complets au rôle `pilotage` (minimisation à confirmer) ; **Info** pas de RLS par enregistrement.

## Recommandations prioritaires (lot)
1. **P0** : remplacer la construction des URLs Stripe par une origine serveur de confiance (allowlist/config) — ne jamais utiliser `Host` header (`cotisations/[id]/paiement`).
2. **P1** : valider `id` UUID et encapsuler `request.json()` sur toutes les routes `[id]`/POST pour retourner 400 contrôlé.
3. **P1** : durcir validations financières (`montant` fini, >=0, bornes, arrondi centimes entier pour Stripe ; statuts enum).
4. **P1** : clarifier sémantique PATCH (partiel réel vs champs requis) pour éviter resets silencieux (`echeances/[id]`, `financements/[id]`, `paiements/[id]`).
5. **P2** : idempotence création (échéances/financements) et idempotency key + persistance session Stripe.
6. **P2** : pagination/filtres sur GET listes (`echeances`, `financements`).
7. **P2** : mapper erreurs FK/DB en 4xx contrôlés et éviter d'exposer noms d'env en 500.

_Audit réalisé en lecture seule. Aucune modification de code appliquée._
