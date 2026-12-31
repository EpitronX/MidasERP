# Vérification post-fix (2ᵉ passe, lecture seule) — `src/app/api/licence/verifier/route.ts`

**Date :** 2026-12-30 · **Auteur :** sous-agent vérification post-fix · **Nature :** lecture seule, aucun correctif appliqué, aucun `npm`/test exécuté, aucun commit.
**Mission :** infirmer/confirmation du P1 ff3b (`docs/coord-audit-ff3b-licence-verifier.md:54`) au vu du correctif annoncé **T-048a** (`docs/coord-log.md` ~VERIF c411 02:45 : « lot T-048a licence/verifier (f6251ce+c0f1acb) | CORRIGE - x-cle-interne en tete + appelant cable, 28/28 tests »).

**Mémoire libre au lancement :** `wmic OS get FreePhysicalMemory /Value` → `FreePhysicalMemory=8478276` → **8 478 276 KB (~8,1 Go)**.

---

## 1. Périmètre

- **Analysés (écriture interdite) :** `src/app/api/licence/verifier/route.ts` (163 lignes, intégral), `src/app/api/licence/verifier/route.test.ts` (202 lignes, intégral), `src/proxy.ts` (106 lignes, intégral), `src/lib/registre-cache.ts` (248 lignes, intégral) + `src/lib/registre-cache.test.ts` (ajout T-048a), `src/lib/cle-interne.ts` (31 lignes, intégral), `src/lib/modules-client.ts` (lecture du diff working-tree).
- **Commits lus :** `git show --stat` + `git show` de **`f6251ce`** (fix T-048a : route + appelant + tests + docs/probes) et **`c0f1acb`** (retrait du hunk T-030 embarqué + doc minimale).
- **Contexte de confirmation :** `.env.example`, `docker-compose*.yml`, `infra/docker-compose.registre.yml`, `scripts/provisionner-client.sh`, `scripts/smoke-tests.sh`, `docs/runbook-deploiement-prod.md`, `monitoring/alerting-rules.yml`, `drizzle/*.sql`, `src/db/schema.ts` (index/`abonnements`), `docs/lock-*.md` (contrôle de locks), tous en **lecture**.
- **Zones interdites respectées :** aucun fichier ouvert en écriture dans contacts | documents | prospection | support | sav | webhooks | vitrine | store | finance lot25 ; `src/lib/auth.ts` non ouvert ; aucun `npm`, aucun test, aucun `git` d'écriture ; aucun PowerShell appliqué à un fichier (seuls `git`/`wmic`/`Select-String`/`Get-Content` en lecture).
- **Seul fichier écrit :** ce livrable.

### États préalables (étape 2)

| Contrôle | Résultat |
|---|---|
| `git status --porcelain -- src/app/api/licence/verifier src/proxy.ts src/lib/registre-cache.ts src/lib/modules-client.ts` | ` M src/lib/modules-client.ts` + ` M src/lib/registre-cache.ts` → **working tree modifié sur 2 fichiers du périmètre** (voir §3.5) ; **`route.ts` et `proxy.ts` propres** (identiques au HEAD) |
| Locks `.git/*.lock` | **aucun** (`Get-ChildItem .git -Recurse -Filter *.lock` → 0 résultat) |
| Locks docs couvrant le périmètre | tous **libérés** : `lock-t048a-auth-verifier-k3m9.md:5` (« libéré (T-048a livré, commits f6251ce + c0f1acb) »), `lock-t048a-audit-r4k9.md:6` (libéré — audit livré), `lock-audit-licence-verifier-postfix.md:7` (libéré 16:29), `lock-audit-registre-cache-postfix.md` (libéré 15:37), `lock-t030-registre-cache.md` / `lock-t031-modules-client.md` (libérés) → **pas de STOP** |
| Antériorité | `git log --oneline -5` : HEAD `e32a5b3` ; aucun commit après `c0f1acb` ne modifie le périmètre |

---

## 2. Verdict P1 : **CORRIGÉ** (0 P1 restant)

### P1-1 (lecture cross-tenant non authentifiée) → **CORRIGÉ**

