# Audit P1 (lecture seule) — `src/proxy.ts`

**Date :** 2026-12-30 · **Auteur :** sous-agent audit · **Nature :** lecture seule, aucun correctif appliqué.

**Mémoire libre au lancement :** `wmic OS get FreePhysicalMemory /Value` → `FreePhysicalMemory=4875520` → **4 875 520 KB (~4,65 Go)**.

---

## 1. Périmètre

- **Analysé intégralement :** `src/proxy.ts` (106 lignes).
- **Lectures de contexte immédiat (non modifiées) :** `src/lib/rbac-middleware.ts` (filet invoqué par le proxy), `src/lib/cle-interne.ts`, `src/lib/autorisation.ts` (sections `verifierDroit` / `verifierDroitApiPublique`), `next.config.ts` (cohérence en-têtes), inventaire `src/app/**/route.ts` et `src/app/*/page.tsx` (existence des routes), plus lectures ciblées de routes **allow-listées** pour vérifier « réellement publique » : `api/licence/verifier`, `api/health`, `api/docs`, `api/brevo/reserver-envoi`, `api/cles-api*`, `api/store*`, `api/communaute/moderation`, `api/public/demandes-amelioration`, `api/erreurs`, `repondre/[id]/page.tsx`, `store/*` (pages).
- **Zones interdites croisées — SIGNALÉES, NON ANALYSÉES :**
  - `webhooks` : entrées `proxy.ts:21` (`/api/stripe/webhook`), `proxy.ts:24` (`/api/webhooks/universign`), `proxy.ts:27` (`/api/webhooks/dispatch`) ; et `rbac-middleware.ts:45` mappe `/api/webhooks/abonnements` (présent en RBAC mais **absent** de `CHEMINS_PUBLICS` — voir Info I1).
  - `vitrine` : entrée `proxy.ts:29` (`/vitrine`) — page existe, non analysée.
  - `store/panier/commander` : couverte par le préfixe `proxy.ts:47` (`/api/store`), route `src/app/api/store/panier/commander/route.ts` existe — **non analysée** (voir Info I1).
  - `src/lib/auth.ts` : importé en `proxy.ts:2` (`verifierJetonSession`) — fichier non ouvert, conformément à la contrainte.
  - `support` : commentaire `src/app/api/cles-api/route.ts:19` citant `/api/sav/tickets` (non allow-listé) — signalé, non analysé (voir Info I1).
  - Affirmation d'audit « 404 avant contrôle d'autorisation ailleurs » : **non tranchée** (nécessiterait de sortir du périmètre).
- **Interdits respectés :** aucun npm/test/commit, aucune écriture hors de ce livrable, aucun PowerShell sur les fichiers.

---

## 2. Constats

### P1

Aucun. Le déni-par-défaut du proxy est réel (cf. §4) et aucune route sensible n'est exposée sans qu'un contrôle d'authentification ne soit démontré. Classement honnête : **0 P1**.

### P2

**P2-1 — `/api/licence/verifier` : allow-listée sans la moindre authentification (fuite d'information d'abonnements)**
- `src/proxy.ts:16` (allow-list) + `src/app/api/licence/verifier/route.ts:11-44`.
- **Justification :** la route accepte un simple `?clientId=` et renvoie `statut`, `palier`, `dateFin` et `options` de l'abonnement (`route.ts:38-43`), sans clé partagée, sans signature, sans rate-limit. `clientId` n'est *vérifié* nulle part : il n'est utilisé que comme clé de recherche (ligne 12-25). Sur le registre central (une base, tous les clients), tout appelant anonyme qui connaît (ou devine) un UUID clientId obtient l'état d'abonnement et le palier tarifaire d'un client. C'est exactement le point soulevé par l'audit précédent (« allow-listée ligne ~16 ») : **confirmé**. La route existe bien et est bien publique — c'est le « publiquement » qui pose problème : les autres entrées serveur-à-serveur du fichier (brevo, cles-api, dispatch) exigent au moins une clé partagée.
- **Recommandation :** exiger la clé interne ou une signature HMAC du clientId (même mécanique que `x-signature-client` de `api/brevo/reserver-envoi/route.ts:137-141`), ou au minimum un rate-limit + commentaire d'entrée dans `CHEMINS_PUBLICS`. Vérifier en parallèle si un UUID `clientId` est exposé publiquement (vitrine/portfolio, URLs) : dans ce cas, la sévérité passe à P1.

