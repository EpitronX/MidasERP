# Audit P1 (lecture seule) — `src/app/api/licence/verifier/route.ts`

**Date :** 2026-12-30 · **Auteur :** sous-agent audit · **Nature :** lecture seule, aucun correctif appliqué.
**Mission :** trancher l'arbitrage entre `docs/coord-audit-ff3b-autorisation.ts.md` (P1-1 → **P1**) et `docs/coord-audit-ff3b-proxy.ts.md` (P2-1 → **P2**) sur la même route, avec preuves `fichier:ligne`.

**Mémoire libre au lancement :** `wmic OS get FreePhysicalMemory /Value` → `FreePhysicalMemory=4522276` → **4 522 276 KB (~4,3 Go)**.

---

## 1. Périmètre

- **Analysé intégralement :** `src/app/api/licence/verifier/route.ts` (44 lignes, fichier complet lu). Aucun test associé n'existe (glob `src/app/api/licence/**/*.test.ts` → **0 fichier**).
- **Lectures de contexte autorisées (non modifiées) :** `src/proxy.ts` (106 lignes), `src/lib/registre-cache.ts` (196 lignes), `src/lib/vitrine-portfolio.ts`, `src/lib/ged-activation.ts` (extracteurs de la réponse), `src/lib/cle-interne.ts`, `src/app/api/brevo/reserver-envoi/route.ts` (modèle de protection), `src/app/api/store/modules/[slug]/{activer,executer}/route.ts` (routes sœurs S2S, lecture ciblée), `src/lib/env.ts` (validation `REGISTRE_SECRET`), `.env.example`, `docker-compose*.yml` + `infra/docker-compose.registre.yml` (variables/Traefik), `scripts/provisionner-client.sh`, `scripts/smoke-tests.sh`, `monitoring/alerting-rules.yml`, `src/db/schema.ts` (tables `abonnements`, `options_abonnement`), `drizzle/*.sql` (index), `src/lib/rbac-middleware.ts` (grep `PREFIXES_RBAC`).
- **Recherche d'appelants :** grep lecture seule `licence/verifier` sur tout le dépôt (résultats tronqués à 100, couverture complète de `src/`, `scripts/`, `infra/`, `monitoring/`, `docs/`).
- **Zones interdites :** aucun fichier ouvert dans contacts, documents, prospection, support, webhooks, vitrine (pages/modules), finance lot25, `src/lib/auth.ts`, `store/panier/commander`. L'exposition publique d'UUID `clientId` dans la zone `vitrine` n'a **pas** été revérifiée ici : je m'appuie sur l'audit dédié `docs/phase1-coord-log.md:485` (audit 2783 : « 0 occurrence statique/OpenAPI/widget/vitrine/cookies/reponses publiques »).
- **Interdits respectés :** aucune écriture hors de ce livrable, aucun `npm`/test exécuté, aucun commit, aucun PowerShell sur les fichiers.

---

## 2. Verdict tranché : **P1 maintenu** (1 P1)

### 2.1 Faits non contestés (communs aux deux audits)

