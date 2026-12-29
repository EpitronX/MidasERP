<!-- DEBUT-BLOC-UNIQUE-coord-20261229-235429-jRke-2 2026-12-30 00:06:33 -->
# Rapport P1 lecture seule — `src/lib/registre-cache.ts` — slot `coord-20261229-235429-jRke-2` (2026-12-30 00:06:33 +01:00)

> **Rapport canonique complet (fichier propre au slot)** : `docs/coord-20261229-235429-jRke-2-report.md` (miroir identique : `docs/coord-coord-20261229-235429-jRke-2-report.md`).
> Fusion non destructive : ce bloc daté est préfixé au contenu existant de `docs/coord--report.md` lu juste avant, qui est préservé intégralement en dessous (marqueur de fin en pied de bloc). Ne pas toucher aux slots actifs (`x9k2`, `h5v2`, `RIAT`).

## Contrôles et slot
- **RAM** : `wmic OS get FreePhysicalMemory /Value` → **`FreePhysicalMemory=8098596` KB** (> 2 500 000 KB). Consigne COORD1 respectée : **séquentiel strict sur ce thread**, aucun sous-agent, aucun Ollama local.
- **Branche** : `phase-2-conception-design` (jamais `main`, aucun commit, aucune modification sous `src/`, `drizzle/`, `scripts/`, `docker-compose*`, `README.md`, `docs/coord-tasks.md`).
- **Tâches** : `docs/coord-tasks.md` toujours **sans aucune tâche `A_FAIRE`** (T-007/T-010 encore `EN_COURS` sur owners orphelins) → audit assigné directement par COORD1.
- **Bootstrap** : slot `coord-20261229-235429-jRke-2` (suffixe `-2` de `coord-20261229-235429-jRke`, l'ancien slot reste clos). Heartbeat `docs/heartbeat-coord-20261229-235429-jRke-2.md` (`actif` puis `terminé`), 1 ligne ajoutée à `docs/coord-registry.md` et `docs/coord-log.md` sans toucher aux autres lignes, lock dédié `docs/lock-audit-registre-cache.md` créé puis `libéré` à la clôture. Aucun heartbeat/lock/rapport d'autres slots touchés. ACK COORD1 absent → non bloquant.
- **Zones interdites** (`contacts`, `documents`, `prospection`, `support`, `webhooks`, `vitrine`) : aucune lecture en profondeur ni modification ; seuls des greps de symboles (`creerVerificateurRegistre`, `gedActive`, `portfolioActif`, `MODULE_GED_ACTIF`, `VITRINE_PORTFOLIO_ACTIVE`) ont identifié les appelants.

## Consommateurs (par grep uniquement)
- Exactement **2 instances singletons** de `creerVerificateurRegistre` (fermetures séparées, pas de collision entre elles) :
  - `src/lib/ged-activation.ts:13-16` → `gedActive` (`extraire` sur `palier` via `PALIERS_GED.has(palier)` ; `repliEnvVar = "MODULE_GED_ACTIF"`). Appelée par **7 fichiers** (5 routes API + 2 pages, ex. `src/app/api/documents/route.ts:32,102`, `src/app/api/documents/[id]/route.ts:18,48,94`, `src/app/documents/page.tsx:21`).
  - `src/lib/vitrine-portfolio.ts:8-10` → `portfolioActif` (`extraire` : `options?.includes("portfolio_vitrine")` ; `repliEnvVar = "VITRINE_PORTFOLIO_ACTIVE"`). Appelée par **5 fichiers** (1 route API + 4 pages, ex. `src/app/api/vitrine-informations/route.ts:23`, `src/app/vitrine/page.tsx:54`).
  - Le booléen retourné conditionne directement des gardes d'accès fonctionnel à des droits payants (`if (!(await ...()))`).
- **Tests** : **aucun test unitaire dédié** à `registre-cache.ts` ni à `ged-activation.ts` ; seul `src/lib/vitrine-portfolio.test.ts` teste indirectement via `portfolioActif` en faisant `vi.resetModules()` à chaque test (l.4), donc ne couvre ni changement de `CLIENT_ID` à chaud, ni concurrence, ni staleness prolongée, ni `MODULE_GED_ACTIF`.

## Constats (1 P1, 4 P2, 4 P3) — aucun correctif appliqué (GO COORD1 requis)

| Réf | Sévérité | Fichier(s) : ligne(s) | Risque / scénario | Correctif proposé (non appliqué) |
|---|---|---|---|---|
| **P1-1** | **P1** (fail-open licence illimité ; RIAT l'avait mis P2 — arbitrage COORD1) | `src/lib/registre-cache.ts:32,41-53` (`L47-49` et `L53` clés) | Le TTL de 5 min (`L13,42`) ne borne **pas** le repli : en cas d'échec `dernierResultat` est resservi **à vie du processus**. De plus `if (!reponse.ok)` (`L32`) assimile **404 client supprimé** (renvoyé par `licence/verifier/route.ts:28`), 401 et 403 à une simple panne réseau → un abonnement supprimé/révoqué conserve ses droits payants indéfiniment (des mois). Au redémarrage sans registre, `repliEnvVar=true` réactive même le droit sans contact préalable. | **TTL de grâce borné** (ex. 1–24 h selon produit) sur `dernierSuccesA` ; distinguer `succes` / `refus_definitif` (401/403/404 → invalide le cache, renvoie `false`) / `indisponible` (timeout, 5xx → grâce bornée). **Ordre de déploiement impératif** : ne couper sur 401 qu'après que les conteneurs envoient le header secret (sinon rupture de clients légitimes). |
| **P2-1** | **P2** (résilience D13 / panne amplifiée — nouveau) | `src/lib/registre-cache.ts:13,30,32,35-53` (`L42,46-50`) | `dernierAppel` n'est mis à jour **que sur succès** (`L47-50`). Après 5 min de cache nominal, si le registre est en panne : **chaque requête utilisateur** lance un `fetch` de jusqu'à **3 s** (`L30`) — aucun cache négatif ni backoff. Et sans **single-flight** (`L42` puis `await` `L46` sans promesse partagée), N requêtes simultanées lancent **N fetchs** (stampede). TTL sans jitter → salves synchronisées de tous les conteneurs après redémarrage groupé. Latence 3 s à chaque clic pendant la panne + registre mort martelé au trafic réel (il ne peut pas récupérer). | **Single-flight** (`let appelEnCours` promesse partagée libérée en `finally`) ; **backoff / cache négatif court** (`dernierEssaiA` + délai 10→30→60 s en échec, repli servi immédiatement sans réseau pendant le backoff) ; **jitter** ±10 % sur le TTL. |
| **P2-2** | **P2** (provenance/transport réponse — enrichit le P2 fetch de RIAT) | `src/lib/registre-cache.ts:23,28-34` ; `src/lib/env.ts:21,35` | Réponse de licence **sans secret ni signature** acceptée telle quelle (`L28-34`). `REGISTRE_URL` accepte **`http://`** sans erreur (`env.ts:21,35` regex `/^https?:\/\//`) → MITM forge `{"palier":"pro","options":[...]}` (droits activés et rendus persistants par P1-1) et lit `CLIENT_ID` en clair. Redirections suivies **par défaut** (`redirect` non précisé, jusqu'à 20 sauts) : un hôte non allowlisté de destination peut fournir le JSON accepté comme réponse de licence. `reponse.json()` (`L34`) non borné en taille : gros JSON reçu en < 3 s = pic RAM/OOM possible (timeout borne le temps, pas les octets). | `redirect: "error"` (ou `"manual"` refusant tout 3xx) ; imposer `https://` en production (dans `registre-cache.ts` et validation `env.ts`), `http://` seulement en dev ; envoyer l'en-tête secret S2S du chantier commun ; borner le corps lu (`Content-Length` plafond ~64 Ko ou stream compté). *(Note honnête : aucun header secret n'est envoyé aujourd'hui, et `fetch` retire `Authorization`/`Cookie` cross-origin — pas de fuite de header secret ici.)* |
| **P2-3** | **P2** (désérialisation sans zod / type confusion — nouveau) | `src/lib/registre-cache.ts:16,34-37,47,53` ; `src/lib/vitrine-portfolio.ts:9` ; `src/lib/ged-activation.ts:14-15` | **Pas de crash non géré** (bon point : `reponse.json()` et `extraire` sont dans le `try` → JSON invalide ou `null` → `TypeError` interceptée par `catch` `L35`). **Mais** : (a) **type confusion** sur `options?.includes("portfolio_vitrine")` (`vitrine-portfolio.ts:9`) : si `options` est une **string** (`"prefixe_portfolio_vitrine"`), `String.prototype.includes` renvoie **`true`** ; (b) un corps 200 **incomplet** (`{}`, clé `options`/`palier` absente) fait renvoyer `undefined` par `extraire` → testé par `L47` comme « échec » → **l'ancien cache `true` est conservé** (`L53`) au lieu de couper ou signaler : une réponse corrompue fige les privilèges. | Schéma **zod** de réponse dans `registre-cache.ts` avant `extraire` (`palier` enum, `options` `z.array(z.enum(["portfolio_vitrine"]))`, etc.) ; type de retour interne discriminant (`succes(valeur)` / `refus` / `indisponible`) au lieu de `boolean \| undefined` ambigu. |
| **P2-4** | **P2** (aveuglement ops — recoupe le « non journalisé » de RIAT) | `src/lib/registre-cache.ts:32,35-37,53` (vs `src/lib/erreurs.ts:57`, `src/instrumentation.ts:26,36-42`) | `catch { return undefined; }` **vide** (`L35-37`) et retours `undefined` muets (`L32`) : toutes les erreurs sont avalées localement → Sentry et `enregistrerErreurServeur` / `onRequestError` ne voient **rien**. Panne de licence/options ou erreur de config invisible pendant des jours. | Log serveur `console.warn` structuré **échantillonné** (1× par transition sain→dégradé, puis 1×/5 min, + 1 info au rétablissement), code technique seul (`timeout`/`http_status`/`json_invalide`) **sans URL ni `clientId`** (D12), jamais d'appel DB dans le repli. |
| **P3-1** | **P3** (`repliEnvVar` — réponse précise COORD1) | `src/lib/registre-cache.ts:17,53` ; `src/lib/ged-activation.ts:16` ; `src/lib/env.ts:19,40,129-136` ; `src/instrumentation.ts:12` ; `.env.example:107` ; `docker-compose.prod.yml:31` ; `scripts/provisionner-client.sh:35,72` | `process.env[repliEnvVar] === "true"` (`L53`) : **absente (`undefined`) ou vide (`""`) → `false`** (fail-closed, aucun crash). Variantes `"TRUE"`, `"1"`, `"true "` (espace) → `false` silencieusement (pas de trim, sensible à la casse). Paramètre `repliEnvVar: string` non typé (typo possible sans erreur TS). **Spécifique** : `VITRINE_PORTFOLIO_ACTIVE` mal formée (`"oui"`) fait **échouer le démarrage du serveur Node** (`ErreurConfiguration` via `register()` `instrumentation.ts:12` → `lireEnv` `env.ts:129-136`, règle assumée d'`env.ts` mais brutale pour un flag optionnel). `MODULE_GED_ACTIF` (`ged-activation.ts:16`) **absent de `schemaEnv`, `.env.example`, compose et script de provisionnement** → non validé et non exposé au déploiement standard pour le repli manuel GED pourtant documenté (`registre-cache.ts:10-12`). | Typer `repliEnvVar` en union de clés booléennes connues ; `.trim().toLowerCase()` ; déclarer `MODULE_GED_ACTIF: booleen` dans `schemaEnv`, `.env.example` (`false`), `docker-compose.prod.yml` et `provisionner-client.sh` (sous GO COORD1, fichiers de config). |
| **P3-2** | **P3** (clé de cache / isolation `clientId`) | `src/lib/registre-cache.ts:19-20,23-24,42` | Cache mono-valeur par fermeture **sans clé** `(clientId, urlRegistre)`, alors que `process.env.CLIENT_ID` et `REGISTRE_URL` sont relus dynamiquement (`L23-24`) : si un même processus change `CLIENT_ID` à chaud (script multi-client, test sans `resetModules`, future mutualisation), le cache `true` de A est servi à B jusqu'à 5 min (`L42-43`) sans appel registre. **En déploiement D24/D25 actuel (1 conteneur = 1 `CLIENT_ID` fixe), aucune fuite entre conteneurs réels.** Pas d'API d'invalidation manuelle. | Capturer `clientId`/`urlRegistre` une fois à la création (1 instance = 1 client) **ou** mémoriser la clé `${urlRegistre}::${clientId}` et invalider quand elle change (sans créer de `Map` non bornée). |
| **P3-3** | **P3** (URL / cache HTTP préventif) | `src/lib/registre-cache.ts:28-30` ; `src/lib/env.ts:21` ; `package.json:44` | Concaténation `${urlRegistre}/api/...` : si `REGISTRE_URL` finit par `/` (accepté par `urlHttp`), URL avec `//api/licence/verifier` → risque de 404 proxy → repli silencieux. `cache: "no-store"` non écrit (préventif seulement : Next **`16.5.3`** a déjà `no-store` par défaut depuis Next 15 — pas de cache HTTP actif ici). `encodeURIComponent(clientId)` protège bien contre l'injection de query. | Normaliser `urlRegistre.replace(/\/+$/, "")` et écrire explicitement `cache: "no-store"`. |
| **P3-4** | **P3** (ordre d'écriture / rectification TTL RIAT) | `src/lib/registre-cache.ts:13,41,48-49` | Deux requêtes concurrentes résolues dans le désordre : l'appel émis le plus tôt mais revenu le plus tard écrase `dernierResultat` avec une valeur ancienne et réécrit `dernierAppel` à l'ancien horodatage (`L48-49`) (last-write-wins non ordonné). Pas de mutation partielle à mi-affectation (JS single-thread), c'est bien l'ordre des `await` qui crée la course. **Rectification de RIAT** : `maintenant` lu avant `fetch` (`L41`) **raccourcit** (n'allonge pas) le TTL restant de la durée du fetch (effet conservateur, sans risque). | `dernierAppel = Date.now()` après réception ; compteur de génération (`++compteurAppels`) pour ne laisser écrire que la dernière requête émise (ou single-flight P2-1 qui supprime la concurrence d'écriture). |

### Bon points à conserver
- `try/catch` complet (`L27-37`) incluant `reponse.json()` et `extraire` → aucune exception non gérée ne remonte aux pages/routes (D13 « ne pas planter » tenu).
- `AbortSignal.timeout(3000)` natif (`L30`), `encodeURIComponent(clientId)` (`L29`), mémoire cache O(1) bornée (2 booléens par fermeture, aucune fuite mémoire de Map), fermetures distinctes pour GED et portfolio.

### Recoupement avec l'audit RIAT de `registre-cache.ts` (éviter double comptage)
- Communs : fail-open/staleness non bornée + silence (`RIAT` P2-1 → ici éclaté en **P1-1** et **P2-4**), fetch non authentifié (`RIAT` P2-2 → **P2-2**), `MODULE_GED_ACTIF` (`RIAT` P3 → **P3-1**), `cache: "no-store"` (`RIAT` P3 → **P3-3**).
- Nouveaux ici : **P2-1** (absence de mémorisation d'échec → 3 s par requête après TTL + stampede sans single-flight), **P2-3** (type confusion `string.includes` et `{}` → `undefined` prolongeant le cache), **P3-2** (absence de clé `clientId` dynamique), **P3-4** (écrasement désordonné + correction du sens de l'effet TTL de RIAT).

### Arbitrages demandés à COORD1 (sans blocage)
1. Valider P1-1 (durée du TTL de grâce bornée, réaction à 401/403/404) **et l'ordre de déploiement** avec l'envoi du secret `x-registre-secret` côté conteneurs (ne pas couper sur 401 avant déploiement de l'en-tête client).
2. GO pour un lot cohérent sur `src/lib/registre-cache.ts` (zod réponse + single-flight + backoff + grâce bornée + `redirect: "error"` + logs échantillonnés + URL normalisée) **avec création de `src/lib/registre-cache.test.ts`** (tests unitaires absents aujourd'hui), et séparément pour la déclaration de `MODULE_GED_ACTIF` dans `env.ts` / `.env.example` / compose / `provisionner-client.sh`.

<!-- FIN-BLOC-UNIQUE-coord-20261229-235429-jRke-2 -->

---

# Rapport complet — coord-20261229-235429-jRke (audit `/api/licence/verifier` + nettoyage orphelins)

> Rapport demandé également dans `docs/coord--report.md`. Version canonique non partagée (immunisée contre les réécritures de vague d'autres slots) : `docs/coord-coord-20261229-235429-jRke-report.md`.
> Préservation de la concurrence : `docs/coord--report.md` est actuellement utilisé par le slot actif `coord-20261229-234500-x9k2`. Son contenu est conservé intégralement sous le séparateur « ARCHIVE CONCURRENTE » en bas de ce fichier.

## 1. Identification, contrôles et bootstrap
- **ID** : `coord-20261229-235429-jRke` (unique, vérifié libre avant création). **Début** : `2026-12-29 23:54:29` (+01:00). **Clôture** : `2026-12-30 00:00:19` (+01:00). **Statut** : `terminé`.
- **RAM** : `wmic OS get FreePhysicalMemory /Value` → `FreePhysicalMemory=2086004` KB. Entre `1 300 000` et `2 500 000` → **séquentiel sans nouveau thread** ; travail effectué **seul** (aucun sous-agent, aucun Ollama local appelé, `ollama stop` non requis car seuil `< 1 300 000`).
- **Branche** : `phase-2-conception-design` (vérifiée au début et à la fin). Jamais `main`, jamais force push, **aucun commit**, **aucune modification de code métier** (`git diff -- src/` vide).
- **Bootstrap (`docs/coord-bootstrap.md`)** :
  - Heartbeat `docs/heartbeat-coord-20261229-235429-jRke.md` créé (`actif` puis `terminé` à la clôture).
  - Ligne ajoutée dans `docs/coord-registry.md` à `23:55:10` (passée à `terminé` à la clôture).
  - Ligne `type=CONNECT` ajoutée dans `docs/coord-log.md` à `2026-12-29 23:55:10`.
  - Lock dédié `docs/lock-audit-licence-verifier.md` posé (`locké`) puis **libéré** (`statut: libéré`) à la clôture.
  - **ACK COORD1** : **absent** dans `docs/coord-log.md` → non bloquant, poursuite immédiate conformément à la consigne.
- **Interdictions respectées** : aucune question utilisateur, outil `question` jamais utilisé, interlocuteur unique COORD1, zones interdites (`contacts`, `documents`, `prospection`, `support`, `webhooks`, `vitrine`) **non auditées en profondeur et non modifiées** (seules 2 lignes de prédicat `extraire` de licence greppées dans `ged-activation.ts:13-15` et `vitrine-portfolio.ts:9` pour vérifier l'application des droits de licence, sans autre lecture de ces domaines). `docs/coord-tasks.md` et `docs/etat-courant.md` non modifiés.

## 2. Tâches disponibles et cible
- Lecture ordre bootstrap (`master-directives.md`, `handoff-coordinateurs.md`, `coord-tasks.md`, `etat-courant.md`).
- **Aucune tâche `A_FAIRE`** dans `docs/coord-tasks.md` : T-001/002/003/006/008/009 `FAIT`, T-004/T-005 `BLOQUE` (zones interdites), T-007/T-010 `EN_COURS` (orphelines de fait — voir § 6). Aucune tâche prise.
- Audit de la cible assignée par la consigne parente : **`GET /api/licence/verifier`** → `src/app/api/licence/verifier/route.ts` (44 lignes, seul fichier de `src/app/api/licence/`). Aucun lock préexistant sur cette cible ; lock d'audit lecture seule dédié posé.

## 3. Synthèse des audits déjà faits
- **Avant ce passage (slots cités par la consigne)** :
  - `coord-20261229-231500-n3p7` (terminé) : `src/app/api/store/modules/[slug]/executer/route.ts` → **2 P1** (`clientId` du corps non lié au conteneur ; comparaison `!==` non timing-safe à `executer/route.ts:33`, aussi sur `activer/route.ts:24`). Note : son rapport citait à tort `/api/licence/verifier` comme pattern `clientId === CLIENT_ID` (corrigé au § 4.2 ci-dessous).
  - `coord-20261229-233815-a7b2` (terminé) : `src/lib/autorisation.ts` → **aucun P1**, matrice deny-by-default et `verifierDroit` conformes ; lock libéré.
- **Autres audits de la soirée** :
  - `do0t` (libre) : `store/commandes/route.ts` et `[id]/route.ts` → **5 P1, 6 P2, 4 P3** (IDOR cross-client GET/POST/PATCH/DELETE, modèle S2S `verifierDroit` session incohérent, JSON non gardé en PATCH classé P1 par do0t).
  - `JiQe` (libre) : `texte-riche.ts` (0 P1) et `api-publique-scopes.ts` (0 P1, 2 P2).
  - **`v3m9`** (libre/terminé) : **a déjà audité `/api/licence/verifier`** (`docs/coord-coord-20261229-234147-v3m9-report.md`) → P1-1 pas d'auth/secret, P1-2 `clientId` non UUID (reclassé P2-1 ici), P2-1 pas de gestion d'erreur DB, P2-2 `REGISTRE_SECRET` absent de `env.ts`, P2-3 404 non discriminant. Notre audit indépendant confirme ces faits et apporte des constats nouveaux (§ 4).
  - Correctifs P1 **déjà commités** (`docs/phase-3-plan-developpement.md:12-33`) : `activer`/`executer` ont déjà reçu le garde `REGISTRE_SECRET` (`c6f43f5`, `a235678`) et try/catch JSON (`3a2c783`, `94129a4`) ; `cles-api/*`, `store/modules/[slug]` et `chatter/mentions/*` ont reçu `verifierDroit`. Ne pas recompter ces P1 comme « sans aucun garde » à l'état actuel.
- **Slots actifs en direct pendant notre passage (non clos)** :
  - `x9k2` : enchaîne les vagues (registry à 23 audits vagues 1-6) et écrit dans `docs/coord--report.md` (constats `rls.ts` fail-open et `ecriture-auditee.ts` non revérifiés par nous).
  - `h5v2` : audit `autorisation.ts` livré (avec un P1 C6.1 allégué « secret absent → 500 » divergeant de a7b2), puis **en train d'auditer `src/lib/auth.ts`** (heartbeat `23:53:21`).
  - `RIAT` : n'a pas échoué — il a livré `registre-cache.ts` (0 P1, 2 P2, 3 P3), `modules-client.ts` (**1 P1** : header `x-registre-secret` non envoyé → 401 systématique sur `executer`), puis enchaîne ses audits (#4 `cles-api-registre.ts` à `23:56:50`).

## 4. Audit détaillé `/api/licence/verifier` (`src/app/api/licence/verifier/route.ts`)

### Dépendances directes lues (lecture seule)
`src/proxy.ts`, `src/db/index.ts`, `src/db/schema.ts` (`palierEnum` L20-25, `statutAbonnementEnum` L32-37, `abonnements` L128-145, `optionsAbonnement` L156-169), `drizzle/0000_neat_darkstar.sql` (L227 FK seule), `src/lib/registre-cache.ts` (appelant conteneur client), `src/lib/env.ts`, `src/lib/validation.ts` (`validerCorps` L692-704, `executionModuleClientSchema` L530-534), `src/lib/cle-interne.ts` (L9-31), `src/app/api/brevo/reserver-envoi/route.ts` (L17-39), `activer/route.ts` (L16-35), `executer/route.ts` (L26-35), `.env.example` (L80-88), `docker-compose.prod.yml` (L15-50), `scripts/provisionner-client.sh` (L25-84), `README.md` (L68-106, L200-217), `docs/architecture-registre-client.md`, `docs/phase-3-architecture-decision.md`.

Preuves par grep exhaustif sur `src/` :
- `optionsAbonnement` hors schéma n'apparaît **qu'en lecture** dans `route.ts:32-35` → **aucun code ne passe jamais `options_abonnement.actif` à `false`**.
- **Aucun `update(abonnements)` ni `insert(abonnements)` dans `src/`** ; `abonnements.dateFin` n'est lue que pour être renvoyée (`route.ts:41`). Le webhook Stripe (`src/app/api/stripe/webhook/route.ts:71,121`) met à jour `abonnementsModules` (`src/db/schema.ts:410-416`), **pas** `abonnements`.

### 4.1 Authentification
- **Qui peut appeler** : **n'importe qui, anonymement** sur Internet (`REGISTRE_URL=https://registre.midaserp.com` dans `.env.example:84`).
- **Garde dans la route** : aucune (`route.ts:11-19`, seul test `if (!clientId)`). Aucun `verifierDroit`, aucun header, aucun cookie, aucun Bearer, aucune signature.
- **Proxy** : `src/proxy.ts:16` liste `"/api/licence/verifier"` dans `CHEMINS_PUBLICS` et `src/proxy.ts:73-75` fait `pathname.startsWith(chemin)` → `NextResponse.next()`, court-circuitant session (`L81-91`) **et** filet RBAC (`L96-99`). Le commentaire `src/proxy.ts:55-57` (« `clientId` vérifié dans la route elle-même, même principe que `/api/licence/verifier` ») est **faux** pour `licence/verifier`.
- **Secret / timing-safe** : aucun secret lu → aucune comparaison (ni timing-safe ni non). Contrairement à `activer` (`L16-26`) et `executer` (`L26-35`) qui vérifient `x-registre-secret` (avec `!==` non timing-safe à corriger) et à `brevo/reserver-envoi` (`L17-34`) qui vérifie `x-cle-interne` avec `timingSafeEqual` (`L30-34`).
- `verifierDroit` absent : acceptable uniquement si un substitut S2S est présent (décision COORD1 Option B `docs/phase-3-architecture-decision.md:15-22`) — or ce substitut manque ici.

### 4.2 Garde `clientId === CLIENT_ID` / isolation conteneurs ↔ registre (D13)
- **Aucune garde `clientId === CLIENT_ID`** : `process.env.CLIENT_ID` n'est pas lu dans la route.
- **Correction de référence erronée entre coordinateurs** : contrairement aux rapports `n3p7`/`a7b2` qui citent `licence/verifier` comme pattern `clientId === CLIENT_ID`, la route ne fait **aucun** contrôle de ce type. Seul le code local du conteneur appelant lit `process.env.CLIENT_ID` pour construire la query (`src/lib/registre-cache.ts:24,29`).
- **Applicabilité** : sur le **registre central**, `process.env.CLIENT_ID` n'est pas défini (c'est une variable par conteneur client, `docker-compose.prod.yml:33`). Un test naïf `clientId === process.env.CLIENT_ID` côté registre casserait 100 % des appels légitimes. Sur le registre, l'isolation exige d'authentifier l'appelant **avec une identité liée au client** (clé par client, ou jeton signé portant `clientId` vérifié localement).
- Avec un **secret global unique** (« même valeur partout » `.env.example:86`), même une fois ajouté, un conteneur client compromis peut demander le `clientId` d'un autre client (mouvement latéral). D24/D25 (`README.md:80-85` : isolation par infrastructure) protège les bases métier des conteneurs, **pas** la table centrale `abonnements`.

### 4.3 Validation du corps (`validerCorps`) et JSON invalide
- Route **`GET`** (`route.ts:11`) : `request.json()` jamais appelé → un corps JSON invalide est ignoré sans provoquer de 500. Bon point (à comparer à `brevo/reserver-envoi/route.ts:36` où `await request.json()` n'est pas gardé).
- **`validerCorps` non utilisé** (`src/lib/validation.ts:692-704` : `safeParse`, `{succes, donnees|erreur}`, accepte `unknown` donc réutilisable sur `{ clientId }`).
- **Paramètre query `clientId` non validé** : simple test de présence `!clientId` (`route.ts:12-14`), aucun contrôle UUID alors que `abonnements.clientId` est `uuid` (`src/db/schema.ts:130`) et qu'un modèle `z.string().uuid("clientId requis")` existe (`src/lib/validation.ts:531`).
- **Pas d'injection SQL** : Drizzle `eq`/`and` paramétrés (`route.ts:24,35`). Un `clientId` non-UUID provoque un rejet de cast Postgres `22P02` (500), pas de l'injection.

### 4.4 Codes HTTP et messages d'erreur (fuites ?)
- **400** `{ error: "clientId manquant" }` (`route.ts:14-19`) : conforme `{ error: string }`, générique, aucune fuite.
- **404** `{ statut: "introuvable" }` (`route.ts:27-29`) : **non conforme** à `{ error: string }` (AGENTS.md), oracle d'existence 200/404 exposé publiquement (tant que P1-1 ouvert). Sans effet de crash côté client (`registre-cache.ts:32` replie sur tout `!reponse.ok`).
- **200** `{ statut, palier, dateFin, options }` (`route.ts:38-43`) : divulgue les métadonnées d'abonnement à tout anonyme (palier `decouverte/essentiel/pro/custom` L20-25, statut `essai/actif/expire/annule` L32-37, échéance `dateFin` L137, options payantes). Ne renvoie pas `plafondTicketsSavNegocie` ni `prixMensuel` (bon point).
- **500 non maîtrisés** (`route.ts:21-36` sans `try/catch`) : `clientId` non-UUID (erreur Postgres `22P02`) ou `DATABASE_URL` absente (`src/db/index.ts:15-18` lève `"DATABASE_URL n'est pas défini"` via proxy L35-39) ou DB injoignable.
  - **Fuite stack/env en prod** : Next.js standalone production masque les stacks/messages des 500 non catchés → **pas de fuite de secret/stack dans la réponse 500 en production**.
  - **En dev** (`next dev`) : stack, message SQL et contexte visibles. De plus `clientId` est dans la query string → risque de capture de l'URL complète par le reporter Sentry/GlitchTip en cas d'erreur (vigilance D12 `README.md:70-71` télémétrie anonyme).
- Messages 400/200 ne contiennent aucune variable d'environnement ni secret.

### 4.5 Dégradation silencieuse / variables d'environnement absentes
- **Registre (route)** : ne lit que `DATABASE_URL` indirectement. Absente → `Error` levée dans `getDb()` (`src/db/index.ts:17`) → 500 non maîtrisé au lieu d'un 503 explicite. Aucune autre variable lue (pas de fuite d'env).
- **Conteneur client (`registre-cache.ts`)** : `REGISTRE_URL` ou `CLIENT_ID` absent (`L23-25`) → `undefined` → repli `dernierResultat ?? process.env[repliEnvVar] === "true"` (`L53`) ; timeout 3 s (`L30`), cache 5 min (`L13,42`), erreurs HTTP/JSON/réseau avalées (`L32,35-37`). **D13 non bloquant respecté côté client** (`README.md:72-73`).
- Limites de repli : repli sur `dernierResultat` sans TTL de secours maximal en cas de panne prolongée (`L53`), repli sur `repliEnvVar` local pouvant valoir `true`, `fetch` sans `cache: "no-store"` ni `redirect: "error"` (`L28-31`), et **aucun log** en cas de 401/403 → un futur refus d'authentification passerait totalement inaperçu (silencieux au sens négatif).
- Si garde `REGISTRE_SECRET` ajouté : suivre le pattern fail-closed `cle-interne.ts:14-19` / `activer:16-21` (env absente → **503** `"Erreur de configuration serveur"`, jamais accès ouvert).

### 4.6 Cohérence AGENTS.md et README.md (D12–D25)
- **AGENTS.md** : `verifierDroit` par défaut (exception S2S Option B documentée, mais garde secret obligatoire manquant ici) ; format `{ error }` non respecté sur le 404 (`L28`) ; validation zod `validerCorps` absente pour l'entrée `clientId`. La règle « pas de filtre `client_id` applicatif aux tables métier » concerne `schema-metier.ts` (tables des conteneurs), **pas** les tables du registre partagé (`schema.ts`) où `eq(clientId)` est normal. Toute migration reste additive via `npm run db:generate` sous GO.
- **README.md** :
  - D13 (`L72-73`) respectée côté conteneur (`registre-cache.ts`). D13 n'impose pas l'absence d'authentification sur le serveur.
  - D24/D25 (`L80-85` : « aucun risque de fuite de données entre clients au niveau applicatif ») **contredit** sur le registre central pour les métadonnées d'abonnement.
  - D18/D19/D21/D22 (`L75-79` paliers/facturation) et option payante 10 €/mois (`L200-217`) : la vérification d'options promise (`L208-212`) ignore l'expiration/résiliation (P1-2).
  - `README.md:103-106` (« l'articulation exacte entre le registre central et chaque instance déployée reste à clarifier avant de coder ce point ») : l'articulation a été codée sans être clarifiée côté sécurité et cycle de vie.
  - D12 (`L70-71`) : vigilance sur `clientId` en query string dans les URL de télémétrie d'erreur.

### 4.7 Constats P1 / P2 / P3 avec fichier:ligne, scénario/risque et correctif proposé (NON appliqué)

#### P1-1 — Absence totale d'authentification S2S sur `/api/licence/verifier`
- **Localisation** : `src/app/api/licence/verifier/route.ts:11-25,27-29` ; `src/proxy.ts:16,73-75` (exemption session+RBAC) ; `.env.example:84` (registre public).
- **Scénario/risque** : `GET /api/licence/verifier?clientId=<uuid>` anonyme → `200` donnant `statut`, `palier`, `dateFin` (échéance contractuelle), `options` payantes d'un autre client, ou `404` (oracle d'existence). Sans rate-limit applicatif visible → énumération/collecte de données commerciales clients. Pas de garde `clientId === CLIENT_ID` (et `CLIENT_ID` non applicable naïvement sur le registre). Également signalé par `v3m9` (P1-1) et lots 6/synthèse 2026-12-28.
- **Correctif proposé (GO COORD1 requis, non appliqué)** :
  - En toute première instruction de `GET` (avant DB) : garde `x-registre-secret` comparé à `process.env.REGISTRE_SECRET` en **temps constant** (`timingSafeEqual` avec contrôle préalable de longueur des `Buffer`, modèle `src/lib/cle-interne.ts:21-28` ou `brevo/reserver-envoi/route.ts:30-34`). Variable absente → `503 { error: "Erreur de configuration serveur" }` (`cle-interne.ts:14-19` / `activer:16-21`). Secret absent/faux → `401 { error: "Non autorisé" }`. Supprime l'oracle externe puisque le 401 précède la DB.
  - **Recommandation architecture (arbitrage COORD1)** : une **clé par conteneur client** (ou jeton signé lié à `clientId`) plutôt qu'un secret global, pour lier l'appelant authentifié à `clientId` et interdire le mouvement latéral inter-conteneurs.

#### P1-2 — Expiration (`dateFin`) et statuts `expire`/`annule` sans effet sur les droits payants (nouveau)
- **Localisation** :
  - `src/app/api/licence/verifier/route.ts:27-43` : teste uniquement l'existence d'une ligne `abonnements` (L27) puis interroge `optionsAbonnement` avec seule condition `eq(optionsAbonnement.clientId, clientId), eq(optionsAbonnement.actif, true)` (L35) et renvoie `palier`/`options` en 200 sans condition sur `abonnement.statut` (L39) ni `dateFin` (L41).
  - `src/db/schema.ts:32-37` (`essai, actif, expire, annule`), `L135,137` (`statut`, `dateFin`), `L165` (`optionsAbonnement.actif` défaut `true`).
  - Consommateurs : `src/lib/ged-activation.ts:13-15` (`extraire` lit uniquement `palier`) et `src/lib/vitrine-portfolio.ts:9` (`extraire` lit uniquement `options.includes("portfolio_vitrine")`) — **aucun ne lit `statut` ni `dateFin`**.
  - Preuve cycle de vie : zéro `update(abonnements)`/`insert(abonnements)` et zéro écriture `optionsAbonnement` dans `src/`.
- **Scénario/risque** : un client résilié (`statut = annule`) ou expiré (`statut = expire` ou `dateFin` passée) continue à recevoir `200` avec `options: ["portfolio_vitrine"]` et `palier: "pro"`/`"custom"`. Même un opérateur qui corrige `abonnements.statut` en SQL ne coupe pas l'option tant que `options_abonnement.actif` reste `true` et `palier` n'est pas rétrogradé manuellement. Contournement de licence payante (option 10 €/mois `README.md:204`, paliers D18/D21/D22).
- **Correctif proposé (GO COORD1 requis, non appliqué)** :
  - Définir la règle d'éligibilité (proposition : droits actifs si `statut` dans l'ensemble autorisé arbitré par produit — ex. `actif` et éventuellement `essai` — **et** `dateFin === null || dateFin > now`).
  - Appliquer cette règle **dans `route.ts`** de manière rétrocompatible avec les `extraire` existants : si inéligible, renvoyer en **200** (D13) `{ statut: abonnement.statut, palier: "decouverte", dateFin: abonnement.dateFin, options: [] }` (ou filtrer `options` via la clause `where` et normaliser le `palier` renvoyé). Ainsi les deux consommateurs actuels désactivent immédiatement le droit sans modification de leur format.
  - Extraire un prédicat pur `estAbonnementEligible(statut, dateFin, maintenant)` dans `src/lib/` et le tester en Vitest avec `vi.stubEnv` si besoin (pattern AGENTS.md, pas de test DB).
  - Optionnel (arbitrage séparé) : borner la durée de conservation de `dernierResultat` côté `registre-cache.ts:53` en cas de registre durablement injoignable.

#### P1-3 — Chaîne `REGISTRE_SECRET` non câblée : un patch route seul casse silencieusement la licence (prérequis de non-régression du correctif P1-1)
- **Localisation** :
  - Appelant : `src/lib/registre-cache.ts:28-31` (`fetch(url, { signal })` **sans `headers`**), repli silencieux `L32,35-37,53`.
  - Injection conteneur client : `docker-compose.prod.yml:32-34` (seulement `REGISTRE_URL`, `CLIENT_ID`, `CLES_API_CLE_INTERNE`) ; `scripts/provisionner-client.sh:36-38` et `73-75` (variable absente). Aucun `docker-compose*.yml` (ni `infra/`) ne déclare `REGISTRE_SECRET` (grep vide sur tous les `.yml` et `infra/`).
  - Schéma env : `src/lib/env.ts:27` (`z.looseObject` — ne rejette pas les clés inconnues, mais `REGISTRE_SECRET` est **absent** du bloc registre `L33-42`), `urlHttp` `L21` (`/^https?:\/\//`) accepte `http://` en clair pour `REGISTRE_URL` (`L35`).
  - Exemple env : `.env.example:85-87` (`REGISTRE_SECRET=votre_secret_partagé_conteneur_registre` — valeur **non vide** connue publiquement, truthy si copiée telle quelle, non détectée par `if (!process.env.REGISTRE_SECRET)`).
- **Scénario/risque** : si COORD1 valide P1-1 et qu'un agent modifie **uniquement** `licence/verifier/route.ts`, tous les conteneurs clients légitimes reçoivent `401` (pas de header envoyé) ou `503` (secret absent côté registre). `registre-cache.ts:32` avale ce refus (`!reponse.ok` → `undefined`) et `L53` replie silencieusement sur l'ancien `dernierResultat` ou sur `repliEnvVar` : **plus aucune nouvelle souscription d'option/palier ne s'active automatiquement, sans aucune erreur visible**. C'est exactement le défaut déjà constaté P1 par RIAT sur `modules-client.ts:65-72` (qui ne transmet pas `x-registre-secret` à `executer` depuis le commit `a235678`).
- **Correctif proposé (GO COORD1 requis, non appliqué — livraison atomique obligatoire)** :
  - **Un seul chantier coordonné multi-fichiers** (dérogation à « 1 fichier/commit » à valider par COORD1 car indissociable) :
    1. `src/lib/registre-cache.ts` : envoyer `"x-registre-secret": process.env.REGISTRE_SECRET` (quand défini), `cache: "no-store"`, `redirect: "error"`, log serveur d'alerte (sans secret) sur 401/403.
    2. `docker-compose.prod.yml` + `scripts/provisionner-client.sh` + compose du registre central (`infra/`) : déclarer/transmettre `REGISTRE_SECRET` (ou table de clés par client si Option clé-par-client retenue).
    3. `src/lib/env.ts` : ajouter `REGISTRE_SECRET: texte` dans `schemaEnv` ; imposer `https://` sur `REGISTRE_URL` hors développement/test.
    4. `.env.example:87` : valeur vide par défaut (`REGISTRE_SECRET=`), commentaire indiquant la génération forte (≥ 32 octets aléatoires) et la rotation, sans placeholder truthy.
    5. `route.ts` de `licence/verifier` : garde timing-safe 503/401 + validation zod (P2-1) dans la foulée pour ne toucher la route qu'une fois.
  - QA complète avant tout commit par l'agent exécutant (`npm.cmd run lint`, `npm.cmd test`, `npx.cmd tsc --noEmit`, `npm.cmd run build`).

#### P2-1 — `clientId` non validé UUID → 500 Postgres `22P02` (reclassé P2, v3m9 P1-2)
- **Localisation** : `src/app/api/licence/verifier/route.ts:12-14,21-24` ; `src/db/schema.ts:130` (colonne uuid) ; réf. `src/lib/validation.ts:531,692-704`.
- **Risque** : entrée non-UUID → erreur de cast Postgres → 500 au lieu de 400. Pas d'injection SQL (paramètres liés), pas de bypass : d'où P2 ici (en attente de l'arbitrage final COORD1 puisque v3m9 l'a mis P1). JSON corps invalide : non applicable (GET sans `request.json()`).
- **Correctif proposé (non appliqué)** : après le garde auth, `validerCorps(z.object({ clientId: z.string().uuid("clientId invalide") }), { clientId })` → 400 `{ error: validation.erreur }` si échec.

#### P2-2 — Aucun `try/catch` DB / gestion de configuration serveur absente
- **Localisation** : `src/app/api/licence/verifier/route.ts:21-36` ; `src/db/index.ts:15-18,35-39`.
- **Risque** : `DATABASE_URL` absente ou DB en erreur → exception brute 500 (message `DATABASE_URL n'est pas défini` masqué en prod mais affiché en dev ; URL `?clientId=` potentiellement envoyée au reporter d'erreurs).
- **Correctif proposé (non appliqué)** : `try/catch` englobant les deux requêtes DB (après auth + validation) → `503 { error: "Service temporairement indisponible" }` (ou 500 générique `{ error }`) sans détail interne ; journalisation technique côté serveur sans données client ; filtrer `clientId` de la télémétrie URL (D12).

#### P2-3 — 404 hors format `{ error }` / non discriminant
- **Localisation** : `src/app/api/licence/verifier/route.ts:28` (comparer `:16`).
- **Risque** : `{ statut: "introuvable" }` viole la convention `{ error: string }` ; ne distingue pas client inconnu et abonnement absent (ne fuit rien de plus, mais informel) ; oracle externe tant que P1-1 n'est pas corrigé.
- **Correctif proposé (non appliqué)** : `NextResponse.json({ error: "Abonnement introuvable" }, { status: 404 })` une fois P1-1 en place (compatible avec `registre-cache.ts:32` qui replie sur tout `!reponse.ok`), et documenter le comportement dans `docs/architecture-registre-client.md:24-29` (qui mentionne déjà 404/403 comme repli).

#### P2-4 — `.limit(1)` sans `orderBy` sur `abonnements.client_id` non unique
- **Localisation** : `src/app/api/licence/verifier/route.ts:21-25` ; `src/db/schema.ts:128-145` (aucune contrainte `unique` sur `clientId`, contrairement à `optionsAbonnement` `L168`) ; `drizzle/0000_neat_darkstar.sql:227` (FK seule, vérifié par grep sur `drizzle/` : aucune unique index sur `abonnements.client_id`).
- **Risque** : plusieurs lignes d'abonnement pour un même `client_id` (possibles par SQL manuel puisque le code n'insère pas) → Postgres retourne une ligne arbitraire (`limit(1)` sans tri) → palier/statut renvoyés non déterministes selon le plan de requête.
- **Correctif proposé (non appliqué)** : ajouter `orderBy(desc(abonnements.dateDebut))` pour un ordre déterministe ; et sur décision métier COORD1 (GO migration), contrainte unique additive après déduplication validée (jamais de suppression de données sans GO explicite, généré via `npm run db:generate`).

#### P3 (info / doc)
- **P3-1** `src/proxy.ts:16,73` : `startsWith` exempte aussi d'éventuelles futures sous-routes `/api/licence/verifier/*` (aucune aujourd'hui — seul `src/app/api/licence/verifier/route.ts` existe).
- **P3-2** `docs/architecture-registre-client.md:14` : exemple `CLIENT_ID` = `"client-42"` (non UUID) contraire à `.env.example:83` et `schema.ts:130` ; et `clientId` en query string (`route.ts:12`, `registre-cache.ts:29`) visible dans les logs/proxys (préférer à terme un en-tête ou jeton).

### Points conformes de la route
- `GET` strictement en lecture DB (aucune mutation), `request.json()` non appelé (pas de crash JSON).
- Requêtes Drizzle paramétrées (`eq`, `and`) → pas d'injection SQL.
- Projection minimale sur `optionsAbonnement` (`route.ts:32` : colonne `option` seule) ; réponse limitée à 4 champs (`route.ts:39-42`) sans `plafondTicketsSavNegocie` ni prix.
- Aucun `process.env` ni secret ni stack renvoyé explicitement ; pas de fuite de stack en production Next.js.
- D13 non bloquant bien implémenté côté client dans `registre-cache.ts` (timeout 3 s, cache 5 min, `catch` global, repli sans exception).

### Cohérence avec l'audit antérieur `v3m9`
- Confirmés : absence d'auth (`v3m9` P1-1 = notre P1-1), gestion d'erreur DB absente (`v3m9` P2-1 = notre P2-2), `REGISTRE_SECRET` hors `schemaEnv` (`v3m9` P2-2, élargi dans notre P1-3), 404 non discriminant (`v3m9` P2-3 ≈ notre P2-3).
- Reclassé avec justification : `v3m9` P1-2 (`clientId` non UUID) → notre P2-1 (ni injection ni bypass, 500 seulement). Reste ouvert au GO COORD1.
- Nouveautés du présent audit : **P1-2** (`statut`/`dateFin` ignorés + aucune écriture `actif`/`abonnements` en code), **P1-3** (chaîne d'injection `REGISTRE_SECRET` absente → régression silencieuse D13 au déploiement du correctif + recommandation clé par client), **P2-4** (`limit(1)` non déterministe sur colonne non unique), P3 proxy `startsWith`/doc `client-42`, et rectification du faux pattern `clientId === CLIENT_ID` attribué à cette route.

## 5. Constats P1 cumulés en attente de GO COORD1

> Aucun correctif appliqué ici. Les correctifs déjà commités (`docs/phase-3-plan-developpement.md:12-33`) sont exclus des « absences totales de garde » mais leurs restes non traités sont listés. Doublons évités.

1. **`/api/licence/verifier` P1-1** — pas d'authentification S2S, `clientId` non lié à l'appelant (`route.ts:11-25`, `src/proxy.ts:16,73-75`). *(Identique à v3m9 P1-1 — 1 seul correctif à GO.)*
2. **`/api/licence/verifier` P1-2 (nouveau)** — `statut`/`dateFin` ignorés, droits payants maintenus après résiliation/expiration (`route.ts:27-43`, `ged-activation.ts:13-15`, `vitrine-portfolio.ts:9`).
3. **`/api/licence/verifier` P1-3 (nouveau, prérequis de correctif)** — câblage `REGISTRE_SECRET` manquant (`registre-cache.ts:28-31`, `docker-compose.prod.yml:32-34`, `provisionner-client.sh:36-38,73-75`, `env.ts:33-42`) : à traiter dans le même GO atomique que P1-1.
4. **`/api/licence/verifier` validation `clientId` UUID** (`route.ts:12-14`) — **P1-2 selon v3m9**, P2-1 selon nous : en attente de GO (à inclure dans le patch de la route).
5. **Store `executer` / `activer` / `modules-client.ts`** :
   - **P1 ouvert (RIAT, vérifié cohérent avec nos greps)** : `src/lib/modules-client.ts:65-72` n'envoie pas `x-registre-secret` alors que `executer/route.ts:26-35` l'exige → exécution distante de modules légitime cassée en 401.
   - **P1 restants (n3p7)** sur `executer/route.ts` : `clientId` du corps non lié au conteneur (si secret global) et comparaison `!==` non timing-safe (`executer/route.ts:33`, aussi `activer/route.ts:24`).
   - *(Le P1 « pas de secret du tout » d'`activer`/`executer` est déjà corrigé par commits `c6f43f5`/`a235678` — exclu du cumul.)*
6. **`src/app/api/store/commandes/route.ts` et `[id]/route.ts`** (rapport **do0t**, 5 P1 annoncés) : IDOR cross-client GET/POST (`route.ts:25,39,57-66,90-98`), PATCH (`[id]/route.ts:75,91-109`), DELETE (`[id]/route.ts:114-120`) ; modèle S2S incohérent `verifierDroit` cookie session (`route.ts:14-20,46`) ; `request.json()` non gardé en PATCH (`[id]/route.ts:82-85`, classé P1 par do0t / P2 habituel — sévérité à arbitrer).
7. **P1 de tâches auditées (`FAIT` = audit fait, **correctif non appliqué**) et état courant** :
   - `src/app/api/auth/logout/route.ts` (T-001, `coord-tasks.md:15`) : invalidation serveur absente visible.
   - `src/lib/jeton-api-publique.ts` (T-002, `coord-tasks.md:16`) : pas de révocation/`jti`, `dureeMs` non bornée.
   - `src/app/api/store/panier/commander/route.ts` (T-010 jamais auditée par xyz1 ; constat antérieur `etat-courant.md:48` : pas d'anti-abus/idempotency, URLs de retour basées sur `Host`) → à réauditer sous GO.
   - `src/app/api/billets/[id]/route.ts` : IDOR intra-conteneur cité dans `docs/etat-courant.md:188` (état de correctif commité non vérifié ici, hors cible — à contrôler par COORD1 avant re-GO).
8. **P1 allégués par des slots concurrents actifs — NON revérifiés par ce slot, arbitrage/audit préalable requis** :
   - `src/lib/rls.ts` et `src/lib/ecriture-auditee.ts` (« P1 moyens » de `x9k2` dans `docs/coord--report.md` : RLS fail-open rôles non filtrés/session null/`NULL`, TOCTOU ; suppression sans RLS/version/SAVEPOINT) — lecture non effectuée par nous.
   - `SESSION_SECRET` / `API_PUBLIQUE_CLE_PUBLIQUE` absent → 500 au lieu de 401 (`auth.ts` / `jeton-api-publique.ts:34-40`, P1 `C6.1` de `h5v2` contredit par a7b2 « 0 P1 »). Ne pas patcher `auth.ts` tant que `h5v2` l'audite activement.
9. **Zones interdites** : exclues de notre liste de travail par consigne (leur suivi appartient à COORD1 / coord3 / lot30).

## 6. État des tâches, locks et slots orphelins nettoyés

### 6.1 Pourquoi les 2 tentatives échouées n'ont laissé aucun artefact identifié (et pourquoi certains slots n'ont PAS été clos)
Surveillance des `LastWriteTime` en direct : plusieurs coordinateurs **tournent réellement en parallèle** dans ce repo pendant notre session :
- `RIAT` (initialement suspecté orphelin à `23:50:32`) a continué d'écrire ses audits **pendant** notre passage (`23:52:09` puis jusqu'à `23:56:50`, heartbeat/registry mis à jour par lui-même) → **épargné**.
- `coord--` a créé `docs/coord-coord--report.md` à `23:53:42` puis s'est clos lui-même (`terminé` au registre à `23:57:14`) → **non touché par nous**.
- `x9k2` (écrit dans `docs/coord--report.md` à `23:52:28` et suivants) et `h5v2` (heartbeat actif `src/lib/auth.ts` à `23:53:21`) → **épargnés**.
- Les 2 tentatives tuées par limite d'usage du modèle ont échoué **avant tout claim fichier** : aucun heartbeat/registry/lock propre à elles n'existe à fermer.

### 6.2 Orphelins anciens réellement abandonnés nettoyés par ce slot
(Justification : `actif` depuis > 3 h 30 à > 18 h, `LastWriteTime` confirmés entre 19:24 et 20:24 — aucun signe de vie en direct — sans lock actif légitime.)

**Heartbeats fermés (6)** — `statut` passé à `libre`/`terminé` avec note de nettoyage `coord-20261229-235429-jRke` et `dernier update` renseigné :
1. `docs/heartbeat-coord-20261229-192825-3f21.md` (`libre`, en attente ACK depuis 20:05 sans mission ni lock).
2. `docs/heartbeat-coord-20261229-194423-K7mQ.md` (`libre`, `en attente` depuis 19:44, rapport disant « aucune mission lancée »).
3. `docs/heartbeat-coord-20261229-060227-d43b.md` (`terminé`, `en attente` depuis `05:02:40Z` ~19 h, jamais démarré).
4. `docs/heartbeat-coord-20261229-120800-abcd.md` (`terminé`, T-008 déjà close et lock libéré dans son rapport à 12:08, heartbeat resté `actif` par oubli).
5. `docs/heartbeat-coord-20261229-120800-b4e1.md` (`terminé`, inactif depuis `12:30Z` > 11 h, aucune avancée T-007 dans son rapport).
6. `docs/heartbeat-coord-20261229-143000-xyz1.md` (`terminé`, bootstrap ACK seul à 14:30, T-010 jamais commencée, `mission: en attente`).

**Lignes `docs/coord-registry.md` closes/réparées (3)** :
- `coord-20261229-192825-3f21` → `libre` (orphelin).
- `coord-20261229-193930-d37b` → `libre` (**fantôme** : aucun fichier heartbeat ni rapport associé, ligne restée `actif` depuis 19:39).
- `coord-20261229-194423-K7mQ` → ligne **décalée/malformée** (`| ID | actif | en attente | ... | lock - |`) réparée en 5 colonnes conformes à l'en-tête (`Horodatage 2026-12-29 19:44:23`, `Statut libre`).

**Locks libérés (3, marqués `statut: libéré` sans suppression de fichier)** :
1. `docs/lock-T007-audit-auth-ts.md` : lock `verrouillé` de `b4e1` (inactif > 11 h) alors que l'audit T-007 `auth.ts` est déjà livré par `k4m2` (lock `lock-t007-auth.ts.md` libéré, rapport cité en preuve dans T-007). Libéré avec motif.
2. `docs/lock-audit-rbac-middleware.md` : `locké` depuis 13:09 par `q7z2`, alors que `q7z2` est `libre` depuis 13:09 (mission terminée, oubli de libération du lock). Libéré avec motif.
3. `docs/lock-t009-fix-auth-login.md` : `verrouillé` alors que **T-009 est `FAIT`** dans `coord-tasks.md` (règle bootstrap : aucun lock actif sur tâche terminée). Libéré avec motif.

### 6.3 Locks volontairement laissés intacts
- `docs/lock-lot30-prospection-support-webhooks-vitrine-recherche.md` : protégé par `master-directives.md:39` et `handoff-coordinateurs.md:21`, zones interdites, T-005 `BLOQUE` (« stale, éviter sans libération »). Toujours stale depuis le 28/12 → arbitrage réservé à COORD1, pas de libération unilatérale par un enfant.
- `docs/lock-audit-autorisation-ts.md` : déjà `libéré` (modif locale non commitée d'a7b2 préservée).
- Tous les autres `lock-*.md` : vérifiés `libéré`.

### 6.4 File `docs/coord-tasks.md` (non modifiée — réservée à COORD1)
- Aucun `A_FAIRE` → aucune tâche prise.
- Incohérences à faire corriger par COORD1 :
  - **T-010** (`coord-tasks.md:24`) reste `EN_COURS` (owner `xyz1`, `lock: -`) alors que `xyz1` est clos orphelin sans jamais avoir commencé → **recommandation : repasser en `A_FAIRE`** (owner libre).
  - **T-007** (`coord-tasks.md:21`) reste `EN_COURS` (owner `b4e1`, lock désormais libéré par nettoyage) alors que le libellé et la preuve indiquent l'audit fait (`k4m2`) → **recommandation : `FAIT`** (ou `A_FAIRE` si consolidation documentaire encore requise). Attention : `h5v2` audite `src/lib/auth.ts` en ce moment → éviter toute prise simultanée en écriture.

## 7. Questions pour COORD1 (arbitrages attendus, non bloquants)
1. GO pour le chantier **atomique** `licence/verifier` (P1-1 + P2-1 + P2-2 + garde format P2-3 + câblage `REGISTRE_SECRET` complet P1-3 dans `registre-cache.ts`, compose, `provisionner-client.sh`, `schemaEnv`, `.env.example`), et choix entre **clé par client** (recommandé, anti-mouvement latéral et vrai lien `clientId`↔appelant) vs secret global partagé ? En profiter pour corriger le même défaut d'en-tête sur `src/lib/modules-client.ts` (P1 RIAT) et le `!==` d'`activer`/`executer` ?
2. GO pour **P1-2** (règle d'éligibilité `statut`/`dateFin` dans la route renvoyant `options: []`/palier non payant si inéligible, prédicat pur testé Vitest) et décision sur `essai` + TTL max du repli `dernierResultat` ?
3. GO pour réaligner `coord-tasks.md` (T-010 → `A_FAIRE`, T-007 → `FAIT` ou `A_FAIRE`) et trancher le sort du lock lot30 stale ?
4. Arbitrage des sévérités divergentes listées au § 5 (clientId UUID P1/P2, `request.json()` P1/P2, `SESSION_SECRET` absent 500 P1/0 P1, constats RLS de `x9k2` non revérifiés) ?
5. `docs/coord--report.md` étant utilisé par `x9k2` en parallèle, réserver un rapport par slot (`docs/coord-coord-<id>-report.md` pour nous, qui fait foi) et attribuer `coord--report.md` à un seul usage ?

## 8. Clôture du slot
- **Lock `docs/lock-audit-licence-verifier.md`** : passé à `statut: libéré` avec motif et horodatage (aucun lock actif laissé).
- **Heartbeat `docs/heartbeat-coord-20261229-235429-jRke.md`** : `statut: terminé`, `dernier update` renseigné.
- **Registre `docs/coord-registry.md`** : ligne `coord-20261229-235429-jRke` passée à `statut: terminé` avec dernière vue.
- **Preuves** : aucun commit ; `git diff -- src/` vide ; branche `phase-2-conception-design` ; rapport complet et canonique également dans `docs/coord-coord-20261229-235429-jRke-report.md`.

---

<!-- ARCHIVE CONCURRENTE — Contenu antérieur de docs/coord--report.md appartenant au slot actif coord-20261229-234500-x9k2, conservé sans modification par coord-20261229-235429-jRke afin de ne pas détruire son travail en cours. -->
# Rapport Coordinateur Enfant — coord-20261229-234500-x9k2

## Enregistrement (bootstrap)
- Heartbeat : docs/heartbeat-coord-20261229-234500-x9k2.md
- Rapport ACK : docs/coord-coord-20261229-234500-x9k2-report.md
- Ligne registre : ajoutée dans docs/coord-registry.md
- Ligne CONNECT : ajoutée dans docs/coord-log.md
- ACK COORD1 : non reçu au moment de la rédaction (pas de blocage, poursuite sur tâche sûre)

## Tâche prise
Aucune tâche A_FAIRE non lockée dans docs/coord-tasks.md au moment de la prise (T-001/002/003/006/008/009 = FAIT, T-004/005 = BLOQUE, T-007/010 = EN_COURS). Conformément à docs/coord-bootstrap.md : audit lecture seule P1 sur périmètre non locké, hors zones interdites.

## Audits P1 lecture seule (constats)
### 1. src/lib/api.ts — risque FAIBLE
- Helper supprimerParId : verifierDroit(request, table, "suppression") avant toute suppression, réponse 401/403 retournée telle quelle.
- Délégation à supprimerAvecAudit (@/lib/ecriture-auditee) pour journalisation audit.
- Statuts gérés : introuvable→404, conflit_fk→409 (message métier), ok→204. Pas de fuite d'erreur interne.
- Typage PgTable & { id: AnyPgColumn }. Aucune faille évidente.
- Zones interdites (contacts, documents, prospection, support, webhooks, vitrine) : aucune logique métier, aucune dépendance à ces domaines.

### 2. src/lib/autorisation.ts — risque FAIBLE
- Matrice RBAC deny-by-default : estAutorise = MATRICE[table]?.[role]?.includes(droit) ?? false.
- verifierDroit : 401 si pas de session, 403 si non autorisé.
- Rôles : administrateur, gestionnaire, mc, artiste, pilotage, editeur. artiste sans droit table-wide (accès via /api/moi/*). pilotage lecture seule. editeur limité à erreursApplication/demandesAmelioration.
- Tables sensibles restreintes admin : utilisateurs, whatsappGroupes, modules, clesApi, webhooksAbonnements, connecteursProspection, parametresEntite, tauxTva, importsSoldeOuverture.
- Points de vigilance mineurs : cast session.role as Role sans revalidation (403 garanti par matrice) ; process.env.CLIENT_ID non défini sur le registre → refus sécurisé ; pas de contrôle row-level dans ce fichier (responsabilité des routes).
- Zones interdites : uniquement déclarations RBAC, aucune logique métier (pas d'envoi, pas de secret webhook, pas de rendu vitrine).

### 3. src/lib/validation.ts — risque FAIBLE
- Schémas Zod centralisés, safeParse via validerCorps (aucune exception), dates AAAA-MM-JJ (regex), trim+max généralisés, uuid pour FK, enums fermés pour listes.
- utilisateurSchema.role exclut editeur (conforme AGENTS.md). Mots de passe ≥12 caractères.
- Points de vigilance mineurs : dateSchema ne vérifie pas la cohérence calendaire ; certains z.number() sans .finite() (montant mouvement/budget/tresorerie/paiement) ; executionModuleClientSchema.entree: z.unknown() ; importSoldeOuvertureRequestSchema.lignes non typées (max 5000) ; reponsesQuestionnaire non borné ; photoUrls validés dans la route (urlPhotoValide).
- Zones interdites : schémas déclaratifs uniquement (contactSchema, documentMetaSchema, connecteurProspectionSchema, ticketSchema, webhookAbonnementSchema, vitrineInformationsSchema...), aucun effet de bord, aucun appel réseau/DB/FS.

## Zones interdites
contacts, documents, prospection, support, webhooks, vitrine : aucune modification ni logique métier engagée (audits en lecture seule sur fichiers lib uniquement).

## QA (avant commit)
- npm run lint : exit 0 (aucune erreur ESLint)
- npm test : exit 0 — 348/348 tests passés, 61 fichiers
- npx tsc --noEmit : exit 0 (aucune erreur TypeScript)
- npm run build : exit 0 — 113 pages générées (verrou .next/ résiduel nettoyé au préalable)
- Branche : phase-2-conception-design (jamais main, jamais force push)

## Commit
- Hash : 4b228b3aae0cdb3a9b1f3470a7bd08c38cb0a50e (4b228b3)
- Branche : phase-2-conception-design
- Message : docs(coord): enregistre coord-20261229-234500-x9k2 et audits P1 (api, autorisation, validation)
- Fichiers : docs/coord--report.md, docs/heartbeat-coord-20261229-234500-x9k2.md, docs/coord-coord-20261229-234500-x9k2-report.md, docs/coord-registry.md, docs/coord-log.md

## Prochaine action sûre
- Aucun lock posé (audit lecture seule).
- Statut heartbeat/registre : libre/terminé.
- En attente d'ACK COORD1 ; aucun blocage.

## Audits P1 lecture seule — vague 2 (continuité)

### 4. src/lib/ecriture-auditee.ts — risque MODÉRÉ
- Solide : transaction écriture+audit atomique (créer/modifier/supprimer), verrouillage optimiste correct (lecture + prédicat version dans UPDATE, incrément version+1), RLS appliquée lecture+écriture sur modifierAvecAudit, FK→conflit_fk.
- Constats P1 (moyens) : supprimerAvecAudit sans RLS ni contrôle de version (last-write-wins) ; catch FK dans transaction sans SAVEPOINT (transaction possiblement avortée au COMMIT) ; valeurs Record<string, unknown> non contraint (mass-assignment id/colonnes sensibles si appelant oublie zod) ; reponseConflitVersion expose la ligne complète en 409 ; SELECT puis DELETE sans prédicat de version (double audit / ok pour ligne déjà absente) ; journal d'audit stocke avant/apres complets (à vérifier dans audit.ts) ; id/versionAttendue non validés localement.
- Zones interdites : aucune.

### 5. src/lib/rls.ts — risque MODÉRÉ
- Solide : clauseResponsable isNull(colonne) OR eq(userId), opérateurs Drizzle paramétrés, accesAutorise refuse session null et responsables tiers.
- Constats P1 : P1-1 fail-open (liste blanche de rôles filtrés gestionnaire/mc au lieu des rôles globaux ; artiste/rôle inconnu = vue globale) ; P1-2 session null → accesAutorise false mais clauseResponsable undefined (pas de filtre = fail-open) ; P1-3 NULL = tout le monde (enregistrement orphelin modifiable par tout gestionnaire/mc sans claim atomique) ; P1-4 TOCTOU (accesAutorise après lecture, pas dans le WHERE de l'UPDATE) ; P1-5 rôle string casté sans validation runtime ; ajout d'un rôle sans MAJ ROLES_FILTRES = vue globale silencieuse.
- Zones interdites : aucune.

### 6. src/lib/cle-interne.ts — risque FAIBLE
- Fail-closed : variable absente → 503 jamais accès ouvert. timingSafeEqual + vérification de longueur préalable, réponses 401/503 génériques. Type littéral de nomVariable unique (pas d'injection d'env).
- Vigilance mineure : fuite de longueur théorique par timing (hash SHA-256 possible) ; secret statique partagé sans rotation/anti-rejeu (dépend du transport TLS) ; pas de robustesse mini de clé ; pas de rate limiting/audit dans le helper.
- Zones interdites : aucune.

### 7. src/lib/limiteur.ts — risque MODÉRÉ
- Solide : synchrone (pas de course intra-instance), purge à la volée des entrées expirées, reinitialiser après succès, aucune surface d'injection.
- Constats : mémoire uniquement (mono-instance, reset au redémarrage) ; Map non bornée (pas de taille max ni purge périodique → fuite mémoire/DoS par clés contrôlées) ; fenêtre fixe non glissante (5 essais/15 min, ~10 essais autour de la borne) ; clé non normalisée (casse/espaces/Unicode) ; si clé = X-Forwarded-For spoofable → contournement ; clé vide/constante = auto-DoS ; compteur non plafonné ; pas de télémétrie/alerte ; frein non barrière face à botnet.
- Zones interdites : aucune.

## Commit vague 2
- Hash : 9f381435e5556b071a74ba1e3da2c9971c6483c3 (9f38143)
- Branche : phase-2-conception-design
- Message : docs(coord): consigne audits P1 vague 2 coord-20261229-234500-x9k2 (ecriture-auditee, rls, cle-interne, limiteur)

## Audits P1 lecture seule — vague 3 (continuité)

### 8. src/lib/audit.ts — risque MODÉRÉ
- Constats : avant/apres complets non filtrés dans le journal immuable (risque de secrets/données personnelles) ; atomicité non forcée (l'appelant doit passer tx) ; table/entiteId/avant/apres/action non validés runtime ; role api_publique sans identité jeton/clientId/scopes ; IP via x-forwarded-for falsifiable ; actions anonymes acceptées (utilisateurId null) ; immuabilité non garantie par ce fichier ; pas de chaîne de hachage ni contrôle d'insertion.
- Zones interdites : aucune (helper générique).

### 9. src/lib/env.ts — risque FAIBLE
- Positif : pas de secret en dur, lecture paresseuse, erreur liste seulement les noms de variables, aucun secret NEXT_PUBLIC_, dégradation silencieuse conforme.
- Vigilance : z.looseObject laisse passer les variables inconnues dans data ; pas d'exigence de robustesse sur les secrets (SESSION_SECRET etc.) ; DATABASE_URL/SESSION_SECRET manquants = console.warn seulement ; NODE_ENV=test saute la validation au démarrage ; urlHttp accepte http:// ; entierPositif sans borne ; regex $ accepte \n ; valeurs non trim.
- Zones interdites : aucune.

### 10. src/lib/erreurs-postgres.ts — risque FAIBLE
- Détection stricte des codes PG 23503/23505 via comparaison === sur erreur.code, aucun accès message/detail/stack (pas de fuite). Fonctions pures sans effet de bord.
- Réserve de nommage : estViolationUniciteEmail couvre en réalité toute violation 23505.
- Zones interdites : aucune.

### 11. src/lib/modules-sandbox.ts — risque MODÉRÉ
- Positif : allowlist fermée CAPACITES_DISPONIBLES (fail-closed), useWasi false, allowedHosts [], allowedPaths {}, memory.maxPages 16, timeoutMs 2000, instance éphémère (close en finally), minimise données (identité client uniquement via capacité dédiée).
- Vigilance : fonctionExportee non validée par allowlist (seulement functionExists) ; createPlugin hors try/catch (rejet non géré) ; hang possible à l'instanciation ; erreur.message renvoyé brut ; sortie resultat.json() non validée (taille non bornée, clés arbitraires) ; pas d'audit/log ; intégrité wasm à vérifier en amont.
- Zones interdites : aucune.

## Commit vague 3
- Hash : 8e60bc95ddd0bec4f67fe9bbd05d5aabffaf4a35 (8e60bc9)
- Branche : phase-2-conception-design
- Message : docs(coord): consigne audits P1 vague 3 coord-20261229-234500-x9k2 (audit, env, erreurs-postgres, modules-sandbox)

## Audits P1 lecture seule — vague 4 (continuité)

### 12. src/lib/stripe.ts — risque FAIBLE (fichier isolé)
- Positif : lazy init de STRIPE_SECRET_KEY via process.env, pas de secret en dur, pas de log, pas de préfixe NEXT_PUBLIC_, dégradation silencieuse (stripeConfigure()).
- Vigilance : pas de vérification de signature webhook ni d'idempotence dans ce fichier (à confirmer dans la route webhook consommatrice, sinon risque élevé) ; pas de validation de format/mode de clé (sk_live/sk_test) ; stripeConfigure() accepte une chaîne d'espaces ; pas d'apiVersion/timeout explicite.
- Zones interdites : aucune (fabrique de client SDK paiement).

### 13. src/lib/push.ts — risque FAIBLE (conditionnel)
- Positif : VAPID via env, dégradation silencieuse si absentes, requêtes Drizzle paramétrées, filtrage par rôle administrateur/gestionnaire, préférence par catégorie respectée (défaut activé D5), purge 404/410.
- Vigilance : validation de l'endpoint/clés absente ici (à confirmer dans la route d'inscription : HTTPS + hôte autorisé, sinon SSRF → modéré) ; webpush.setVapidDetails peut lever hors try/catch (contrat "ne jamais faire échouer l'action métier" non garanti) ; DELETE par endpoint seul (unicité en base à vérifier) ; Promise.all propage les rejets ; erreurs avalées sans log ; charge.url non validée ; notifierMention sans contrôle de rôle/actif/appartenance (responsabilité appelant).
- Zones interdites : aucune.

### 14. src/lib/communaute-auth.ts — risque MODÉRÉ
- Positif : cookie httpOnly, secure en prod, sameSite lax, maxAge 12h, échec fermé 401/403, comparaison stricte role modérateur, cookie distinct session_communaute.
- Vigilance : pas de séparation d'audience/type de jeton (même HMAC que session client ? à vérifier dans auth.ts, sinon confusion de jetons → élevé) ; cast role as RoleCommunaute non validé (tout rôle valide passe verifierSessionCommunaute) ; pas de révocation/rotation au logout ; cookies.delete sans options explicites ; sameSite lax ne protège pas GET ; pas de rate limiting ici ; secure conditionné NODE_ENV=production.
- Zones interdites : aucune.

### 15. src/lib/cles-api-registre.ts — risque MODÉRÉ
- Positif : dégradation non bloquante D13, timeout 5s, clientId encodé dans query de listing, clé interne en en-tête (pas en URL), échec révocation → false.
- Vigilance : injection de chemin dans revoquerMaCleApi(id) (id interpolé brut) ; secret interne global + clientId fourni par client (IDOR inter-clients si registre ne lie pas strictement) ; scopes non validés ici ; options.headers peut écraser x-cle-interne ; révocation sans vérification d'appartenance ; secret API renvoyé en clair (pattern attendu) ; pas de cache no-store ; REGISTRE_URL http possible ; erreurs silencieuses ; pas de validation d'entrée.
- Zones interdites : aucune.

## Audits P1 lecture seule — vague 5 (continuité)

### 16. src/lib/traduction.ts — risque MODÉRÉ
- Positif : DEEPL_API_KEY lue paresseusement, jamais exposée au client, jamais journalisée ; hôtes DeepL codés en dur HTTPS ; langueValide échoue fermée ; texte vide renvoyé tel quel.
- Vigilance : langueCible non validée dans traduireTexte (langueValide non appliquée) ; aucune limite de taille sur texte ; aucun timeout/AbortSignal sur fetch ; validation de réponse faible (cast sans zod, translations[0] possible TypeError) ; envoi brut de texte à un tiers sans filtrage secrets/PII ; détection :fx fragile ; langueValide sans trim ; non testé avec vraie clé.
- Zones interdites : aucune.

### 17. src/lib/chatter-stockage.ts — risque FAIBLE
- Positif : dossier hors public/ (stockage/chatter), allowlist MIME fermée (pdf/jpeg/png), plafond 10 Mo, aucun secret/IO dans ce fichier.
- Vigilance (dépend des appelants) : path traversal à vérifier côté appelant (nom aléatoire + path.resolve startsWith) ; vérification magic bytes côté appelant ; application du plafond ; pas de plafond par palier (saturation disque possible) ; téléchargement protégé avec Content-Disposition attachment et nosniff.
- Zones interdites : aucune.

### 18. src/lib/export-fec.ts — risque MODÉRÉ
- Positif : module pur, nettoyage \t\r\n, lacunes explicites (pas de donnée inventée), équilibre calculé en centimes entiers, en-têtes fixes.
- Constats P1 : P1-1 injection de formule tableur non neutralisée (champs texte = + - @ non échappés) ; P1-2 nomFichier construit sans validation (siren/dateCloture concaténés, dateFec ne retire que - ; injection chemin/en-tête) ; P1-3 dates non validées (dateFec) ; P1-4 intégrité montants (signe + ou - retiré sans contrôle, décimales >2 tronquées silencieusement, pas de borne → dépassement précision/Infinity) ; P1-5 échappement caractères de contrôle incomplet ; P1-6 SIREN par défaut "SIRENINCONNU" (fail-open/no conformité) ; P1-7 pas de contrôle d'accès/journalisation dans le module (route appelante).
- Zones interdites : aucune.

### 19. src/lib/diffusion-calcul.ts — risque FAIBLE
- Module de calcul pur sans I/O ; aucune injection/XSS (classes CSS fixes) ; échéance = date événement − 14 j ; jRestants en UTC ; états cohérents ; cas totales=0 géré.
- Vigilance mineure : dates non validées (risque robustesse NaN/RangeError) ; défaut "aujourd'hui" en UTC (décalage possible hors UTC).
- Zones interdites : aucune.

## Audits P1 lecture seule — vague 6 (continuité)

### 20. src/lib/expiration-pages.ts — risque FAIBLE
- Calcul UTC de date d'expiration ; sémantique null = n'expire jamais documentée ; comparaison lexicographique `expireLe < AAAA-MM-JJ`.
- Vigilance : joursValidite non validé (négatif → expiration immédiate ; NaN/Infinity → RangeError toISOString) ; expireLe supposé format AAAA-MM-JJ ; calcul UTC possible décalage 1 jour hors UTC ; fail-open null dépend de la config amont.
- Zones interdites : aucune.

### 21. src/lib/onboarding-validation.ts — FICHIER INEXISTANT
- Le fichier n'existe pas dans le dépôt ; seul src/lib/onboarding-validation.test.ts existe → risque de test orphelin / module supprimé ou renommé. Aucune faille (aucun code). Anomalie de dépôt à signaler.
- Zones interdites : aucune.

### 22. src/lib/csv.ts — risque MODÉRÉ
- Positif : échappement guillemets doublés/virgules/sauts de ligne, normalisation CRLF/CR, module pur sans I/O.
- Constats P1 : injection de formule tableur non neutralisée à l'export (champs = + - @ \t \r non échappés) ; échappement CR manquant dans le regex d'écriture ; parsing lenient (guillemet non fermé avalé silencieusement, BOM UTF-8 non géré, pas de limite de taille, filtre de ligne vide unique) ; en-têtes dupliqués/vides → écrasement silencieux ; __proto__ dans en-tête (Object.create(null) recommandé) ; exceptions de convertir non capturées par ligne ; dryRun uniquement documenté.
- Zones interdites : aucune.

### 23. src/lib/previsionnel-tresorerie.ts — risque MODÉRÉ
- Positif : requêtes Drizzle paramétrées (eq/lte/and), logique pure sans montant inventé, garde-fou garde < 500 sur récurrence, échéances inactives/sans montant exclues, repli propre si parametresFinanciers vide, aucun secret.
- Vigilance : pas de contrôle d'autorisation dans le module (verifierDroit attendu dans les routes : fuite/écriture données financières sinon) ; enregistrerParametresFinanciers upsert non atomique (select puis insert/update) ; taux non bornés dans le module (validation zod attendue côté route) ; récurrence hors énumération → 500 occurrences sur la même date (gonflement ×500) ; calculs en flottants JS (dérive centimes) ; versNombre transforme NaN/invalides en 0 silencieusement.
- Zones interdites : aucune (tables mouvements, echeances, parametresFinanciers uniquement).

## Audits P1 lecture seule — vague 7 (continuité)

### 24. src/lib/feature-flags.ts — risque MODÉRÉ
- Positif : aucun secret en dur, pas de log du token, UNLEASH_URL absent → false, repli false explicite, pas d'eval/accès fichier, paramètres sensibles non écrasables par contexte.
- Constats : P1-1 surcharge possible de clientId par l'appelant (spread contexte.properties après clientId) ; P1-2 token Unleash optionnel et URL non validée (http possible, erreurs masquées) ; P1-3 initialize = true avant initialize() sans try/catch (exception synchrone non gérée) ; P1-4 commentaire inexact (le SDK peut garder un état stale true) + init paresseuse (premiers false puis true) ; P1-5 appName partagé "midaserp", clientId "" si CLIENT_ID absent ; P1-6 nom de flag non validé.
- Zones interdites : aucune (simple mention documentaire de vitrine-portfolio.ts en commentaire).

### 25. src/lib/i18n-interface.ts — risque FAIBLE
- Dictionnaire statique CLES_INTERFACE_FR (12 paires clé/valeur), aucune logique, aucune E/S, aucun secret, aucune injection. Réserve mineure : Record<string, string> (typage élargi).
- Zones interdites : aucune (seuls libellés nav.contacts / nav.documents, purement déclaratifs).

### 26. src/lib/sante.ts — risque FAIBLE
- Fonction pure verifierSante avec sonde injectée, aucun accès DB direct, exposition minimale (ok/degrade + base), timeout 2s avec clearTimeout dans finally, aucune injection.
- Vigilance mineure : delaiMs non borné ; promesse sous-jacente continue sans AbortSignal ; pas de journalisation ; en-têtes/mapping HTTP relèvent de la route /api/health.
- Zones interdites : aucune.

### 27. src/lib/devises.ts — risque FAIBLE
- Positif : requêtes Drizzle paramétrées (eq/lte/and, orderBy desc), aucun sql brut, filtre lte(dateEffet, date) (pas de taux futur), pas de filtre client_id (architecture).
- Vigilance : ambiguïté retour null (EUR taux 1:1 implicite vs devise sans taux) ; pas de validation format deviseCode/date ; casse/espaces ("eur" contourne le court-circuit EUR) ; ordre sans id départage ; select() complet dans listerDevisesActives ; taux string numeric à ne pas convertir en flottant côté appelant ; pas d'autorisation dans le module (routes).
- Zones interdites : aucune (devises, tauxChange).

## Audits P1 lecture seule — vague 8 (continuité)

### 28. src/lib/chatter.ts — risque FAIBLE
- Positif : mapping CHATTER_ENTITES vers tables de droits (deny-by-default), extraction/segmentation des mentions, regex linéaire (pas de ReDoS significatif), déduplication et minuscules.
- Vigilance : estEntiteChatterValide utilise `valeur in CHATTER_ENTITES` (clés héritées __proto__/constructor/toString → true → tableDroitPour renvoie Object) — utiliser Object.hasOwn ; jetonMention n'échappe pas nomAffiche (] et ](uuid)@[ permettent d'usurper des mentions) et ne valide pas utilisateurId UUID ; regex [0-9a-f-]{36} permissive ; contrôle d'accès des mentions délégué à l'appelant ; pas de limite de taille du corps ; nomAffiche renvoyé tel quel (React échappe, jamais dangerouslySetInnerHTML).
- Zones interdites : aucune (référence déclarative contact: "contacts" sans requête).

### 29. src/lib/chatter-tables.ts — risque MODÉRÉ (réserve zone contacts)
- Mapping statique ChatterEntiteType → table Drizzle (contacts, adherents, artistes, evenements, paiements). Aucune requête/logique.
- Constats : indexation d'objet littéral vulnérable aux clés héritées si entiteType non validé (constructor/toString/__proto__ truthy) — Object.hasOwn ou Map recommandé ; satisfies compile-time seulement ; pas de freeze ; vérification d'existence ne préjuge pas des droits (verifierDroit côté route) ; oracle d'existence possible via écarts 404/403.
- Zones interdites : RÉSERVE — le fichier importe et référence la table `contacts` (zone interdite) symboliquement (aucune requête/écriture). Aucune autre zone interdite.

### 30. src/lib/billetterie-anti-surreservation.ts — risque MODÉRÉ (P1 à corriger)
- Positif : réservation atomique avec SELECT ... FOR UPDATE sur l'événement (jauge), sérialisation des réservations, alerte seuil 85% déclenchée une fois par franchissement, liste d'attente avec rang, pas de suppression physique de billets, requêtes sql paramétrées, déterminerStatutReservation/doitAlerterRemplissage purs.
- P1-1 : surréservation par double annulation concurrente — le billet est lu avant l'acquisition du verrou événement sans FOR UPDATE sur la ligne billet ; deux annulations concurrentes lisent statut "confirme", la 2e utilise sa lecture périmée et promeut un second billet → surréservation. Correctif : relire/verrouiller le billet sous le verrou événement ou UPDATE conditionnel WHERE statut <> 'annule' RETURNING *.
- P1-2 : notifier() appelé après commit sans try/catch → échec push remonte alors que l'opération est validée (risque de réessai → doublon).
- Secondaires : protection dépend de tous les chemins d'insertion passant par cette fonction ; capacite typée number|null mais execute brut peut renvoyer string ; pas de validation prix/source/contactId dans le module ; flottants pour le seuil.
- Zones interdites : aucune (billets/evenements + push interne ; contactId est une FK stockée, pas de logique contact).

### 31. src/lib/rapprochement-bancaire.ts — risque FAIBLE
- Positif : fonctions pures sans effet de bord, rien n'est appliqué automatiquement (confirmation explicite requise), includes sans RegExp (pas de ReDoS).
- Vigilance : nom de contact vide → normaliser("") → includes("") toujours vrai (suggéré pour toutes les opérations) ; filtrage des cotisations impayées délégué à l'appelant ; Number("12,50") → NaN silencieux ; faux positifs de sous-chaîne ; pas de limite de candidats ; pas d'autorisation dans le module.
- Zones interdites : aucune (ContactCandidate local, matching de chaînes sur liste fournie par l'appelant, sans requête contacts).

## Audits P1 lecture seule — vague 9 (continuité)

### 32. src/lib/releve-bancaire-import.ts — risque FAIBLE (modéré conditionnel)
- Positif : module pur sans import/I/O, regex fixe (pas de ReDoS évident), normalisation NFD des en-têtes, Number.isFinite filtre NaN/Infinity, parsing dates formats FR/ISO.
- Vigilance : dates non validées au calendrier (2026-13-45 accepté) ; parsing CSV naïf (split délimiteur, guillemets/multi-lignes → colonnes décalées, mauvaise attribution de montants) ; détection délimiteur ambiguë ; injection de formule CSV en aval (libellé importé brut) ; pas de limite de taille/nombre de lignes ; lignes invalides rejetées silencieusement ; Number() permissif (1e6, hex) et flottants ; OFX fragile (casse, </STMTTRN> non borne explicite, encodage) ; messages d'erreur génériques.
- Zones interdites : aucune.

### 33. src/lib/diffusion.ts — risque FAIBLE
- Positif : requêtes Drizzle paramétrées (eq/inArray), périmètre métier limité, aucune donnée personnelle.
- Vigilance : pas de contrôle d'autorisation dans le module (routes appelantes) ; validation entrées laissée aux appelants (inArray grand tableau possible) ; creerLignesDiffusionPourEvenement SELECT puis INSERT sans transaction (doublons si pas de contrainte unicité (evenement_id, plateforme_id)) ; synchroniserCommunicationLancee SELECT puis UPDATE non conditionnel (course, filtre côté applicatif) ; pas de filtre client_id (architecture).
- Zones interdites : aucune (diffusion, diffusionPlateformes, evenements).

### 34. src/lib/brevo-quota.ts — risque MODÉRÉ
- Positif : transaction + SELECT ... FOR UPDATE sur usage compte puis client (ordre constant, pas de deadlock, pas de dépassement concurrent), fail-closed si plafond null, SQL paramétré Drizzle, incrément seulement si autorisé.
- Vigilance : ambiguïté de raison "non_configure" (pas d'abonnement/BYOK vs plafond null) → un fallback « clé propre » sur non_configure contournerait le quota (distinguer non_applicable/non_configure) ; sélection abonnement .where(clientId).limit(1) sans filtre actif ni ORDER BY (configuration indéterminée) ; pas de contrôle d'identité du clientId (appelant) ; jour en UTC (décalage fenêtre Paris) ; pas de vérif état compte Brevo ; pas de remboursement si échec ; Number() sur colonne (NaN → comparaison fausse → autorisé) ; contention verrou compte mutualisé (perf).
- Zones interdites : aucune (abonnements, paliersTarifs, comptesBrevo, brevo_usage_*).

### 35. src/lib/annuaire-quota.ts — risque FAIBLE
- Fonction pure evaluerPlafondAnnuaire, sans I/O. fail-closed sur plafond 0/négatif.
- Vigilance : plafond/nombreActuel NaN → comparaison fausse → autorisé (validation appelant) ; TOCTOU compter-puis-insérer (atomicité à la charge de l'appelant) ; message révèle la limite du palier (intentionnel) ; pas d'autorisation dans le module.
- Zones interdites : aucune.

## Audits P1 lecture seule — vague 10 (continuité)

### 36. src/lib/modeles-questionnaires.ts — risque FAIBLE
- Constante statique MODELES (satisfaction_evenement, inscription), aucun import/I/O, aucun secret.
- Vigilance : modèle inscription collecte nom/email/téléphone/remarques santé (RGPD sensible) — minimisation/consentement côté formulaire consommateur ; sans validation ni échappement ici (à faire côté zod/UI) ; séparateur options \n ; cle comme identifiant (contrôle d'accès côté route).
- Zones interdites : aucune.

### 37. src/lib/questionnaire-stats.ts — risque FAIBLE
- Fonction pure calculerStatistiques, aucune I/O, Map (pas de prototype pollution), pas d'injection.
- Vigilance : aucune autorisation intrinsèque (route appelante) ; PII en clair dans reponses (email/date/texte) sans seuil k-anonymat ; complexité O(questions × valeurs) sans limite de volume ; Number("") = 0 fausse la moyenne d'échelle ; type inconnu traité comme choix ; libellés/valeurs retournés bruts (échappement UI) ; ordre Map peut exposer l'ordre chronologique.
- Zones interdites : aucune.

### 38. src/lib/notification-feedback.ts — risque FAIBLE
- Positif : dégradation silencieuse (env manquantes), aucun secret journalisé, URL Brevo fixe HTTPS, textContent (pas de HTML), destinataire/expéditeur via env.
- Constats P1 : titre/auteurNom/auteurEmail/page/description utilisateur interpolés sans assainissement ni troncature dans le sujet → injection d'en-têtes possible (\r\n), spam/phishing boîte admin ; pas de timeout sur fetch ; response.ok non vérifié (échec 4xx/5xx silencieux) ; pas de rate limiting (route appelante) ; expéditeur repli = destinataire ; assertions non-null.
- Zones interdites : aucune.

### 39. src/lib/openreplay.ts — risque MODÉRÉ
- Positif : tracker optionnel (NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY absent = inactif), best effort, pas de secret serveur, masquage champs de saisie (defaultInputMode 1, obscureInputEmails/Numbers).
- Constats : P1-1 masquage limité aux champs de saisie, pas au texte DOM/URL/réseau (replay peut capturer noms/emails/montants affichés) ; P1-2 aucun consentement/opt-out dans ce module ; P1-3 métadonnées d'événements non filtrées (pas de liste blanche — promesse commentaire non appliquée) ; P1-4 clé NEXT_PUBLIC publique par conception (injection/pollution possible) ; P1-5 ingestPoint non vérifié (https/instance interne) ; P1-6 userId/role/tenant dans un projet partagé (pas de reset identité/déconnexion) ; P1-7 démarrage concurrent (null pendant démarrageEnCours) et tracker affecté avant start().
- Zones interdites : aucune (libellés contact_exporte/contact_anonymise seulement).

## Audits P1 lecture seule — vague 11 (continuité)

### 40. src/lib/donnees-demo.ts — risque MODÉRÉ
- Positif : logique pure, données fictives .local non routables, garde production par défaut (seedDemoRefuse).
- Constats : mot de passe admin par défaut codé en dur "demo-midaserp-2026" partagé par les 5 profils (admin inclus) ; dérogation production par simple DEMO_AUTORISER_PRODUCTION=oui ; validation mot de passe = length >= 12 seulement (pas de rejet du mot de passe par défaut) ; dépendance NODE_ENV ; consentement marketing fictif accepteEmails=true ; dates UTC.
- Zones interdites : aucune (données de démo locales, pas de logique contacts).

### 41. src/lib/modules-capacites.ts — risque FAIBLE
- Liste fermée CAPACITES_DISPONIBLES (lire_identite_client uniquement), type dérivé.
- Vigilance : as const compile-time seulement (pas Object.freeze) ; pas de validation runtime dans ce fichier (appelants) ; portée de lire_identite_client à scoper côté handler.
- Zones interdites : aucune.

### 42. src/lib/erreurs.ts — risque FAIBLE
- Positif : insertion try/catch (ne lève jamais), troncature (message 2000, pile 10000, route 500), utilisateurId dérivé du cookie de session signé (jamais du corps).
- Constats : decodeURIComponent non protégé dans extraireJetonSession (URIError sur cookie malformé, hors try/catch de enregistrerErreur) ; message/pile stockés bruts (secrets/PII possibles en base) ; route non coupée au ? (query en clair) ; console.error de l'erreur d'insertion (détails DB) ; premier cookie session retenu.
- Zones interdites : aucune (erreurs_application + lecture cookie session).

### 43. src/app/api/evenements/route.ts — risque MODÉRÉ (réserve appel indirect webhooks)
- Conforme : verifierDroit lecture/ecriture, validerCorps evenementSchema → 400, mapping explicite (pas de mass-assignment), clauseResponsable (RLS) en GET, Drizzle paramétré, creerAvecAudit.
- Vigilance : request.json() sans try/catch (JSON malformé → 500 au lieu de 400) ; création puis creerLignesDiffusionPourEvenement/notifier/declencherWebhook enchaînés sans transaction ni try/catch (état partiel, 500, risque doublon) ; responsableId fourni par le client ; select() complet (toutes colonnes) ; pas de Cache-Control no-store ; pas de rate limiting.
- Zones interdites : RÉSERVE — aucun accès direct, mais appelle declencherWebhook("evenements.cree", cree) (@/lib/webhooks) : point de contact indirect avec la zone webhooks à signaler.

## Audits P1 lecture seule — vague 12 (continuité)

### 44. src/app/api/adherents/route.ts — risque FAIBLE
- Conforme : verifierDroit lecture/ecriture, validerCorps adherentSchema → 400, mapping explicite (contactId/dateAdhesion/alerte, pas de mass-assignment), creerAvecAudit, autorisation avant parsing.
- Vigilance : request.json() non protégé (500 au lieu de 400) ; GET db.select().from(adherents) sans pagination ni projection ; pas de gestion d'erreur DB (FK contactId → 500) ; pas de rate limiting/Cache-Control ; contraintes adherentSchema à vérifier.
- Zones interdites : aucune (contactId est une FK stockée, pas de requête contacts).

### 45. src/app/api/utilisateurs/route.ts — risque FAIBLE (réserve)
- Conforme : verifierDroit lecture/ecriture, validerCorps utilisateurSchema, hasherMotDePasse avant stockage, motDePasseHash jamais renvoyé (COLONNES_PUBLIQUES), role editeur exclu du GET (ne role editeur), conflit email → 409 via estViolationUniciteEmail.
- Vigilance : role pris directement dans validation.donnees.role sans contrôle local (repose sur utilisateurSchema excluant editeur + MATRICE admin-only) ; politique de mot de passe déléguée au schéma ; cohérence role/artisteId non raffinée ; request.json() non protégé ; pas de PATCH/DELETE ici.
- Risque élevé si utilisateurSchema laisse passer editeur ou si MATRICE n'est pas admin-only.
- Zones interdites : aucune.

### 46. src/app/api/billets/route.ts — risque MODÉRÉ (réserve zone webhooks)
- Conforme : verifierDroit lecture/ecriture, validerCorps billetSchema → 400, creerAvecAudit.
- Vigilance : jauge/capacité non contrôlée dans la route (ni transaction/verrou — à confirmer schéma/trigger) ; request.json() non protégé ; notifier()+declencherWebhook() après création sans transaction (état partiel/500/doublon) ; GET non paginé ; erreurs FK non interceptées (500) ; prix.toString().
- Zones interdites : RÉSERVE — appelle declencherWebhook("billets.cree", cree) (@/lib/webhooks) : point de contact indirect avec la zone webhooks.

### 47. src/app/api/dons/route.ts — risque MODÉRÉ
- Conforme : verifierDroit lecture/ecriture, validerCorps donSchema → 400, Drizzle paramétré.
- Vigilance : GET db.select().from(dons) intégral sans pagination/projection (données financières) ; aucune journalisation d'audit (ni création ni lecture) ; request.json() non protégé ; donateurId confié au schéma/FK ; montant bornes/précision à confirmer (number → toString) ; dateDon || null ; pas de contrôle rôle financier spécifique (dépend MATRICE).
- Zones interdites : aucune.

## Audits P1 lecture seule — vague 13 (continuité)

### 48. src/app/api/cotisations/route.ts — risque FAIBLE
- Conforme : verifierDroit lecture/ecriture, validerCorps cotisationSchema → 400, creerAvecAudit, mapping explicite, Drizzle paramétré.
- Vigilance : request.json() non protégé (500) ; GET sans pagination ; borne/précision du montant déléguée à cotisationSchema ; unicité adhérent+année à vérifier ; FK adherentId → 500 si non gérée.
- Zones interdites : aucune.

### 49. src/app/api/mouvements/route.ts — risque FAIBLE
- Conforme : verifierDroit lecture/ecriture, validerCorps mouvementSchema → 400, creerAvecAudit, mapping explicite, spread conditionnel des champs optionnels.
- Vigilance : request.json() non protégé (500) ; montant.toString() dépend des bornes fini/positif du schéma ; GET non paginé (grand livre financier) ; erreurs DB non gérées.
- Zones interdites : aucune.

### 50. src/app/api/budget/route.ts — risque FAIBLE
- Conforme : verifierDroit lecture/ecriture, validerCorps budgetSchema → 400, creerAvecAudit, mapping explicite, montantPrevu.toString().
- Vigilance : request.json() non protégé (500) ; GET sans pagination ; unicité annee/poste à confirmer côté schéma.
- Zones interdites : aucune.

### 51. src/app/api/echeances/route.ts — risque FAIBLE
- Conforme : verifierDroit lecture/ecriture, validerCorps echeanceSchema → 400, creerAvecAudit, mapping explicite ; notification push interne si alerte (notifier("financier")).
- Vigilance : request.json() non protégé (500) ; notification après insertion sans try/catch (500 si notifier échoue alors que créé) ; GET non paginé.
- Zones interdites : aucune.

## Audits P1 lecture seule — vague 14 (continuité)

### 52. src/app/api/lieux/route.ts — risque FAIBLE
- Conforme : verifierDroit lecture/ecriture, validerCorps lieuSchema → 400, creerAvecAudit.
- Vigilance : request.json() non protégé (500) ; GET sans pagination ; erreurs DB non gérées.
- Zones interdites : aucune.

### 53. src/app/api/artistes/route.ts — risque FAIBLE
- Conforme : verifierDroit lecture/ecriture, validerCorps artisteSchema → 400, creerAvecAudit, clauseResponsable (RLS) en GET.
- Vigilance : request.json() non protégé (500) ; responsableId acceptable depuis le corps (schéma à vérifier) ; asymétrie lecture scopée / écriture non scopée ; pas de pagination.
- Zones interdites : aucune.

### 54. src/app/api/financements/route.ts — risque FAIBLE
- Conforme : verifierDroit lecture/ecriture, validerCorps financementSchema → 400, creerAvecAudit, mapping explicite, défauts statut "demande"/alerte false.
- Vigilance : request.json() non protégé (500) ; GET sans pagination ; bornes financementSchema à vérifier ; erreurs DB non gérées.
- Zones interdites : aucune.

### 55. src/app/api/paiements/route.ts — risque FAIBLE
- Conforme : verifierDroit lecture/ecriture, validerCorps paiementSchema → 400, creerAvecAudit, mapping explicite ; notifierGroupesWhatsapp non bloquant (.catch, pas d'await → dégradation D13).
- Vigilance : request.json() non protégé (500) ; GET non paginé (données financières) ; role interpolé dans message WhatsApp (si schéma enum risqué faible) ; erreurs DB non gérées.
- Zones interdites : aucune.

## Audits P1 lecture seule — vague 15 (continuité)

### 56. src/app/api/materiel/route.ts — risque FAIBLE
- Conforme : verifierDroit lecture/ecriture, validerCorps materielSchema → 400, creerAvecAudit.
- Vigilance : request.json() non protégé (500) ; GET sans pagination ; erreurs DB non gérées.
- Zones interdites : aucune.

### 57. src/app/api/questionnaires/route.ts — risque FAIBLE
- Conforme : verifierDroit lecture/ecriture, validerCorps questionnaireSchema → 400, mapping explicite, createdBy issu de la session (jamais du corps), défauts brouillon/accesPublic false.
- Vigilance : absence de journal d'audit (insert direct db.insert sans creerAvecAudit) ; request.json() non protégé (500) ; GET sans pagination ; modele opaque à borner côté schéma ; XSS stocké dépend de l'échappement UI.
- Zones interdites : aucune.

### 58. src/app/api/whatsapp-groupes/route.ts — risque MODÉRÉ
- Conforme : verifierDroit lecture/ecriture, validerCorps whatsappGroupeSchema → 400, Drizzle paramétré.
- Constats : absence de journal d'audit sur la création (db.insert direct sans creerAvecAudit) ; request.json() non protégé (500) ; erreurs DB/contraintes non gérées (500) ; GET sans pagination ; pas de rate limiting.
- Zones interdites : aucune.

### 59. src/app/api/export-fec/route.ts — risque FAIBLE
- Conforme : verifierDroit("mouvements","lecture"), Drizzle paramétré gte/lte, lecture seule, 400 {error} conformes, dégradation silencieuse ASSOCIATION_SIREN (sirenConfigure booléen), Content-Type text/plain + attachment.
- Vigilance : dates validées par regex seule (dates calendaires invalides acceptées, debut > fin non rejeté) ; pas de borne de période (chargement mémoire) ; pas de Cache-Control no-store ; nomFichier (genererFec) à sanitizer ; MATRICE mouvements:lecture à vérifier (rôles financiers uniquement).
- Zones interdites : aucune.

## Audits P1 lecture seule — vague 16 (continuité)

### 60. src/app/api/diffusion-plateformes/route.ts — risque MODÉRÉ
- Conforme : verifierDroit ("diffusionPlateformes"), validerCorps diffusionPlateformeSchema → 400, Drizzle paramétré, mapping explicite.
- Constats : absence de journal d'audit sur la création (db.insert direct sans creerAvecAudit) ; request.json() non protégé (500) ; erreurs DB/contraintes non gérées (500) ; pas de rate limiting ; normalisation nom à confirmer côté schéma.
- Zones interdites : aucune.

### 61. src/app/api/releves-bancaires/import/route.ts — risque MODÉRÉ
- Conforme : verifierDroit ("relevesBancaires","ecriture"), limite 5 Mo vérifiée, parsing try/catch → 400, transaction import+lignes atomique.
- Constats : request.formData() lu AVANT contrôle de taille (mémoire) et sans try/catch ; extension seule (pas de magic bytes/MIME) ; fichier.name stocké brut ; pas de limite au nombre de lignes ; pas d'idempotence/doublons ; String(montant) sans validation ; message d'erreur parser renvoyé brut ; erreurs DB non gérées ; pas de CSRF explicite ; obtenirSession sans null-check (importeParId null possible).
- Zones interdites : aucune.

### 62. src/app/api/configuration-initiale/entite/route.ts — risque MODÉRÉ
- Conforme : verifierDroit ("parametresEntite") sur GET/PATCH/POST, validerCorps parametresEntiteSchema sur PATCH → 400, mapping explicite, 409 si entité absente au POST, PATCH préserve onboardingTermineLe.
- Constats : absence totale d'audit (données juridiques/facturantes : SIRET, TVA) ; request.json() non protégé (500) ; upsert non atomique (select puis insert/update, singleton à garantir) ; GET sans Cache-Control no-store ; PATCH renvoie 200 à la création ; erreurs DB non gérées.
- Zones interdites : aucune.

### 63. src/app/api/moi/evenements/route.ts — risque FAIBLE
- Conforme : 401 sans session, 403 si rôle != artiste, artisteId résolu côté serveur via utilisateurs.id=session.userId, filtrage SQL eq(evenementsArtistes.artisteId, …), projection minimale (id/nom/date/statut), lecture seule.
- Vigilance : pas de try/catch ; pas de pagination ; pas de Cache-Control no-store.
- Zones interdites : aucune.

## Audits P1 lecture seule — vague 17 (continuité)

### 64. src/app/api/diffusion/[id]/route.ts — risque FAIBLE
- Conforme : verifierDroit("evenements","ecriture"), validerCorps diffusionMajSchema → 400, dateFaite calculée serveur, 404 propre, pas de mass-assignment.
- Vigilance : id non validé (UUID → 500 si malformé) ; request.json() non protégé (500) ; url déléguée au schéma (http(s) à confirmer) ; absence de transaction (update + recalcul + sync) ; pas de journal d'audit ; retour ligne complète.
- Zones interdites : aucune.

### 65. src/app/api/releves-bancaires/lignes/[id]/route.ts — risque MODÉRÉ
- Conforme : verifierDroit("relevesBancaires","ecriture"), validerCorps rapprochementLigneSchema → 400, 404 si introuvable.
- Constats : absence de transaction (update ligne + update cotisations.datePaiement séparés → état partiel) ; pas de rollback de datePaiement au dé-rapprochement ; cible cotisation non vérifiée (existence/état, update 0 ligne non détecté) ; règle "exactement un lien" déléguée au schéma ; rapprocheParId/rapprocheLe écrasés sans historique ; pas de contrôle de transition d'état ; pas de verrouillage optimiste ; request.json() non protégé (500) ; id non validé ; obtenirSession sans null-check ; retour ligne complète.
- Zones interdites : aucune.

### 66. src/app/api/configuration-initiale/taux-tva/route.ts — risque FAIBLE
- Conforme : verifierDroit("tauxTva") sur GET/POST, validerCorps tauxTvaSchema → 400, Drizzle paramétré, taux.toString().
- Vigilance : absence de journal d'audit ; request.json() non protégé (500) ; GET sans pagination ; pas de gestion 409 doublon ; erreurs DB non gérées.
- Zones interdites : aucune.

### 67. src/app/api/moi/paiements/route.ts — risque FAIBLE
- Conforme : 401 sans session, 403 si rôle != artiste, artisteId résolu côté serveur (utilisateurs), filtrage SQL eq(paiements.artisteId, …), projection minimale (id/montants/facture/date/evenementNom), lecture seule, cas artisteId absent → [].
- Vigilance : leftJoin evenements expose seulement le nom (intégrité données) ; pas de pagination ; pas de vérification d'utilisateur actif (dépend session) ; pas de try/catch.
- Zones interdites : aucune.

## Audits P1 lecture seule — vague 18 (continuité)

### 68. src/app/api/configuration-initiale/import/route.ts — risque MODÉRÉ (réserve zone contacts)
- Conforme : verifierDroit("importsSoldeOuverture","ecriture"), validation zod globale + ligne par ligne, dryRun sans écriture, transaction unique atomique, traçabilité (effectueParId, origineImportId), additif.
- Constats : écriture multi-tables (contacts, adherents, materiel, mouvements) sous un seul droit → confused deputy si MATRICE trop large ; obtenirSession! non protégé ; request.json() non protégé (500) ; taille de lignes non bornée ici (à confirmer schéma) ; import partiel silencieux (lignes invalides ignorées si au moins une valide) ; ré-exécution sans idempotence (doublons) ; Math.abs(montant).toString() précision flottante ; date par défaut UTC ; CSRF non traité ici.
- Zones interdites : RÉSERVE — importe et écrit dans la table `contacts` (zone interdite) au niveau données ; aucune autre zone interdite (documents, prospection, support, webhooks, vitrine absents).

### 69. src/app/api/evenements/[id]/diffusion/route.ts — risque FAIBLE
- Conforme : verifierDroit("evenements","lecture"), Drizzle paramétré, 404 homogène, projection limitée (lignes + avancement).
- Vigilance : id non validé (UUID → 500) ; effet de bord d'écriture additive déclenché par un GET (creerLignesDiffusionPourEvenement si lignes vides — droit lecture suffit) ; doublons possibles si pas de contrainte unicité (evenement_id, plateforme_id) ou concurrence ; pas de try/catch.
- Zones interdites : aucune.

### 70. src/app/api/push/abonnement/route.ts — risque MODÉRÉ
- Conforme : auth session requise (401), scoping utilisateurId=session.userId sur select/update/delete, upsert conditionnel, validation zod endpoint+keys.
- Constats : pas de verifierDroit (écart convention, modèle self-service) ; endpoint z.string().url() accepté sans restriction HTTPS/hôtes push connus → SSRF stocké potentiel si l'émetteur web-push ne re-vérifie pas l'hôte ; clés p256dh/auth min(1) sans format/taille max ; oracle d'existence via 403 endpoint d'un autre utilisateur ; JSON malformé → 500 ; pas de plafond d'abonnements par utilisateur ni rate limit ; course select/insert (unicité à vérifier) ; CSRF dépend cookie.
- Zones interdites : aucune.

### 71. src/app/api/erreurs/route.ts — risque FAIBLE
- Conforme : GET verifierDroit("erreursApplication","lecture") limité au rôle editeur ; POST verifierDroit("erreursApplication","ecriture") ; utilisateurId déduit de la session (jamais du corps) ; type forcé "client" ; validerCorps erreurClientSchema → 400.
- Vigilance : request.json() non protégé (500) ; bornes de taille message/pile/route à confirmer dans le schéma ; GET expose pile/route/methode/nom/email à l'auditoire editeur (données à traiter comme sensibles) ; limite fixe 500 sans pagination ; pas de Cache-Control.
- Zones interdites : aucune.

## Audits P1 lecture seule — vague 19 (continuité)

### 72. src/app/api/configuration-initiale/taux-tva/[id]/route.ts — risque FAIBLE
- Conforme : verifierDroit("tauxTva","ecriture") PATCH et "suppression" DELETE, validerCorps tauxTvaSchema.partial() → 400, Drizzle paramétré, suppression logique (actif=false) qui préserve l'historique, 404 si introuvable.
- Vigilance : mass assignment possible via ...reste si tauxTvaSchema contient id/createdAt (à confirmer) ; corps vide {} → .set({}) possible 500 ; request.json() non protégé (500) ; id non validé ; absence d'audit ; pas de contrôle d'unicité libellé.
- Zones interdites : aucune.

### 73. src/app/api/diffusion-plateformes/[id]/route.ts — risque FAIBLE
- Conforme : PATCH verifierDroit("diffusionPlateformes","ecriture") + validerCorps diffusionPlateformeMajSchema → 400, 404 ; DELETE délégué à supprimerParId (droit suppression + audit, helper déjà audité).
- Vigilance : absence de journal d'audit sur PATCH ; request.json() non protégé (500) ; id non validé ; réponse ligne complète ; MATRICE à confirmer.
- Zones interdites : aucune.

### 74. src/app/api/whatsapp-groupes/[id]/route.ts — risque MODÉRÉ
- Conforme : PATCH verifierDroit("whatsappGroupes","ecriture") + validerCorps whatsappGroupeSchema.partial() → 400, 404 ; DELETE via supprimerParId.
- Constats : absence d'audit visible (PATCH/DELETE) ; id non validé (500 si uuid malformé) ; corps vide/JSON malformé → 500 ; réponse ligne complète ; comportement DELETE dépend de supprimerParId.
- Zones interdites : aucune.

### 75. src/app/api/materiel/[id]/route.ts — risque MODÉRÉ
- Conforme : GET/PATCH verifierDroit("materiel","lecture"/"ecriture"), PATCH validerCorps materielSchema.extend(champVersion) → 400, modifierAvecAudit (audit + verrouillage optimiste, 404/409), version exclue de valeurs, DELETE via supprimerParId (droit suppression, helper audité).
- Constats : DELETE s'appuie entièrement sur supprimerParId (déjà audité : verifierDroit suppression + supprimerAvecAudit) ; request.json() non protégé (500) ; id non validé ; pas de try/catch DB.
- Zones interdites : aucune.

## Audits P1 lecture seule — vague 20 (continuité)

### 76. src/app/api/push/preferences/route.ts — risque FAIBLE
- Conforme : auth session (401), scoping session.userId, validerCorps preferencesSchema (boolean) → 400, upsert atomique onConflictDoUpdate.
- Vigilance : pas de verifierDroit (écart convention, self-service) ; GET select() complet (projection recommandée) ; request.json() non protégé (500) ; contrainte unique utilisateurId requise ; Cache-Control no-store recommandé ; CSRF dépend cookie.
- Zones interdites : aucune.

### 77. src/app/api/push/cle-publique/route.ts — risque FAIBLE
- Route publique minimale (GET) renvoyant { clePublique: process.env.VAPID_PUBLIC_KEY ?? null } ; clé publique non sensible par conception, VAPID_PRIVATE_KEY jamais lue ; dégradation silencieuse (null) conforme.
- Vigilance : pas de verifierDroit (exception documentée, aucune table) ; pas de Cache-Control (rotation clé) ; pas de validation de format.
- Zones interdites : aucune.

### 78. src/app/api/health/route.ts — risque FAIBLE
- Route publique de santé (exemptée de session dans proxy), force-dynamic, SQL statique select 1 (aucune entrée), réponse verifierSante (statut ok/degrade + base), HTTP 200/503, aucun détail interne.
- Vigilance : endpoint public non rate-limité (sondage DB répété, signal binaire) ; vérifier que verifierSante capture les exceptions et n'expose qu'un statut minimal (sante.ts audité : oui).
- Zones interdites : aucune.

### 79. src/app/api/utilisateurs/[id]/route.ts — risque MODÉRÉ
- Conforme : PATCH verifierDroit("utilisateurs","ecriture"), DELETE "suppression" ; validerCorps utilisateurSchema → 400 ; mot de passe haché seulement si fourni ; motDePasseHash jamais renvoyé (COLONNES_PUBLIQUES) ; garde editeur (404) ; self-delete interdit (409) ; garde dernier admin actif (409) ; conflit email → 409.
- Constats : promotion/attribution du rôle administrateur non gardée localement (repose sur MATRICE admin-only) ; auto-modification non encadrée (changement de son propre rôle/mdp sans mdp actuel) ; TOCTOU sur nombreAdministrateursRestants (hors transaction) ; PATCH = remplacement complet (actif défaut true, artisteId || null) ; request.json() non protégé (500) ; id non validé ; robustesse mot de passe déléguée au schéma (≥12 à confirmer en PATCH).
- Zones interdites : aucune.

## Audits P1 lecture seule — vague 21 (continuité)

### 80. src/app/api/evenements/[id]/route.ts — risque FAIBLE
- Conforme : GET verifierDroit("evenements","lecture"), PATCH verifierDroit("evenements","ecriture"), PATCH validerCorps evenementMajSchema.extend(champVersion) → 400, modifierAvecAudit + reponseConflitVersion (404/409), RLS appliquée (accesAutorise en GET avec 404, clauseResponsable en PATCH), mapping explicite des champs, DELETE via supprimerParId (helper déjà audité : droit suppression vérifié).
- Vigilance : request.json() non protégé (500) ; id non validé ; DELETE sans RLS par ligne visible dans ce fichier (le helper supprimerParId ne reçoit pas de clauseResponsable) ; PATCH permet de modifier responsableId/communicationLancee/communicationForcee (repose sur règles métier/audit).
- Zones interdites : aucune.

### 81. src/app/api/billets/[id]/route.ts — risque ÉLEVÉ
- Conforme : GET/PATCH verifierDroit("billets","lecture"/"ecriture"), PATCH validerCorps billetSchema.extend(champVersion) → 400, modifierAvecAudit + 409 ; DELETE via supprimerParId (qui fait verifierDroit suppression — atténue le point 1).
- Constats ÉLEVÉS : (1) fail-open du contrôle par ligne quand contactId est null : la condition `if (!estAdminOuGestionnaire && billet.contactId)` laisse passer tout utilisateur table-wide (et pour DELETE toute session via supprimerParId) ; devrait refuser si contactId null (403). (2) DELETE ne fait pas de verifierDroit local dans ce fichier (repose sur supprimerParId), mais effectue un contrôle par ligne incomplet avant délégation. (3) PATCH : le contrôle par ligne porte seulement sur l'ancien contactId ; un utilisateur non admin/gestionnaire peut fournir un contactId tiers ou null dans le corps (réaffectation non contrôlée).
- Vigilance : oracle d'existence 404 vs 403 ; id non validé ; request.json() non protégé (500) ; GET renvoie la ligne complète ; vérification de rôle ad hoc administrateur/gestionnaire hors MATRICE (durcissement légitime mais à garder aligné).
- Zones interdites : aucune (importe contacts uniquement pour lire responsableId — pas de logique métier contacts).

### 82. src/app/api/billets/[id]/entree/route.ts — risque FAIBLE
- Conforme : auth session (401), estAutorise(role, "billets","ecriture") → 403, UPDATE atomique anti-double-scan (WHERE id AND scanne_le IS NULL RETURNING), scannePar=session.userId, Drizzle paramétré, 500 générique sans détail, 404/200 idempotent si déjà scanné.
- Vigilance : n'utilise pas verifierDroit (contrôle manuel estAutorise + cast role as Role) ; id non validé ; scanneLe renvoyé = new Date() distinct de celui écrit (préférer returning) ; 200 plutôt que 409 pour doublon ; catch sans log ; CSRF dépend cookie.
- Zones interdites : aucune.

### 83. src/app/api/utilisateurs/mentionnables/route.ts — risque MODÉRÉ
- Conforme : auth session (401), projection minimale (id + nom), filtrage actif=true et role != editeur, Drizzle paramétré, lecture seule.
- Constats : hors MATRICE volontairement (commentaire) — ouvert à tout rôle authentifié y compris artiste et pilotage → énumération de l'annuaire interne (id+nom) ; pas de pagination ; pas de Cache-Control no-store ; pas de try/catch.
- Zones interdites : aucune.

## Audits P1 lecture seule — vague 22 (continuité)

### 84. src/app/api/store/modules/route.ts — risque MODÉRÉ
- Conforme : GET public catalogue filté statut="approuve" + projection 6 colonnes (pas de fuite champs internes) ; POST public valide soumissionModuleSchema → 400, vérifie version charte courante, slug unique 409, statut "soumis" jamais publié directement.
- Constats : POST public sans authentification ni rate-limit/anti-bot (création massive auteurs/modules/versions → spam/DoS, P1) ; usurpation d'identité auteur si email existant (aucune preuve de possession d'email) ; absence de transaction (auteur→module→version non atomiques, module orphelin possible) ; request.json() non protégé (500) ; cheminPackage/capacitesDemandees stockés sans normalisation (risque différé si consommés sans revalidation) ; returning() complet expose colonnes internes ; validation déléguée à soumissionModuleSchema ; RGPD emails auteurs sans consentement visible.
- Zones interdites : aucune (tables modules, auteurs_modules, guideline_modules, modules_versions).

### 85. src/app/api/store/guideline/route.ts — risque MODÉRÉ
- Route publique GET (charte) : lecture seule, orderBy misAJourLe desc limit(1), 404 si non configurée.
- Constats : pas de verifierDroit (exception assumée « publique », non tracée MATRICE) ; select() sans projection → retourne la ligne complète (colonnes internes) sur endpoint anonyme ; pas de Cache-Control ; pas de try/catch.
- Zones interdites : aucune (table guidelineModules).

### 86. src/app/api/store/modules/mes-abonnements/route.ts — risque MODÉRÉ
- Conforme : GET lecture seule, Drizzle paramétré, filtres actif=true et statut="approuve", projection 4 champs.
- Constats : pas d'authentification — clientId en query string sans session/secret/signature → lecture inter-clients arbitraire (IDOR) ; clientId non validé (format/uuid/longueur, seul cas absent → 400) ; pas de rate limiting ; pas de Cache-Control no-store ; pas de try/catch.
- Zones interdites : aucune.

### 87. src/app/api/parametres-api/cles/route.ts — risque FAIBLE
- Conforme : verifierDroit("clesApi","lecture"/"ecriture"), validerCorps cleApiCreationSchema.omit({clientId}) → 400 (anti-usurpation clientId), scopes vérifiés contre scopeValide (liste fermée) → 400, dégradation D13 (503 si registre injoignable), aucun REGISTRE_URL/clientId exposé.
- Vigilance : request.json() non protégé (500) ; pas de rate limiting sur création de clés ; pas de journal d'audit au niveau route (dépend helper/registre) ; GET sans Cache-Control no-store ; dépendances MATRICE/helpers à confirmer ; pas de CSRF explicite.
- Zones interdites : aucune.

## Audits P1 lecture seule — vague 23 (continuité)

### 88. src/app/api/cles-api/[id]/route.ts — risque MODÉRÉ
- Conforme : double contrôle (refuserSiCleInterneInvalide x-cle-interne timing-safe, puis verifierDroit("clesApi","ecriture")), corps JSON try/catch → 400, validerCorps revocationSchema (clientId uuid) → 400, UPDATE paramétré WHERE id AND clientId (404 identique), set limité à revoqueeLe, 204, 500 générique.
- Constats : clientId non lié à l'appelant (repose sur verifierDroit + clientId fourni — IDOR horizontal si droit trop large) ; révocation non idempotente sur l'horodatage (revoqueeLe réécrit, sans isNull) ; invalidation des jetons Ed25519 déjà émis non visible (TTL à confirmer) ; id de chemin non validé (300/500 au lieu de 400) ; ordre contrôles clé interne avant RBAC (comportement différencié) ; pas d'audit applicatif.
- Zones interdites : aucune.

### 89. src/app/api/parametres-api/cles/[id]/route.ts — risque FAIBLE
- Conforme : PATCH verifierDroit("clesApi","suppression") en tête, params Promise await, 204 sans corps, 503 générique si registre injoignable, aucune lecture de corps.
- Vigilance : IDOR délégué à revoquerMaCleApi(id) (helper déjà audité : id interpolé brut dans l'URL → injection de chemin notée en vague 4) ; id non validé ; pas de try/catch autour du helper ; 503 indifférencié (introuvable vs injoignable) ; PATCH inhabituel pour révocation ; pas d'audit dans la route.
- Zones interdites : aucune.

### 90. src/app/api/store/modules/[slug]/route.ts — risque FAIBLE
- Conforme : verifierDroit("modules","lecture") en tête, Drizzle paramétré eq(slug), params Promise await, 404 {error}, lecture seule.
- Vigilance : select() sans projection (expose toutes colonnes de modules si champs internes) ; pas de filtre de visibilité/publié (énumération brouillons possible) ; slug non validé ; pas de try/catch ; pas de Cache-Control no-store.
- Zones interdites : aucune.

### 91. src/app/api/store/modules/[slug]/signalements/route.ts — risque MODÉRÉ
- Conforme : slug résolu via Drizzle paramétré limit(1), moduleId issu de la base, validerCorps signalementModuleSchema → 400.
- Constats : pas de filtre statut publié (oracle d'existence 404 vs 201/400 sur modules non publiés, P1 potentiel) ; endpoint public en écriture sans rate-limit/anti-spam ; .returning() complet renvoyé (réémet emailSignalant PII + champs internes) ; request.json() non protégé (500) ; bornes/enum/format email délégués au schéma ; description stockée brute (stored XSS si rendu non échappé) ; écart assumé convention verifierDroit (public).
- Zones interdites : aucune.
