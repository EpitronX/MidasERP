# W3E-2 — Audit RSI (Couche 1) : routes `licence/verifier` & `brevo/reserver-envoi`

**Ordre** : `[ORDRE id=B4-RSI-W3E-2]` (COORD-B4 → sous-agent)  
**Périmètre audité (seuls fichiers autorisés)** :
- `src/app/api/licence/verifier/route.ts`
- `src/app/api/brevo/reserver-envoi/route.ts`

**Fichiers interdits** : non modifiés (aucun autre `src/**/*`, aucun `drizzle/**`, aucun bus/CRAFT-07). Lecture en lecture seule de helpers référencés uniquement pour comprendre les contrats (`cle-interne.ts`, `brevo-quota.ts`, `limiteur-cles-api.ts`, `limiteur.ts`, `registre-cache.ts`, `autorisation.ts`, `validation.ts`).

---

## 1) Synthèse

| Critère | `licence/verifier` | `brevo/reserver-envoi` |
|---|---|---|
| Conventions FR / mapping Drizzle | ✅ Conforme | ✅ Conforme |
| Méthode HTTP | ✅ `GET` | ✅ `POST` |
| Garde en tête | ✅ S2S `x-cle-interne` (timing-safe) avant toute lecture param/DB | ✅ Fail-closed clé interne + rate-limit + auth clé interne avant corps |
| `verifierDroit` session | ⚠️ Non applicable (route S2S registre, pas session cookie) — garde S2S correcte | ⚠️ Non applicable (route S2S registre) — garde S2S correcte |
| Validation zod | ✅ `validerCorps` + `z.string().uuid()` | ✅ `validerCorps` + `z.string().uuid()` + JSON invalide → 400 |
| HMAC `x-signature-client` | N/A | ✅ `createHmac(sha256)` + `timingSafeEqual` + contrôle longueur |
| Rate-limit | ✅ Quota partagé Postgres (600/min, fail-open DB) | ✅ Limiteur Postgres par IP source (fail-open DB) + enregistrement des échecs |
| Fail-closed secret absent | ✅ `refuserSiCleInterneInvalide` → 503 si clé absente/placeholder/courte | ✅ `BREVO_QUOTA_CLE_INTERNE` absent/placeholder/court → 503 ; `BREVO_QUOTA_SECRET_CLIENT` absent → signature refusée (401, fail-closed) |
| D13 repli non bloquant | ✅ 503 JSON sur erreur DB (jamais 500 HTML/stack) ; rate-limit fail-open ; consommateur `registre-cache` bascule sur repli borné | ✅ `reserverEnvoiBrevo` fail-closed sans throw (retourne décision) ; rate-limit fail-open DB |
| Erreurs `{ error: string }` / pas de fuite | ✅ | ✅ (refus quota garde aussi `autorise/raison/message` métier) |
| TypeScript strict | ✅ `npx.cmd tsc --noEmit` = exit 0 | ✅ |
| ESLint ciblé | ✅ `npx.cmd eslint <2 fichiers>` = 0 | ✅ |

**Correctif auto appliqué** : 1 (dans `brevo/reserver-envoi/route.ts`).  
**Point d'architecture en attente** : 1 (critère Ed25519/scope `licence:read` vs contrat S2S actuel).

---

## 2) `src/app/api/licence/verifier/route.ts`

### Constats conformes
- **S2S en tête (oracle fermé)** : `refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE")` appelé en tout premier (avant lecture du `clientId`, avant tout accès DB). Réponse identique 401/503 quel que soit le `clientId` pour un appelant non autorisé → pas d'oracle d'existence.
- **Auth timing-safe** : déléguée à `cle-interne.ts` (`timingSafeEqual`, contrôle longueur, refus placeholders/secret court).
- **Rate-limit** : `verifierDebitCleApi` (Postgres partagé, 600 req/min, clé fixe `systeme`/`licence`/`verifier`). Fail-open documenté si DB indisponible (cohérent D13 : ne pas bloquer les conteneurs légitimes).
- **Validation zod** : `clientId` extrait du query, présence vérifiée (400 `{ error }`), puis `validerCorps(z.string().uuid())`.
- **Fail-closed métier** : statuts actifs limités à `{"essai","actif"}` + contrôle `dateFin` dépassée → 403 JSON (le consommateur classe tout non-2xx en refus → désactivation immédiate, cohérent D13 côté consommateur).
- **D13 côté serveur** : `catch` global → 503 JSON `"Service indisponible, réessayez plus tard."`, aucun stack/HTML.
- **Pas de fuite** : messages génériques, pas de détail SQL/stack.
- **Drizzle** : schéma registre (`@/db/schema`), requêtes typées `select/from/where/limit`, pas de SQL brut.

### Écarts / observations (sans correctif)
1. **Critère mission « scope `licence:read`, jeton Ed25519 » — écart de spec vs architecture réelle (ARCHITECTURE PENDING).**  
   - La route est une route registre S2S interne (confirmé par AGENTS.md : « Routes plutôt propres au registre : `/api/licence/verifier`… » ; consommée par `src/lib/registre-cache.ts` via en-tête `x-cle-interne`).  
   - Le modèle Ed25519 + scope `licence:read` (`verifierDroitApiPublique`) s'applique aux routes `/api/public/*` (AGENTS.md), pas à ce endpoint S2S.  
   - **Aucune modification faite** : basculer sur Ed25519 casserait le contrat avec `registre-cache.ts` (et tout conteneur client). Décision d'architecture à trancher côté COORD/architecte (soit mettre à jour le critère RSI, soit migrer le contrat S2S + le consommateur + la doc).
