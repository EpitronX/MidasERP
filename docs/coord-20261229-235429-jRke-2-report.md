# Rapport coordinateur — coord-20261229-235429-jRke-2

## 1. Enregistrement, RAM, branche et garde-fous

- **ID de slot** : `coord-20261229-235429-jRke-2` (suffixe `-2` du slot précédent `coord-20261229-235429-jRke`, sur consigne COORD1 ; le slot précédent est resté clos `terminé`, non modifié par ce passage).
- **Horodatage début** : `2026-12-30 00:02:08` (+01:00).
- **Statut final** : `terminé` — clôturé le `2026-12-30 00:07:07` (+01:00) (heartbeat `terminé`, registre `terminé` avec dernière vue, lock `libéré`).
- **RAM (`wmic OS get FreePhysicalMemory /Value`)** : **`FreePhysicalMemory=8098596` KB** (~7,72 Go).
  - Seuil `> 2 500 000` KB, mais **consigne COORD1 explicite : rester séquentiel sur ce thread** → appliqué strictement : aucun sous-agent enfant, aucun thread parallèle, aucun modèle Ollama local lancé (`ollama stop` non requis car RAM non critique).
- **Branche** : `phase-2-conception-design` (vérifiée par `git rev-parse --abbrev-ref HEAD`). Aucun commit, jamais `main`, jamais force push.
- **Bootstrap du nouveau slot (fait sans toucher aux autres lignes)** :
  - Heartbeat créé : `docs/heartbeat-coord-20261229-235429-jRke-2.md` (`statut: actif`).
  - Ligne ajoutée dans `docs/coord-registry.md` (1 ligne insérée après notre propre ligne `jRke` précédente via `edit` à correspondance exacte ; aucune ligne d'un autre slot modifiée).
  - Ligne `type=CONNECT` ajoutée dans `docs/coord-log.md` (même méthode non destructive).
  - Lock dédié créé : `docs/lock-audit-registre-cache.md` (vérifié absent avant création, `statut: locké` pendant l'audit, sera passé à `statut: libéré` à la clôture).
  - **ACK COORD1** : aucune ligne `ACK COORD1` ciblant ce slot dans `docs/coord-log.md` → non bloquant, exécution immédiate de la consigne COORD1.
- **Interdictions strictement respectées** :
  - Aucune question utilisateur, outil `question` jamais utilisé.
  - **Aucune modification** sous `src/`, `drizzle/`, `scripts/`, `docker-compose*`, `README.md`, `docs/coord-tasks.md`. Aucun commit.
  - Zones interdites (`contacts`, `documents`, `prospection`, `support`, `webhooks`, `vitrine`) : **aucune lecture en profondeur ni modification** des fichiers de ces domaines. Pour identifier les appelants de `registre-cache.ts`, seuls des **grep de symboles** (`creerVerificateurRegistre`, `portfolioActif`, `gedActive`, `MODULE_GED_ACTIF`, `VITRINE_PORTFOLIO_ACTIVE`) ont été exécutés ; les chemins et numéros de lignes d'appel des pages/routes interdites sont cités comme preuves de couplage, sans ouvrir ces fichiers. Seul un grep de motifs de reset de cache (`resetModules|fetch|beforeEach|afterEach|unstubAllEnvs`) a été fait sur le test consommateur `src/lib/vitrine-portfolio.test.ts`.
  - **Aucun heartbeat, lock ou rapport d'un slot concurrent actif (`x9k2`, `h5v2`, `RIAT`, etc.) n'a été modifié.** Mise à jour de `docs/coord--report.md` faite uniquement par préfixe non destructif (bloc daté à marqueur unique + préservation intégrale du contenu lu juste avant, via `edit` atomique sur chaîne exacte).

---

## 2. File de tâches

- `docs/coord-tasks.md` relu à `00:01:32` : **toujours aucune tâche `A_FAIRE`** (T-001/002/003/006/008/009 `FAIT` ; T-004/T-005 `BLOQUE` ; T-007 et T-010 toujours `EN_COURS` sur les mêmes owners orphelins qu'au passage précédent). Fichier non modifié. Poursuite de l'audit demandée par COORD1.

---

## 3. Périmètre lu et consommateurs identifiés

- **Cible unique principale** : `src/lib/registre-cache.ts` (55 lignes, relu intégralement en début de passage — contenu inchangé depuis le passage précédent).
- **Consommateurs directs de `creerVerificateurRegistre`** (grep sur tout `src/` et tous fichiers `.ts/.tsx/.mjs/.js` du dépôt : exactement **2 instances**, toutes deux des **singletons au chargement du module**) :
  1. `src/lib/ged-activation.ts:13-16` → `export const gedActive = creerVerificateurRegistre(..., "MODULE_GED_ACTIF")` :
     - `extraire` (L13-15) : `const palier = (corps as { palier?: string }).palier; return palier ? PALIERS_GED.has(palier) : undefined;`
     - `repliEnvVar` : `"MODULE_GED_ACTIF"` (L16).
  2. `src/lib/vitrine-portfolio.ts:8-10` → `export const portfolioActif = creerVerificateurRegistre(..., "VITRINE_PORTFOLIO_ACTIVE")` :
     - `extraire` (L9) : `(corps) => (corps as { options?: string[] }).options?.includes("portfolio_vitrine")`
     - `repliEnvVar` : `"VITRINE_PORTFOLIO_ACTIVE"` (L10).
- **Appelants finaux de `gedActive` / `portfolioActif`** (grep de symboles uniquement, aucun fichier interdit ouvert) :
  - `gedActive` — **7 fichiers appelants** (5 routes API, 2 pages serveur), sous la forme d'une garde `if (!(await gedActive()))` ou `const active = await gedActive()` : `src/app/api/documents/route.ts:32,102`, `src/app/api/documents/[id]/route.ts:18,48,94`, `src/app/api/documents/[id]/fichier/route.ts:30`, `src/app/api/documents/[id]/signature/route.ts:25`, `src/app/api/moi/documents/route.ts:19`, `src/app/documents/page.tsx:21`, `src/app/mes-documents/page.tsx:21`.
  - `portfolioActif` — **5 fichiers appelants** (1 route API, 4 pages serveur) : `src/app/api/vitrine-informations/route.ts:23`, `src/app/parametres-vitrine/page.tsx:10`, `src/app/vitrine/page.tsx:54`, `src/app/vitrine/informations/page.tsx:21`, `src/app/vitrine/evenements/page.tsx:22`.
  - Conséquence structurelle : le booléen retourné par le cache conditionne **directement l'autorisation fonctionnelle d'accès à des fonctionnalités payantes** (GED sur 5 routes API + 2 pages, option payante sur 1 route API + 4 pages). Ce n'est pas un simple indicateur décoratif.
- **Endpoint appelé et environnement de test** :
  - `src/app/api/licence/verifier/route.ts` (déjà audité au passage précédent) : GET renvoyant `200 { statut, palier, dateFin, options }`, `400` si `clientId` manquant, `404 { statut: "introuvable" }` si aucune ligne `abonnements` (`route.ts:28`).
  - `src/lib/env.ts` : `booleen = optionnel(z.enum(["true", "false"]))` (L19), `VITRINE_PORTFOLIO_ACTIVE: booleen` (L40), `urlHttp = ...regex(/^https?:\/\//)` (L21) et `REGISTRE_URL: urlHttp` (L35), `lireEnv()` lève `ErreurConfiguration` si schéma invalide (L129-136), `verifierEnvAuDemarrage()` appelle `lireEnv()` (L146) ; `MODULE_GED_ACTIF` **absent** de `schemaEnv`.
  - `src/instrumentation.ts:10-12` : au démarrage Node (`NEXT_RUNTIME === "nodejs"`), `register()` appelle `verifierEnvAuDemarrage()` (sans `try/catch` local → une `ErreurConfiguration` interrompt le démarrage du serveur). `onRequestError` (L36-42) envoie les erreurs à Sentry/GlitchTip et `enregistrerErreurServeur` (`src/lib/erreurs.ts:57`) — **mais ne voit jamais les erreurs avalées par le `catch` de `registre-cache.ts`**.
  - Déploiement de repli : `VITRINE_PORTFOLIO_ACTIVE` présent dans `.env.example:107` (`false`), `docker-compose.prod.yml:31` (`${VITRINE_PORTFOLIO_ACTIVE:-false}`), `scripts/provisionner-client.sh:35,72` (défaut `false`) ; **`MODULE_GED_ACTIF` absent des trois** (grep confirmé).
  - `package.json:44` : Next.js **`16.5.3`** (depuis Next 15, `fetch` n'est plus mis en cache par défaut — voir P3-3).
  - **Couverture de tests** : **aucun test unitaire dédié à `src/lib/registre-cache.ts` ni à `src/lib/ged-activation.ts`** (aucun `.test.ts` n'importe `registre-cache` ou `creerVerificateurRegistre`). Seul `src/lib/vitrine-portfolio.test.ts` teste indirectement le mécanisme via `portfolioActif` avec `fetch` mocké, et appelle `vi.resetModules()` à chaque test (l.4) et `vi.unstubAllEnvs()` après chaque test (l.9-10) → **aucun test ne couvre** la réutilisation d'une même instance de cache avec un `CLIENT_ID` modifié, la concurrence/stampede, la staleness au-delà du TTL en cas de panne, le repli `MODULE_GED_ACTIF`, ou la type confusion JSON.

---

## 4. Analyse détaillée par axe demandé par COORD1

### 4.1 Gestion du cache : clés, isolation `clientId`, TTL, invalidation, collisions / D24-D25

- **Structure du cache (`L13,19-20,40-54`)** :
  - `const DUREE_CACHE_MS = 5 * 60 * 1000` (`L13`) — constante fixe de 5 minutes, non configurable par env, **sans jitter**.
  - Deux variables de fermeture par instance de `creerVerificateurRegistre` : `let dernierResultat: boolean | undefined` (`L19`) et `let dernierAppel = 0` (`L20`).
  - **Pas de clé de cache (pas de `Map`)** : chaque instance de fabrique possède une **seule** valeur mise en cache, sans mémoriser à quel `clientId` ni à quelle `urlRegistre` elle correspond.
  - Isolation entre caractéristiques : **bonne** — `gedActive` et `portfolioActif` appellent chacun `creerVerificateurRegistre`, donc chacun possède sa propre fermeture (pas de collision entre le booléen `palier` GED et le booléen `options` portfolio).
- **Isolation entre `clientId` / risque de fuite inter-clients (D24/D25)** :
  - Dans le **déploiement nominal actuel** (1 conteneur Node standalone + 1 base Postgres dédiée par client, `README.md:60-63,80-85`), `process.env.CLIENT_ID` est fixe pour tout le processus : le cache mono-valeur ne mélange donc pas les données de deux clients réels entre conteneurs. **D24/D25 n'est pas enfreint dans le déploiement actuel par simple requêtes HTTP externes.**
  - **Défaut latent réel cependant (`L23-24` vs `L42`)** : `clientId` et `urlRegistre` sont **relus dynamiquement dans `process.env` à chaque appel réseau** (`L23-24`), alors que le test de fraîcheur du cache (`L42`) ne compare **pas** la clé courante à celle qui a produit `dernierResultat`.
  - **Scénario de collision intra-processus** (scripts `tsx` traitant plusieurs clients en boucle, worker mutualisé, tests réutilisant un singleton sans `resetModules`, ou évolution future d'un composant serveur partagé) :
    1. `process.env.CLIENT_ID = "A"` ; le registre répond `options: ["portfolio_vitrine"]` → `dernierResultat = true`, `dernierAppel = t0`.
    2. À `t0 + 30 s`, le processus passe à `process.env.CLIENT_ID = "B"` (qui n'a **pas** souscrit l'option).
    3. `verifier()` exécute `maintenant - dernierAppel < DUREE_CACHE_MS` (`30 000 < 300 000` → vrai à `L42`) → **renvoie immédiatement `true` pour B sans jamais appeler le registre pour B** (`L43`). Et cela fonctionne aussi si `REGISTRE_URL` change (deux environnements/registres différents partagés dans un même processus de script).
  - Sévérité : **P3-2** (latent hors déploiement mono-client actuel, mais réel dans tout usage multi-client d'un même processus Node).
- **TTL et invalidation** :
  - Le TTL de 5 min (`L13,42`) ne s'applique **qu'aux succès** (`dernierAppel` n'est affecté que dans le `if (resultat !== undefined)` à `L47-50`).
  - **Aucune méthode d'invalidation n'est exposée** : `verifier()` est le seul retour de la fabrique (`L40`). Impossible pour une route admin ou un webhook de forcer le rafraîchissement immédiat après changement de palier/option : seuls le temps ou le redémarrage du processus invalident. Retard de propagation normal au pire de ~5 min après un succès (documenté dans `README.md:211-212`), à connaître (P3/info, lié à P3-2).

### 4.2 Sérialisation / désérialisation JSON non validée : crash ou type confusion chez l'appelant ?

- **Chemin du code (`L27-37`)** :
  - `reponse.json()` (`L34`) et `extraire(...)` (`L34`) sont **tous deux à l'intérieur du `try { ... } catch { return undefined; }`** (`L27-37`).
  - **Réponse directe sur le crash** : un JSON syntaxiquement invalide, un corps vide avec statut 200, un `null` JSON (`corps = null` → accès `.options` ou `.palier` sur `null` lève `TypeError`), ou une exception dans `extraire` **sont tous interceptés par le `catch`** → retour `undefined` → repli `L53`. **Aucun crash non géré ne remonte à la page ou à la route API appelante.** C'est un vrai point de robustesse D13 à souligner.
- **Mais trois défauts réels de désérialisation non validée (P2-3)** :
  1. **Absence de validation de schéma (zod)** : le contrat de réponse n'est pas vérifié ; on fait uniquement des casts TS (`corps as { ... }`), effacés à l'exécution.
  2. **Type confusion polymorphe sur `.includes` dans le consommateur `portfolioActif` (`src/lib/vitrine-portfolio.ts:9`)** :
     - Le code fait `options?.includes("portfolio_vitrine")`. L'opérateur `?.` ne court-circuite que si `options` vaut `null` ou `undefined` ; il **ne vérifie pas que `options` est un tableau**.
     - Si le registre (ou un MITM `http://` — voir 4.3) renvoie un corps JSON `{"options": "portfolio_vitrine"}` (**string** au lieu de tableau) : la propriété `options` n'est pas `undefined` → JavaScript résout `String.prototype.includes` → `"portfolio_vitrine".includes("portfolio_vitrine")` → **`true`** (et même `"prefixe_portfolio_vitrine_fin".includes("portfolio_vitrine")` → **`true`**) !
     - Résultat : `extraire` renvoie le booléen `true` → `dernierResultat = true` mis en cache 5 min (`L48`) et fonctionnalité payante activée sur la base d'un type JSON erroné (alors qu'une validation `z.array(z.string())` aurait rejeté la chaîne).
     - Cas symétrique : `{"options": 123}` ou `{"options": {}}` → `options.includes` n'est pas une fonction → `TypeError` → attrapé par `catch` (`L35`) → `undefined` → repli sur l'ancien `dernierResultat` (pas de crash, mais masqué).
     - Pour GED (`ged-activation.ts:14-15`), `PALIERS_GED.has(palier)` (Set, égalité SameValueZero sans coercion) renvoie `false` pour un tableau/objet/nombre — pas de type confusion `true` par coercion sur ce consommateur, mais `palier` non-string truthy donne `false` (propre) et `palier` absent/falsy (`""`, absent) donne `undefined` (voir point suivant).
  3. **Ambiguïté sémantique de `undefined` : « pas de données d'option » est confondu avec « panne réseau » (`L16,34,47,53`)** :
     - Le type de retour de `extraire` est `boolean | undefined` (`L16`), et `verifier()` teste `if (resultat !== undefined)` (`L47`) pour décider si le résultat doit remplacer le cache. Tout retour `undefined` tombe dans le **même chemin de repli que le `catch` réseau** (`L53`).
     - Or les deux `extraire` renvoient `undefined` quand la clé attendue est absente : `options` absent → `options?.includes(...)` = `undefined` (`vitrine-portfolio.ts:9`) ; `palier` absent → `undefined` (`ged-activation.ts:15`).
     - Conséquence : une réponse **HTTP 200 bien formée en JSON** mais incomplète ou corrompue (ex. `{}`, ou `{ "statut": "actif" }` sans `options`) n'est **pas** interprétée comme « aucun droit actif », mais comme « registre muet » → **`dernierResultat` (souvent `true`) est conservé et retourné indéfiniment (`L53`)**. Une corruption de contrat réponse agit donc comme un **maintien du privilège** au lieu de le retirer ou de le signaler.
  4. **Les codes HTTP non-2xx subissent exactement la même fusion (`L32`)** : `if (!reponse.ok) return undefined;` ne distingue pas une erreur **transitoire** (timeout, 502/503) d'une réponse **définitive/refus** (`401`, `403`, `404` client supprimé). Si l'on ajoute plus tard le garde secret `x-registre-secret` sur `/api/licence/verifier` (P1-1/P1-3 de notre rapport précédent), les conteneurs mal câblés recevront des `401` qui seront traités comme des pannes réseau silencieuses avec maintien éternel du dernier cache `true`.

### 4.3 Timeout, abort, retries, `http://` en clair, fuite de `CLIENT_ID` ou headers

- **Timeout et abort (`L28-31`)** :
  - `AbortSignal.timeout(3000)` (`L30`) est correct et natif (Node 22 / undici). Le signal est rattaché à la requête `fetch` et à son corps : si l'en-tête ou la lecture du corps dépasse 3 s, l'opération est avortée et `reponse.json()` rejette → intercepté par `catch` → repli non bloquant (pas de rejet non géré).
  - **Limite** : le timeout de 3 s borne la **durée**, pas le **volume** : un serveur qui répond un corps JSON très volumineux (ex. plusieurs dizaines/centaines de Mo) en moins de 3 s sur un lien rapide fera bufferiser l'intégralité du corps en mémoire par `await reponse.json()` (`L34`) avant parsing → pic RSS mémoire dans le conteneur Node (risque d'OOM localisé si répété). Aucune vérification de `Content-Length` ni lecture plafonnée (P3 rattaché à P2-2 car même prérequis : contrôle de la réponse du serveur).
  - Durée fixe `3000` non paramétrable (acceptable pour un timeout de licence court, à documenter).
- **Retries (`L22-38`)** : **zéro retry interne** (1 seule tentative par appel à `interrogerRegistre()`). C'est sain pour ne pas multiplier la latence d'une requête utilisateur ; le défaut n'est pas l'absence de retry dans `fetch`, mais l'**absence de temporisation entre les retries pilotés par le trafic** (voir 4.5 / P2-1).
- **`http://` en clair (`L23,29` et `src/lib/env.ts:21,35`)** :
  - `urlRegistre` est lue brute depuis `process.env.REGISTRE_URL` (`L23`) sans vérifier son schéma dans `registre-cache.ts`.
  - Côté validation d'environnement (`src/lib/env.ts:21,35`), `urlHttp` accepte `^https?://` → **`http://` est accepté sans aucune erreur ni avertissement, y compris en production** (`verifierEnvAuDemarrage` `env.ts:143-158` n'ajoute pas de contrôle HTTPS sur `REGISTRE_URL`).
  - Conséquence si `REGISTRE_URL` vaut `http://...` : la requête `GET /api/licence/verifier?clientId=<CLIENT_ID>` part **en clair** et la réponse de licence (`palier`, `options`) est **modifiable en clair** par tout acteur sur le chemin réseau → injection de droits payants (`P2-2`, amplifiée par le repli persistant `P1-1`).
- **Fuite potentielle de `CLIENT_ID` ou de headers vers un hôte non fiable** :
  - **Dans la query** : `clientId=${encodeURIComponent(clientId)}` (`L29`). `encodeURIComponent` protège efficacement contre l'injection de paramètres (`&`, `=`, `#`, `?` sont encodés). En revanche, `clientId` (UUID interne du client) voyage **dans l'URL** : il est donc visible dans les journaux d'accès des reverse-proxys (Traefik, Nginx), et en clair sur le réseau si `http://` (D12 recommande de limiter les données client en télémétrie ; ici l'URL peut être loggée).
  - **Concaténation d'URL sans `new URL`** (`L29`) : `${urlRegistre}/api/licence/verifier...` — si `REGISTRE_URL` finit par `/`, on obtient `//api/licence/verifier` (double slash, P3-3). Si `REGISTRE_URL` contient `https://user:pass@hote` (accepté par la regex `urlHttp` `/^https?:\/\//`), `fetch` enverra un en-tête `Authorization: Basic ...` vers cet hôte (configuration exotique, à proscrire — P3).
  - **Redirections (`L28-31` sans option `redirect`)** : `fetch` a `redirect: "follow"` **par défaut** (jusqu'à 20 sauts en undici).
    - En matière de **headers sensibles** : il n'y a **aucun header secret envoyé** aujourd'hui, et la spécification Fetch / undici retire `Authorization` et `Cookie` lors d'une redirection vers une origine différente → pas de fuite de header d'authentification par redirection dans le code actuel (à noter honnêtement).
    - En revanche, sur une redirection vers une **URL absolue fournie par `Location`**, la query initiale `?clientId=` n'est pas automatiquement recopiée si `Location` n'a pas de query — **mais** l'hôte initial qui a émis la redirection a de toute façon déjà reçu `?clientId=` dans sa requête entrante. Le vrai danger des redirections non bornées ici n'est donc pas le header mais l'**autorité de réponse** : le conteneur suit une redirection vers un **hôte non allowlisté** et accepte sans le moindre contrôle le JSON de licence servi par cet hôte de destination (`L34`), exactement comme s'il venait du registre. Durcissement recommandé : `redirect: "error"` (ou `"manual"` avec refus explicite des 3xx) et imposer `https://` en production.

### 4.4 Comportement D13 : repli silencieux, staleness du cache périmé, `repliEnvVar`

- **Repli silencieux (`L32,35-36,53`)** :
  - D13 (`README.md:72-73` : tolérer l'absence de réponse du registre) est **fonctionnellement respecté sur l'axe « ne jamais faire planter l'application »** : aucune exception ne sort de `verifier()` (sauf cas extrême hors `try` comme une valeur `process.env[repliEnvVar]` sur une clé symbolique — non, `repliEnvVar` est `string` → pas de throw). Les pages/routes reçoivent toujours une promesse résolue en `boolean`.
  - **Mais silence total = aveuglement d'exploitation (P2-4)** : le `catch { return undefined; }` (`L35-37`) ne contient **rien** — ni `console.warn`, ni compteur d'état dégradé, ni appel à `enregistrerErreurServeur` (`src/lib/erreurs.ts:57`) ou Sentry. Comme l'erreur est avalée ici, le hook global `onRequestError` (`src/instrumentation.ts:36-42`) ne la verra jamais non plus. Une option payante ou la GED peut être en mode dégradé depuis des semaines sans qu'aucune alerte ni log ne l'indique. D13 impose de **continuer à fonctionner**, pas de **masquer** l'incident aux exploitants.
- **Staleness du cache périmé (`L42,47-53`) — P1-1** :
  - **Idée reçue à dissiper** : `DUREE_CACHE_MS = 5 min` (`L13`) donne l'illusion que le cache expire au bout de 5 minutes. **Faux pour la valeur de repli** : ce TTL ne borne que l'intervalle entre deux rafraîchissements réussis (`L42`). Passé ces 5 minutes, si `interrogerRegistre()` échoue (réseau, timeout, 5xx, **ou 404 client supprimé**, `L32`), la fonction exécute `return dernierResultat ?? process.env[repliEnvVar] === "true"` (`L53`) : **`dernierResultat` est resservi sans aucune durée de vie maximale (stale-forever)**.
  - La valeur n'est jamais remise à `undefined` en cas d'erreur, ni horodatée d'une date de péremption ultime. Tant que le processus conteneur vit sans obtenir un nouveau `200` valide du registre (des semaines/mois entre deux déploiements), un ancien `true` reste `true`.
  - Combiné avec le fait que **404** (`clientId` inconnu / abonnement inexistant) est traité comme une panne transitoire (`L32`), la suppression d'un abonnement du registre **ne révoque pas** les options actives mises en cache sur le conteneur.
- **`repliEnvVar` absentes ou vides (`L17,53`) — réponse exacte (P3-1)** :
  - Expression exacte : `process.env[repliEnvVar] === "true"` (`L53`).
  - **Variable absente** (`undefined`) → `undefined === "true"` → **`false`** (retourne `false`, fail-closed, pas d'exception).
  - **Variable vide `""`** (ex. `VAR=` dans `.env`, ou `MODULE_GED_ACTIF` vide passé au conteneur) → `"" === "true"` → **`false`** (fail-closed).
  - **Variantes de formatage** : `"TRUE"`, `"True"`, `"1"`, `"true "` (espace final), `"\ntrue"` → toutes **`false`** (comparaison stricte sensible à la casse, sans `.trim()`). Un opérateur qui écrit `MODULE_GED_ACTIF=1` croyant activer le repli obtient `false` sans message.
  - **`repliEnvVar` mal nommée dans le code appelant** : le paramètre est typé `string` générique (`L17`) au lieu d'une union littérale (`"VITRINE_PORTFOLIO_ACTIVE" | "MODULE_GED_ACTIF"`) ou d'un accès typé `keyof NodeJS.ProcessEnv` restreint. Une faute de frappe compile sans erreur et fait silencieusement retomber le repli à `false`.
  - **Cas particulier de `VITRINE_PORTFOLIO_ACTIVE` vs `MODULE_GED_ACTIF` au démarrage** :
    - `VITRINE_PORTFOLIO_ACTIVE` est validée par `schemaEnv` (`src/lib/env.ts:19,40`) avec `z.enum(["true", "false"])`. Si un opérateur saisit une valeur mal formée (`1` ou `oui`), `verifierEnvAuDemarrage()` appelé par `register()` (`src/instrumentation.ts:12`) appelle `lireEnv()` qui **jette `ErreurConfiguration`** (`src/lib/env.ts:129-136`) → **échec du démarrage du conteneur Node entier**, et non repli `false` ! C'est la règle assumée d'`env.ts` (`L8-9` : valeur présente mais mal formée = erreur au démarrage), mais appliquée à une simple variable de repli de licence optionnelle, elle transforme une coquille de feature flag en **indisponibilité de démarrage du conteneur**. Hors démarrage Next (scripts/tests sans `instrumentation`), `process.env` brut redonne `false`.
    - `MODULE_GED_ACTIF` (passé à `src/lib/ged-activation.ts:16`) est **absent de `schemaEnv`**, d'`.env.example`, de `docker-compose.prod.yml:31` et de `scripts/provisionner-client.sh:35,72` (greps confirmés). Conséquences :
      1. Aucune validation de son format au démarrage (lecture brute `process.env` → seul `"true"` exact active).
      2. Non provisionnée dans le déploiement Docker standard → le repli manuel local pourtant documenté dans le commentaire de `registre-cache.ts` (`L10-12` : « réglage manuel local ») **n'est pas accessible aux déployeurs GED via la chaîne compose/provisionnement habituelle** sans modifier manuellement la configuration du conteneur, et s'il est forcé hors compose, il active la GED (`"true"`) sans validation ni traçabilité de configuration. Par défaut (absente), le comportement reste sûr (`false`).

### 4.5 Conditions de course : stampede, requêtes concurrentes, écrasement de cache

- **Rappel modèle d'exécution** : Node.js exécute le JS sur un seul thread ; les affectations synchrones `L48-49` (`dernierResultat = ...; dernierAppel = ...`) s'exécutent de façon indivisible (il n'y a pas de lecture intermédiaire à mi-affectation par une autre tâche JS). Le risque n'est **pas** une corruption mémoire multi-thread, mais **l'entrelacement aux points `await`** (`L46`).
- **A. Stampede / « effet de troupeau » (absence de single-flight) — P2-1** :
  - Scénario pas à pas (cache vide au démarrage `dernierResultat === undefined`, ou cache expiré après 5 min) :
    1. À l'instant `t0`, 50 requêtes HTTP arrivent sur `documents/page.tsx` / `api/documents/...` / `vitrine/page.tsx`. Chacune appelle `verifier()`.
    2. Les 50 exécutent `L41-44` **avant** que la première ait terminé son `await interrogerRegistre()` (`L46`) : `dernierResultat` est toujours `undefined` (ou `dernierAppel` toujours ancien).
    3. Les **50** franchissent le `if` et lancent **50 appels `fetch` HTTP simultanés** vers `/api/licence/verifier` du registre central (`L28`).
  - Il n'existe aucune promesse partagée (`let promesseEnCours`) qui ferait attendre les requêtes 2..50 sur le même `fetch` que la requête 1.
  - **Amplification inter-conteneurs sans jitter** : `DUREE_CACHE_MS` est une constante exacte (`L13`) sans aléa. Après un déploiement/restart simultané des conteneurs clients (opération habituelle de flotte), tous les conteneurs amorcent leur cache à la même seconde → leurs TTL de 5 min expirent **en phase** toutes les 5 minutes → salves synchronisées de requêtes sur le registre central.
- **B. Tempête de retries en cas de panne (absence de mémorisation de l'échec / cache négatif) — P2-1 (couplé au A)** :
  - Quand `interrogerRegistre()` renvoie `undefined` (timeout 3 s, 5xx, 404, erreur réseau), `dernierAppel` **n'est pas modifié** (`L49` n'est exécuté que dans `if (resultat !== undefined)`).
  - Donc dès qu'un cache a expiré (`maintenant - dernierAppel >= 5 min`), **chaque requête utilisateur ultérieure** repart immédiatement en `fetch` pendant toute la durée de la panne (même si une tentative a échoué à la milliseconde précédente) et attend jusqu'à 3 s avant de recevoir le repli `L53`.
  - Conséquence double :
    - **Pour le conteneur client** : latence de jusqu'à 3 s ajoutée à chaque requête touchant la GED ou l'option portfolio pendant toute la panne (plusieurs secondes par page, dépassement possible de délais de supervision ou d'impatience utilisateur), malgré la promesse D13 d'un fonctionnement tolérant.
    - **Pour le registre central en difficulté** : le cache cesse complètement de le protéger au bout de 5 minutes ; le volume de requêtes S2S reçu reste **proportionnel au trafic utilisateur total de tous les conteneurs clients**, avec autant de connexions coupées à 3 s (timeout storm) → empêche un registre simplement surchargé de se rétablir (amplification de panne).
- **C. Écrasement de cache dans le désordre (« last-write-wins » sur résolution non ordonnée) — P3-4** :
  - Deux appels concurrents `A` (émis à `t=0`) et `B` (émis à `t=1s` à l'expiration du cache) sont en vol en même temps. Si `B` termine à `t=1,2s` avec `resultat=false` (ex. révocation déjà enregistrée) puis `A` termine plus tard à `t=2,9s` avec `resultat=true` (réponse ancienne), alors `A` écrase `dernierResultat` à `true` (`L48`) avec `dernierAppel = 0` (son `maintenant` de début, `L49`).
  - Le cache retient alors la réponse **émise le plus tôt** (potentiellement la plus ancienne) pour une nouvelle période jusqu'à 5 min, et l'horodatage stocké est antérieur à l'écriture de B.
  - Note de rectification factuelle par rapport au rapport RIAT (qui mentionnait « TTL effectif allongé de la durée du fetch ») : affecter `maintenant` capturé **avant** `await` à `dernierAppel` **raccourcit** (et non allonge) le temps de validité mesuré après réception de la donnée de `durée_fetch` (car `t - t_debut < 5 min` équivaut à `t - t_fin < 5 min - durée_fetch`). Cet effet horodatage est conservateur et bénin (~quelques secondes de marge en moins) ; le vrai problème d'ordre temporel est l'écrasement inter-requêtes décrit ci-dessus.

---

## 5. Synthèse des constats (sévérités, preuves, scénarios, correctifs non appliqués)

> **Total de ce passage : 1 P1, 4 P2, 4 P3** sur `src/lib/registre-cache.ts` (et le couplage strict de ses 2 `extraire` / `repliEnvVar`).
> **Recoupement avec l'audit antérieur de `RIAT`** sur ce même fichier (`0 P1, 2 P2, 3 P3` dans `docs/coord-coord-20261229-235032-RIAT-report.md`, sections `registre-cache.ts`) — **ne pas compter deux fois les points communs** :
> - Le « fail-open / dernier résultat non borné + non journalisé » de RIAT (classé P2) est ici traité en deux constats distincts : la **persistance illimitée et l'assimilation des 4xx à une panne** (**notre P1-1**, élevé en P1 pour le motif expliqué ci-dessous) et l'**absence totale d'observabilité** (**notre P2-4**).
> - Le « fetch sans secret ni signature » de RIAT (P2) = **notre P2-2**, enrichi de `http://` accepté par `schemaEnv`, `redirect` par défaut et volume de corps non borné.
> - Le `MODULE_GED_ACTIF` non déclaré et le `fetch` sans `cache: "no-store"` de RIAT (P3) correspondent respectivement à nos **P3-1** et **P3-3**.
> - Les points **entièrement nouveaux** du présent audit : **P2-1** (mise en évidence de l'absence de mémorisation d'échec qui rend `dernierAppel` figé → latence 3 s à *chaque* requête et retry storm non amorti après le TTL, combinée au stampede sans single-flight et sans jitter) ; **P2-3** (type confusion `string.includes` → `true` sur `options` non-tableau et sémantique `undefined` qui transforme un corps `{}` invalide en prolongation du cache) ; **P3-2** (absence de clé `clientId` alors que `process.env` est relu dynamiquement) ; **P3-4** (course d'écriture désordonnée last-write-wins et rectification du sens de l'effet TTL de `maintenant`).

| Réf | Sévérité | Fichier(s) : ligne(s) | Constat court |
|---|---|---|---|
| **P1-1** | **P1** (licence / fail-open illimité ; RIAT l'avait mis P2 — arbitrage COORD1) | `src/lib/registre-cache.ts:32,41-53` (spécif. `L47-49` et `L53`) ; `src/app/api/licence/verifier/route.ts:27-28` (404 côté serveur) | TTL de 5 min contourné par le repli : `dernierResultat` servi **à vie du processus** sur tout échec, y compris 404 (client supprimé) ; après redémarrage, `repliEnvVar=true` réactive le droit sans jamais avoir joint le registre. |
| **P2-1** | **P2** (résilience D13 / disponibilité et charge) | `src/lib/registre-cache.ts:13,30,32,35-53` (spécif. `L42,46-50`) | Après expiration du TTL en panne : `dernierAppel` non rafraîchi sur échec → fetch réseau de jusqu'à 3 s à **chaque** requête utilisateur (aucun cache négatif/backoff) + stampede sans single-flight (`N` requêtes simultanées = `N` fetchs) + TTL sans jitter (salves synchronisées inter-conteneurs). |
| **P2-2** | **P2** (sécurité transport / provenance réponse) | `src/lib/registre-cache.ts:23,28-34` ; `src/lib/env.ts:21,35` ; `src/instrumentation.ts:12` | Aucun secret ni signature de réponse (`L28-34`), `http://` accepté sans alerte par `schemaEnv` (`env.ts:21,35`) → MITM peut forger `palier`/`options` (rendus persistants par P1-1) ; redirections suivies par défaut vers un hôte non allowlisté dont le JSON est accepté (`L28,34`) ; `reponse.json()` non borné en taille (`L34` → pic mémoire si gros corps reçu en < 3 s). |
| **P2-3** | **P2** (validation contrat / type confusion — nouveau) | `src/lib/registre-cache.ts:16,34,35-37,47,53` ; `src/lib/vitrine-portfolio.ts:9` ; `src/lib/ged-activation.ts:14-15` | Pas de schéma zod sur la réponse. Type confusion : `options` de type string → `options?.includes(...)` appelle `String.prototype.includes` → `true` sur sous-chaîne. Corps `null` ou `options` non-tableau non nul → `TypeError` avalée silencieusement. Corps `{}` / clé absente → `extraire` renvoie `undefined` → traité comme panne (`L47` faux) → **conserve l'ancien droit au lieu de le couper ou le signaler**. |
| **P2-4** | **P2** (observabilité D13/D12 — recoupe le volet « non journalisé » de RIAT) | `src/lib/registre-cache.ts:32,35-37,53` (par contraste : `src/lib/erreurs.ts:57`, `src/instrumentation.ts:26,36-42`) | `catch` vide et retours `undefined` muets : aucune erreur de licence, timeout ou rupture de contrat n'atteint Sentry ni `enregistrerErreurServeur` ni les logs → mode dégradé prolongé invisible pour l'exploitation. |
| **P3-1** | **P3** (repli `repliEnvVar` / env) | `src/lib/registre-cache.ts:17,53` ; `src/lib/ged-activation.ts:16` ; `src/lib/env.ts:19,40,129-136` ; `src/instrumentation.ts:12` ; `.env.example:107` ; `docker-compose.prod.yml:31` ; `scripts/provisionner-client.sh:35,72` | Absente ou vide → `false` (sûr) ; mais casse/espaces stricts (`"TRUE"`/`"1"`/`"true "` → `false` silencieux), `repliEnvVar: string` non typé ; `VITRINE_PORTFOLIO_ACTIVE` mal formée **empêche le démarrage Node** (`ErreurConfiguration` via `register()`) ; `MODULE_GED_ACTIF` non validé et absent de la chaîne de déploiement. |
| **P3-2** | **P3** (clé de cache / invalidation — latent hors mono-conteneur) | `src/lib/registre-cache.ts:19-20,23-24,40-43` | Cache mono-valeur non indexé par `(clientId, urlRegistre)` alors que `process.env` est relu dynamiquement à chaque appel : changement de `process.env.CLIENT_ID` à chaud dans un même processus (script multi-client / test / future architecture mutualisée) sert le cache de A à B jusqu'à 5 min. Aucun `invalider()` exposé. En déploiement D24/D25 actuel (1 `CLIENT_ID` fixe par conteneur), pas de fuite inter-conteneurs. |
| **P3-3** | **P3** (robustesse URL / cache HTTP préventif) | `src/lib/registre-cache.ts:28-30` ; `src/lib/env.ts:21` ; `package.json:44` | Concaténation `${urlRegistre}/api/...` sans suppression du `/` final : `REGISTRE_URL` terminé par `/` (accepté par `urlHttp`) produit `//api/licence/verifier` (risque de 404 proxy → repli silencieux). `cache: "no-store"` non précisé (en Next `16.5.3` le défaut `fetch` est déjà `no-store`, donc préventif uniquement — pas un bug de cache HTTP actif). `encodeURIComponent` protège bien contre l'injection de query. |
| **P3-4** | **P3** (ordre d'écriture concurrent / jitter) | `src/lib/registre-cache.ts:13,41,46,48-49` | Deux appels concurrents résolus dans le désordre : la réponse émise plus tôt mais arrivée plus tard écrase `dernierResultat` et réécrit `dernierAppel` avec un horodatage antérieur (`last-write-wins` non protégé par numéro de séquence). Absence de jitter TTL. (Rectifie RIAT : `maintenant` avant fetch raccourcit légèrement le TTL au lieu de l'allonger — sans impact sécurité.) |

### Détails et correctifs proposés (NON appliqués — GO COORD1 requis)

#### P1-1 — Stale-forever et confusion panne / refus (`dernierResultat` immortel sur erreur ou 404)
- **Scénario concret sans hacker** :
  1. Un client a l'option active → un `verifier()` réussit à 9h00 et met `dernierResultat = true` (`L48`).
  2. À 9h10, le client est supprimé du registre (ou son abonnement retiré → `licence/verifier` renvoie `404 { statut: "introuvable" }` `route.ts:28`), ou un incident coupe la route réseau vers le registre.
  3. À 9h15 (TTL expiré), `verifier()` appelle le registre, reçoit `404` → `!reponse.ok` → `undefined` (`L32`) → renvoie `dernierResultat` = **`true`** (`L53`).
  4. À 9h16, 10h00, le lendemain : **toujours `true`**, indéfiniment, tant que le conteneur n'a pas obtenu un nouveau `200` explicite, ou redémarré dans un environnement où le registre reste injoignable avec `VITRINE_PORTFOLIO_ACTIVE=true`.
- **Pourquoi P1 ici alors que RIAT avait mis P2** : le repli D13 est conçu pour tolérer une **absence de réponse temporaire**, pas pour transformer une décision d'existence/autorisation (404) en prolongation **illimitée** d'un droit commercial payant (options facturées 10 €/mois, GED palier Pro). Un TTL de grâce explicite et borné est le mécanisme standard qui réconcilie D13 (pas de coupure brutale lors d'une micro-panne) et la révocation effective. **Critère d'arbitrage laissé à COORD1** : si COORD1 considère que le maintien du dernier droit connu tant que le registre n'a pas explicitement répondu `200` est un choix produit assumé, ce constat redescend en P2, mais il faut au minimum exclure 401/403/404 du repli et borner la durée de grâce.
- **Correctif proposé (non appliqué)** :
  - Introduire un **TTL de secours (durée de grâce maximale)** explicite et documenté, ex. `DUREE_GRACE_SECOURS_MS` (ex. 1 h à 24 h selon choix produit COORD1) : stocker `dernierSuccesA = Date.now()` uniquement sur succès valide, et dans le repli n'utiliser `dernierResultat` que si `Date.now() - dernierSuccesA < DUREE_GRACE_SECOURS_MS` ; au-delà, retomber sur le repli sûr (`repliEnvVar === "true"` uniquement si politique le permet, sinon `false`).
  - **Distinguer les classes d'échec** dans le type de retour interne de `interrogerRegistre()` (au lieu de `boolean | undefined` fourre-tout) :
    - `succes` (booléen validé) → met à jour cache + timestamp ;
    - `refus_definitif` (HTTP **401 / 403 / 404**) → **invalide immédiatement `dernierResultat`** (le pose à `false` ou `undefined` sans repasser par l'ancien cache) et renvoie `false` (ou repli fail-closed) — ainsi un abonnement supprimé ou un 401 coupe le droit au prochain essai au lieu de le perpétuer. *Attention au déploiement conjoint* : à activer **en même temps** que l'envoi correct du secret `x-registre-secret` (P1-3 de notre rapport précédent), sinon des conteneurs non encore mis à jour recevraient des 401 et couperaient l'option de leurs utilisateurs légitimes → **cohabitation phasée obligatoire à arbitrer par COORD1** (par ex. ne traiter 404 comme révocation qu'une fois l'auth déployée, ou se limiter à borner le TTL de grâce dans un premier temps).
    - `indisponible` (timeout, erreur réseau, 5xx) → repli grâce bornée ci-dessus.

#### P2-1 — Résilience en panne : aucun amortissement des échecs, pas de single-flight, pas de jitter
- **Scénario de risque** : registre central indisponible à 14h00 pendant 30 minutes. Sur chaque conteneur, dès que le cache de 5 min a expiré (~14h05), **chaque visite utilisateur** sur les pages GED/portfolio ou **chaque appel** aux routes API utilisant `gedActive()`/`portfolioActif()` déclenche une requête réseau de 3 s. Un pic de 200 requêtes simultanées sur un conteneur produit 200 `fetch` simultanés vers le registre (et × N conteneurs clients vers le registre unique). Les utilisateurs subissent 3 s de latence à chaque clic et le registre en panne reçoit un flot continu non réduit de tentatives avortées au timeout.
- **Correctif proposé (non appliqué)** :
  - **Single-flight par instance de vérificateur** : mémoriser `let appelEnCours: Promise<...> | null = null` ; si un appel est déjà en vol, retourner la même promesse au lieu de lancer un second `fetch` ; libérer `appelEnCours` dans un bloc `finally` (y compris sur exception inattendue) afin de ne jamais bloquer définitivement la promesse partagée.
  - **Backoff / mini-cache négatif** : mémoriser `dernierEssaiA` (horodatage de la dernière tentative, succès ou échec) et une durée de backoff croissante plafonnée (ex. 10 s → 30 s → 60 s max en échec, réinitialisée au premier succès). Pendant le backoff, **retourner immédiatement le repli en mémoire sans `fetch`** (latence quasi nulle pour l'utilisateur et respiration du registre).
  - **Jitter** : appliquer un jitter déterministe ou aléatoire de ±10 % au TTL nominal (ex. 5 min ± 30 s) pour désynchroniser les expirations de flotte après un redémarrage simultané.
  - Garder le timeout `AbortSignal.timeout(3000)` (le conserver, éventuellement paramétrable avec défaut 3 s).

#### P2-2 — Provenance de la réponse, `http://` permis, redirections et taille de corps non bornée
- **Scénario de risque** :
  - Déploiement où `REGISTRE_URL` est renseigné en `http://...` (toléré sans alerte par `urlHttp` `src/lib/env.ts:21`) : un acteur réseau interpose une réponse `200 {"options":["portfolio_vitrine"],"palier":"pro"}` → droit activé et **conservé indéfiniment** grâce à P1-1 si l'attaquant laisse ensuite les requêtes échouer. Le `CLIENT_ID` du conteneur est également lisible en clair dans l'URL.
  - Variante via redirection : un proxy ou registre mal configuré renvoie `302` vers un hôte externe ou de test (`Location`) → `fetch` suit la redirection sans vérifier l'hôte de destination et considère le JSON renvoyé par ce dernier comme la réponse officielle de licence.
  - Variante volume : réponse JSON de très grande taille délivrée en moins de 3 s → bufferisation complète par `reponse.json()` (`L34`) et parsing en mémoire → forte pression RAM du conteneur.
- **Correctif proposé (non appliqué)** :
  - Dans `registre-cache.ts`, construire l'URL proprement (voir P3-3) et n'autoriser `http://` qu'en développement local explicite (`process.env.NODE_ENV !== "production"` ou liste explicite d'hôtes internes de confiance) ; dans `src/lib/env.ts`, durcir la validation de `REGISTRE_URL` pour production (`https://` obligatoire).
  - Passer `redirect: "error"` (ou `"manual"` avec refus de tout statut 3xx → repli) dans les options `fetch` afin que seule la réponse directe de l'hôte registre configuré soit acceptée.
  - Ajouter l'authentification S2S partagée (envoi du header secret, cf. chantier P1-3 précédent) et/ou validation HMAC de la réponse si COORD1 veut une garantie d'intégrité même sur réseau interne.
  - Limiter la taille lue : vérifier `Content-Length` si présent (refuser au-delà d'un plafond modeste, ex. 64 Ko — la réponse licence fait quelques centaines d'octets) ou lire le stream avec compteur de bytes plafonné avant `JSON.parse`.

#### P2-3 — Validation zod de la réponse et distinction du résultat `undefined`
- **Scénario de risque** :
  - Un intermédiaire (proxy d'erreur, mock, registre bugué ou MITM) renvoie HTTP 200 avec un JSON `{}` ou `{"options": "portfolio_vitrine"}`.
  - Cas `{}` : `extraire` renvoie `undefined` → conservé hors cache (`L47` faux) → **l'ancien `dernierResultat` continue d'être servi** (`L53`) au lieu d'être rafraîchi ou signalé. Une corruption de réponse ne fait donc jamais expirer un privilège, elle le fige.
  - Cas string `options` (`vitrine-portfolio.ts:9`) : `String.prototype.includes` s'exécute et renvoie **`true`** si la sous-chaîne `"portfolio_vitrine"` apparaît n'importe où dans la chaîne → activation inattendue d'un droit payant sur une structure de données invalide.
- **Correctif proposé (non appliqué)** :
  - Valider le corps JSON par un **schéma zod partagé** avant extraction (ex. dans `src/lib/validation.ts`, cohérent avec la convention du dépôt) : `reponseLicenceSchema = z.object({ statut: z.string(), palier: z.enum(["decouverte","essentiel","pro","custom"]), dateFin: z.string().nullable(), options: z.array(z.enum(["portfolio_vitrine"])) })` (ou version assouplie `.passthrough()`/`looseObject` si évolutivité souhaitée, mais `options` **toujours typé tableau**). Tout corps ne passant pas `safeParse` est rejeté explicitement comme **réponse invalide** (log de sécurité technique sans contenu client + repli grâce bornée, **pas** traité comme un succès ni comme `undefined` ambigu).
  - Supprimer le typage de retour ambigu `boolean | undefined` de `extraire` (imposer `boolean` après validation zod) ou utiliser un type résultat discriminant (`{ ok: true; valeur: boolean } | { ok: false; cause: "reseau" | "statut" | "schema" }`) pour que `verifier()` ne puisse pas confondre une clé absente avec un timeout.
  - En complément défensif côté consommateur, `Array.isArray(options)` avant `.includes` est trivialement sûr, mais la validation zod en amont dans `registre-cache.ts` corrige le problème pour **tous** les consommateurs présents et futurs.

#### P2-4 — Observabilité du mode dégradé (fin du `catch` muet)
- **Scénario de risque** : une erreur de configuration (`REGISTRE_URL` pointant sur un mauvais port, TLS expiré côté registre, secret refusé) fait échouer 100 % des vérifications pendant des jours ; les clients utilisent un ancien cache ou `false` par défaut, le support pense que les options fonctionnent, et personne n'a d'alerte car `catch` (`L35-36`) est vide et `onRequestError` (`src/instrumentation.ts:36-42`) ne reçoit jamais ces erreurs.
- **Correctif proposé (non appliqué)** : conserver le repli non bloquant mais journaliser **côté serveur uniquement**, avec **anti-spam** (par exemple une seule entrée de log par transition sain→dégradé et une toutes les 5 minutes tant que ça échoue, plus une ligne d'info au rétablissement) : code technique uniquement (`timeout`, `http_status`, `json_invalide`, `schema_invalide`) **sans logger l'URL complète contenant `clientId`** (conformité D12 `README.md:70-71`). Ne pas appeler une base de données depuis ce chemin de secours (risque de bloquer ou de provoquer une récursion en cas de panne DB/registry) : un `console.warn` structuré repris par les logs Docker est suffisant et non bloquant.

#### P3-1 à P3-4 — Correctifs proposés (non appliqués)
- **P3-1 (`repliEnvVar`)** :
  - Typer le paramètre en union fermée de clés connues (ex. `"VITRINE_PORTFOLIO_ACTIVE" | "MODULE_GED_ACTIF"` ou type dérivé de `keyof typeof schemaEnv.shape` filtré booléen) pour empêcher une faute de frappe à la compilation.
  - Normaliser la comparaison : `process.env[repliEnvVar]?.trim().toLowerCase() === "true"` (ou réutiliser un helper booléen partagé cohérent avec `env.ts`).
  - Déclarer `MODULE_GED_ACTIF: booleen` dans `src/lib/env.ts` (`schemaEnv`, ligne 40 à côté de `VITRINE_PORTFOLIO_ACTIVE`) **et** ajouter `MODULE_GED_ACTIF` dans `.env.example` (défaut `false`), `docker-compose.prod.yml` (à côté de la ligne 31) et `scripts/provisionner-client.sh` (à côté des lignes 35 et 72) — sous GO COORD1 car touche fichiers de config/déploiement. Documenter le comportement fail-fast d'`env.ts` (valeur `"1"` ou `"oui"` refusée au démarrage) pour que les opérateurs n'utilisent que `true`/`false`.
- **P3-2 (clé de cache / isolation)** : soit capturer `urlRegistre` et `clientId` **une seule fois** à la création du vérificateur (et documenter « 1 instance = 1 client »), soit conserver `let cleCache: string | undefined` (`${urlRegistre}::${clientId}`) et invalider `dernierResultat` si `cleCache !== cleCourante` avant le test `L42`. Exposer optionnellement une fonction `invalider()` (retournée à côté de `verifier` ou en objet `{ verifier, invalider }` avec compatibilité des appelants existants à préserver — arbitrage d'API).
- **P3-3 (URL / fetch)** : normaliser `urlRegistre` en retirant les `/` finaux (`urlRegistre.replace(/\/+$/, "")`) ou via `new URL("/api/licence/verifier", urlRegistre)` (en vérifiant si un préfixe de path dans `REGISTRE_URL` doit être conservé — d'où `replace(/\/+$/, "")` plus simple et sûr), et préciser explicitement `cache: "no-store"` dans les options `fetch` par clarté et pérennité. Préserver `encodeURIComponent(clientId)` (déjà correct).
- **P3-4 (ordre d'écriture / horodatage)** : réserver l'horodatage `Date.now()` à l'écriture du résultat après réception (`dernierAppel = Date.now()` à la ligne 49 au lieu de réutiliser `maintenant` de la ligne 41), et protéger l'écriture par single-flight (P2-1) ou par un compteur de génération (`const generation = ++compteurAppels` ; n'écrire `dernierResultat` que si `generation` est la dernière génération émise). Ajouter le jitter TTL dans P2-1.

---

## 6. Ce qui est conforme dans `registre-cache.ts` (à ne pas casser lors d'un correctif)

- **Jamais d'exception non gérée vers l'appelant** : le `try/catch` (`L27-37`) englobe le `fetch`, `reponse.json()` **et** `extraire` → protège pages et routes appelantes contre JSON invalide, `null`, types inattendus et erreurs réseau/TLS.
- **`encodeURIComponent(clientId)`** (`L29`) empêche toute injection de paramètres de query ou de fragment.
- **Timeout `AbortSignal.timeout(3000)`** (`L30`) natif et propre (nettoyage automatique, annulation du corps via le signal).
- **Séparation des fermetures par caractéristique** (`portfolioActif` vs `gedActive` n'ont pas de collision de variable interne).
- **`repliEnvVar` absent ou vide = `false`** par défaut (`L53`), fail-closed côté variable locale par défaut ; `VITRINE_PORTFOLIO_ACTIVE` livré à `false` dans `.env.example` et compose (`false` par défaut aussi dans `provisionner-client.sh`).
- **Cache en mémoire borné en taille** : 2 booléens par instance (2 instances globales au total dans l'application) → **aucune fuite mémoire par croissance du cache** (contrairement à une Map non bornée). Un défaut à signaler serait une régression si une correction future ajoutait une `Map` par `clientId` sans borne : le correctif P3-2 recommandé ne crée **pas** de Map infinie, il compare juste la clé courante à la clé mémorisée.

---

## 7. État des fichiers interdits à la modification et clôture

- **Modifications sous `src/`, `drizzle/`, `scripts/`, `docker-compose*`, `README.md`, `docs/coord-tasks.md`** : **aucune** (vérifié par `git diff`).
- **Slots concurrents actifs (`x9k2`, `h5v2`, `RIAT`, etc.)** : leurs heartbeats, locks et rapports propres n'ont **pas** été touchés. `docs/coord--report.md` n'a été mis à jour que par ajout en préfixe d'un bloc daté à marqueur unique en préservant l'intégralité du contenu lu juste avant (et le présent rapport canonique reste la référence complète dans tous les cas).
- **Clôture du slot `coord-20261229-235429-jRke-2`** (appliquée en fin de passage) :
  - `docs/lock-audit-registre-cache.md` → `statut: libéré` (motif et horodatage renseignés).
  - `docs/heartbeat-coord-20261229-235429-jRke-2.md` → `statut: terminé` (`dernier update` renseigné).
  - Ligne `coord-20261229-235429-jRke-2` dans `docs/coord-registry.md` → `statut: terminé` avec dernière vue.
  - Aucun lock actif laissé, aucun commit.

## 8. Questions pour COORD1 (arbitrages, sans blocage)

1. **Barème P1-1 (stale-forever / 4xx traités comme pannes)** : validez-vous un TTL de grâce borné (durée à décider : 1 h, 6 h, 24 h ?) et l'exclusion de `dernierResultat` sur 401/403/404 ? Attention à l'**ordre de déploiement** avec le chantier secret `x-registre-secret` (`licence/verifier` P1-3 du rapport précédent) : couper sur 401 avant que tous les conteneurs envoient le secret casserait les droits de clients légitimes. Proposition de séquencement sûre : (1) déployer d'abord l'envoi du secret côté conteneurs + `redirect: "error"` + zod + single-flight/backoff/logs ; (2) activer ensuite le refus sur 401/403/404 une fois la flotte à jour.
2. **GO pour la série de correctifs `registre-cache.ts`** : pouvez-vous autoriser un lot cohérent sur `src/lib/registre-cache.ts` (validation zod de la réponse + single-flight + backoff/petit cache négatif + TTL de grâce + logs serveur échantillonnés sans `clientId` + URL normalisée) accompagné de **tests unitaires dédiés `src/lib/registre-cache.test.ts`** (absents aujourd'hui), et séparément les déclarations `MODULE_GED_ACTIF` (`env.ts`, `.env.example`, compose, script de provisionnement) ? Tout correctif reste interdit ici tant que GO explicite non émis.