| Fait | Preuve |
|---|---|
| Aucune authentification d'aucune sorte dans le handler | `route.ts:1-4` : seuls imports `next/server`, `drizzle-orm`, `@/db`, `@/db/schema` — ni session, ni `verifierDroit`, ni secret, ni signature, ni IP, ni rate-limit |
| Seul contrôle réel : présence du paramètre | `route.ts:12` (lecture `searchParams`), `route.ts:14-19` (400 si absent) — **jamais l'identité de l'appelant** |
| Allow-list proxy (bypass session + bypass filet RBAC) | `proxy.ts:16` (entrée `CHEMINS_PUBLICS`), `proxy.ts:73-75` (early-return), `proxy.ts:96-99` (filet RBAC **jamais atteint** pour ce chemin) ; `rbac-middleware.ts:17` : aucune entrée `licence` dans `PREFIXES_RBAC` (grep) |
| Commentaire affirmant un contrôle inexistant | `proxy.ts:55-57` : « appels serveur à serveur… (clientId vérifié dans la route elle-même), même principe que /api/licence/verifier » — la route ne vérifie **rien** (cf. ci-dessus). De plus l'entrée `proxy.ts:16` est la **seule** de l'allow-list sans commentaire (constat `coord-audit-ff3b-proxy.ts.md:69`) |
| Un `clientId` arbitraire suffit | `route.ts:14-19` (présence seule) ; aucune validation zod/uuid → n'importe quelle chaîne est utilisée comme clé de recherche `route.ts:24` |
| Données d'autres tenants exposées | Registre central = base unique pour **tous** les clients (AGENTS.md : isolation par infrastructure, aucun filtre `client_id` applicatif) ; réponse `route.ts:38-43` : `statut`, `palier`, `dateFin`, `options` (noms d'options actives). Colonnes lues : `abonnements` table entière (`route.ts:21-25`, `schema.ts:128-145`) mais **sérialisées uniquement** les 4 ci-dessus — `cycleFacturation`, `dateDebut`, `plafondTicketsSavNegocie` ne sortent pas ; `options_abonnement` : colonne `option` seule (`route.ts:31-36`, `schema.ts:156-169`), `prixMensuel` **non exposé** |
| Endpoint publiquement joignable | `infra/docker-compose.registre.yml:172-175` : Traefik `Host(registre.midaserp.com)`, entrypoint `websecure` ; grep `ipWhiteList|sourceRange|allowlist` dans `infra/` → **0 match** (aucune restriction réseau) |
| Oracle d'existence | 400 (paramètre absent, `route.ts:14-19`) / 404 `{statut:"introuvable"}` (`route.ts:27-29`) / 200 (`route.ts:38-43`) — les trois codes sont distinguables par un anonyme |

### 2.2 Arbitrage entre les deux audits

**L'argument P2 du rapport proxy (`coord-audit-ff3b-proxy.ts.md:34-35`) :** la route expose surtout des métadonnées sans PII, l'exploitation directe exige un UUID v4 non devinable ; l'auteur ajoute explicitement « **Vérifier en parallèle si un UUID clientId est exposé publiquement : dans ce cas, la sévérité passe à P1** » (`:35`). C'est une condition d'escalade **non remplie** : mon grep (zones autorisées : `public/`, `api/public`, `api/store` hors panier) et l'audit dédié 2783 (`phase1-coord-log.md:485`) concluent à **0 exposition** de `clientId` côté public.

**Pourquoi je maintiens malgré tout P1** (et non P2) :

1. **Précédent d'arbitrage déjà posé par la coordination.** L'audit dédié 2783 conclut mot pour mot : « classification : **P2 voie deductibilite, P1 maintenue voie zero-auth+oracle (deja arbitree)** » (`docs/phase1-coord-log.md:485`). Les audits `do0t` (`locks-archive/heartbeat-coord-20261229-233403-do0t.md:6`), `3ouu` (T-028, `coord-20261230-004111-3ouu-report.md:523-570`), `2qh2` (`coord-20261230-015111-2qh2-report.md:20-26`) et `jRke` portent la même route en P1. Le **seul** classement P2 vient du rapport proxy, dont l'auteur conditionne lui-même son re-classement — la condition tenant à l'exposition d'UUID, et la seconde voie (« zero-auth + oracle ») ayant déjà été arbitrée P1.
2. **Contrôle documenté comme existant mais absent** : `proxy.ts:55-57` promet une vérification de `clientId` « dans la route elle-même ». C'est exactement le motif qui fait basculer un constat de « choix de design assumé » en « contrôle manquant » : l'architecture déclare explicitement déléguer l'authentification à la route, et la route ne le fait pas. Sur le pilier d'isolation multi-tenant (AGENTS.md), un commentaire qui certifie un garde-fou inexistant est un défaut systémique, pas un détail.
3. **Le secret d'identification n'est pas une credential.** L'argument P2 repose entièrement sur la non-divulgation du `clientId`, mais cet identifiant transite **en query string d'un GET** (`registre-cache.ts:91`), est invité à être saisi manuellement par les opérateurs (`docs/runbook-deploiement-prod.md:303`) et apparaît dans les journaux de reverse-proxy/history. Sécuriser une lecture cross-tenant sur la seule obscurité d'un identifiant, alors que le dépôt dispose déjà du modèle secret partagé (§4), ne tient pas comme barrière primaire.
4. **Le dépôt a la main facile sur le correctif** : `REGISTRE_SECRET` existe déjà, est validé strictement (`env.ts:67` + `env.ts:31-49` : rejet des placeholders et < 16 car.), est déjà partagé registre↔conteneurs pour les routes sœurs (`activer/route.ts:16-26`, `executer/route.ts:26-40`). La dissymétrie frontale (sœurs authentifiées, celle-ci non) prouve une lacune, pas une décision.