**P2-2 — `/api/cles-api` : allow-list « sans session » incompatible avec les routes, et commentaire faux**
- `src/proxy.ts:55-58` (commentaire + entrée) ; `src/app/api/cles-api/route.ts:23-28` (GET) et `:65-70` (POST) ; `src/app/api/cles-api/[id]/route.ts:22-26` (PATCH).
- **Justification (double) :**
  1. **Fonctionnel :** le proxy autorise ces chemins sans session « pour que le conteneur client appelle sans session », mais chaque handler appelle ensuite `refuserSiCleInterneInvalide` **puis** `verifierDroit`, qui exige impérativement le cookie `session` et renvoie 401 sinon (`autorisation.ts:291-294`). Un conteneur (pas de session) est donc toujours 401 après sa clé interne ; un navigateur (pas de clé interne) est 401 avant même la session. Aucun appelant pratique ne passe les deux garde-fous sur GET/POST/PATCH — l'entrée d'allow-list n'a d'effet que pour `/api/cles-api/jeton`, qui, elle, n'a **ni** clé interne ni session (authentification = secret de clé API, `route.ts:15-43`).
  2. **Commentaire faux (`proxy.ts:55-57`) :** « clientId vérifié dans la route elle-même, même principe que /api/licence/verifier et /api/brevo/reserver-envoi » est inexact sur les deux références : `licence/verifier` ne vérifie **rien** (cf. P2-1) et `brevo/reserver-envoi` vérifie une clé interne **et** une signature HMAC du clientId (lien appelant↔clientId), que `cles-api` n'a pas. C'est le « commentaire lignes ~55-57 serait faux » de l'audit précédent : **confirmé**.
- **Recommandation :** trancher le modèle d'authentification des routes `cles-api` (clé interne seule suffit-elle ? alors retirer `verifierDroit` de ces handlers *dans une évolution dédiée*), restreindre l'allow-list à `/api/cles-api/jeton` si le reste doit rester session, et réécrire le commentaire en décrivant le mécanisme réel de chaque sous-route.

### P3

