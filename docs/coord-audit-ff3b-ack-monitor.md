# Audit P1 — `src/scripts/ack-monitor.ts` (lecture seule)

- Owner : `coord-20261230-160427-ff3b` — lock `docs/lock-audit-ff3b-ack-monitor.md` (`statut : locké`, 2026-12-31T00:47:45+01:00)
- Livrable : ce document. **Aucun correctif**, aucune commande npm, aucun commit de code ; deux exécutions `node` strictement lecture-only ont été faites pour trancher le volet build (`tsc` avec `--incremental false` → aucune écriture, `eslint` sur le seul fichier).

## Périmètre

- **Audité (écriture interdite)** : `src/scripts/ack-monitor.ts` — **372 lignes** (la tâche annonçait 329 l. : le fichier a grandi depuis, commits `ad09c44`/`c5095ba`).
- **Contexte lu** : `package.json` (scripts `:6-36`, devDeps `:66,76`), `tsconfig.json:31-37` (`include`), `Dockerfile` (toutes cibles), `docker-compose*.yml`, `eslint.config.mjs`, `knip.json`, `src/scripts/` voisins, `scripts/coord-ack.ts`, `node_modules/@types/winreg/index.d.ts`, `node_modules/winreg/{package.json,lib/registry.js}`, rapports `docs/coord-coord-20261230-161304-23VR-report.md:445`, `docs/coord-coord-20261229-233403-do0t-report.md:304,330,450`, `docs/conflits.md:412`, `docs/phase1-coord-log.md:432`.
- **Zones interdites non ouvertes** : contacts, documents, prospection, support, sav, webhooks, vitrine, store, finance lot25, `src/lib/auth.ts`, `src/app/layout.tsx`.

## Verdict

| Volet | Verdict | Preuve |
|---|---|---|
| **Orphan** | **CONFIRMÉ** | grep littéral `ack-monitor` sur `*.{ts,tsx,json,mjs,yml}` = **0 occurrence** : aucun import, aucun script `package.json`, aucune entrée crontab (`Dockerfile:51-57`), aucune mention compose. Le mécanisme d'ACK réel du système de coordination est `scripts/coord-ack.ts:6,39` (lit `docs/phase1-coord-log.md`, racine `scripts/`), sans lien avec ce fichier. |
| **Build / typecheck** | **Inclus mais VERT aujourd'hui** | `tsconfig.json:31-37` inclut `**/*.ts` → le fichier est typechecké par `tsc --noEmit` **et** par le typecheck de `next build` ; `eslint .` le lint aussi. Vérifié : `tsc --noEmit` → exit **0**, `eslint src/scripts/ack-monitor.ts` → exit **0**. Historique : c'était **rouge** (rapport do0t : lint 5 erreurs + `module 'winreg' introuvable`, build bloqué), puis vertifié après `ad09c44`/`c5095ba`. |
| **Supply-chain** | **Surface inutile, risque résiduel faible** | `winreg@1.2.5` (`package.json:76`) : **Windows-only** (spawn `REG.exe`, `winreg/lib/registry.js:443`), dernière version 2023-10-20, repo dormant depuis, mais **0 dépendance**, BSD-2, ~1 M téléchargements/sem., aucune CVE connue. Installé à chaque `npm ci` (dev + images `node:22-alpine` `Dockerfile:1-4`) **uniquement pour** ce fichier orphelin (grep `winreg` : `ack-monitor.ts:6,147,158` + lockfile). |

**Verdict global** : code mort sur le chemin critique de la CI, qui impose une dépendance Windows-only à un dépôt cible Linux, et dont les trois moniteurs sont des no-op. Le « fait connu » de la tâche est intégralement confirmé.

## Constats

### P1

