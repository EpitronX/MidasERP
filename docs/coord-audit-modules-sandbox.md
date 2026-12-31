# Audit sécurité — `src/lib/modules-sandbox.ts` (VAGUE A, lecture seule)

- **Périmètre** : `src/lib/modules-sandbox.ts` + routes d'appel directes (`src/app/api/modules/[id]/executer/route.ts`, `src/app/api/store/modules/[slug]/executer/route.ts`, relais conteneur `src/app/api/modules-actifs/[slug]/executer/route.ts`) + `src/lib/modules-sandbox.test.ts` ; cohérence `src/lib/modules-client.ts`, `src/lib/registre-cache.ts`, `src/lib/modules-capacites.ts`, dépôt binaire `src/app/api/modules/[id]/wasm/route.ts`.
- **Écriture** : CE FICHIER UNIQUEMENT. **Aucune modification de `src/**`, aucun commit, aucun lint/build/test.**
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).
- **Contrôles préalables** :
  - Mémoire (R2) : `wmic OS get FreePhysicalMemory /Value` → **9 439 408 KB** (> 1 300 000 KB) → GO.
  - Lock : `docs/lock-audit-c411-modules-sandbox.md` → **statut : libéré** (« libéré le 2026-12-30T17:55:00+01:00 — audit P1 livré ») → GO. Aucun autre `docs/lock-*.md` ne couvre ce périmètre (re-scan : les locks actifs cités par les rapports voisins portent sur `limiteur.ts`, `chatter-stockage.ts`, `traduction.ts`, `diffusion.ts`, `modeles-questionnaires.ts`, `modules-client.ts`, `drizzle/0022`, `moyens-documents`… — pas sur `modules-sandbox`).
- **Modèle** : `opencode-go/mimo-v2.6-flash`.
- **Nature** : audit indépendant ; recoupe partiellement l'audit `c411` (SB1–SB11, rapport `docs/coord-20261230-160431-c411-report.md`) — **confirmations apportées ci-dessous avec preuves SDK à l'appui**, plus de nouveaux constats (N1–N6).

---

## 1. FAITS (état des lieux)

1. **La sandbox** (`modules-sandbox.ts`) charge un binaire WASM déposé par l'administrateur et l'exécute via `@extism/extism` **2.0.0-rc13** (vérifié : `node_modules/@extism/extism/package.json` → `version = "2.0.0-rc13"`), avec les options : `useWasi: false`, `allowedHosts: []`, `allowedPaths: {}`, `memory: { maxPages: 16 }`, `timeoutMs: 2000`, `functions: construireFonctionsHote(...)`.
2. **Aucun code non fiable n'est chargé côté Node** : pas de `eval`, pas de `new Function`, pas d'`import()` dynamique dans `modules-sandbox.ts` (fichier de 91 lignes intégralement lu : seules importations `@extism/extism` (2, un type) et `./modules-capacites`). Le « sandbox » est une **sandbox WASM**, pas un exécuteur de JS arbitraire.
3. **Deux portes d'entrée** vers `executerModule` (grep `executerModule\(` dans `src/` = 3 occurrences : définition + 2 routes) :
   - **test admin** `POST /api/modules/[id]/executer` — `verifierDroit(request, "modules", "ecriture")` (L25), version `statut='approuve'` exigée (L42-50), contexte fictif `{ nomClient: "Client de test", sousDomaine: "test" }` (L66) ;
   - **exécution S2S** `POST /api/store/modules/[slug]/executer` — `REGISTRE_SECRET` **fail-closed** (L26-31 → 503 si absent), secret comparé (L32-35), `X-CLIENT-ID` obligatoire (L41-47), anti-IDOR corps↔en-tête (L68-70) **et** déploiement↔appelant (L160-162), module `approuve` (L83-88), **abonnement actif** exigé (L90-106), version approuvée + `wasmChemin` non nul (L108-135).
   - Relais côté conteneur client `POST /api/modules-actifs/[slug]/executer` : session obligatoire (L20-23), délègue à `executerModuleDistant`.