**P3-1 — Fichiers statiques publics redirigés vers `/login` pour les visiteurs anonymes**
- `src/proxy.ts:105` (matcher n'exclut que `_next/static`, `_next/image`, `favicon.ico`) + `src/proxy.ts:84-90` (fallback redirection) ; `src/app/layout.tsx:14` (`manifest: "/manifest.webmanifest"`) et `:16` (`/favicon-32.png`) ; fichier `public/sw.js`.
- **Justification :** le middleware s'exécute avant la livraison des fichiers de `public/`. `manifest.webmanifest`, `favicon-32.png` et `sw.js` ne sont ni dans `CHEMINS_PUBLICS` ni exclus du matcher → un visiteur sans session reçoit un 302 vers `/login` (HTML) à la place du fichier : favicon cassé sur toute page publique, manifest/PWA inutilisable sur la vitrine. Aucun impact sécurité (pas de fuite), c'est une régression fonctionnelle des pages non authentifiées.
- **Recommandation :** exclure les fichiers statiques du matcher (`"/((?!_next/static|_next/image|favicon|sw.js|manifest.webmanifest|uploads).*)"`) ou ajouter les chemins statiques à l'allow-list. À confirmer en dev sur une session vide.

**P3-2 — `403` au lieu de `401` sur `GET /api/public/demandes-amelioration` (affirmation d'audit : confirmée, hors module)**
- `src/app/api/public/demandes-amelioration/route.ts:22-25` : `if (!session || !estAutorise(...))` → `403 "Non autorisé"` même quand **aucune** session n'existe. La convention du code est 401 = non authentifié, 403 = authentifié mais refusé (`autorisation.ts:293-299`), et le propre handler POST du même fichier renvoie bien 401 sans session jeton (`route.ts:53-57`) : incohérence interne.
- **Justification :** hors périmètre `src/proxy.ts` (signalé, non corrigé), mais vérifié parce que l'affirmation d'audit portait sur une route joignable grâce à l'allow-list `/api/public` (`proxy.ts:62`).
- **Recommandation :** découpler `!session` (→ 401) de `!estAutorise` (→ 403) dans le GET.

**P3-3 — Matching de l'allow-list par préfixe nu, sans frontière de segment (risque latent de contournement type `/vitrine*`)**
- `src/proxy.ts:73` : `pathname.startsWith(chemin)` sans exigence `pathname === chemin || pathname.startsWith(chemin + "/")`.
- **Justification :** aujourd'hui aucune route existante n'est capturée à tort (vérifié par inventaire : pas de page de premier niveau `vitrineX`, `storeX`, `loginX`, `communauteX`… ; `api/publications*`, `api/docs*`, `api/health*` n'existent pas), donc pas de faille active — mais toute future route du type `/store-admin`, `/vitrine-api`, `/api/publications` deviendrait **silencieusement publique**. À titre de contraste, le filet RBAC emploie la bonne forme (`rbac-middleware.ts:73-75` : égalité exacte ou préfixe suivi de `/`).
- **Recommandation :** matcher borné (frontière `/` ou `=`), ou distinguer explicitement entrées exactes vs préfixes (les préfixes légitimes étant `/vitrine`, `/repondre`, `/store`, `/api/store`, `/communaute`, `/api/communaute`, `/api/public`, `/uploads`).

**P3-4 — Aucune restriction de méthode HTTP dans le proxy ; le filet RBAC ignore certaines méthodes**
- `src/proxy.ts:70-101` : ni l'allow-list ni le contrôle de session ne regardent `request.method` (hors la regex POST de `proxy.ts:77`). `src/lib/rbac-middleware.ts:77-90` : toute méthode hors GET/POST/PUT/PATCH/DELETE (dont **HEAD**, OPTIONS, ou une méthode exotique) → `null` → le filet passe la requête.
- **Justification :** Next exécute le handler GET pour les HEAD non définis → un HEAD sur `/api/contacts` etc. contourne le filet RBAC alors même que la route s'exécute : la « redondance » promise aux lignes 93-95 est dégradée pour ces méthodes (les routes font encore leur propre contrôle, donc pas de faille démontrée — défense en profondeur seulement).
- **Recommandation :** dans `droitPourMethode`, traiter HEAD comme `lecture` (et éventuellement refuser les méthodes inconnues sur `/api/`).

**P3-5 — Commentaires du proxy à corriger pour précision (dette, pas de faille)**
- `src/proxy.ts:93-95` : « contrôle … sur **chaque** requête API adossée à une table connue » — faux au sens littéral : toute requête API entrant par `CHEMINS_PUBLICS` (`proxy.ts:73-75`) ne atteint jamais le filet. En pratique **aucun préfixe de `PREFIXES_RBAC` n'est allow-listé** (vérifié : recouvrement nul), donc rien n'est contourné aujourd'hui — mais le mot « chaque » induit en erreur au prochain audit.
- `src/proxy.ts:43-47` : « catalogue, fiche produit … visibles sans connexion » — le handler `GET /api/store` racine exige pourtant une session (`api/store/route.ts:11-13`) ; le catalogue réellement public est `GET /api/store/modules` (sans auth). Le commentaire décrit l'intention produit, pas le chemin exact.
- `src/proxy.ts:16` : seule entrée de l'allow-list **sans aucun commentaire** — or c'est la plus sensible (P2-1) : le lecteur ne peut pas voir qu'aucune auth n'existe « route elle-même ».
- **Recommandation :** aligner les trois commentaires sur le code (et surtout commenter la ligne 16 avec le mécanisme d'auth *réel*, qui est « aucun »).

### Info

**I1 — Zones interdites croisées (signalées, non analysées) + points à re-vérifier hors périmètre**
- `webhooks` : `proxy.ts:21,24,27` — allow-listées « authentifiées par signature » (non vérifié ici). De plus `rbac-middleware.ts:45` mappe `/api/webhooks/abonnements` vers une table RBAC (donc suppose une session) **sans** que ce chemin figure dans `CHEMINS_PUBLICS` : si cette route est appelée par un tiers externe, elle reçoit un 401 du proxy avant tout traitement ; si elle est appelée par un navigateur authentifié, cohérent. **À vérifier (zone webhooks interdite).**
- `store/panier/commander` : route existante couverte par le préfixe `proxy.ts:47` → joignable sans session par le proxy ; **non analysée** (zone interdite) — à vérifier qu'elle s'authentifie elle-même (`verifierDroit`), au même titre que les autres handlers `store/*` qui l'ont été (`revue`, `signalements`, `commandes` : OK vus).
- `support` : `api/cles-api/route.ts:19` présente `/api/sav/tickets` comme appelable « pas de session » or ce chemin n'est **pas** dans `CHEMINS_PUBLICS` → soit le commentaire est faux, soit un appel serveur-à-serveur reçoit 401. Zone support interdite : non analysé.
- Affirmation d'audit « 404 avant contrôle d'autorisation ailleurs » : **non vérifiable** dans le périmètre autorisé, donc non confirmée ni infirmée.
- `src/lib/auth.ts` : jamais ouvert (contrainte respectée) ; le proxy ne fait que **lire** le cookie `session` via `verifierJetonSession`.

**I2 — Redirection `/login` sans retour d'origine et méthode conservée**
- `src/proxy.ts:88-90` : `url.pathname = "/login"` conserve la query string mais n'enregistre pas la page demandée (pas de `?redirect=`) → après connexion, la destination initiale est perdue ; `NextResponse.redirect` par défaut en 307 conserve la méthode : un POST de formulaire vers une page protégée est re-joué contre `/login`. Inconvénient UX, pas de risque.

**I3 — Cohérence statique / volumes**
- `proxy.ts:32` (`/uploads`) : le répertoire `public/uploads/` n'existe pas dans le dépôt (créé par le volume Docker `uploads_data` au runtime) — cohérent avec l'architecture, note d'inventaire.
- `public/sw.js` : aucun enregistrement (`register`) trouvé dans `src/` — fichier orphelin, en plus du problème P3-1.

**I4 — Vérification rassurante sur les recouvrements**
- Aucun chemin de `CHEMINS_PUBLICS` ne préfixe un chemin de `PREFIXES_RBAC` (donc l'allow-list ne court-circuite jamais le filet RBAC aujourd'hui) ; aucune route de premier niveau ne « tombe » dans un préfixe public par accident (inventaire complet des pages et routes effectué).

---

## 3. Points forts

1. **Déni-par-défaut réel** (`proxy.ts:84-91`) : tout chemin non allow-listé → 401 JSON pour `/api/`, redirection `/login` pour les pages ; aucune route inconnue n'est ouverte par défaut. Une entrée oubliée = route bloquée, pas de faille.
2. **Allow-list commentée entrée par entrée** avec le mécanisme d'auth de chacune (clé interne, signature Stripe/Universign, cron secret, cookie communauté dédié) — traçabilité rare et utile (hors les écarts notés en P2/P3).
3. **Regex de réponse de questionnaire bornée et méthode-explicite** (`proxy.ts:68,77-79`) : `^/api/questionnaires/[^/]+/reponses$` limitée au POST — pas de préfixe ouvert, pas d'ouverture GET/DELETE.
4. **Filet RBAC solide quand il s'applique** (`rbac-middleware.ts`) : tables dérivées des vrais appels `verifierDroit`, frontière de segment correcte, rôles connus en liste fermée (`:60-67`), déni par défaut sur table inconnue, méthode→droit explicite, exclusions minimales et justifiées.
5. **Le proxy ne manipule ni jeton ni cookie** : lecture seule du `session` (HMAC 12 h via `verifierJetonSession`) ; aucune écriture de cookie, aucun jeton auto-signé, aucune réécriture d'URL (`rewrite`) qui pourrait masquer un chemin derrière l'allow-list.
6. **Cohérence des en-têtes de sécurité** : le proxy n'en pose aucun (c'est `next.config.ts` qui gère `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, avec les seules exceptions `/widget` (pas de XFO, iframe voulue) et `/billets/scan` (`camera=(self))`) — exactement ce qu'attendent le commentaire `proxy.ts:33-34` et AGENTS.md ; `/api/docs` renforce même les siens (`docs/route.ts:11-12`). Aucun conflit entre middleware et config.
7. **Validation affirmée sur les routes publiques citées** : `/repondre/[id]` refuse bien non-publié/non-public (`page.tsx:26-28`), `/api/health` ne révèle pas d'erreur SQL (`health/route.ts:10-18`), `/api/docs` est statique (`docs/route.ts:6`), la modération communauté passe par `verifierModerateur` (`communaute/moderation/route.ts:13`), la soumission store est volontairement ouverte mais en revue (`store/modules/route.ts:27-30`).

---

## 4. Analyse transversale (points demandés)

| Point | Constat |
|---|---|
| Ordre des vérifications | 1) allow-list → 2) regex POST questionnaire → 3) session → 4) filet RBAC → 5) `next()`. Aucune réécriture (`rewrite`) dans le fichier : l'allow-list est testée sur le `pathname` brut, donc pas de contournement par chemin réécrit. L'ordre est le bon (une route publique doit échapper à l'exigence de session, et le filet RBAC n'est jamais « à la place » du contrôle de route). |
| Méthodes HTTP | Aucune restriction dans le proxy ; la regex n'ouvre que POST ; le filet RBAC convertit GET→lecture, POST/PUT/PATCH→écriture, DELETE→suppression et **ignore** les autres (HEAD compris) — P3-4. |
| Fallback | Chemin inconnu non listé → refus (401 / redirection) : **déni-par-défaut**. À l'inverse, un chemin inconnu *commençant* par un préfixe public passerait (P3-3). |
| Cookies / jetons | Lecture du seul cookie `session`, vérifié hors ligne (HMAC, 12 h, cf. AGENTS) ; aucun jeton créé, modifié, ni défaut accepté. Les autres auth (clé interne, Bearer API, `session_communaute`, signatures webhook) sont portées par les routes, pas par le proxy. |
| En-têtes de sécurité | Aucun posé ici ; délégués à `next.config.ts` — cohérent (voir Points forts §3.6). |
| Cohérence `next.config.ts` | `X-Frame-Options: DENY` sauf `/widget` (omis volontairement) et `/billets/scan` (DENY + `camera=(self)`) ; le proxy expose justement `/widget` sans session (`proxy.ts:34`) et ne touche pas aux en-têtes : pas de contradiction. |

---

## 5. Recommandations priorisées

1. **(P2-1)** Sécuriser `/api/licence/verifier` : clé interne ou signature HMAC du clientId (+ rate-limit), ou restreindre l'allow-list à une version authentifiée ; vérifier l'exposition publique d'UUID `clientId` (reclassement possible en P1).
2. **(P2-2)** Trancher l'authentification de `/api/cles-api*` (modèle unique : clé interne **ou** session), restreindre l'allow-list à `/api/cles-api/jeton` si pertinent, et réécrire `proxy.ts:55-57` selon le mécanisme réel.
3. **(P3-1)** Exclure les statiques (`manifest.webmanifest`, `favicon-32.png`, `sw.js`, éventuellement `uploads`) du matcher pour ne plus redirigiter les visiteurs anonymes vers `/login`.
4. **(P3-3)** Remplacer `startsWith` nu par un matcher à frontière de segment dans `CHEMINS_PUBLICS`.
5. **(P3-2)** Corriger le 401/403 du GET `demandes-amelioration` (hors module, à traiter avec le responsable de la route).
6. **(P3-4)** Traiter HEAD comme `lecture` dans `droitPourMethode` ; refuser les méthodes inconnues sur `/api/`.
7. **(P3-5 / I1)** Mettre à jour les commentaires `proxy.ts:16` (aucun = le dire), `:43-47`, `:93-95` ; faire vérifier hors périmètre : `/api/webhooks/abonnements` (allow-list ?), `/api/store/panier/commander` (auto-auth ?), `/api/sav/tickets` (commentaire `cles-api/route.ts:19` vs allow-list).
8. **(I2)** Envisager un paramètre de retour (`?redirect=`) sur la redirection de connexion et une 307→303 pour les non-GET.

---

**Bilan : 0 P1 / 2 P2 / 5 P3 / 4 Info**