| Élément du correctif minimal ff3b (§4) | État | Preuves `fichier:ligne` |
|---|---|---|
| **(a)** Garde d'authentification S2S **en tête** du handler, avant toute lecture de `clientId` et avant toute requête DB | ✅ | `route.ts:78-79` : `const refus = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE"); if (refus) return refus;` — première instruction de `GET`, **avant** la lecture des query params (`route.ts:93`) et **avant** le `try`/`db.select` (`route.ts:105-110`). L'en-tête utilisé est `x-cle-interne` (`cle-interne.ts:4`), équivalent du `x-registre-secret` proposé par ff3b : **même modèle que les routes sœurs** `/api/cles-api*` (choix assumé et documenté `route.ts:15-22`). |
| Comparaison **en temps constant**, **503 fail-closed** si la variable est absente, **401** sinon | ✅ | `cle-interne.ts:13-19` (env absente/vide → 503 `{error}`), `cle-interne.ts:21-29` (lecture de l'en-tête, contrôle de longueur puis `timingSafeEqual` → 401 `{error:"Non autorisé"}`) |
| **Oracle fermé** : réponse identique quel que soit le `clientId`, aucune distinction 400/404/403/200 avant la garde | ✅ | garde `route.ts:78-79` strictement avant `route.ts:93-103` (400) et `route.ts:105-119` (404/200) ; **testé** : `route.test.ts:69-75` (401 sans en-tête **et** `expect(dbMock.select).not.toHaveBeenCalled()`), `route.test.ts:77-85` (401 clé fausse + aucun appel DB), `route.test.ts:87-97` (503 env absente + aucun appel DB) |
| **(b)** Repli D13 côté appelant : 401/503 → `indisponible`/cache | ❌ **NON fait** | `registre-cache.ts:128-130` : `if (!reponse.ok) return { type: "refus", statut: reponse.status }` → **tout** non-2xx, y compris **401 et 503**, devient `refus` ; `registre-cache.ts:194-200` : `refus` → `dernierResultat = false` + **invalidation du cache** → `false`. Le repli D13 (cache/grâce/env, `registre-cache.ts:202-244`) n'est déclenché que par `indisponible` (`registre-cache.ts:124-126,136,144,151,155`). Le commentaire `registre-cache.ts:110-113` (« sinon le registre répond 401/503 (fail-closed) et **le repli D13 existant prend le relais** ») est donc **inexact** : pour 401/503 il n'y a pas de repli, il y a coupure. → **P2 restant, cf. §3.1** |
| **(c)** Correction du commentaire `proxy.ts:55-57` + état de l'allow-list `proxy.ts:16` | ❌ **non écrit** / ✅ allow-list | **`proxy.ts` inchangé** : `git diff --stat -- src/proxy.ts` vide, `git log -3 -- src/proxy.ts` → dernier commit `38f8991` (avant T-048a) ; ni `f6251ce` ni `c0f1acb` ne touchent `src/proxy.ts` (`git show --stat` des deux). **Allow-list** : `proxy.ts:16` toujours présente et **nécessaire** (chemin S2S sans session, commentaire d'explication maintenant porté par la route elle-même `route.ts:15-22`) ; `proxy.ts:17-18` (commentaire « Appels serveur à serveur… ») est **positionné avant** `brevo` (`proxy.ts:19`) et **ne couvre pas** l'entrée `:16` → **constat P3-2 « seule entrée sans commentaire » toujours vrai**. **Commentaire `:55-57`** : toujours texte identique, mais le **reproche ff3b est devenu obsolète** — il affirmait « la route ne vérifie rien » (`coord-audit-ff3b-licence-verifier.md:29`) alors que la route authentifie désormais l'appelant ; reste une imprécision de fond : les trois routes citées n'ont **pas** le même mécanisme (`licence/verifier` = clé interne seule ; `brevo` = clé interne + HMAC ; `cles-api` = clé interne puis session) alors que le texte dit « même principe ». → **P3 restant (non corrigé à l'écriture, partiellement infirmé par le code)** |
| **(c')** Câblage de l'en-tête par l'appelant | ✅ | `registre-cache.ts:114-116` (lecture `CLES_API_CLE_INTERNE`, en-tête `x-cle-interne` ajouté **si** configuré) + `registre-cache.ts:120-123` (`headers: entetes` sur le `fetch`) ; test ajouté `registre-cache.test.ts` (f6251ce) : « envoie l'en-tête x-cle-interne quand la clé est configurée » et « n'envoie aucun en-tête si la clé est absente » |

**Conclusion P1 :** la condition d'escalade de ff3b est levée — un appelant **non authentifié** ne reçoit plus que 401 (clé fausse/absente) ou 503 (clé non configurée), **identiques** quel que soit le `clientId`, et **aucune requête DB n'est émise** avant la garde. La lecture cross-tenant anonyme sur le point central multi-tenants est fermée. **P1-1 : CORRIGÉ.**

**Résidu de modèle (Info, cf. §3.5) :** la clé est **partagée par tous les conteneurs clients** (`runbook-deploiement-prod.md:74` : « registre **et** chaque client (même valeur) ») : un client compromis peut lire le palier/statut/options de n'importe quel autre client. C'est exactement la propriété du modèle proposé par ff3b (§4.1 : secret partagé registre↔conteneurs), donc **non régressif** et assumé (`route.ts:56-58` le documente, cf. quota « y compris si la clé partagée est compromise »).

---

## 3. Constats restants (infirmation / confirmation point par point)

### P2

**P2-3 (requalifié) — 401/503 classés en `refus` par l'appelant → désactivation muette des droits payants · RESTANT (1 P2)**
- `registre-cache.ts:128-130` (tout non-2xx → `refus`) + `registre-cache.ts:194-200` (`refus` → `false`, cache invalidé). **Aucun test** ne couvre le comportement sur 401/503 (les 2 tests ajoutés ne vérifient que l'envoi de l'en-tête).
- **Câblage de l'en-tête désormais correct** (l'objection « env absente » de ff3b est levée pour la variable retenue) : `.env.example:17`, `docker-compose.prod.yml:39` (`CLES_API_CLE_INTERNE: ${CLES_API_CLE_INTERNE:-}`), `scripts/provisionner-client.sh:43,82`, registre via `infra/.env.registre` généré par le runbook (`runbook-deploiement-prod.md:133,164` — « Clés internes du registre »), `runbook-deploiement-prod.md:74` (« même valeur » registre + client).
- **Mais le risque ff3b subsiste**, sous forme réduite : (i) un conteneur client déployé **sans** la variable → aucun en-tête → 401 → `false` **silencieux** (le `${...:-}` de `docker-compose.prod.yml:39` rend l'absence possible sans erreur) ; (ii) une valeur **différente** côté registre → 401 idem ; (iii) registre sans la clé → **503 partout** → tous les clients en `false`. Aucune de ces trois situations ne produit d'erreur visible (repli D13 muet), alors que ff3b §4.2 demandait 401/503 → `indisponible` (cache/grâce) et 404 → `refus`.
- **Atténuation réelle** : la route documente le choix comme volontaire (`route.ts:29-31` : « registre-cache classe tout non-2xx en refus → désactivation immédiate de l'option ») ; le 403 `statut/dateFin` (révocation) et le 404 (client supprimé) sont bien des `refus` **souhaités** ; et `docker-compose.test.yml`/dev n'utilisent pas cette route.
- **Confirmé :** `REGISTRE_SECRET` **toujours absent de tous les `*.yml`** (grep `CLES_API_CLE_INTERNE|REGISTRE_SECRET` sur `*.yml` → **1 seul match**, `docker-compose.prod.yml:39` pour `CLES_API_CLE_INTERNE`) alors qu'il est lu par `src/lib/modules-client.ts:148` — hors périmètre de correctif, **Info** ci-dessous.

**P2-1 — `clientId` non validé en uuid + `db.select()` sans `try/catch` → 500 non JSON · CORRIGÉ**
- Validation zod uuid **avant** toute lecture DB : `route.ts:32-34` (`z.string().uuid("clientId invalide")`), `route.ts:97-103` (`validerCorps` → **400** `{error}` si absent `route.ts:94-96` ou invalide `route.ts:100-102`).
- Les deux `db.select()` sont dans un unique `try` : `route.ts:105-152` → `catch` `route.ts:153-162` renvoie **503 JSON** `{error:"Service indisponible…}` sans stack (test `route.test.ts:188-201` : rejette en DB → 503 + `JSON.stringify(corps)` ne contient pas le détail interne).
- Le second reproche (« 404 `{statut}` hors convention ») est **aussi corrigé** : `route.ts:115-118` → `{ error: "Abonnement introuvable" }` (test `route.test.ts:119-126`). **Cf. P3-3.**

**P2-2 — `statut`/`dateFin` ignorés → fail-open d'activation après résiliation · CORRIGÉ**
- La route applique désormais un **fail-closed serveur** : `route.ts:40` (`STATUTS_ACTIFS = {"essai","actif"}`), `route.ts:124-135` (statut hors liste **ou** `dateFin < maintenant` → **403** `{error, statut, dateFin}`, **sans requête d'options** — test `route.test.ts:128-146` et `:148-166` avec `expect(dbMock.where).toHaveBeenCalledTimes(1)`).
- Côté appelant, le 403 est un `refus` → `false` (`registre-cache.ts:128-130,194-200`) : les extracteurs (`vitrine-portfolio`, `ged-activation`) ne peuvent plus recevoir `palier`/`options` d'une licence expirée. **Le fail-open structurel est fermé.**
- **Information résiduelle (Info)** : le corps `{statut, dateFin}` du 403 n'est pas lu par l'appelant (zod `registre-cache.ts:49-53` le tolère mais `extraire` ne le consomme pas) — sans effet sur le comportement.

### P3

**P3-1 — Aucune limitation de débit · PARTIELLEMENT CORRIGÉ (restant)**
- Présent : quota **en mémoire** 600/min, placé **après** la garde : `route.ts:59-73` (`consommerVerification`), `route.ts:81-91` (429 + `retry-after`), justification `route.ts:47-58` (l'appelant anonyme ne consomme aucune unité → pas de DoS du quota par flux sans clé).
- Reste : **pas** le `@/lib/limiteur` partagé (grep `limiteur` dans `route.ts` → **1 occurrence, commentaire `route.ts:45` uniquement, aucun import**) ; compteur **local au processus**, perdu au redémarrage et non partagé entre instances — limite **explicitement documentée** par le correctif (`route.ts:43-45`, « même modèle que `src/lib/limiteur.ts` »). L'oracle étant fermé et le débit désormais borné, je maintiens **P3** (non corrigé au sens « limiteur », mais le risque ff3b — « débit illimité de requêtes DB » — est réduit).

**P3-2 — Commentaires proxy · NON CORRIGÉ (restant)**
- `git diff -- src/proxy.ts` **vide** ; `proxy.ts:16` toujours **sans commentaire** la précédant (le commentaire `:17-18` précède `/api/brevo/reserver-envoi` `:19`) ; `proxy.ts:55-57` **texte inchangé**.
- **Nuance importante** : le motif du classement ff3b (« un commentaire qui certifie un garde-fou inexistant », `coord-audit-ff3b-licence-verifier.md:42`) est **infirmé par le code** : la route vérifie bien l'appelant (`route.ts:78-79`). Reste une imprécision (« même principe » pour trois mécanismes distincts) et le silence de `:16`. → **P3 maintenu, non corrigé à l'écriture.**

**P3-3 — Corps 404 hors convention · CORRIGÉ** : `route.ts:115-118` → `{ error: "Abonnement introuvable" }` ; aligné sur `route.ts:95,101,129,159`. Test `route.test.ts:119-126`.

**P3-4 — Alerte de supervision sur métrique jamais émise · NON CORRIGÉ (restant)**
- `monitoring/alerting-rules.yml:296-305` inchangé (commentaire `:297` « appel /api/licence/verifier échoue ») ; grep `appels_echecs|prom-client` sur `src/**/*.ts` → **0 occurrence** : toujours **aucun émetteur**. Aucun commit du lot T-048a ne touche `monitoring/`.

### Info

**I-1 — Aucun test unitaire de la route · CORRIGÉ**
- `src/app/api/licence/verifier/route.test.ts` **202 lignes / 10 tests** ajoutés par `f6251ce` : 401 sans en-tête, 401 clé fausse, 503 env absente, 400 absent, 400 uuid, 404, 403 `statut`, 403 `dateFin`, 200 complet, 503 DB — avec assertion « aucun appel DB avant la garde ». Modèle conforme à celui demandé (§4.I.6 de ff3b). + **2 tests** `registre-cache.test.ts` sur l'en-tête. (Je ne lance aucun test : interdit ; la mention « 28/28 tests » du `coord-log` n'est **pas** revérifiée ici.)
- **Couverture manquante (Info)** : aucun test du classement **401/503 → `refus`/`false`** côté appelant, ni du 429, ni du 403 → `false` dans `registre-cache`.

**I-2 — `abonnements.client_id` non indexée · NON CORRIGÉ (restant)**
- grep `INDEX|UNIQUE` sur `drizzle/*.sql` filtré `abonnements` → **0 index** sur `abonnements` (seuls `abonnements_modules…` et `abonnements_push…`) ; `schema.ts:128-145` toujours sans `unique()`/index sur `clientId` (contrairement à `options_abonnement` `schema.ts:168`). Chaque requête authentifiée → scan séquentiel (table petite).

**I-3 — Callers/docs à mettre à jour · PARTIELLEMENT CORRIGÉ (restant)**
- ✅ `scripts/smoke-tests.sh:373` : attend désormais **401** (au lieu de 400), avec commentaire `:368-372` sur 401/503 (f6251ce).
- ✅ `docs/runbook-deploiement-prod.md:303-306` : test manuel documenté **avec** l'en-tête `x-cle-interne` + « 401 sans en-tête » ; `:321-322` (« licence/verifier (401) »).
- ❌ `.env.example:80-87` **inchangé** : le commentaire ne parle que de `REGISTRE_URL`/`CLIENT_ID` et décrit `REGISTRE_SECRET` (« vérifié dans les routes store modules activer/executer ») ; **aucune mention** de `CLES_API_CLE_INTERNE` ni de `x-cle-interne` pour `/api/licence/verifier`, alors que c'est la variable réellement exigée.
- ⚠️ **Nouveau (Info)** : `smoke-tests.sh:373` attend **401**, or si `CLES_API_CLE_INTERNE` est absente **côté registre** la route répond **503** → smoke-test en échec. Signal utile (défaut visible), mais à connaître pour le diagnostic.

**I-4 — `startsWith` sans frontière de segment · NON CORRIGÉ (restant)** : `proxy.ts:73` + `proxy.ts:16` inchangés → `/api/licence/verifier-…` serait aussi public (aucune telle route).

**I-5 (nouveau) — Deux fichiers du périmètre modifiés non commités dans le working tree · À SIGNALER**
- `git status --porcelain` sur le périmètre : ` M src/lib/modules-client.ts` (+8 lignes, commentaire T-031) et ` M src/lib/registre-cache.ts` (+62/-10). Analyse du diff : ce sont les hunks **T-030** (`DUREE_REPLI_MANUEL_MS`, fail-closed borné du repli manuel, `registre-cache.ts:16-21,34-41,90-96,163-166,221-244`) et **T-031** (commentaire), **volontairement non commités** — `c0f1acb` le déclare mot pour mot (« Le travail T-030 reste non commité dans le working tree »), et `HEAD:src/lib/registre-cache.ts` ne contient **pas** `DUREE_REPLI_MANUEL_MS` (vérifié par `git show HEAD:…`).
- **Le hunk T-048a est intact dans les deux versions** (working tree `registre-cache.ts:110-116` ; HEAD : commentaire `T-048a` présent). **Aucun risque de double-application** sur T-048a.
- **Écart à signaler à COORD1** : `docs/lock-t030-registre-cache.md` affiche « tâche FAIT, QA vert, **commit 5c5e90d** », or `git show 5c5e90d:src/lib/registre-cache.ts` ne contient **pas** `DUREE_REPLI_MANUEL_MS` (5c5e90d n'a porté que les garde-fous T-030 « transport/réponse » : https, zod, TTL) → le volet « fail-closed borné » de T-030 est **toujours non commité** malgré un lock clôturé.

**I-6 (nouveau) — `REGISTRE_SECRET` toujours non câblé dans les `*.yml`** : grep → **0 match** dans `docker-compose.yml`, `docker-compose.prod.yml`, `docker-compose.test.yml`, `infra/*.yml`, alors qu'il est lu par `src/lib/modules-client.ts:148` et validé par `src/lib/env.ts:67`. Hors périmètre T-048a (le lot a choisi `CLES_API_CLE_INTERNE`, déjà câblé), mais la lacune ff3b §4.3 **n'a pas été levée** pour la chaîne `X-REGISTRE-SECRET` des routes `store/modules activer/executer`.

---

## 4. Recommandations (aucune appliquée — lecture seule)

1. **(P2-3, seul P1 restant du dossier ff3b côté non-régression)** Requalifer **401/503 en `indisponible`** dans `registre-cache.ts:128-130` (conserver `refus` pour 403/404, qui sont des décisions métier), **ou** au minimum corriger le commentaire `registre-cache.ts:110-113` qui annonce un repli D13 inexistant, et ajouter les 2 tests correspondants. Séquencement ff3b §4.4 toujours valide tant que la flotte n'est pas uniformément pourvue de la clé.
2. **(P3-2)** Corriger `src/proxy.ts` : commentaire décrivant le mécanisme réel sur l'entrée `:16` (clé interne `x-cle-interne`, cf. `route.ts:15-22`) et réécrire `:55-57` (les trois routes citées n'ont pas « le même principe »). Aucun lock actif sur ce fichier.
3. **(P3-1)** Rattacher la quota à `src/lib/limiteur.ts` (modèle Brevo) ou documenter explicitement la limite « par instance » dans le runbook ; **(P3-4)** émettre `midaserp_registre_appels_echecs_total` ou reprendre l'alerte sur un compteur existant avant de compter sur `RegistreInjoignable`.
4. **(I-2)** Migration **additive** créant un index sur `abonnements(client_id)` (et, si utile, une contrainte d'unicité) via `npm run db:generate`.
5. **(I-3)** Étendre `.env.example:80-87` à `CLES_API_CLE_INTERNE` + en-tête `x-cle-interne` pour `/api/licence/verifier` ; documenter le cas 503 du smoke-test.
6. **(I-5)** Faire trancher par COORD1 le sort du hunk **T-030 « fail-closed borné »** resté dans le working tree (commit séparé ou abandon) et corriger la mention `commit 5c5e90d` de `docs/lock-t030-registre-cache.md`.
7. **(I-6)** Câbler `REGISTRE_SECRET` dans les compose/provisioning pour la chaîne `modules-client` (lot distinct, hors périmètre ici).
8. **(Info couverture)** Compléter `registre-cache.test.ts` sur le classement 401/403/404/503 (le cœur du débat ff3b §4.2/§5 est **non testé**).

---

## 5. Bilan

**Verdict global : P1 CORRIGÉ** — la lecture cross-tenant non authentifiée sur `/api/licence/verifier` est fermée par une garde `x-cle-interne` en temps constant placée avant toute lecture de `clientId` et toute requête DB, l'oracle 400/404/403/200 est fermé pour les appelants anonymes, l'appelant est câblé, et les points P2-1 (uuid + try/catch), P2-2 (fail-closed `statut`/`dateFin`), P3-3 (convention 404) et I-1 (tests) sont corrigés.

**Décompte :** **0 P1 restant** (1 P1 sur 1 corrigé) · **1 P2** (P2-3 requalifié : 401/503 → `refus` = désactivation muette possible, réellement réduit par le câblage de `CLES_API_CLE_INTERNE` mais non traité à l'écriture) · **3 P3** (P3-1 partiel — quota mémoire sans `limiteur` ; P3-2 non corrigé — commentaires `proxy.ts:16`/`:55-57` ; P3-4 non corrigé — alerte sur métrique non émise) · **6 Info** (I-1 corrigé, I-2, I-3 partiel, I-4, + I-5 working-tree T-030 non commité, + I-6 `REGISTRE_SECRET` non câblé).

**Bilan : 0 P1 / 1 P2 / 3 P3 / 6 Info**
