# Vérification post-fix — `src/app/api/store/modules/mes-abonnements/route.ts` (2ᵉ passe, ff3b)

- **Audit d'origine** : `docs/coord-audit-ff3b-autorisation.ts.md` (ff3b), P1 « lecture cross-tenant, famille `licence/verifier` ».
- **Nature** : vérification en lecture seule. Aucun code écrit, aucun npm/test lancé.
- **Date** : 2026-12-31.

## Périmètre

| Fichier | Rôle |
|---|---|
| `src/app/api/store/modules/mes-abonnements/route.ts` | cible de la vérification |
| `src/app/api/store/modules/[slug]/activer/route.ts` | comparaison sœur (lecture) |
| `src/app/api/store/modules/[slug]/executer/route.ts` | comparaison sœur (lecture) |
| `src/app/api/licence/verifier/route.ts` | comparaison post-fix T-048a (lecture) |
| `src/lib/cle-interne.ts` | helper de garde S2S |
| `src/lib/modules-client.ts` | appelant concerné (lecture + `git diff` WT) |
| `src/lib/registre-cache.ts` | appelant sœur post-fix (grep lecture) |
| commits `f6251ce`, `c0f1acb` | `git show --stat` (lecture) |

Exclus : toute écriture hors `docs/coord-audit-ff3b-mes-abonnements-postfix.md`, npm/tests, zones `contacts|documents|prospection|support|sav|webhooks|vitrine|store/panier|finance lot25`, `src/lib/auth.ts`.

### Étape 1 — mémoire
`wmic OS get FreePhysicalMemory /Value` → **`FreePhysicalMemory=8428016`** (≈ 8,0 Go libres) — largement suffisant.

### Étape 2 — locks et working tree
- `git status --porcelain` : **la route cible n'est PAS modifiée dans le working tree** (aucun fix en cours sur le fichier). En revanche `src/lib/modules-client.ts` et `src/lib/registre-cache.ts` sont modifiés en WT — `git diff` sur `modules-client.ts` : **uniquement un commentaire ajouté (T-031)**, aucun en-tête secret ajouté ; `registre-cache.ts` : hunk T-030 + hunk x-cle-interne déjà décrits par `c0f1acb` (pas lié à `mes-abonnements`).
- Locks couvrant la route :
  - `docs/lock-audit-hdz4-mes-abonnements.md` → **statut : libéré** (2026-12-30T19:03:40+01:00, cf. aussi `docs/lock-rapport-bus-horodatages-20261230.md:79`).
  - `docs/lock-audit-modules-client-postfix.md` (cible : `modules-client.ts` + la route) → **statut : libéré** (« libéré le 16:02 — audit P1 livré », lignes 9-10).
  - Aucun autre `docs/lock-*.md` actif ne couvre la route (grep `mes-abonnements` sur `docs/lock-*.md` : 5 matches, tous libérés ou en simple contexte de lecture).
- → **Pas de lock actif** : la vérification peut continuer.

## Verdict P1 : **TOUJOURS OUVERT — NON CORRIGÉ**

La route `GET /api/store/modules/mes-abonnements` est restée **inchangée depuis son commit d'origine** (`1d76de4 feat: interface client des modules actifs` — unique commit `git log --oneline -- <chemin>`).

Preuves (fichier:ligne) :