4. **Frontière de confiance** : le binaire exécuté n'est **jamais** celui soumis par l'auteur — il est déposé par l'admin via `POST /api/modules/[id]/wasm` (L19-23 commentaire, L28 `verifierDroit`, L33-45 version approuvée exigée), contrôlé (magic bytes `\0asm` L60-62, 10 Mo max L13/L52-57), écrit **hors de `public/`** dans `path.join(process.cwd(), "wasm-modules")` (L17/L67). Les capacités exécutées proviennent de la **DB** (`modules_versions.capacites_approuvees` de la version approuvée), pas du binaire : le guest ne peut pas se déclarer plus de privilèges que la revue.
5. **Dégradation** : côté client, `modules-client.ts` est strictement D13 (https imposé L147-149, `AbortSignal.timeout(5000)` L162, réponse zod `strict` L166-185, repli `erreur_inconnue` borné 1000 car. L74-76) ; l'UI (`module-actif.tsx`) a un dictionnaire de raisons et un `catch` général → **jamais d'erreur bloquante pour l'application**.
6. **Test** : `modules-sandbox.test.ts` = **3 tests**, uniquement sur `construireFonctionsHote` (vide / approuvée / inventée). **Aucun test d'`executerModule`** (grep import dans `*.test.ts` = 0) → le contrat timeout/mémoire n'est jamais exercé en CI.

---

## 2. CONSTATS

### P1

#### P1-1 — La borne de temps n'existe pas : `timeoutMs` sans `runInWorker` → **toute exécution de module échoue** (500), et le correctif naïf ouvre une boucle infinie