**Honnêteté du classement :** l'exploitabilité directe est faible (UUID v4 non énumérable, aucune exposition publique retrouvée, pas de PII, pas d'écriture, données de faible sensibilité : statut/palier/dateFin/options). Si COORD1 retient le seul critère d'exploitabilité, une requalification en P2 est défendable et documentée ici — c'est la position du rapport proxy. Je tranche **P1** au vu des points 1 à 4 : la classe mesure l'absence de contrôle sur une lecture cross-tenant du point central unique détenant les données de tous les clients, pas la facilité de l'attaque.

---

## 3. Constats

### P1

**P1-1 — Lecture cross-tenant non authentifiée sur le registre central (verdict : P1)**
- `src/app/api/licence/verifier/route.ts:11-44` (aucun import d'auth, `route.ts:1-4` ; contrôle de présence seul `route.ts:14-19` ; réponse `route.ts:38-43`) + `src/proxy.ts:16` (allow-list) + commentaire faux `src/proxy.ts:55-57` + exposition publique `infra/docker-compose.registre.yml:172-175` sans allowlist IP (grep `infra/` : 0 match).
- **Impact :** tout appelant anonyme disposant d'un `clientId` (volé, fuité, ou confirmé par l'oracle 400/404/200) lit `statut`, `palier`, `dateFin` et `options` de l'abonnement de **n'importe quel** client ; aucun débit limité (contrairement au modèle `brevo/reserver-envoi/route.ts:75-86`).

### P2

**P2-1 — `clientId` non validé (uuid) + requêtes DB sans `try/catch` → 500 non JSON**
- `route.ts:12-19` (aucune validation de format, contrairement aux schémas zod du dépôt) + `route.ts:21-25` et `route.ts:31-36` (deux `await db.select()` sans garde).
- Une valeur non-UUID (`?clientId=abc`) provoque une erreur de cast `uuid` côté Postgres → exception non interceptée → 500 hors format `{ error }` (constat déductif par lecture ; **non exécuté** — interdit de test). Incohérence : 404 `route.ts:28` sort `{statut}` alors que la convention est `{error}` (`route.ts:15-18`). Déjà signalé par `coord-20261230-004111-3ouu-report.md:566` (P2-1).

