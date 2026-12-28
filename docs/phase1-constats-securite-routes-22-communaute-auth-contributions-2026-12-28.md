# Constats sécurité — Routes lot 22 (communauté auth + contributions) — 2026-12-28

Périmètre (lecture seule, aucun correctif appliqué) :
- `src/app/api/communaute/auth/connexion/route.ts`
- `src/app/api/communaute/auth/deconnexion/route.ts`
- `src/app/api/communaute/auth/inscription/route.ts`
- `src/app/api/communaute/contributions/route.ts`
- `src/app/api/communaute/contributions/[id]/route.ts`
- `src/app/api/communaute/contributions/[id]/signalements/route.ts`
- `src/app/api/communaute/moderation/route.ts`
- `src/app/api/communaute/signalements/[id]/route.ts`

Contexte : endpoints espace communauté (registre), auth par cookie `session_communaute` (jeton HMAC signé `SESSION_SECRET`, durée 12h), hors `verifierDroit`/MATRICE ERP.

## Synthèse lot
- **Points positifs** : séparation cookie communauté/client ; jeton HMAC timing-safe + expiration ; validation Zod sur corps POST/PATCH ; messages d'erreur auth génériques (connexion) ; contrôle de propriété/rôle sur routes sensibles ; statut contribution non pilotable par client à la création (`soumis` par défaut) ; masquage 404 des contributions non publiées.
- **Risques transverses majeurs** : session stateless non révocable et non revalidée en DB (`actif`/rôle figés jusqu'à expiration 12h) ; absence de rate limiting/anti-abus sur endpoints publics/écriture (inscription, signalement, POST contribution) ; JSON invalide souvent non capturé => 500 non maîtrisé ; `id` UUID non validé sur routes `[id]` ; exposition plus large que nécessaire via `select()`/`returning()` complets (PII `signaleParEmail`, `motifDecision`, `contributeurId`, etc.) ; pas de pagination.

## Détail par route

### 1) `POST /api/communaute/auth/connexion`
- Auth/RBAC : endpoint public de login communauté ; vérifie email + mot de passe scrypt (`timingSafeEqual`), refuse si compte absent/inactif/mot de passe invalide.
- Validation : `identifiantsSchema` (email trim+email, motDePasse min 1) ; pas de borne max mot de passe ; `request.json()` sans garde.
- Exposition/erreurs : 401 générique anti-énumération ; 429 rate-limit ; succès renvoie `{ok, role, nomAffiche}`.
- Idempotence/état : émet nouveau jeton à chaque succès ; rate-limit mémoire local (5/15min) clé `communaute:${x-forwarded-for ?? "local"}:${email}`.
- Risques : **Élevé** session stateless non révocable/rôle+actif figés dans jeton ; **Moyen** rate-limit contournable/non distribué (XFF brut, mémoire process) ; **Moyen** DoS CPU scrypt (mot de passe non borné) ; **Faible** JSON malformé => 500 ; **Faible** normalisation email incomplète (pas de lowercase) ; **Info** absence de traçabilité sécurité.

### 2) `POST /api/communaute/auth/deconnexion`
- Auth/RBAC : aucun contrôle (idempotent). Supprime cookie `session_communaute`.
- Validation : aucune entrée lue.
- Exposition/erreurs : `{ok:true}` fixe, pas de donnée sensible.
- Idempotence/état : idempotent côté client ; suppression cookie via `cookies.delete(name)` sans options de portée explicites ; jeton non invalidé serveur (reste valide jusqu'à expiration).
- Risques : **Moyen** déconnexion client-only / jeton non révocable ; **Faible** CSRF logout forcé (mitigé par POST + SameSite=Lax) ; **Faible** suppression cookie potentiellement non symétrique aux attributs de pose ; **Info** pas d'audit.

### 3) `POST /api/communaute/auth/inscription`
- Auth/RBAC : endpoint public d'inscription ; crée compte puis session communauté (auto-login). Rôle forcé `contributeur`.
- Validation : `inscriptionCommunauteSchema` (email trim+email, motDePasse min 12, nomAffiche 1..100) ; pas de max motDePasse/email.
- Exposition/erreurs : 201 `{ok, nomAffiche}` ; 409 unicité email ; `request.json()` hors try ; erreurs non unicité relancées (500).
- Idempotence/état : non idempotent (INSERT) ; doublon email => 409.
- Risques : **Moyen** absence anti-abus/rate-limit sur inscription publique ; **Moyen** DoS CPU scrypt synchrone + mot de passe non borné ; **Faible** énumération email par message 409 ; **Faible** JSON invalide/erreurs => 500 non normalisé ; **Faible** normalisation email absente ; **Info** détection 23505 générique.

### 4) `GET|POST /api/communaute/contributions`
- Auth/RBAC : GET public liste seulement `publie` (filtre `type` optionnel) ; GET `?mine=1` et POST exigent session communauté ; pas de contrôle rôle ni revalidation DB compte.
- Validation : POST via `contributionCommunauteSchema` ; GET params permissifs (`mine` strict `"1"`, `type` invalide ignoré) ; pas de pagination.
- Exposition/erreurs : `select()` complet sur GET/POST (expose `contributeurId`, `motifDecision`, `vues`, etc.) ; JSON invalide => 500 ; erreurs DB non capturées.
- Idempotence/état : POST non idempotent (insert), statut par défaut `soumis` côté DB.
- Risques : **Moyen** session non revérifiée DB (compte désactivé encore valide jusqu'à expiration) ; **Moyen** absence anti-abus/quota sur POST ; **Faible** JSON invalide => 500 ; **Faible** sur-exposition champs (dont `motifDecision` en public) ; **Faible** absence pagination ; **Info** query params permissifs.

### 5) `GET|PATCH|DELETE /api/communaute/contributions/[id]`
- Auth/RBAC : GET publié public ; GET non publié réservé auteur ou modérateur (sinon 404 masqué) ; PATCH modérateur (transition statut) ou auteur propriétaire (édition contenu, repasse en `soumis`) ; DELETE auteur ou modérateur.
- Validation : PATCH modération `decisionModerationCommunauteSchema` ; PATCH auteur `contributionCommunauteSchema` ; `id` non validé UUID ; JSON non gardé.
- Exposition/erreurs : retourne ligne complète ; erreurs 400/401/403/404/409 cohérentes ; exceptions non capturées => 500.
- Idempotence/état : GET publié incrémente `vues` (effet de bord, non idempotent) ; PATCH modération sans machine d'états explicite ; PATCH auteur interdit si `publie/suspendu` ; DELETE physique sans condition de statut ; pas de verrouillage optimiste (last-write-wins, TOCTOU lecture/écriture).
- Risques : **Moyen** vues manipulables sans anti-abus ; **Moyen** session stateless sans revalidation `actif`/rôle ; **Faible** `id` non UUID => 500 ; **Faible** JSON invalide => 500 ; **Faible** exposition métadonnées internes sur publié ; **Faible** suppression physique d'une contribution publiée sans trace ; **Info** branche PATCH modérateur dépend de `typeof corps.statut === "string"` ; **Info** GET publié peut retourner `undefined` en concurrence suppression.

### 6) `POST /api/communaute/contributions/[id]/signalements`
- Auth/RBAC : aucun (endpoint public volontaire, commentaire code). 
- Validation : `signalementCommunauteSchema` (motif 1..200, description max 2000, email optionnel valide/`""`) ; `id` non validé UUID ; JSON non gardé.
- Exposition/erreurs : 404 si contribution inexistante ; 201 renvoie signalement complet (inclut `signaleParEmail`) ; erreurs techniques => 500.
- Idempotence/état : non idempotent (insert sans déduplication/clé idempotente) ; ne change pas le statut contribution.
- Risques : **Moyen** absence anti-abus/rate-limit sur endpoint public ; **Moyen** oracle d'existence des contributions non publiques (404 seulement si inexistante, pas si non publiée) ; **Faible/Moyen** signalement possible sur contribution non publiée (intention "publiée" non appliquée) ; **Faible** JSON invalide / UUID invalide => 500 ; **Faible** collecte/exposition PII (`signaleParEmail`) sans garde-fous visibles ; **Faible** pas de déduplication/traçabilité anti-abus.

### 7) `GET /api/communaute/moderation`
- Auth/RBAC : `verifierModerateur` (session + rôle `moderateur`) ; pas de revalidation DB compte/rôle.
- Validation : aucune entrée.
- Exposition/erreurs : `enAttente` en `select()` complet (toutes colonnes contributions) ; `signalements` projetés (sans `signaleParEmail`) ; pas de pagination ; erreurs non capturées => 500.
- Idempotence/état : GET lecture seule idempotent.
- Risques : **Moyen** révocation/désactivation modérateur non effective pendant 12h ; **Faible** incohérence commentaire "publiées" vs requête (signalements ouverts retournés quel que soit statut contribution) ; **Faible** exposition large `enAttente` ; **Faible** absence pagination/borne ; **Faible** gestion erreurs non maîtrisée ; **Info** pas de traçabilité d'accès.

### 8) `PATCH /api/communaute/signalements/[id]`
- Auth/RBAC : `verifierModerateur` uniquement (jeton) ; pas de revalidation DB.
- Validation : `decisionSignalementCommunauteSchema` (`traite|rejete`) ; `id` non validé UUID ; JSON non gardé.
- Exposition/erreurs : `.returning()` complet (inclut `signaleParEmail`) ; 404 si absent ; 400 validation Zod.
- Idempotence/état : update inconditionnel (pas de machine d'états, pas de condition sur statut courant) ; pas d'audit décision (`traitePar/traiteAt` absents) ; last-write-wins.
- Risques : **Moyen** exposition PII `signaleParEmail` dans réponse ; **Moyen** absence revalidation compte modérateur ; **Moyen** `id` non UUID => 500 non maîtrisé ; **Faible** JSON invalide => 500 ; **Faible** absence contrôle transition/traçabilité ; **Faible** pas de protection CSRF explicite (mitigation SameSite=Lax) ; **Info** erreurs DB/secret non localisées.

## Recommandations prioritaires (lot)
1. **P0** : ajouter anti-abus/rate-limit sur endpoints publics/écriture (connexion déjà partiel, inscription/signalement/POST contribution/vues).
2. **P0** : revalider compte communauté en DB sur actions sensibles (`actif`, rôle courant) ou mettre en place révocation/TTL court pour modérateurs.
3. **P1** : encadrer `request.json()` (400 contrôlé) et valider les `id` UUID sur toutes les routes `[id]`.
4. **P1** : limiter les projections (`select/returning`) aux champs nécessaires ; ne pas exposer `signaleParEmail`/métadonnées internes inutilement.
5. **P1** : corriger oracle d'existence sur signalement contribution (n'autoriser que contributions publiées ou réponse générique).
6. **P2** : pagination/limites sur listings/modération ; déduplication signalements ; machine d'états/audit décisions modération.
7. **P2** : harmoniser déconnexion/suppression cookie (attributs de portée) et ajouter journalisation sécurité minimale.

_Audit réalisé en lecture seule. Aucune modification de code appliquée._