1. **Aucune garde avant lecture DB** — `src/app/api/store/modules/mes-abonnements/route.ts:12-16` : seul contrôle = présence du paramètre `clientId` en query string (400 si absent). Ensuite, requête DB directe (lignes 18-33). Aucun `refuserSiCleInterneInvalide`, aucun `x-cle-interne`, aucun `x-registre-secret`, aucun `timingSafeEqual`, aucun en-tête `X-CLIENT-ID`.
2. **Comparaison avec les sœurs `activer`/`executer`** : celles-ci exigent le secret partagé *avant toute lecture* — `activer/route.ts:16-26` (503 si `REGISTRE_SECRET` absent, 401 sinon) **et** l'identité de l'appelant `X-CLIENT-ID` (`activer/route.ts:34-40`), avec vérification anti-IDOR cross-tenant `deploiement.clientId === clientIdAppelant` (`activer/route.ts:85-90`, redondante `98-107`); symétriquement `executer/route.ts:26-35`, `41-47`, `68-70`, `156-162`. `mes-abonnements` n'a **aucun** de ces trois verrous.
3. **Comparaison avec `licence/verifier` post-fix (T-048a)** : `licence/verifier/route.ts:6` importe `refuserSiCleInterneInvalide`, appelé **tout en tête** du handler (`licence/verifier/route.ts:78-79`), oracle fermé documenté (lignes 24-31), quota après garde (lignes 47-52). `mes-abonnements` n'a rien de tout cela : le correctif T-048a **ne l'a pas couverte**.
4. **Commits annoncés** : `f6251ce` (T-048a : `licence/verifier/route.ts`, `route.test.ts`, `registre-cache.ts`, docs, smoke-tests) et `c0f1acb` (retrait du hunk T-030) — **aucun des deux ne touche `mes-abonnements/route.ts`** (`git show --stat` des deux commits ; la route n'apparaît dans aucun).
5. **L'appelant reste « à câble »** — `src/lib/modules-client.ts:113-117` : `fetch(urlRegistre + "/api/store/modules/mes-abonnements?clientId=…")` **sans aucun en-tête de secret** (ni `x-cle-interne`, ni `X-REGISTRE-SECRET`), alors que `registre-cache.ts:115-116` envoie désormais `x-cle-interne` pour `licence/verifier`, et que `executerModuleDistant` (`modules-client.ts:160-171`) envoie `X-CLIENT-ID` + `X-REGISTRE-SECRET`. La famille est donc incohérente : `mes-abonnements` est la seule sœur sans authentification.

### Données exposées (cross-tenant confirmé)
La route renvoie, pour **n'importe quel `clientId` fourni par l'appelant**, les colonnes `slug`, `nom`, `description`, `categorie` des modules `abonnementsModules.actif = true` joints à `modules.statut = "approuve"` (`route.ts:18-33`).

- Ce **n'est pas** le statut/palier/`dateFin` d'abonnement (champs `abonnements` non sélectionnés ici — le P1 de l'audit visait la famille, la gravité réelle est légèrement moindre que `licence/verifier` qui expose l'état contractuel) ;
- mais c'est bien une **lecture cross-tenant** : l'appelant non authentifié apprend quels modules un client tiers a réellement souscrits (info commerciale/stratégique : périmètre fonctionnel d'un concurrent, clients « monétisés » sur telle capacité), sans session ni secret.
- **Oracle** : `clientId` valide + souscriptions actives → tableau non vide ; `clientId` inexistant ou sans abonnement actif → `[]` (200). L'absence de garde + l'absence de quota permettent l'énumération à grande échelle des abonnements de tous les `clientId` du registre.

## Constats restants

### P2 (2)
1. **P2-1 — Appelant non câblé (blocage du correctif)** : `src/lib/modules-client.ts:113-117` n'envoie aucun secret. Ajouter la garde côté route **sans** modifier l'appelant ferait basculer la page « Modules actifs » du conteneur client en repli `erreur_inconnue` (D13 non bloquant → dégradation silencieuse, jamais d'erreur). Le correctif doit toucher les deux bouts, comme T-048a l'a fait pour `registre-cache.ts`.
2. **P2-2 — Aucun quota/rate-limit sur une route publique** : `licence/verifier` pose un quota 600/min *après* la garde (`licence/verifier/route.ts:59-73`); `mes-abonnements` n'en a aucun, ce qui laisse une énumération massive possible même après ajout d'une garde si la clé partagée venait à fuiter. (À traiter en complément du correctif, ou en P3 selon l'arbitrage du coordinateur.)

### P3 (2)
1. **P3-1 — Aucun test de route** : `glob src/app/api/store/modules/**/*.test.ts` ne retourne pas de `mes-abonnements/route.test.ts` (seuls `signalements/[signalementId]`, `[slug]`, `[slug]/revue`, `[slug]/activer` existent). `licence/verifier/route.test.ts` (202 lignes, ajouté par `f6251ce`) et `activer/route.test.ts` servent de modèles : 401 sans en-tête, 503 si clé absente, 200 avec clé.
2. **P3-2 — Divergence de mécanisme de secret dans la famille** : `activer`/`executer` utilisent `x-registre-secret` + `X-CLIENT-ID` (`activer/route.ts:23-26,34-40`), `licence/verifier` utilise `x-cle-interne` (`verifier/route.ts:78`). Le correctif devra choisir (voir ci-dessous) et documenter l'arbitrage.

### Info (4)
1. **Info-1 — Locks** : les deux locks couvrant la route sont libérés (`lock-audit-hdz4-mes-abonnements.md:8`, `lock-audit-modules-client-postfix.md:9-10`) ; périmètre libre.
2. **Info-2 — Aucun fix en cours** : la route n'est pas modifiée dans le working tree ; le seul diff WT sur `modules-client.ts` est un commentaire T-031 (`git diff`), pas un début de câblage de secret.
3. **Info-3 — Commits T-048a hors sujet pour cette route** : `f6251ce` + `c0f1acb` ne modifient ni la route ni son appelant ; l'unique commit de la route reste `1d76de4`.
4. **Info-4 — Mémoire** : `FreePhysicalMemory=8428016` Ko (≈ 8,0 Go) au démarrage de la passe.

## Correctif minimal proposé (texte — aucune écriture effectuée)

Deux options cohérentes avec la famille ; l'option A est la plus fidèle au fix T-048a déjà en place et réutilise l'helper existant :

**Option A (recommandée — patron `licence/verifier` / T-048a)**
1. Côté route `mes-abonnements/route.ts` : en tête du handler `GET`, avant tout accès aux `searchParams` et avant la requête DB, appeler `const refus = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE"); if (refus) return refus;` (import depuis `@/lib/cle-interne`). Cela donne : 503 si la variable n'est pas configurée sur le registre, 401 sinon, **temps constant**, aucun renseignement (ni existence de `clientId`) avant la garde — oracle fermé aligné sur `verifier/route.ts:78-79`.
2. Côté appelant `modules-client.ts` (`listerModulesSouscritsDistant`, vers ligne 114) : lire `process.env.CLES_API_CLE_INTERNE` et l'ajouter aux en-têtes du `fetch` (`"x-cle-interne": cleInterne`) **seulement si présent**, exactement comme `registre-cache.ts:115-116` ; si absent, laisser l'appel tel quel (le registre renverra 401/503 → repli `erreur_inconnue` D13, jamais d'exception).

**Option B (patron `activer`/`executer`)** : exiger `x-registre-secret` (503/401, comparaison — idéalement via `timingSafeEqual` car `activer/route.ts:24` compare en clair, cf. P2-2) **et** exiger l'en-tête `X-CLIENT-ID`, puis contrôler `clientIdAppelant === clientId` de la query (anti-IDOR cross-tenant), avant la lecture DB. L'appelant enverrait `X-REGISTRE_SECRET` + `X-CLIENT-ID` comme le fait déjà `executerModuleDistant` (`modules-client.ts:164-168`).

3. Dans les deux cas : ajouter `route.test.ts` (401 sans en-tête, 503 clé absente, 200 avec clé + `clientId` valide, 400 `clientId` manquant *après* la garde) sur le modèle de `licence/verifier/route.test.ts` et `activer/route.test.ts`.
4. Arbitrage à trancher par COORD1 : unifier la famille sur un seul mécanisme (A : `x-cle-interne` partout S2S ; B : `x-registre-secret` partout store/modules) — l'état actuel à deux mécanismes est la racine de cette omission.

## Recommandations

1. Traiter ce P1 comme un **blocage jumeau de T-048a** : route + appelant + test dans le même commit (leçon `f6251ce` : câler l'appelant dans le même lot, sinon dégradation silencieuse D13).
2. Vérifier, après correctif, qu'aucune autre route `src/app/api/store/modules/*` hors périmètre `activer|executer` n'appelle `abonnementsModules` sans garde (la famille compte aussi `[slug]/route.ts`, `commandes`, `signalements`, `proposer`, `revue` — hors périmètre de cette passe, audits séparés en cours : locks `lock-audit-store-modules-commandes`, `lock-audit-4b17-page-store-*`).
3. Documenter dans `docs/architecture-registre-client.md` la liste exhaustive des routes S2S registre et de leur en-tête de garde (déjà partiellement fait par `f6251ce`), pour éviter qu'une troisième route de la famille n'échappe à la prochaine vague.
4. Envisager le quota (P2-2) comme complément optionnel, après la garde seulement — jamais avant (leçon `verifier/route.ts:47-52`).

---

**Verdict final : TOUJOURS OUVERT (P1 inchangé depuis `1d76de4` ; T-048a non étendu à cette route).**
**1 P1 / 2 P2 / 2 P3 / 4 Info.**