2. **Critère mission « `verifierDroit` en tête »** : `verifierDroit` est le garde session (cookie) pour routes UI/API authentifiées. Inapplicable ici (pas de session). L'équivalent correct est `refuserSiCleInterneInvalide` déjà en tête. Aucune action.
3. **Mineur (non bloquant)** : le `clientId` manquant est contrôlé manuellement puis revalidé via `validerCorps` (légère redondance, sans impact sécurité/fonctionnel). Conservé pour lisibilité et message 400 explicite.

---

## 3) `src/app/api/brevo/reserver-envoi/route.ts`

### Constats conformes
- **Fail-closed clé interne** : `secretUtilisable(process.env.BREVO_QUOTA_CLE_INTERNE)` vérifié en tout premier → 503 avant rate-limit/corps/auth si absent, placeholder ou < 32 chars. Pas de fuite du nom de variable.
- **Rate-limit** : `estLimite` (Postgres, fenêtre 15 min / 5 tentatives, clé par IP `x-forwarded-for`/`x-real-ip`). Fail-open DB (documenté). Échecs enregistrés sur clé manquante, clé invalide, JSON invalide, signature invalide.
- **Auth clé interne timing-safe** : comparaison `Buffer` + `timingSafeEqual` avec contrôle de longueur.
- **Validation corps** : JSON parsé en try/catch → 400 `{ error }` (pas de 500 sur corps non-JSON) ; puis `validerCorps(corpsSchema, corps)` (zod, uuid).
- **HMAC client** : `verifierSignature` = HMAC-SHA256(`clientId`, `BREVO_QUOTA_SECRET_CLIENT`) comparé en temps constant ; refuse si signature/secret absents (fail-closed). Lie l'identité appelante au `clientId` déclaré (anti-usurpation inter-conteneurs).
- **D13 / robustesse** : `reserverEnvoiBrevo` encapsule toute la logique DB en try/catch + transaction et ne lève jamais (retourne une `DecisionQuota`), donc la route ne peut pas crasher en 500 non JSON sur cette voie.
- **Pas de fuite** : aucun détail interne/SQL dans les réponses.

### Correctif auto appliqué (sûr, dans le fichier autorisé)
- **Bug : raison `erreur` non gérée → `message: undefined` + statut 429 inadapté.**  
  - `reserverEnvoiBrevo` peut retourner `{ autorise:false, raison:"erreur" }` (état DB illisible / échec transitoire, fail-closed T-032). Le mapping `messages` ne contenait pas `erreur` et renvoyait `undefined` avec un statut 429.  
  - **Correction** : ajout de `erreur` dans le mapping typé (`Record<"client"|"compte"|"non_configure"|"erreur", string>`) + statut HTTP `503` pour `erreur` (transitoire, cohérent D13) vs `429` pour les plafonds. Le format de refus (`autorise`, `raison`, `message`) est conservé.

### Écarts / observations (sans correctif)
1. **Secret HMAC client absent → 401 (pas 503).** Fail-closed effectif (la requête est refusée), mais la sémantique HTTP diffère d'un "service mal configuré" (503). Le choix est explicitement documenté en commentaire dans le code (« ce n'est pas une erreur de configuration serveur (503), c'est un secret de signature côté registre »). Cohérent avec l'intention actuelle ; à revalider si on veut homogénéiser la sémantique "secret absent => 503".
2. **Rate-limit positionné avant auth clé interne** : protège contre le brute-force (souhaité) mais consomme le compteur sur trafic non authentifié depuis une même IP. Acceptable (fail-open DB, fenêtre courte). Aucun changement.
3. **Pas de `verifierDroit` session** : même justification que `licence/verifier` (route S2S). Garde réelle = clé interne + HMAC client.

---

## 4) Vérifications exécutées

- `npm.cmd run lint -- "src/app/api/licence/verifier/route.ts" "src/app/api/brevo/reserver-envoi/route.ts"` (script projet, lint global) : échecs hors périmètre dans des scripts racine `check-*.{js,mjs}` (préexistants, interdits). 
- `npx.cmd eslint "src/app/api/licence/verifier/route.ts" "src/app/api/brevo/reserver-envoi/route.ts"` : **0 erreur, 0 warning** (exit 0).
- `npx.cmd tsc --noEmit` : **exit 0** (aucune erreur TypeScript).

---

## 5) Architecture pending (à arbitrer, hors périmètre auto-fix)

1. **`licence/verifier` — contrat d'auth** : le critère d'audit demande « scope `licence:read`, jeton Ed25519 ». L'implémentation réelle est S2S `x-cle-interne` (cohérente avec registre interne + `registre-cache.ts`). Décision requise : (A) aligner le critère RSI sur le contrat S2S réel, ou (B) migrer vers Ed25519/scopes (impacte `registre-cache.ts`, provisionnement, docs, conteneurs clients) — **ne pas faire sans décision coord/architecte**.
2. **Sémantique 401 vs 503 quand `BREVO_QUOTA_SECRET_CLIENT` est absent** : fail-closed dans les deux cas ; arbitrage de convention à confirmer (le code actuel documente le choix 401).

---

## 6) Fichiers modifiés

- `src/app/api/brevo/reserver-envoi/route.ts` — gestion explicite du refus `raison: "erreur"` (message + statut 503 transitoire).
- `W3E-2-licence-brevo-routes-audit.md` — ce rapport.

Aucun autre fichier modifié.