**P2-2 — `statut`/`dateFin` renvoyés mais ignorés par les extracteurs → activation persistante après résiliation (fail-open de licence)**
- `route.ts:39-41` renvoie `statut` et `dateFin`, mais les deux seuls consommateurs ne lisent que `palier`/`options` : `src/lib/vitrine-portfolio.ts:9` (`options?.includes("portfolio_vitrine")`) et `src/lib/ged-activation.ts:13-16` (`PALIERS_GED.has(palier)`) — via `registre-cache.ts:117-128` qui propage la valeur extraite sans jamais tester `statut`.
- Conséquence : un abonnement passé à `expire`/`annule` (ligne conservée en base) continue d'activer GED et portfolio sur le conteneur client tant que `options_abonnement.actif=true` / `palier` inchangé — fail-open **structurel**, pas seulement transitoire.
- **Divergence signalée :** classé **P1** par `jRke` (`coord-20261229-235429-jRke-2-report.md:46` ; écart consigné dans `synthese-p1-2026-12-30.md:40,65`). Je classe **P2** au barème sécurité (aucun accès non autorisé d'un tiers : c'est un défaut d'activation/revenu, pas une fuite) — **arbitrage COORD1 requis**, dossier licence à fusionner en un seul (recommandation déjà posée par `synthese-p1-2026-12-30.md:40`).

**P2-3 — Chaîne `REGISTRE_SECRET` non câblée : un correctif route seul casse silencieusement les droits payants (préalable de non-régression)**
- Présent : `src/lib/env.ts:67` (`REGISTRE_SECRET: secret`, strict : placeholders rejetés `env.ts:31-49`), `.env.example:85-87`.
- **Absent** : grep `REGISTRE_SECRET` sur `*.yml` → **0 match** (donc `docker-compose.yml`, `docker-compose.prod.yml`, `docker-compose.test.yml`, `infra/*.yml`) ; `scripts/provisionner-client.sh:36-38,73-75` ne transmet que `REGISTRE_URL`, `CLIENT_ID`, `CLES_API_CLE_INTERNE`.
- Si la route exige l'en-tête sans que l'appelant l'envoie, `registre-cache.ts:98-100` convertit le 401 en `refus` → `false` (`:163-169`) : **plus aucune option payante ne s'active, sans erreur visible** (repli D13 muet). Déjà classé P1-3 par `coord--report.md:296-308` ; ici P2 (risque de non-régression du correctif, pas une faille autonome).

### P3

**P3-1 — Aucune limitation de débit**
- `route.ts:1-4` : aucun import de `@/lib/limiteur`, contrairement au voisin S2S `brevo/reserver-envoi/route.ts:5,75-86` (`estLimite` + `enregistrerEchec` sur `x-forwarded-for`). Une route publique du registre central (point unique de tous les clients) accepte un débit illimité de requêtes DB.

**P3-2 — Commentaires proxy à corriger**
- `src/proxy.ts:16` : seule entrée de `CHEMINS_PUBLICS` **sans commentaire** (aucun mécanisme d'auth indiqué) ; `src/proxy.ts:55-57` : faux sur les deux références (développé §2.2 et `coord-audit-ff3b-proxy.ts.md:41`). Le modèle réel des trois routes citées diffère : `licence/verifier` = **aucun** contrôle, `brevo` = clé interne + HMAC (`brevo/route.ts:88-141`), `cles-api` = clé interne puis session (`cles-api/route.ts`, cf. rapport proxy).

**P3-3 — Corps 404 hors convention**
- `route.ts:28` : `{ statut: "introuvable" }` alors que la convention dépôt est `{ error: string }` (AGENTS.md ; cohérent avec `route.ts:15-18` dans le même fichier).

**P3-4 — Alerte de supervision sur une métrique jamais émise**
- `monitoring/alerting-rules.yml:296-305` : expr `increase(midaserp_registre_appels_echecs_total[1h]) > 20`, commentaire « appel /api/licence/verifier échoue » ; grep `appels_echecs` sur tout le dépôt → **1 match, l'alerte elle-même** ; grep `prom-client|counter(|inc(` dans `src/` → 0 match : **aucun émetteur** → l'alerte `RegistreInjoignable` ne montera jamais. Une rupture du câblage du correctif (P2-3) serait donc invisible dans le monitoring.

### Info

**I-1 — Aucun test unitaire de la route** : glob `src/app/api/licence/**/*.test.ts` → 0 fichier. Le correctif devra s'accompagner d'un test (modèle : `src/app/api/store/modules/[slug]/activer/route.test.ts` : 401 en-tête absent/faux, 503 env absente, 200 valide).

**I-2 — `abonnements.client_id` non indexée** : `drizzle/0000_neat_darkstar.sql:227` crée la FK sans index ; aucun `CREATE INDEX` sur `abonnements` dans `drizzle/*.sql` ; aucune contrainte unique sur `clientId` dans `schema.ts:128-145` (contrairement à `options_abonnement` : unique `(clientId, option)` `schema.ts:168` → indexé). Chaque requête anonyme → scan séquentiel (table petite aujourd'hui ; à couvrir avec P3-1).

**I-3 — Callers/opérations à mettre à jour avec le correctif** : `scripts/smoke-tests.sh:368-370` attend **400** sans `clientId` (deviendra 401/503 avec le garde) ; `docs/runbook-deploiement-prod.md:303` invite à tester `GET …?clientId=<uuid>` **sans en-tête** (devra documenter le secret) ; `.env.example:80-87` documente le secret pour « activer/executer » seulement — à étendre à `licence/verifier`.

**I-4 — `startsWith` sans frontière de segment** : `proxy.ts:73` + `proxy.ts:16` → `/api/licence/verifier-quelquechose` serait aussi public (aucune telle route aujourd'hui ; constat transversal `coord-audit-ff3b-autorisation.ts.md:65`).

---

## 4. Correctif minimal proposé (description — **aucun code appliqué**)

Modèle de référence existant et déjà maîtrisé par le dépôt : `src/lib/cle-interne.ts:9-30` (`refuserSiCleInterneInvalide` : env absente → 503 fail-closed, comparaison `timingSafeEqual` après contrôle de longueur → 401) et/ou la version plus stricte de `brevo/reserver-envoi/route.ts:41-49,88-113` (anti-placeholder + longueur ≥ 32 + rate-limit). La route **peut s'y conformer** : c'est le même patron que les sœurs `activer/executer` (`activer/route.ts:16-26`).

1. **Garde en tête du `GET`, avant toute lecture de query et toute requête DB :** exiger l'en-tête `x-registre-secret` comparé en temps constant à `process.env.REGISTRE_SECRET` (helper `refuserSiCleInterneInvalide` en élargissant le type du nom de variable accepté à `"REGISTRE_SECRET"`, ou copie du pattern Brevo avec anti-placeholder/longueur). Dégradation : env absente → **503** `{error}` (fail-closed, `cle-interne.ts:14-19`), en-tête absent/faux → **401** `{error}`. L'ordre « secret **puis** présence du `clientId` » supprime l'oracle 400/404/200 pour les anonymes.
2. **Côté appelant (`registre-cache.ts:90-93`) :** joindre l'en-tête quand `REGISTRE_SECRET` est défini ; surtout, **requalifier les 401/503 en `indisponible`** (repli D13 : cache/grâce/env, `:171-194`) plutôt qu'en `refus` (`:163-169`, qui force `false`), pour que la fenêtre de déploiement ne désactive pas silencieusement les options payantes. Le 404 (client supprimé) reste un `refus` → révocation effective.
3. **Câblage d'infrastructure (prérequis P2-3) :** déclarer `REGISTRE_SECRET` avec la même valeur dans le compose du registre, `docker-compose.prod.yml`, `scripts/provisionner-client.sh:36-38,73-75` (aujourd'hui : **aucun** `*.yml` ne la contient) ; `.env.example:87` : valeur vide par défaut + commentaire de génération (l'actuel placeholder est truthy s'il est copié, mais rejeté par `env.ts:31-49` → erreur de démarrage : comportement acceptable, documenter).
4. **Séquencement (obligatoire) :** (A) câbler l'env + faire envoyer l'en-tête par l'appelant, route encore permissive ; (B) basculer la route en fail-closed, corriger les commentaires, mettre à jour smoke-test et runbook. Inversement, un patch route seul = désactivation muette des droits payants (P2-3).
5. **Au passage (sans élargir le périmètre du correctif) :** valider `clientId` en uuid (zod, 400 sinon), envelopper les deux `db.select()` en garde 500 JSON (P2-1), ajouter le `limiteur` sur le modèle Brevo (P3-1), corriger `proxy.ts:16` (commentaire décrivant le mécanisme réel) et `proxy.ts:55-57` (P3-2), uniformiser le 404 en `{error}` (P3-3).

**Non retenu :** signature HMAC du `clientId` (`x-signature-client`, `brevo/route.ts:53-72`) — plus fine (lie appelant↔clientId) mais exigerait un secret dédié par client et un chantier de rotation ; restriction réseau/IP — non tenable (conteneurs clients en déplacement, Traefik public) ; `clientId === CLIENT_ID` — impossible ici : le registre sert **tous** les conteneurs, pas le sien.

---

## 5. Appelants impactés + repli D13 à prévoir

| Appelant | Preuve / en-têtes actuels | Impact du garde | Repli D13 |
|---|---|---|---|
| `src/lib/registre-cache.ts` (seul `fetch` applicatif) | `:90-93` — GET `?clientId=…`, **aucun en-tête**, timeout 3 s, https imposé `:84-86`, zod `:112-115` | 401/503 → traiter en `indisponible` (voir §4.2), sinon `refus`→`false` silencieux `:163-169` | Déjà conforme D13 : cache TTL 5 min `:21,136-150`, grâce bornée 5 min `:26,142-149,175-183`, repli env `:191`, fail-closed après grâce `:186-192`, aucun crash `:94-96,105-107` |
| → `src/lib/vitrine-portfolio.ts:8` (`portfolioActif`, repli `VITRINE_PORTFOLIO_ACTIVE`) | lit `options` | Inchangé si repli `indisponible` | idem |
| → `src/lib/ged-activation.ts:13` (`gedActive`, repli `MODULE_GED_ACTIF`) | lit `palier` | Idem | idem |
| `scripts/smoke-tests.sh:368-370` | GET sans clientId attend **400** | Deviendra 401/503 sans en-tête → smoke-test en échec | À mettre à jour (attendre 401/503, ou envoyer le secret) |
| `docs/runbook-deploiement-prod.md:303` | test manuel GET sans en-tête attend 200 | Devient 401 | Documenter l'en-tête |
| `monitoring/alerting-rules.yml:296-305` | alerte sur métrique **jamais émise** (I-4/P3-4) | Aucun signal réel de régression | Émettre la métrique ou reprendre l'alerte sur un compteur existant |
| `src/lib/modules-client.ts` | **n'appelle pas** `licence/verifier` (grep : aucun match) — envoie déjà `X-REGISTRE-SECRET` pour `executer` (`:140,159`) | Aucun | — |

**Point d'attention de séquencement déjà documenté :** si le 401 est consommé comme un refus avant que toute la flotte envoie l'en-tête, les options payantes basculent en `false` sans erreur visible (analyse identique dans `coord-20261229-235429-jRke-2-report.md:93` et `coord--report.md:296-308`) — d'où l'ordre A→B du §4.4.

---

## 6. Recommandations

1. **(P1-1)** Appliquer le correctif minimal §4.1-4.4 en **chantier atomique** (route + `registre-cache.ts` + compose/provisioning + `.env.example`), séquencé A→B ; GO COORD1 requis (tâche T-028 déjà ouverte : `coord-tasks.md:42`).
2. **(P2-2)** Arbitrer avec COORD1 la divergence jRke (P1) / présent rapport (P2) sur `statut`/`dateFin` ignorés, et fusionner tous les constats licence en **un seul dossier** (`synthese-p1-2026-12-30.md:40`).
3. **(P2-1)** Valider `clientId` en uuid + garde try/catch JSON sur les deux requêtes DB.
4. **(P3-1, P3-4)** Ajouter le `limiteur` (modèle Brevo) et rendre la supervision réelle (métrique émettrice ou alerte sur compteur existant) avant de compter sur `RegistreInjoignable`.
5. **(P3-2, P3-3)** Corriger `proxy.ts:16` et `proxy.ts:55-57`, uniformiser le 404 en `{error}`.
6. **(I-1)** Livrer le test de la route (503/401/200/400) avec le correctif, sur le modèle `activer/route.test.ts`.
7. **(I-3)** Mettre à jour `smoke-tests.sh:370`, `runbook-deploiement-prod.md:303` et `.env.example:80-87` dans le même commit que la bascule.
8. **(I-2)** Indexer `abonnements.client_id` (migration additive) si la table grossit, en complément du rate-limit.

---

**Bilan : 1 P1 / 3 P2 / 4 P3 / 4 Info**