- **Lignes exactes** : `src/lib/modules-sandbox.ts:62` (`await createPlugin(` **hors** du `try` dont l'ouverture est `:74`), `:69` (`timeoutMs: 2000`), `:65-67` (aucun `runInWorker`).
- **Preuve SDK** (`node_modules/@extism/extism/dist/esm/mod.js`) :
  - `:3059` `opts.runInWorker ??= false;`
  - `:3071` `opts.timeoutMs = opts.timeoutMs || manifestOpts.timeoutMs || null;`
  - `:3086-3090` :
    ```js
    if (opts.timeoutMs && !opts.runInWorker) {
      throw new TypeError(
        '"timeout" requires "runInWorker: true". Call timeouts are only available to plugins running in a worker.',
      );
    }
    ```
  - `:3119` `return (opts.runInWorker ? createBackgroundPlugin : createForegroundPlugin)(...)`.
- **Chaîne de panne confirmée** : `createPlugin` **throw avant** le `try` de `modules-sandbox.ts:74` → l'exception **n'est jamais convertie** en `{ succes: false, erreur }` → elle remonte aux deux routes qui l'appellent **hors try/catch** (`api/modules/[id]/executer/route.ts:61` et `api/store/modules/[slug]/executer/route.ts:173`, le `try` de cette dernière se termine à `:171`) → **500 non structuré sur les deux portes**. Le contrat `ResultatExecutionModule` (`modules-sandbox.ts:43`) n'est donc jamais tenu en pratique.
- **Conséquence D13 masquée** : côté conteneur, ce 500 devient `erreur_inconnue` (`modules-client.ts:168-173` : corps non-JSON → `corpsErreurSchema` échoue → défaut) → l'utilisateur voit « Une erreur inattendue est survenue » (`module-actif.tsx:15-16`) : **une panne totale de la fonctionnalité modules est dégradée en « incident transitoire »**, exactement le scénario que l'AGENTS.md demande de rendre _explicite_.
- **Face sombre du correctif** : retirer `timeoutMs` « pour faire passer » le code rétablit le foreground plugin (`ForegroundPlugin`, `mod.js:2354`) dont `call` exécute le guest **de façon synchrone sur le thread principal** (`mod.js:2392` : `this.#suspendsOnInvoke ? await promising(func) : func()` ; `mod.js:2401-2405`) : **une boucle infinie d'un module WASM bloque l'intégralité du processus Node** (pas seulement la requête), sans aucun timeout possible en foreground. Le rapport `c411` l'a noté SB1 ; **confirmé ici ligne SDK par ligne SDK**.
- **Risque** : (a) fonctionnalité modules **100 % cassée** aujourd'hui ; (b) si corrigée naïvement → **DoS total du registre central** (tous les clients) par un module approuvé défaillant/malin, déclenché par n'importe quel utilisateur connecté.
- **Correction attendue** : `runInWorker: true` + englober `createPlugin` dans le `try` (+ vérifier `CAPABILITIES.hasWorkerCapability`, `mod.js:3091-3095`, et le coût worker par appel) + test avec un vrai wasm.

#### P1-2 — Les deux garanties de ressources documentées sont fausses : pas de timeout **et** pas de plafond mémoire linéaire guest

- **Lignes exactes** : `src/lib/modules-sandbox.ts:68` (`memory: { maxPages: 16 }, // 16 * 64 Ko = 1 Mo…`) et `:69` (`timeoutMs: 2000`), commentaire `:48` (« avec un temps d'exécution et une mémoire bornés »).
- **Preuve mémoire** (`mod.js`) : `maxPages` n'est appliqué **que** dans `HostContext.alloc` (`:753-768`) qui plafonne les **blocs hôte** (entrée/sortie transportées) — or `WebAssembly.instantiate(module, instantiationImports)` (`:2598`) est appelé **sans aucune limite** : la mémoire linéaire du guest n'est bornée que par le `maximum` de la section `memory` du binaire (absent ou grand ⇒ `memory.grow` libre jusqu'à l'OOM). Le SDK ne lit `opts.memory` que pour le HostContext (`:3115` → `:456`).
- **Nuance honnête (arbitrage)** : le cap hôte **fonctionne réellement** (1 MiB de transport total, `mod.js:757-766` retourne `0n` au-delà), donc l'entrée/sortie est bornée ; l'exposition à l'OOM demande un binaire **approuvé et déposé par l'admin** (frontière de confiance intacte). C'est pourquoi je classe **P2 pour le volet mémoire** et **P1 pour le volet temps** (voir P1-1), **contrairement au rapport c411 qui notait SB2 en P1** → **arbitrage demandé à COORD1 (Q1)**.
- **Risque** : OOM du conteneur registre (multi-clients) par un module approuvé dont le guest alloue beaucoup (bug ou `memory.grow`), sans journal ni message — dégradation non structurelle.

### P2

#### P2-1 — Hache d'intégrité du binaire calculée mais **jamais vérifiée** à l'exécution

- **Lignes exactes** : `src/app/api/modules/[id]/wasm/route.ts:64` (hache calculée) et `:71` (stockée) ; `src/db/schema.ts:343` (colonne) ; **grep `wasmHacheSha256` dans `src/` = 2 occurrences seulement** (aucune lecture) ; `modules-sandbox.ts` (91 lignes lues) : **aucun `createHash`, aucune re-vérification** ; les deux routes lisent le fichier brut (`executer/route.ts:59`, `store/…/executer/route.ts:165`).
- **Preuve** : ci-dessus (grep). Confirmé indépendamment par y9ra (P2-5) et k7q2.
- **Risque** : altération du fichier entre dépôt et exécution (volume, restauration, accès hôte, remplacement manuel) **indétectable** ; le contrat du schéma (« hash SHA-256 du binaire ») est en faux.

#### P2-2 — Aucun rate-limit, aucun plafond d'exécution, recompilation wasm **à chaque appel**

- **Lignes exactes** : aucune des 3 routes n'importe `src/lib/limiteur.ts` (grep `limiteur` : 0 occurrence dans `api/modules/[id]/executer`, `api/store/modules/[slug]/executer`, `api/modules-actifs/[slug]/executer`) ; ni `limiteur-api-publique`.
- **Preuve coût** : `mod.js:482/487` `module = await WebAssembly.compile(data)` est appelé à **chaque** `createPlugin` (donc à chaque requête, jusqu'à 10 Mo de binaire, `wasm/route.ts:13`), puis `:2598` `WebAssembly.instantiate` → **aucun cache inter-requêtes**.
- **Plafond de palier tarifaire** : grep `quota|palier|plafond` dans `src/` → **aucun compteur lié aux exécutions de modules** (seuls Brevo et SAV ont des plafonds : `schema.ts:90-95`). Il n'y a donc **rien à court-circuiter** : le « garde-fou palier » **n'existe pas** pour les modules → exécutions illimitées pour tout abonné actif (et pour l'admin, en test).
- **Risque** : déni de service / coût CPU mémoire par spam d'exécutions (admin authentifié, ou conteneur client avec `REGISTRE_SECRET`, ou tout utilisateur connecté via le relais conteneur) ; amplification × taille du binaire.

#### P2-3 — `await request.json()` **hors try** dans la porte conteneur → JSON malformé = **500** (violation « jamais de 500 »)

- **Lignes exactes** : `src/app/api/modules-actifs/[slug]/executer/route.ts:27` (sans `try/catch`, contrairement à ses deux homologues registre `api/modules/[id]/executer/route.ts:30-35` et `store/…/executer/route.ts:51-63` qui renvoient 400).
- **Risque** : un simple corps invalide déclenche une erreur 500 non structurée côté client ; l'UI la masquera en « erreur inattendue » (`module-actif.tsx:63-66` : `reponse.json().catch(() => null)` → `erreur_inconnue`).

#### P2-4 — Messages d'erreur internes bruts relayés jusqu'à l'utilisateur final + `entree` non bornée

- **Lignes exactes** :
  - `modules-sandbox.ts:87` `erreur: erreur instanceof Error ? erreur.message : …` (message SDK brut, ex. `Plugin-originated error: …`, `memory limit exceeded …`) → 422 (`executer/route.ts:69-70`, `store/…/executer/route.ts:184-185`) ;
  - `store/…/executer/route.ts:185` renvoie `{ error: resultat.erreur }` → `modules-client.ts:168-173` le propage s'il fait ≤ 1000 car. → `modules-actifs/…/executer/route.ts:39` `{ error: resultat.raison }` → `module-actif.tsx:21-23` : `` `Ce module n'a pas pu être lancé : ${brut}` `` — **affichage du brut** ;
  - `entree: z.unknown().optional()` : `validation.ts:580` et `executionSchema` des routes `api/modules/[id]/executer/route.ts:13` et `modules-actifs/…/executer/route.ts:9` → **aucune borne de taille/profondeur**, aucun contrôle `Content-Length` → corps JSON parsé en mémoire **avant** toute validation (le cap 1 MiB de la sandbox ne s'applique qu'ensuite, au transport hôte).
- **Risque** : fuite d'information de diagnostic (états de config, messages internes du runtime) ; mémorisation d'un corps massif (DoS léger). Confirmation des constats r9en (P2-1/P2-3) et 310d.

#### P2-5 — Erreurs de `createPlugin` (binaire corrompu, imports WASI manquants, capacité worker absente) hors `try` → 500 au lieu du contrat `{succes:false}`

- **Lignes exactes** : `modules-sandbox.ts:62-72` (création) vs `:74` (`try`) ; appelants hors try (voir P1-1).
- **Preuve** : `mod.js:3063-3101` (toWasmModuleData + contrôles d'options, tous susceptibles de throw) et `mod.js:2598` (instantiation) sont exécutés dans `createPlugin`, donc **avant** le `try`.
- **Risque** : un binaire commençant par `\0asm` mais invalide (admisible par `wasm/route.ts:60-62` qui ne vérifie que les 4 premiers octets) produit un **500** à chaque exécution, au lieu d'une erreur 422 exploitable.

### P3

#### P3-1 — Filtrage des capacités **silencieux** + invariant « liste ↔ fonction hôte » non vérifié

- **Lignes exactes** : `modules-sandbox.ts:27-31` (`.filter(… includes …)` sans `console.warn` ni erreur) ; `:35-38` (`lire_identite_client` codée **en dur** ; toute capacité ajoutée à `CAPACITES_DISPONIBLES` — `modules-capacites.ts:8-13` — **sans** fonction hôte correspondante reste inerte).
- **Risque** : (a) retrait silencieux d'une capacité déjà approuvée en DB → module tourne **sans** la fonction promise, sans code d'erreur (fail-closed mais non diagnostiquable) ; (b) capacité ajoutée à la liste = validation zod + coche de revue passées, mais exécution sans effet. Aucun test du couplage (`modules-sandbox.test.ts` ne teste que le filtrage).
- **Lien** : confirmation des constats 4b17 (P1-2/P2-1/P2-2) — **non arbitré à ce jour** (Q2).

#### P3-2 — Aucun test d'`executerModule` : le P1 est invisible en CI

- **Lignes exactes** : `modules-sandbox.test.ts:1-21` (import unique `construireFonctionsHote`, L2 ; 3 `it` L7/L12/L17). Grep `executerModule(` dans `src/**/*.test.ts` = **0**.
- **Risque** : la rupture P1-1 (contrat SDK) n'est détectée ni par les tests ni par le lint ; toute régression future sur le contrat timeout/mémoire passe inaperçue.

#### P3-3 — `finally { await plugin.close() }` peut masquer le résultat ; `readFile` non protégé côté admin

- **Lignes exactes** : `modules-sandbox.ts:88-90` (un rejet de `close()` **remplace** la valeur retournée → rejet non structuré) ; `api/modules/[id]/executer/route.ts:59` (`await readFile(version.wasmChemin)` hors try → ENOENT = 500 ; la route jumelle store le protège mais renvoie un 500 générique `:166-170`).
- **Risque** : 500 non structurels sur des cas de figure courants (fichier manquant après restauration de volume).

#### P3-4 — La route admin de test ignore le `statut` du **module** (seulement celui de la version)

- **Lignes exactes** : `api/modules/[id]/executer/route.ts:42-50` (filtre `moduleId + statut='approuve'` sur `modulesVersions`, **jamais** `modules.statut`) vs `store/…/executer/route.ts:83-88` (qui exige `m.statut === "approuve"`).
- **Risque** : un module suspendu/retiré reste exécutable par l'admin en test — dégradation bornée (admin only) d'où P3.

#### P3-5 — `wasmChemin` issu de la DB non re-validé contre `DOSSIER_WASM` à l'exécution

- **Lignes exactes** : `executer/route.ts:59`, `store/…/executer/route.ts:165` (`readFile(version.wasmChemin)` tel quel) vs `wasm/route.ts:17,67,71` (seul point d'écriture, chemin contraint).
- **Risque** : aucune défense en profondeur si la colonne est corrigée en DB (lecture de fichier arbitraire par l'admin via la route de test). Confiance DB assumée mais non réaffirmée.

#### P3-6 — Écriture fichier **avant** la mise à jour DB au dépôt

- **Lignes exactes** : `wasm/route.ts:67` (`writeFile`) puis `:69-73` (`update`) : si l'update échoue → fichier orphelin sur le volume (pas de cohérence transactionnelle, pas de nettoyage).
- **Risque** : accumulation d'ordures sur le volume ; aucun impact de sécurité direct.

### Info (positifs confirmés / écarts de doc)

- **I1 — Échappement FS/réseau/env : absent.** `useWasi: false`, `allowedHosts: []`, `allowedPaths: {}` (`modules-sandbox.ts:65-67`) ; le SDK refuse de fait tout appel HTTP (`allowedHosts` vide ⇒ pas de `fetch` hôte autorisé, `mod.js:3079-3085`) et tout WASI (pas d'accès disque ni d'env). Aucun `eval`/`Function`/`import()` dans le fichier. **Aucune capacité n'expose la base, le FS ou le réseau** (`modules-capacites.ts:1-13` : une seule capacité, lecture de l'identité du client courant, `modules-sandbox.ts:35-38`).
- **I2 — Volume WASM cohérent** : `path.join(process.cwd(), "wasm-modules")` (`wasm/route.ts:17`) = `/app/wasm-modules` avec `WORKDIR /app` (`Dockerfile:79`, standalone) = montage `wasm_modules_data:/app/wasm-modules` (`docker-compose.yml:99`, `:164` en `ro` pour le cron). **AGENTS.md indique `/wasm-modules`** → écart de documentation à corriger (le code est juste).
- **I3 — Route conteneur en `obtenirSession` plutôt que `verifierDroit`** (`modules-actifs/…/executer/route.ts:20`) : écart avec la convention AGENTS.md mais **documenté et justifié** (`:12-15` : le module n'expose que ses capacités approuvées) ; seule session exigée, pas de table touchée.
- **I4 — Frontière client/registre cohérente** : `modules-client.ts` (https, timeout 5 s, zod strict, replis nommés) rejoint l'esprit de `registre-cache.ts` (repli D13 + TTL + échec explicite) **à la différence près et volontaire** documentée `modules-client.ts:5-10` : pas de cache pour une sortie produite à la demande → échec explicite, jamais de valeur périmée.
- **I5 — Tests existants du relais** : `modules-client.test.ts` couvre `executerModuleDistant` (≈12 cas, L237-390) ; en revanche **0 test** de la route registre d'exécution et 0 test d'intégration du sandbox.

---

## 3. RÉSUMÉ DES GRAVITÉS

| ID   | Grav.          | Ligne(s)                                                              | Constat en une phrase                                                                                                                                          |
| ---- | -------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1-1 | **P1**         | `modules-sandbox.ts:62,69,74` + SDK `mod.js:3086-3089`                | `timeoutMs` sans `runInWorker` → TypeError hors `try` → **500 sur les 2 portes**, fonctionnalité morte ; correctif naïf = boucle infinie sur thread principal. |
| P1-2 | **P1/P2 (Q1)** | `modules-sandbox.ts:48,68` + `mod.js:753-768,2598`                    | Garantie « mémoire bornée » fausse pour la mémoire **linéaire** guest (seul le transport hôte est plafonné) → OOM possible.                                    |
| P2-1 | P2             | `wasm/route.ts:64,71` ; `schema.ts:343`                               | Hache WASM **jamais vérifiée** à l'exécution (2 occurrences dans tout `src/`).                                                                                 |
| P2-2 | P2             | 3 routes d'exécution (0 import `limiteur`) + `mod.js:482,2598`        | Aucun rate-limit, aucun plafond de palier pour les modules, recompilation ≤10 Mo **par appel**.                                                                |
| P2-3 | P2             | `modules-actifs/[slug]/executer/route.ts:27`                          | `request.json()` hors `try` → JSON invalide = **500**.                                                                                                         |
| P2-4 | P2             | `modules-sandbox.ts:87` → `module-actif.tsx:22` ; `validation.ts:580` | Messages internes bruts affichés à l'utilisateur + `entree` non bornée.                                                                                        |
| P2-5 | P2             | `modules-sandbox.ts:62-72` vs `:74`                                   | Erreurs de création du plugin (binaire invalide) hors `try` → 500 au lieu de `{succes:false}`.                                                                 |
| P3-1 | P3             | `modules-sandbox.ts:27-31,35-38`                                      | Filtrage capacités silencieux + invariant liste↔hôte non vérifié.                                                                                              |
| P3-2 | P3             | `modules-sandbox.test.ts:1-21`                                        | 0 test d'`executerModule` → P1 invisible en CI.                                                                                                                |
| P3-3 | P3             | `modules-sandbox.ts:88-90` ; `executer/route.ts:59`                   | `close()`/`readFile` non protégés → 500 parasites.                                                                                                             |
| P3-4 | P3             | `api/modules/[id]/executer/route.ts:42-50`                            | `modules.statut` non vérifié (admin only).                                                                                                                     |
| P3-5 | P3             | `executer/route.ts:59` ; `store/…:165`                                | `wasmChemin` non re-validé contre `DOSSIER_WASM`.                                                                                                              |
| P3-6 | P3             | `wasm/route.ts:67` vs `:69-73`                                        | Écriture fichier avant update DB.                                                                                                                              |

**Contrôles demandés — synthèse** :

- _Échappement_ : ** propre ** (I1) ; le vrai danger est **l'absence de bornes temps/mémoire** (P1-1/P1-2), pas une fuite FS/réseau/env.
- _Frontière de confiance_ : **solide** (admin seul dépose, binaire ≠ soumission, capacités lues en DB, revue en amont) ; faiblesse : intégrité non re-vérifiée (P2-1) et contrôle de validité du wasm limité à 4 octets (P2-5).
- _Désactivation de garde_ : le sandbox **ne peut pas** toucher `verifierDroit` (host functions fermées) ; **mais il n'y a ni rate-limit ni plafond de palier à court-circuiter** (P2-2) — l'absence de garde vaut interdiction.
- _Dégradation silencieuse_ : chaîne client correcte (I4) **masquant** une panne totale (P1-1) + 500 parasite (P2-3) + brut affiché (P2-4).
- _Ressources_ : **non bornées en temps** (P1-1) et partiellement en mémoire (P1-2) ; coût par appel non amorti (P2-2).
- _Cohérence client/registre_ : conforme (I4), avec l'écart de doc AGENTS.md sur le chemin du volume (I2).

---

## 4. PROCHAINE ACTION (proposée à COORD1)

1. **Trancher Q1** (arbitrage SB1/SB2 déjà annoncé dans `docs/synthese-p1-2026-12-30.md:296`) :
   - correctif P1-1 : `runInWorker: true` + `createPlugin` dans le `try` + vérification `CAPABILITIES.hasWorkerCapability` + **test avec un vrai wasm** (contrat `modules-sandbox.test.ts`) ;
   - décider si le volet mémoire (P1-2) reste P1 ou redescend en P2 selon la frontière admin.
2. **Enchaîner en P2** : re-hachage du binaire à chaque exécution (P2-1) ; `limiteur` sur les 3 routes + borne `entree`/`Content-Length` (P2-2/P2-4) ; `try/catch` sur `request.json()` (P2-3) ; englober `createPlugin` (P2-5).
3. **P3 au lot suivant** : journaliser les capacités écartées + type-guard exporté (P3-1), test `executerModule` (P3-2), protéger `close()`/`readFile` (P3-3), `modules.statut` sur la route admin (P3-4), re-valider `wasmChemin` (P3-5), corriger AGENTS.md (`/wasm-modules` → `/app/wasm-modules`, I2).
4. **Aucune modification effectuée** dans cet audit ; aucune correction n'est appliquée tant que COORD1 n'a pas arbitré.

## 5. QUESTIONS POUR COORD1

- **Q1** — Arbitrage **SB1/SB2** : confirmer P1 pour le timeout (cassure totale actuelle) et statut du volet mémoire (P1 du rapport c411 vs P2 proposé ici, la frontière admin atténuant) ?
- **Q2** — Capacités silencieusement retirées/inertes (P3-1) : **P1** (invariant D3 non vérifiable après coup, rupture fonctionnelle en prod) ou **P2** (dégradation silencieuse sans ouverture de privilège) ? Non tranché depuis 4b17.
- **Q3** — Priorité à donner au **re-hachage du binaire à l'exécution** (P2-1) : bloquant avant mise en production des modules, ou dette assumée ?
- **Q4** — Faut-il imposer un **plafond d'exécutions de modules** (compteur par palier, à la manière `plafondEnvoisParJour`) — aujourd'hui **inexistant**, donc rien à court-circuiter (P2-2) ? C'est une décision produit, pas seulement technique.
- **Q5** — Voulez-vous que je couvre en complément `src/app/api/modules/[id]/wasm/route.ts` (dépôt) et `/api/store/modules/[slug]/activer` en **audit dédié**, ou les intégrer à un audit « store/modules » plus large (certains de ces fichiers sont couverts par des locks voisins : `lock-audit-store-activer-executer-postfix`, `lock-audit-modules-wasm` cité par y9ra — à re-vérifier statut) ?