**P1-1 — Code orphelin couplé au chemin critique du build/lint/typecheck, imposant `winreg` (Windows-only) à tout le dépôt.**
*Fichiers* : `src/scripts/ack-monitor.ts:1-372` ; `tsconfig.json:31-37` ; `package.json:66,76` ; `Dockerfile:16,44` ; `eslint.config.mjs` (aucun ignore pour `src/scripts/`).
*Justification* : le fichier n'est référencé à **aucun** endroit exécutable (0 occurrence grep), pourtant (a) `tsc --noEmit` **et** le typecheck de `next build` le compilent (`include: **/*.ts`) ; (b) `eslint .` le lint ; (c) il est copié dans l'image builder (`Dockerfile:16` `COPY . .`) et dans l'image cron (`Dockerfile:44`), jamais exécuté (crontab `Dockerfile:51-57` ne cite que 5 autres scripts) ; (d) il impose `winreg` + `@types/winreg` en devDeps, consommateur unique = ce fichier. Preuve de criticité : `docs/coord-coord-20261229-233403-do0t-report.md:304,330` — lint/tsc/**build de tout le dépôt** échouaient à cause de ce seul fichier (« module 'winreg' introuvable »), verts ensuite (`:450`) ; `docs/conflits.md:412` porte l'entrée ouverte 401 « bloque lint/tsc : corriger ou isoler ? ». Toute future modification (types, lint rule, bump `winreg`) re-rouge la CI de tous les agents, pour du code jamais appelé.
*Recommandation* : **supprimer** le fichier (doublon fonctionnel de `scripts/coord-ack.ts`) **et** retirer `winreg`/`@types/winreg` de `package.json` + `package-lock.json` ; arbitrage COORD1 avec l'auteur (commits `ad09c44`, `c5095ba` — EpitronX, 30/12). Si conservation : voir P3-2 (le simple déplacement vers `scripts/` ne suffit **pas**).

### P2

**P2-1 — `RateLimiter` fail-open : la limite n'est jamais réellement appliquée.**
*Fichier* : `src/scripts/ack-monitor.ts:43-70`.
*Justification* : quand `checkCount >= maxChecksPerMinute`, `waitForSlot` dort **une seule fois** (`:55-59`) puis retourne **sans incrémenter `checkCount` ni re-vérifier la fenêtre** → chaque appel supplémentaire n'attend qu'un sleep borné puis passe (fail-open, pas de rejet ni de 429). Pire : `backoffDelay` démarre à 0, donc le premier dépassement n'attend que `Math.random()*jitter*1000` ∈ [0;1000] ms (`:56,62`). `consecutiveFailures`/`getStats()` (`:77-83`) ne sont jamais consommés nulle part (cosmétique). Une limite « 10/min » devient « ~1 appel/seconde après la 10ᵉ ». Latent (script non appelé) mais c'est la pièce cœur du fichier.
*Recommandation* : ne pas réutiliser tel quel — réimplémenter avec ré-incrément après attente + re-test de fenêtre, ou réemployer le limiteur maison du repo `src/lib/limiteur.ts` (déjà branché sur login/communaute) et le tester.

**P2-2 — Configuration ignorée : les trois moniteurs sont des no-op.**
*Fichier* : `src/scripts/ack-monitor.ts:130,133,205,255` (vs `:10-13,277-291`.
*Justification* : `for (const logPath of [] /* await this.getLogFiles() */)`, patterns `[]`, `scanRegistry([] /* this.config.registryKeys */)`, `for (const dir of [] /* this.config.monitorDirs */)` → `detectAck()` renvoie **toujours** `[]` ; `runContinuous` se résume à logguer `[log] Checked for ACKs` toutes les 5 s (`:317,364`) ; `lastDetectionTime` (`:273,330`) et `resetBackoff` (`:331`) ne sont jamais exercés. Surtout, les champs `AckConfig.logPaths/registryKeys/monitorDirs` sont acceptés dans le constructeur puis **ignorés** (les moniteurs ne reçoivent pas `this.config`) → API trompeuse : `new AckMonitor({ logPaths: [...] })` ne monitorera rien.
*Recommandation* : si conservation, brancher `this.config` sur les moniteurs et supprimer les littéraux `[]` commentés ; sinon suppression avec le fichier (P1-1).

**P2-3 — L'extraction de l'ID d'ACK est systématiquement `undefined`.**
*Fichier* : `src/scripts/ack-monitor.ts:122-126` (et `:106`).
*Justification* : `ackMatch?.groups?.[0]` alors que le regex `/(?:ACK|ACK\s+COORD1|confirmation)[\s]*([0-9a-zA-Z-]+)?/` n'a **aucun groupe nommé** → `match.groups` vaut `undefined` → `confirmationId` est **toujours** `undefined` (le groupe 1 existe pourtant : il faudrait `ackMatch?.[1]`). Idem `details.match: match.groups` (`:106`) → toujours `undefined`. La fonctionnalité « confirmationId » de l'interface `AckDetection` (`:25`) est donc morte même si le script était activé.
*Recommandation* : `ackMatch?.[1]?.trim()` + test unitaire colocalisé ; ou suppression (P1-1).

**P2-4 — Regex `g` + `pattern.exec` en boucle : matches sautés (`lastIndex`).**
*Fichier* : `src/scripts/ack-monitor.ts:101` vs `:278-284`.
*Justification* : les motifs par défaut portent `g`/`gi` (`/\bACK\b/g`, `/acknowledge\b/gi`…) et sont des objets `RegExp` **partagés** ; `pattern.exec(line)` avec un flag `g` fait progresser `lastIndex` d'appel en appel → alternance de correspondances ratées (piège classique). Latent aujourd'hui (les moniteurs passent `[]`), mais dégradation silencieuse dès réactivation.
*Recommandation* : retirer le flag `g` (les motifs ne sont utilisés que via `exec`), ou instancier un `RegExp` nouveau par scan, ou `line.match(pattern)`.

**P2-5 — Rejeu de contenu brut (logs et fichiers) dans stdout, sans sanitisation.**
*Fichier* : `src/scripts/ack-monitor.ts:106-108` (ligne brute du log dans `details.text`), `:221-234` (contenu **complet** d'un fichier `.ack` lu en mémoire et exposé), `:355` (`console.log("Details:", detection.details)`).
*Justification* : tout contenu lu (fichier de log arbitraire, fichier `.ack`) est re-émis tel quel dans les logs d'infra → injection/contrefaçon de lignes de log (un contenu contenant `\n[ACK DETECTED]…` forge une entrée) et divulgation potentielle de secrets présents dans les logs relus (tokens, identifiants). Déjà esquissé par `docs/coord-coord-20261230-140008-m7wq-report.md:717` (« rejoue dans stdout une ligne brute relue d'un fichier de log »).
*Recommandation* : ne jamais re-loguer le brut ; n'émettre que confirmationId + métadonnées tronquées/échappées ; suppression dans l'état (P1-1).

### P3

**P3-1 — Fichier intégralement en anglais (hors convention repo « code et commentaires en français »).**
*Fichier* : `src/scripts/ack-monitor.ts:1-2,6,94,115,121,175,185,246,317,341-345,352-356,360,364`.
*Justification* : en-têtes, commentaires et toutes les `console.log/error` sont en anglais (`"Starting ACK Monitor..."`, `"New ACK file created"`, `"Check every 5 seconds"`), à l'inverse de tous les voisins `src/scripts/*.ts` (français). Noté déjà : `docs/coord-coord-20261230-140008-m7wq-report.md:1114`.
*Recommandation* : traduire si conservé, sinon sans objet (suppression).

**P3-2 — Mauvais emplacement : `src/scripts/` au lieu de `scripts/` racine — et le déplacement seul ne suffit pas.**
*Fichiers* : `src/scripts/ack-monitor.ts` vs `scripts/coord-ack.ts` ; `tsconfig.json:31-37`.
*Justification* : tous les outils de coordination du système d'ACK vivent en `scripts/` racine (`coord-ack.ts`, `coord-*.ts`, `clean-locks.ts`…) avec une entrée `package.json` (`coord:rotate-log`, `qa`, `check:*`). Ce fichier, lui, est dans `src/` (répertoire applicatif) sans entrée exécutable. **Nuance importante** : `tsconfig.json` inclut `**/*.ts` depuis la racine, donc un déplacement vers `scripts/` ne le soustrairait **pas** au typecheck (les `scripts/coord-*.ts` sont déjà dedans) ; seules la suppression, un `exclude` explicite, ou un format `.mjs` (comme les `check-*.mjs`) sortent du coupling CI.
*Recommandation* : suppression (P1-1) ; à défaut `scripts/` + entrée `package.json` + `exclude`/`.mjs`.

**P3-3 — `RateLimiter` maison duplique `src/lib/limiteur.ts` et n'est pas testé.**
*Fichier* : `src/scripts/ack-monitor.ts:30-84` ; comparaison `src/lib/limiteur.ts` (utilisé par `auth/login/route.ts` et `communaute/auth/connexion/route.ts`).
*Justification* : deux implémentations concurrentes de rate-limiting dans le dépôt (grep historique : 10 hits, tous ici, **0 dans le runtime applicatif** — `docs/coord-coord-20261230-004853-y9ra-report.md:89`). La logique pure (fenêtre glissante, backoff, jitter) est exactement le cas d'usage du pattern repo « fonctions pures testées dans `src/**/*.test.ts` » : aucun `ack-monitor.test.ts` n'existe.
*Recommandation* : supprimer, ou mutualiser avec `src/lib/limiteur.ts` + tests unitaires (fenêtre, fail-open, jitter borné).

**P3-4 — `runContinuous` sans arrêt ni `await`, boucle infinie non annulable.**
*Fichier* : `src/scripts/ack-monitor.ts:338-368`.
*Justification* : `setTimeout(continuous, 5000)` récursif jamais clearé (pas de handle, pas de signal d'arrêt, pas de `unref()`), alors que la signature `Promise<void>` suggère un service awaitable — elle retourne immédiatement après le premier tick (`continuous()` non awaité, `:367`). `onDetection` est typpé non-optional (`:339`) mais appelé en optional-chaining (`:357`). Impossible d'arrêter proprement le process (nécessiterait un kill).
*Recommandation* : si conservation : handle `NodeJS.Timeout`, méthode `stop()`, `await` du premier tick, typer `onDetection?`.

**P3-5 — `isAckValue` hyper-permissif → faux positifs massifs.**
*Fichier* : `src/scripts/ack-monitor.ts:181-196`.
*Justification* : `valueStr.includes("true")` ou `"success"` ou sous-chaîme `"ack"` sur **toute** valeur de registre → n'importe quel booléen/`"packaging"`/`"successCount"` matche ; le filtre ne discrimine ni le nom de clé ni le contexte. La détection d'ID a aussi une branche morte : dans `/(?:ACK|ACK\s+COORD1|…)/` (`:123`), l'alternative `ACK` est toujours prise en premier, `ACK\s+COORD1` n'est jamais l'entrée choisie (fonctionne « par accident » via `[\s]*` + capture).
*Recommandation* : bornes explicites (valeur exacte, regex ancrée), suppression de la redondance d'alternatives.

**P3-6 — Interop ESM/CJS de `winreg` fragile à l'exécution.**
*Fichier* : `src/scripts/ack-monitor.ts:6,147,158` ; `node_modules/winreg/lib/registry.js:338,1009`.
*Justification* : `import * as winreg` + `new winreg.default(...)` typechecke (esModuleInterop + `moduleResolution: bundler`) et l'ajout a été « corrigé » deux fois (`ad09c44`, `c5095ba`) — signe d'instabilité. À l'exécution Node ESM, l'espace de noms d'un CJS `module.exports = Registry` expose `default` + seuls les exports **statiquement détectés** : `Registry.HKLM = HKLM` (`registry.js:338`) n'est pas de la forme `module.exports.X =` → `winreg.HKLM` (`:158`) risque d'être `undefined` (bénin ici : winreg retombe sur HKLM par défaut, mais le code le présente comme `string` typé). Sur Linux, `spawn(REG.exe)` échoue (ENOENT) — attrapé par le try/catch (`:174-177`), donc dégradation silencieuse conforme à la règle D13 du repo.
*Recommandation* : ne jamais exécuter ce chemin hors Windows ; suppression (P1-1).

### Info

- **Info-1 — Fait connu confirmé, mot pour mot** : grep littéral `ack-monitor` sur `*.{ts,tsx,json,mjs,yml}` = **0 occurrence** (pas d'import, pas de script `package.json`, pas au `Dockerfile`, pas dans les `docker-compose*.yml`) ; grep sur `docs/lock-*.md` = 0 lock. `package.json:6-36` ne référence que 7 scripts `src/scripts/*` réels (`vitrine:traduire`, `db:init-diffusion`, `hygiene:purger`, `prospection:verifier-relances`, `webhooks:dispatcher`, `interface:traduire`) — `ack-monitor` en est absent.
- **Info-2 — État CI vérifié aujourd'hui (lecture seule, sans npm)** : `node node_modules/typescript/bin/tsc --noEmit --incremental false` → **exit 0** (le projet entier typechecke, `ack-monitor.ts` inclus) ; `node node_modules/eslint/bin/eslint.js src/scripts/ack-monitor.ts` → **exit 0**. Les 5 erreurs lint et l'erreur `module 'winreg' introuvable` du rapport do0t sont donc historiquement corrigées : `winreg`/`@types/winreg` sont bien dans `devDependencies` (`package.json:66,76`) et résolvent.
- **Info-3 — Présence Docker** : copié dans `builder` (`Dockerfile:16`, avec `RUN npm run build` `:30`) et dans `cron` (`Dockerfile:44`) ; **absent** du `runner` standalone (`Dockerfile:79-81`) → jamais dans l'image de production ; jamais invoqué (crontab `Dockerfile:51-57` : 5 scripts, tous différents).
- **Info-4 — Dette déjà tracée** : `docs/conflits.md:412` (entrée ouverte **401** « ack-monitor bloque lint/tsc : corriger ou isoler ? ») ; `docs/coord-coord-20261230-161304-23VR-report.md:445` (« dette CI connue », exclusion sans audit — **cet audit couvre la lacune**) ; `docs/phase1-coord-log.md:432` (audit ops : « 3 P3 (ack-monitor orphelin…) ») ; `docs/coord-coord-20261230-140008-m7wq-report.md:733,1124` (recommandation de suppression déjà émise, non exécutée).
- **Info-5 — Historique git** : exactement 2 commits, tous sur le fichier : `ad09c44` (ajout, +376 l., 30/12 05:47) et `c5095ba` (« use default import for winreg », −5/+1, 30/12 05:53), auteur EpitronX ; working tree **propre** sur le fichier ; aucun autre consommateur n'a jamais été ajouté.
- **Info-6 — Secrets / robustesse disque** : **aucun secret ni credential en dur**, aucun `fetch`, **aucune écriture fichier** dans tout le 372 lignes (uniquement `fs.readFile`/`fs.readdir` `:93,215,221`) → côté écriture/robustesse disque : rien à corriger ; lecture de chemins et clés de registre arbitraires possible **uniquement via la config** (`:153-179`, `:211-251`, récursion sans borne de profondeur ni taille de fichier `:215-244`) mais non atteignable en l'état (P2-2). Mémoire libre au contrôle R2 : `FreePhysicalMemory=7624772` KB (~7,3 Go).
- **Info-7 — Contrôle qualité disponible** : `package.json:11` expose `"typecheck": "tsc --noEmit"` (contrairement à ce qu'indique AGENTS.md « il n'y a pas de script typecheck ») ; `knip.json` (`entry: src/app/** + src/lib/**`, `project: src/**/*`) devrait signaler `src/scripts/ack-monitor.ts` comme fichier inutilisé — or `npm run knip` ne figure pas dans la séquence CI (lint → test → build), d'où la fuite.

## Points forts

1. **Aucune écriture disque, aucun secret en dur, aucun appel réseau** : la surface d'exécution du fichier est minimale (lecture seule `fs`), ce qui limite fortement le risque même si quelqu'un l'activait.
2. **I/O défensives** : les trois scanners enveloppent tout en `try/catch` avec repli `[]` (`:114-117`, `:174-177`, `:245-248`) et le pilotage utilise `Promise.allSettled` (`:325`) — aucun crash propagé, conformément à l'esprit « dégradation silencieuse » du repo.
3. **Typage strict propre** : `unknown` plutôt que `any` (`:24`, `:181`, `:198`), interfaces exportées (`:9`, `:21`), aucun `as any` ; le fichier passe `eslint` et `tsc` en l'état (Info-2).
4. **Intention de bornage correcte** : le `RateLimiter` prévoit au moins jitter, backoff plafonné (`maxBackoff`), plafond `min()` (`:55-58,61-64`) et `resetBackoff()` sur succès (`:331`) — la forme est bonne, seule l'application stricte manque (P2-1).
5. **Récursion filesystem sans boucle par lien symbolique** : `readdir({ withFileTypes: true })` + `entry.isDirectory()` (`:215,237`) — un symlink de dossier n'est pas suivi (un `isDirectory()` est faux pour un lien), donc pas d'infini par lien.
6. **Dette déjà documentée et tracée** (Info-4) : le constat n'est pas une surprise pour la coordination ; l'entrée 401 de `docs/conflits.md` est prête à être arbitrée.

## Recommandations (ordre prioritaire, aucun correctif appliqué ici)

1. **Arbitrage COORD1 + auteur (EpitronX)** : **supprimer** `src/scripts/ack-monitor.ts` (recommandation principale — orphelin, no-op, doublon de `scripts/coord-ack.ts`) **et** retirer `winreg` + `@types/winreg` de `package.json`/`package-lock.json` dans le même commit `chore(scripts)`, QA complète `lint → test → tsc → build` (`npm.cmd`).
2. **Alternative « conservation »** : la déplacer vers `scripts/ack-monitor.ts` **ne suffit pas** (tsconfig inclut `**/*.ts`) — il faut en plus une entrée `package.json`, rendre les moniteurs réels (P2-2), et soit un `exclude` tsconfig/format `.mjs`, soit assumer le typecheck permanent.
3. **Ne jamais réactiver tel quel** : corriger au minimum P2-1 (fail-open), P2-2 (config ignorée), P2-3 (`groups[0]` → `[1]`), P2-4 (flag `g`), P2-5 (rejeu de brut) avant toute mise en service ; ajouter le test unitaire colocalisé exigé par le pattern repo.
4. **Mettre à jour la trace de dette** après décision : `docs/conflits.md:412` (entrée 401 → résolue/annulée) et `docs/phase1-coord-log.md:432`.
5. **Prévention** : brancher `npm run knip` (ou un grep d'orphelins) à la CI pour intercepter le prochain fichier exsangue avant qu'il ne coule lint/tsc/build — c'est exactement le mode de défaillance observé (Info-2, rapport do0t).

---

**Bilan : 1 P1 / 5 P2 / 6 P3 / 7 Info**